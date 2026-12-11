import { NextResponse } from "next/server";
import { ARCHETYPES } from "@/lib/datasets";
import {
  ensureEndUserStripeCustomer,
  ensureDeltaCustomer,
  getAppUrl,
  getStripe,
  isStripeConfigured,
} from "@/lib/stripe-client";
import {
  appendLog,
  applyCircuitBreakerTopUp,
  applyCohortAuditUnlock,
  calculateCohortAuditFeeUsd,
  getActiveCohort,
  readState,
  writeState,
} from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json();
  const kind = (body.kind as "audit_pack" | "whale_topup") ?? "audit_pack";
  const state = readState();
  const stripe = getStripe();
  const appUrl = getAppUrl(req);

  const cohortSize = getActiveCohort(state).length;
  // $0.10 per customer audited (minimum $20 covering up to 200 customers)
  const auditPriceUsd = calculateCohortAuditFeeUsd(cohortSize);
  const auditAmountCents = Math.round(auditPriceUsd * 100);

  // Local Preview Mode when Stripe Sandbox keys are not yet in .env.local
  if (!stripe || !isStripeConfigured()) {
    const simSessionId = `cs_sim_${kind}_${Date.now()}`;
    if (kind === "audit_pack") {
      applyCohortAuditUnlock(
        state,
        simSessionId,
        cohortSize,
        auditPriceUsd,
        "simulated",
        `Simulated Stripe Checkout ($${auditPriceUsd.toFixed(0)} Cohort Audit · ${cohortSize} customers · Card 4242)`
      );
      return NextResponse.json({
        mode: "simulated",
        sessionId: simSessionId,
        auditUnlocked: true,
        cohortSize,
        amountUsd: auditPriceUsd,
        url: null,
      });
    } else {
      const topUpUsd = state.circuitBreaker.topUpAmountUsd ?? 20;
      const grantId = `cg_sim_${Date.now()}`;
      applyCircuitBreakerTopUp(state, simSessionId, topUpUsd, grantId, "simulated");
      return NextResponse.json({
        mode: "simulated",
        sessionId: simSessionId,
        creditGrantId: grantId,
        circuitBreaker: state.circuitBreaker,
        url: null,
      });
    }
  }

  try {
    if (kind === "audit_pack") {
      const customerId = await ensureDeltaCustomer(stripe, state);
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer: customerId,
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: auditAmountCents, // $0.10/customer audited ($20 min up to 200 customers)
              product_data: {
                name: `Delta — Usage-Based Plan (${cohortSize} active customers · Month 1)`,
                description:
                  "$0.10/active customer/mo ($20/mo min up to 200 customers; $0.04/$0.01 at scale). Includes unlimited Stripe Pricing Test Runs, full rollout report, 1-click Stripe setup & 24/7 Automatic Spend Guardrails. Cancel anytime.",
              },
            },
            quantity: 1,
          },
        ],
        metadata: {
          delta_kind: "audit_pack",
          cohort_size: String(cohortSize),
          amount_cents: String(auditAmountCents),
        },
        success_url: `${appUrl}/?tab=crash-test&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/?tab=crash-test&canceled=true`,
      });

      state.pendingCheckoutSessionId = session.id;
      state.pendingCheckoutKind = "audit_pack";
      appendLog(state, {
        mode: "live",
        api: "checkout.sessions.create",
        summary: `Created live Stripe Checkout Session ($${auditPriceUsd.toFixed(2)} — Cohort Audit for ${cohortSize} customers)`,
        objectId: session.id,
        status: "success",
      });
      writeState(state);

      return NextResponse.json({
        mode: "live",
        sessionId: session.id,
        url: session.url,
      });
    } else {
      // End-User Automatic Spend Guardrail Credit Top-Up ($20 or $50 based on scenario)
      const endUserCustomerId = await ensureEndUserStripeCustomer(stripe, state);
      const topUpUsd = state.circuitBreaker.topUpAmountUsd ?? 20;
      const companyName = ARCHETYPES[state.archetypeId]?.companyName ?? "VibeStack AI";
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer: endUserCustomerId,
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: Math.round(topUpUsd * 100),
              product_data: {
                name: `${companyName} — Credit Top-Up Pack ($${topUpUsd})`,
                description: `Instant $${topUpUsd} Stripe Credit Grant for ${state.circuitBreaker.company} triggered by Delta Automatic Spend Guardrail.`,
              },
            },
            quantity: 1,
          },
        ],
        metadata: {
          delta_kind: "whale_topup",
          topup_usd: String(topUpUsd),
        },
        success_url: `${appUrl}/?tab=circuit-breaker&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/?tab=circuit-breaker&canceled=true`,
      });

      state.circuitBreaker.topUpPaymentUrl = session.url;
      state.circuitBreaker.topUpSessionId = session.id;
      state.pendingCheckoutSessionId = session.id;
      state.pendingCheckoutKind = "whale_topup";
      appendLog(state, {
        mode: "live",
        api: "checkout.sessions.create",
        summary: `Generated live Stripe Checkout Top-Up Link ($${topUpUsd}) for end-user ${state.circuitBreaker.company}`,
        objectId: session.id,
        status: "success",
      });
      writeState(state);

      return NextResponse.json({
        mode: "live",
        sessionId: session.id,
        url: session.url,
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create Stripe Checkout Session";
    appendLog(state, {
      mode: "live",
      api: "checkout.sessions.create",
      summary: message,
      status: "error",
    });
    writeState(state);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
