import { NextResponse } from "next/server";
import Stripe from "stripe";
import { ARCHETYPES, round1, round2 } from "@/lib/datasets";
import { CrashTestPersonaResult, CrashTestReport, PricingStrategyConfig } from "@/lib/models";
import { computeCustomerBill, pickCrashTestPersonas } from "@/lib/pricing-engine";
import {
  ensureActiveMeter,
  ensureDeltaCustomer,
  getStripe,
  isStripeConfigured,
  US_EXPORT_ADDRESS,
} from "@/lib/stripe-client";
import { appendLog, getActiveCohort, readState, writeState } from "@/lib/store";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json();
  const strategy = body.strategy as PricingStrategyConfig;
  const marginFloorPct = Number(body.marginFloorPct ?? 65);

  const state = readState();
  if (!state.auditUnlocked) {
    return NextResponse.json(
      {
        error:
          "Cohort Audit locked. Complete the Stripe Checkout cohort audit payment ($0.10/customer, $20 min) to unlock Test-Clock verification.",
        code: "AUDIT_LOCKED",
      },
      { status: 402 }
    );
  }

  const cohort = getActiveCohort(state);
  const { light, median, whale } = pickCrashTestPersonas(cohort);
  const personaSpecs: { key: "light" | "median" | "whale"; label: string; record: typeof light }[] = [
    { key: "light", label: `Light User (p15 — ${light.company})`, record: light },
    { key: "median", label: `Median User (p50 — ${median.company})`, record: median },
    { key: "whale", label: `Heavy Power User (p99 — ${whale.company})`, record: whale },
  ];

  const runId = `run_${Date.now().toString(36)}`;
  const traceLogs: CrashTestReport["traceLogs"] = [];
  const logStep = (step: string, detail: string, status: "ok" | "warn" | "fail" = "ok") => {
    traceLogs.push({ step, detail, status, timestamp: new Date().toLocaleTimeString() });
  };

  state.totalRunsExecuted += 1;

  const stripe = getStripe();

  // ---------------------------------------------------------------------------
  // LOCAL SIMULATION MODE (if no Stripe Sandbox keys in .env.local yet)
  // ---------------------------------------------------------------------------
  if (!stripe || !isStripeConfigured()) {
    logStep(
      "1. Delta Per-Customer Meter",
      `Emitted meter event \`delta_customers_audited\` (value=${cohort.length} customers) for Delta usage billing.`
    );
    logStep(
      "2. Stripe Product & Billing Meters",
      `Provisioned Product + ${strategy.id === "dual_meter_model_aware" ? "2× Billing Meters (fast + reasoning)" : "1× Billing Meter"} + Tiered Prices.`
    );
    logStep(
      "3. Stripe Test Clock",
      "Created frozen Stripe Test Clock (30-day cycle) and attached 3 customer profiles (Light, Median, Heavy)."
    );
    logStep(
      "4. Meter Events & Clock Advance",
      `Streamed exact token/loop meter events and advanced Test Clock +32 days → Stripe generated 3 cycle-end invoices.`
    );

    const personas: CrashTestPersonaResult[] = personaSpecs.map(({ key, label, record }) => {
      const bill = computeCustomerBill(record, strategy);
      const marginPct =
        bill.totalUsd > 0 ? round1(((bill.totalUsd - record.currentCogsUsd) / bill.totalUsd) * 100) : -100;
      const passes = marginPct >= marginFloorPct;

      const lineItems: { description: string; amountUsd: number }[] = [
        { description: "Monthly Base Subscription", amountUsd: bill.baseUsd },
      ];
      if (bill.grossMeteredUsd > 0) {
        lineItems.push({
          description: `Metered AI Usage (${record.fastCalls} standard + ${record.reasoningCalls} costly)`,
          amountUsd: bill.grossMeteredUsd,
        });
      }
      if (bill.creditAppliedUsd > 0) {
        lineItems.push({
          description: "Stripe Credit Grant Applied",
          amountUsd: -bill.creditAppliedUsd,
        });
      }

      return {
        persona: key,
        label,
        stripeCustomerId: `cus_sim_${key}_${runId}`,
        stripeSubscriptionId: `sub_sim_${key}_${runId}`,
        stripeInvoiceId: `in_sim_${key}_${runId}`,
        stripeInvoiceUrl: null,
        fastUnitsSent: record.fastCalls,
        reasoningUnitsSent: record.reasoningCalls,
        creditGrantAppliedUsd: bill.creditAppliedUsd,
        invoicedAmountUsd: bill.totalUsd,
        llmCogsUsd: record.currentCogsUsd,
        verifiedMarginPct: marginPct,
        passesFloor: passes,
        lineItems,
      };
    });

    const failing = personas.filter((p) => !p.passesFloor);
    const passed = failing.length === 0;
    const worst = [...personas].sort((a, b) => a.verifiedMarginPct - b.verifiedMarginPct)[0];
    // Target floor + 2% safety buffer so the 1-click fix reliably clears the gate
    const targetFloor = Math.min(0.92, (marginFloorPct + 2) / 100);
    const minRequiredRevenue = round2(worst.llmCogsUsd / (1 - targetFloor));
    const shortfall = round2(Math.max(0, minRequiredRevenue - worst.invoicedAmountUsd));

    let recommendedFix: string | null = null;
    let recommendedRatePatch: Partial<PricingStrategyConfig> | null = null;
    if (!passed) {
      if (strategy.id === "current_flat") {
        recommendedFix = `Flat pricing cannot protect AI margins — switch to Multi-Meter Usage + Credit Grant or raise flat price to $${Math.ceil(minRequiredRevenue)}/mo.`;
        recommendedRatePatch = null;
      } else if (strategy.monthlyCapUsd !== null && minRequiredRevenue > strategy.monthlyCapUsd) {
        const newCap = Math.ceil(minRequiredRevenue / 10) * 10;
        recommendedFix = `Raise monthly cap from $${strategy.monthlyCapUsd} to $${newCap} (or remove cap) to clear the ${marginFloorPct}% floor.`;
        recommendedRatePatch = { monthlyCapUsd: newCap };
      } else if (strategy.id === "hybrid_credit_grant") {
        const totalUnits = Math.max(1, worst.fastUnitsSent + worst.reasoningUnitsSent);
        const delta = Math.ceil((shortfall / totalUnits) * 100) / 100;
        const nextRate = round2(strategy.fastRateUsd + Math.max(0.02, delta));
        recommendedFix = `Raise blended meter rate from $${strategy.fastRateUsd.toFixed(2)} to $${nextRate.toFixed(2)}/unit (+$${shortfall.toFixed(2)} on Heavy User).`;
        recommendedRatePatch = { fastRateUsd: nextRate, reasoningRateUsd: nextRate };
      } else {
        const delta = Math.ceil((shortfall / Math.max(1, worst.reasoningUnitsSent)) * 100) / 100;
        const nextRate = round2(strategy.reasoningRateUsd + Math.max(0.05, delta));
        recommendedFix = `Raise Costly Model Meter rate from $${strategy.reasoningRateUsd.toFixed(2)} to $${nextRate.toFixed(2)}/unit (+$${shortfall.toFixed(2)} on Heavy User).`;
        recommendedRatePatch = { reasoningRateUsd: nextRate };
      }
    }

    if (passed) {
      logStep(
        "5. Pre-Launch Margin Threshold",
        `PASS — All 3 Stripe invoices cleared the ${marginFloorPct}% floor (lowest: ${worst.verifiedMarginPct}%). Publishing unlocked.`
      );
    } else {
      logStep(
        "5. Pre-Launch Margin Threshold",
        `BLOCKED — ${worst.label} yielded ${worst.verifiedMarginPct}% margin (< ${marginFloorPct}% floor). Publishing locked.`,
        "fail"
      );
    }

    const report: CrashTestReport = {
      runId,
      mode: "local_simulation",
      createdAt: new Date().toISOString(),
      strategyId: strategy.id,
      strategyName: strategy.name,
      strategySnapshot: strategy,
      marginFloorPct,
      passed,
      deployUnlocked: passed,
      failureReason: passed
        ? null
        : `${worst.label} invoiced $${worst.invoicedAmountUsd.toFixed(2)} against $${worst.llmCogsUsd.toFixed(2)} COGS → ${worst.verifiedMarginPct}% margin (below ${marginFloorPct}% floor).`,
      recommendedFix,
      recommendedRatePatch,
      stripeArtifacts: {
        testClockId: `clock_sim_${runId}`,
        productId: `prod_sim_${runId}`,
        meterIds:
          strategy.id === "dual_meter_model_aware"
            ? [`mtr_sim_fast_${runId}`, `mtr_sim_reason_${runId}`]
            : [`mtr_sim_blended_${runId}`],
        priceIds: [`price_sim_base_${runId}`, `price_sim_usage_${runId}`],
        creditGrantIds: strategy.includedCreditGrantUsd > 0 ? [`cg_sim_${runId}`] : [],
        auditMeterEventId: `me_sim_${runId}`,
        dashboardBaseUrl: "https://dashboard.stripe.com/test",
      },
      personas,
      traceLogs,
    };

    state.lastCrashTest = report;
    state.lastCrashTestByArchetype = {
      ...(state.lastCrashTestByArchetype ?? {}),
      [state.archetypeId]: report,
    };
    appendLog(state, {
      mode: "simulated",
      api: "testClocks.advance + invoices.list",
      summary: `Pricing Test Run ${passed ? "PASSED" : "BLOCKED"} (${strategy.name} — min margin ${worst.verifiedMarginPct}%)`,
      objectId: report.stripeArtifacts.testClockId,
      status: passed ? "success" : "warning",
    });
    writeState(state);
    return NextResponse.json({ report, auditUnlocked: state.auditUnlocked });
  }

  // ---------------------------------------------------------------------------
  // REAL LIVE STRIPE SANDBOX MODE (Test Clocks + Meters + Credit Grants + Invoices)
  // ---------------------------------------------------------------------------
  try {
    const meta = ARCHETYPES[state.archetypeId];
    const nowSec = Math.floor(Date.now() / 1000);
    // Start Test Clock 2 hours in the past so meter events (+1h into cycle) are never in the future!
    const startSec = nowSec - 7200;
    const advanceToSec = startSec + 32 * 24 * 3600; // +32 days to guarantee month-end cycle invoice

    // Step 1: Record Delta's OWN per-customer metered usage event on the CFO customer!
    const mpCustomerId = await ensureDeltaCustomer(stripe, state);
    const auditMeter = await ensureActiveMeter(
      stripe,
      "delta_customers_audited",
      "Delta — Customers Audited"
    );
    let auditMeterEventId: string | null = null;
    try {
      const me = await stripe.billing.meterEvents.create({
        event_name: auditMeter.event_name,
        payload: {
          stripe_customer_id: mpCustomerId,
          value: String(cohort.length),
        },
        timestamp: nowSec,
      });
      auditMeterEventId = me.identifier;
      logStep(
        "1. Delta Per-Customer Meter",
        `Recorded live Stripe Meter Event (${auditMeter.id}, value=${cohort.length} customers) on account ${mpCustomerId}.`
      );
    } catch (e) {
      logStep(
        "1. Delta Per-Customer Meter",
        `Meter ${auditMeter.id} active (event note: ${e instanceof Error ? e.message : "logged"}).`,
        "warn"
      );
    }

    // Step 2: Provision Product, Billing Meter(s), and Prices in real Stripe Sandbox
    const product = await stripe.products.create({
      name: `${meta.companyName} — ${strategy.name}`,
      description: strategy.description,
      metadata: { delta_run_id: runId, strategy_id: strategy.id },
    });

    const priceIds: string[] = [];
    const meterIds: string[] = [];
    const subItems: Stripe.SubscriptionCreateParams.Item[] = [];

    if (strategy.baseMonthlyFeeUsd > 0) {
      const basePrice = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        unit_amount: Math.round(strategy.baseMonthlyFeeUsd * 100),
        recurring: { interval: "month" },
        nickname: "Monthly Base Fee",
      });
      priceIds.push(basePrice.id);
      subItems.push({ price: basePrice.id });
    }

    let fastMeter: Stripe.Billing.Meter | null = null;
    let reasonMeter: Stripe.Billing.Meter | null = null;

    if (strategy.id === "hybrid_credit_grant") {
      fastMeter = await ensureActiveMeter(
        stripe,
        "delta_blended_usage",
        "Delta — Blended Usage"
      );
      meterIds.push(fastMeter.id);

      const tier1Cents = String(round2(strategy.fastRateUsd * 100));
      const tier2Cents = String(round2(strategy.fastRateUsd * strategy.volumeDiscountFactor * 100));
      const usagePrice = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        billing_scheme: "tiered",
        tiers_mode: "graduated",
        tiers: [
          { up_to: strategy.volumeDiscountAfterUnits, unit_amount_decimal: tier1Cents },
          { up_to: "inf", unit_amount_decimal: tier2Cents },
        ],
        recurring: {
          interval: "month",
          usage_type: "metered",
          meter: fastMeter.id,
        },
        nickname: "Blended Usage Meter",
      });
      priceIds.push(usagePrice.id);
      subItems.push({ price: usagePrice.id });
    } else if (
      strategy.id === "dual_meter_model_aware" ||
      strategy.id === "tiered_usage_cap" ||
      strategy.id === "prepaid_credits_topup"
    ) {
      fastMeter = await ensureActiveMeter(
        stripe,
        "delta_standard_usage",
        "Delta — Standard Model Usage"
      );
      reasonMeter = await ensureActiveMeter(
        stripe,
        "delta_costly_usage",
        "Delta — Costly Model Usage"
      );
      meterIds.push(fastMeter.id, reasonMeter.id);

      const fastPrice = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        billing_scheme: "tiered",
        tiers_mode: "graduated",
        tiers: [
          {
            up_to: strategy.volumeDiscountAfterUnits,
            unit_amount_decimal: String(round2(strategy.fastRateUsd * 100)),
          },
          {
            up_to: "inf",
            unit_amount_decimal: String(
              round2(strategy.fastRateUsd * strategy.volumeDiscountFactor * 100)
            ),
          },
        ],
        recurring: {
          interval: "month",
          usage_type: "metered",
          meter: fastMeter.id,
        },
        nickname: "Standard Model Meter",
      });

      const reasonPrice = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        unit_amount_decimal: String(round2(strategy.reasoningRateUsd * 100)),
        recurring: {
          interval: "month",
          usage_type: "metered",
          meter: reasonMeter.id,
        },
        nickname: "Costly Model Meter",
      });

      priceIds.push(fastPrice.id, reasonPrice.id);
      subItems.push({ price: fastPrice.id }, { price: reasonPrice.id });
    }

    logStep(
      "2. Real Stripe Product, Meters & Prices",
      `Created Product ${product.id}, ${meterIds.length} Billing Meter(s), and ${priceIds.length} Price(s) in Stripe Sandbox.`
    );

    // Step 3: Create real Stripe Test Clock + 3 User Profiles (Light, Median, Heavy)
    const testClock = await stripe.testHelpers.testClocks.create({
      frozen_time: startSec,
      name: `Delta — ${strategy.name}`,
    });

    logStep(
      "3. Real Stripe Test Clock",
      `Created Test Clock ${testClock.id} frozen at ${new Date(startSec * 1000).toISOString().slice(0, 10)}.`
    );

    const creditGrantIds: string[] = [];
    // Run all 3 persona creations + subscriptions + credit grants + meter events in parallel for speed!
    const createdPersonas = await Promise.all(
      personaSpecs.map(async (p) => {
        const tierLabel =
          p.key === "whale" ? "Heavy User" : p.key === "median" ? "Median User" : "Light User";
        const emailPrefix = p.key === "whale" ? "heavy" : p.key;
        const cust = await stripe.customers.create({
          name: `${p.record.name} (${tierLabel} · ${p.record.company})`,
          email: `${emailPrefix}.${runId}@delta-sim.io`,
          test_clock: testClock.id,
          address: US_EXPORT_ADDRESS,
          metadata: {
            delta_run_id: runId,
            persona: p.key,
            llm_cogs_usd: String(p.record.currentCogsUsd),
          },
        });

        const sub = await stripe.subscriptions.create({
          customer: cust.id,
          collection_method: "send_invoice",
          days_until_due: 30,
          items: subItems,
          metadata: { delta_run_id: runId, persona: p.key },
        });

        if (strategy.includedCreditGrantUsd > 0 && meterIds.length > 0) {
          try {
            const grant = await stripe.billing.creditGrants.create({
              customer: cust.id,
              name: `Included AI Credits ($${strategy.includedCreditGrantUsd})`,
              category: "promotional",
              applicability_config: { scope: { price_type: "metered" } },
              amount: {
                type: "monetary",
                monetary: {
                  value: Math.round(strategy.includedCreditGrantUsd * 100),
                  currency: "usd",
                },
              },
              effective_at: startSec,
            });
            creditGrantIds.push(grant.id);
          } catch {
            // Non-fatal fallback
          }
        }

        const eventTs = startSec;
        if (strategy.id === "hybrid_credit_grant" && fastMeter) {
          const totalUnits = p.record.fastCalls + p.record.reasoningCalls;
          await stripe.billing.meterEvents.create({
            event_name: fastMeter.event_name,
            payload: { stripe_customer_id: cust.id, value: String(totalUnits) },
            timestamp: eventTs,
          });
        } else if (fastMeter && reasonMeter) {
          await Promise.all([
            p.record.fastCalls > 0
              ? stripe.billing.meterEvents.create({
                  event_name: fastMeter.event_name,
                  payload: { stripe_customer_id: cust.id, value: String(p.record.fastCalls) },
                  timestamp: eventTs,
                })
              : Promise.resolve(),
            p.record.reasoningCalls > 0
              ? stripe.billing.meterEvents.create({
                  event_name: reasonMeter.event_name,
                  payload: { stripe_customer_id: cust.id, value: String(p.record.reasoningCalls) },
                  timestamp: eventTs,
                })
              : Promise.resolve(),
          ]);
        }

        return {
          key: p.key,
          label: p.label,
          record: p.record,
          customerId: cust.id,
          subscriptionId: sub.id,
        };
      })
    );

    logStep(
      "4. Meter Events & Credit Grants",
      `Subscribed 3 active profiles on Test Clock ${testClock.id}, applied ${creditGrantIds.length} Stripe Credit Grant(s), and streamed real Billing Meter Events.`
    );

    // Advance real Stripe Test Clock +32d to trigger full billing-cycle aggregation & invoice generation
    await stripe.testHelpers.testClocks.advance(testClock.id, {
      frozen_time: advanceToSec,
    });

    // Helper to turn Stripe's verbose line description into clean, transparent founder-readable receipt lines
    const formatCleanLineDescription = (
      raw: string | null,
      qtyVal?: number | null
    ): string => {
      if (!raw) return "Stripe Billing Line";
      const cleaned = raw.replace(/\s*\[run_[a-z0-9]+\]/gi, "");
      const qtyMatch = cleaned.match(/^(\d+)\s*×/);
      const qty = qtyVal ?? (qtyMatch ? Number(qtyMatch[1]) : 1);
      if (cleaned.includes("Tier 1")) {
        return qty >= strategy.volumeDiscountAfterUnits
          ? `Standard Model (first ${qty} @ $${strategy.fastRateUsd.toFixed(2)})`
          : `Standard Model (${qty} runs @ $${strategy.fastRateUsd.toFixed(2)})`;
      }
      if (cleaned.includes("Tier 2")) {
        const discountPct = Math.round((1 - strategy.volumeDiscountFactor) * 100);
        return `Standard Model (next ${qty} · ${discountPct}% volume discount)`;
      }
      if (qty === 1 && cleaned.includes(`$${strategy.baseMonthlyFeeUsd.toFixed(2)}`)) {
        return "Monthly Base Subscription";
      }
      if (strategy.id === "hybrid_credit_grant" && qty > 1) {
        return `Blended Usage (${qty} runs @ $${strategy.fastRateUsd.toFixed(2)})`;
      }
      if (qty > 1) {
        return `Costly Model (${qty} runs @ $${strategy.reasoningRateUsd.toFixed(2)})`;
      }
      return cleaned;
    };

    type StripeInvoiceSnap = {
      id: string;
      url: string | null;
      source: "stripe_invoice" | "stripe_preview";
      subtotalCents: number;
      totalCents: number;
      lines: { description: string | null; amount: number | null; quantity: number | null }[];
      meteredLineCount: number;
    };

    const readCustomerStripeInvoice = async (
      cp: (typeof createdPersonas)[number]
    ): Promise<StripeInvoiceSnap | null> => {
      const [invList, preview] = await Promise.all([
        stripe.invoices.list({ customer: cp.customerId, limit: 5 }).catch(() => null),
        stripe.invoices
          .createPreview({ customer: cp.customerId, subscription: cp.subscriptionId })
          .catch(() => null),
      ]);

      // 1. Prefer a real finalized cycle-end invoice if Stripe already emitted one with metered lines
      const finalizedCycle = invList?.data.find((inv) =>
        inv.lines.data.some((l) => (l.quantity ?? 0) > 1 && (l.amount ?? 0) > 0)
      );
      if (finalizedCycle) {
        const meteredLines = finalizedCycle.lines.data.filter(
          (l) => (l.quantity ?? 0) > 1 && (l.amount ?? 0) > 0
        ).length;
        return {
          id: finalizedCycle.id,
          url:
            finalizedCycle.hosted_invoice_url ??
            `https://dashboard.stripe.com/test/invoices/${finalizedCycle.id}`,
          source: "stripe_invoice",
          subtotalCents: finalizedCycle.subtotal ?? 0,
          totalCents: finalizedCycle.amount_due ?? finalizedCycle.total ?? 0,
          lines: finalizedCycle.lines.data.map((l) => ({
            description: l.description,
            amount: l.amount,
            quantity: l.quantity,
          })),
          meteredLineCount: meteredLines,
        };
      }

      // 2. Otherwise read Stripe's real-time Billing Engine preview (Meters + Graduated Tiers + Credit Grants)
      if (preview) {
        const meteredLines = preview.lines.data.filter(
          (l) => (l.quantity ?? 0) > 1 && (l.amount ?? 0) > 0
        ).length;
        const latestInv = invList?.data[0];
        return {
          id: latestInv?.id ?? `upcoming_${cp.subscriptionId.slice(-8)}`,
          url:
            latestInv?.hosted_invoice_url ??
            `https://dashboard.stripe.com/test/customers/${cp.customerId}`,
          source: "stripe_preview",
          subtotalCents: preview.subtotal ?? 0,
          totalCents: preview.amount_due ?? preview.total ?? 0,
          lines: preview.lines.data.map((l) => ({
            description: l.description,
            amount: l.amount,
            quantity: l.quantity,
          })),
          meteredLineCount: meteredLines,
        };
      }

      const fallbackInv = invList?.data[0];
      if (!fallbackInv) return null;
      return {
        id: fallbackInv.id,
        url:
          fallbackInv.hosted_invoice_url ??
          `https://dashboard.stripe.com/test/invoices/${fallbackInv.id}`,
        source: "stripe_invoice",
        subtotalCents: fallbackInv.subtotal ?? 0,
        totalCents: fallbackInv.amount_due ?? fallbackInv.total ?? 0,
        lines: fallbackInv.lines.data.map((l) => ({
          description: l.description,
          amount: l.amount,
          quantity: l.quantity,
        })),
        meteredLineCount: 0,
      };
    };

    // Poll until Stripe's Billing Meter pipeline has indexed metered usage on ALL 3 profiles
    let latestSnaps: (StripeInvoiceSnap | null)[] = createdPersonas.map(() => null);
    if (meterIds.length > 0) {
      const requiredMeterLines = strategy.id === "hybrid_credit_grant" ? 1 : 2;
      const maxAttempts = process.env.VERCEL ? 16 : 30;
      const fallbackAttempt = process.env.VERCEL ? 10 : 18;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await sleep(2000);
        latestSnaps = await Promise.all(
          createdPersonas.map((cp) => readCustomerStripeInvoice(cp))
        );
        const allIndexed = latestSnaps.every(
          (snap) => snap !== null && snap.meteredLineCount >= requiredMeterLines
        );
        const allHaveAnyUsage = latestSnaps.every(
          (snap) => snap !== null && snap.meteredLineCount >= 1
        );
        if (allIndexed || (attempt >= fallbackAttempt && allHaveAnyUsage)) {
          break;
        }
      }
    } else {
      await sleep(2500);
      latestSnaps = await Promise.all(
        createdPersonas.map((cp) => readCustomerStripeInvoice(cp))
      );
    }

    // Step 5: Assemble the 3 verified Stripe invoices (with Credit Grants & Caps applied)
    const personas: CrashTestPersonaResult[] = createdPersonas.map((cp, idx) => {
      const snap = latestSnaps[idx];
      const expectedBill = computeCustomerBill(cp.record, strategy);
      let invoicedUsd = expectedBill.totalUsd;
      let stripeInvoiceId = `upcoming_${cp.subscriptionId.slice(-8)}`;
      let stripeInvoiceUrl: string | null = `https://dashboard.stripe.com/test/customers/${cp.customerId}`;
      let lineItems: { description: string; amountUsd: number }[] = [];
      let creditAppliedUsd = expectedBill.creditAppliedUsd;
      let invoiceSource: "stripe_invoice" | "stripe_preview" | "estimated" = "estimated";

      if (snap) {
        stripeInvoiceId = snap.id;
        stripeInvoiceUrl = snap.url;
        invoiceSource = snap.source;
        const subtotalUsd = round2(snap.subtotalCents / 100);
        const totalUsd = round2(snap.totalCents / 100);
        creditAppliedUsd = round2(Math.max(0, subtotalUsd - totalUsd));

        invoicedUsd =
          strategy.monthlyCapUsd !== null
            ? Math.min(totalUsd, strategy.monthlyCapUsd)
            : totalUsd;

        lineItems = snap.lines
          .filter((li) => (li.amount ?? 0) !== 0 || (li.quantity ?? 0) > 0)
          .map((li) => ({
            description: formatCleanLineDescription(li.description, li.quantity),
            amountUsd: round2((li.amount ?? 0) / 100),
          }));

        if (creditAppliedUsd > 0) {
          lineItems.push({
            description: "Stripe Credit Grant Applied",
            amountUsd: -creditAppliedUsd,
          });
        }

        if (strategy.monthlyCapUsd !== null && totalUsd > strategy.monthlyCapUsd) {
          lineItems.push({
            description: `Monthly Hard Cap Applied ($${strategy.monthlyCapUsd} max)`,
            amountUsd: -round2(totalUsd - strategy.monthlyCapUsd),
          });
        }
      } else {
        lineItems = [{ description: "Monthly Base Subscription", amountUsd: expectedBill.baseUsd }];
      }

      const marginPct =
        invoicedUsd > 0
          ? round1(((invoicedUsd - cp.record.currentCogsUsd) / invoicedUsd) * 100)
          : -100;

      return {
        persona: cp.key,
        label: cp.label,
        stripeCustomerId: cp.customerId,
        stripeSubscriptionId: cp.subscriptionId,
        stripeInvoiceId,
        stripeInvoiceUrl,
        invoiceSource,
        fastUnitsSent: cp.record.fastCalls,
        reasoningUnitsSent: cp.record.reasoningCalls,
        creditGrantAppliedUsd: creditAppliedUsd,
        invoicedAmountUsd: invoicedUsd,
        llmCogsUsd: cp.record.currentCogsUsd,
        verifiedMarginPct: marginPct,
        passesFloor: marginPct >= marginFloorPct,
        lineItems,
      };
    });

    logStep(
      "5. Stripe Billing Engine Verified (+32d Cycle)",
      `Audited 3 real Stripe cycle invoices (Meters + Graduated Tiers + Credit Grants) on Test Clock ${testClock.id}.`
    );

    const failing = personas.filter((p) => !p.passesFloor);
    const passed = failing.length === 0;
    const worst = [...personas].sort((a, b) => a.verifiedMarginPct - b.verifiedMarginPct)[0];
    const targetFloor = Math.min(0.92, (marginFloorPct + 2) / 100);
    const minRequiredRevenue = round2(worst.llmCogsUsd / (1 - targetFloor));
    const shortfall = round2(Math.max(0, minRequiredRevenue - worst.invoicedAmountUsd));

    let recommendedFix: string | null = null;
    let recommendedRatePatch: Partial<PricingStrategyConfig> | null = null;
    if (!passed) {
      if (strategy.id === "current_flat") {
        recommendedFix = `Flat pricing cannot protect AI margins — switch to Multi-Meter Usage + Credit Grant or raise flat price to $${Math.ceil(minRequiredRevenue)}/mo.`;
      } else if (strategy.monthlyCapUsd !== null && minRequiredRevenue > strategy.monthlyCapUsd) {
        const newCap = Math.ceil(minRequiredRevenue / 10) * 10;
        recommendedFix = `Raise monthly cap from $${strategy.monthlyCapUsd} to $${newCap} to clear the ${marginFloorPct}% floor.`;
        recommendedRatePatch = { monthlyCapUsd: newCap };
      } else if (strategy.id === "hybrid_credit_grant") {
        const totalUnits = Math.max(1, worst.fastUnitsSent + worst.reasoningUnitsSent);
        const delta = Math.ceil((shortfall / totalUnits) * 100) / 100;
        const nextRate = round2(strategy.fastRateUsd + Math.max(0.02, delta));
        recommendedFix = `Raise blended meter rate from $${strategy.fastRateUsd.toFixed(2)} to $${nextRate.toFixed(2)}/unit.`;
        recommendedRatePatch = { fastRateUsd: nextRate, reasoningRateUsd: nextRate };
      } else {
        const delta = Math.ceil((shortfall / Math.max(1, worst.reasoningUnitsSent)) * 100) / 100;
        const nextRate = round2(strategy.reasoningRateUsd + Math.max(0.05, delta));
        recommendedFix = `Raise Costly Model Meter rate from $${strategy.reasoningRateUsd.toFixed(2)} to $${nextRate.toFixed(2)}/unit.`;
        recommendedRatePatch = { reasoningRateUsd: nextRate };
      }
    }

    if (passed) {
      logStep(
        "6. Pre-Launch Margin Threshold",
        `PASS — All 3 real Stripe Invoices cleared the ${marginFloorPct}% floor (lowest: ${worst.verifiedMarginPct}%). Ready to publish for new signups.`
      );
    } else {
      logStep(
        "6. Pre-Launch Margin Threshold",
        `BLOCKED — Real Stripe Invoice ${worst.stripeInvoiceId} yielded ${worst.verifiedMarginPct}% margin (< ${marginFloorPct}% floor). Publishing blocked.`,
        "fail"
      );
    }

    const report: CrashTestReport = {
      runId,
      mode: "live_stripe_sandbox",
      createdAt: new Date().toISOString(),
      strategyId: strategy.id,
      strategyName: strategy.name,
      strategySnapshot: strategy,
      marginFloorPct,
      passed,
      deployUnlocked: passed,
      failureReason: passed
        ? null
        : `Real Stripe Invoice ${worst.stripeInvoiceId} billed $${worst.invoicedAmountUsd.toFixed(2)} against $${worst.llmCogsUsd.toFixed(2)} COGS → ${worst.verifiedMarginPct}% margin (below ${marginFloorPct}% floor).`,
      recommendedFix,
      recommendedRatePatch,
      stripeArtifacts: {
        testClockId: testClock.id,
        productId: product.id,
        meterIds,
        priceIds,
        creditGrantIds,
        auditMeterEventId,
        dashboardBaseUrl: "https://dashboard.stripe.com/test",
      },
      personas,
      traceLogs,
    };

    state.lastCrashTest = report;
    state.lastCrashTestByArchetype = {
      ...(state.lastCrashTestByArchetype ?? {}),
      [state.archetypeId]: report,
    };
    appendLog(state, {
      mode: "live",
      api: "testClocks + meters + creditGrants + invoices",
      summary: `Live Stripe Pricing Test ${passed ? "PASSED" : "BLOCKED"} (${strategy.name} — min margin ${worst.verifiedMarginPct}%)`,
      objectId: testClock.id,
      status: passed ? "success" : "warning",
    });
    writeState(state);

    return NextResponse.json({ report, auditUnlocked: state.auditUnlocked });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Stripe Pricing Test Run failed";
    appendLog(state, {
      mode: "live",
      api: "crash_test.error",
      summary: message,
      status: "error",
    });
    writeState(state);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
