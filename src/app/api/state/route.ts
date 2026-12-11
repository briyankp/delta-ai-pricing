import { NextResponse } from "next/server";
import { ARCHETYPES, parseCustomUsageCsv } from "@/lib/datasets";
import { ArchetypeId } from "@/lib/models";
import { fulfillCheckoutSession } from "@/lib/fulfill-checkout";
import { getDefaultStrategies } from "@/lib/pricing-engine";
import { getStripe, isStripeConfigured } from "@/lib/stripe-client";
import {
  appendLog,
  calculateCohortAuditFeeUsd,
  defaultCircuitBreakerForArchetype,
  getActiveCohort,
  readState,
  resetState,
  writeState,
} from "@/lib/store";

export const maxDuration = 60;

export async function GET() {
  let state = readState();

  // Auto-sync any pending Stripe Checkout Session (keeps embedded webviews & new-tab checkout 100% seamless)
  if (state.pendingCheckoutSessionId && isStripeConfigured()) {
    const stripe = getStripe();
    if (stripe) {
      try {
        const session = await stripe.checkout.sessions.retrieve(state.pendingCheckoutSessionId);
        if (session.payment_status === "paid") {
          await fulfillCheckoutSession(stripe, session, "Stripe Checkout verified (auto-sync)");
          state = readState();
          state.pendingCheckoutSessionId = null;
          state.pendingCheckoutKind = null;
          writeState(state);
        } else if (session.status === "expired") {
          state.pendingCheckoutSessionId = null;
          state.pendingCheckoutKind = null;
          writeState(state);
        }
      } catch {
        // Non-fatal
      }
    }
  }

  const customers = getActiveCohort(state);
  const strategies = getDefaultStrategies(state.archetypeId, state.marginFloorPct, customers);
  return NextResponse.json({
    stripeConfigured: isStripeConfigured(),
    webhookSecretConfigured: Boolean(
      process.env.STRIPE_WEBHOOK_SECRET &&
        !process.env.STRIPE_WEBHOOK_SECRET.includes("your_webhook_secret")
    ),
    archetype: ARCHETYPES[state.archetypeId],
    allArchetypes: Object.values(ARCHETYPES),
    state,
    customers,
    cohortAuditFeeUsd: calculateCohortAuditFeeUsd(customers.length),
    strategies,
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const action = body.action as string;
  let state = readState();

  if (action === "reset") {
    // Clean up ALL Sandbox test clocks, test customers, active products & active billing meters so Stripe Dashboard starts 100% spotless!
    if (isStripeConfigured()) {
      const stripe = getStripe();
      if (stripe) {
        try {
          const [clocks, custs, prods, meters, grants] = await Promise.all([
            stripe.testHelpers.testClocks.list({ limit: 50 }),
            stripe.customers.list({ limit: 100 }),
            stripe.products.list({ active: true, limit: 100 }),
            stripe.billing.meters.list({ status: "active", limit: 100 }),
            stripe.billing.creditGrants.list({ limit: 100 }),
          ]);
          const activeGrants = grants.data.filter((g) => !g.voided_at && (!g.expires_at || g.expires_at * 1000 > Date.now()));
          for (let i = 0; i < activeGrants.length; i += 8) {
            await Promise.all(
              activeGrants.slice(i, i + 8).map((g) =>
                stripe.billing.creditGrants
                  .voidGrant(g.id)
                  .catch(() => stripe.billing.creditGrants.expire(g.id).catch(() => null))
              )
            );
          }
          for (let i = 0; i < clocks.data.length; i += 8) {
            await Promise.all(
              clocks.data.slice(i, i + 8).map((c) => stripe.testHelpers.testClocks.del(c.id).catch(() => null))
            );
          }
          for (let i = 0; i < custs.data.length; i += 8) {
            await Promise.all(
              custs.data.slice(i, i + 8).map((cust) => stripe.customers.del(cust.id).catch(() => null))
            );
          }
          for (let i = 0; i < prods.data.length; i += 8) {
            await Promise.all(
              prods.data
                .slice(i, i + 8)
                .map((prod) => stripe.products.update(prod.id, { active: false }).catch(() => null))
            );
          }
          for (let i = 0; i < meters.data.length; i += 8) {
            await Promise.all(
              meters.data
                .slice(i, i + 8)
                .map((m) => stripe.billing.meters.deactivate(m.id).catch(() => null))
            );
          }
        } catch {
          // Non-fatal cleanup
        }
      }
    }
    state = resetState();
  } else if (action === "set_archetype") {
    const archetypeId = body.archetypeId as ArchetypeId;
    if (ARCHETYPES[archetypeId]) {
      // Save current company's last run before switching so moving back never loses it!
      state.lastCrashTestByArchetype = state.lastCrashTestByArchetype ?? {};
      if (state.lastCrashTest) {
        state.lastCrashTestByArchetype[state.archetypeId] = state.lastCrashTest;
      }
      state.archetypeId = archetypeId;
      state.customCohort = null;
      state.marginProofStripeCustomerId = null;
      state.marginFloorPct = ARCHETYPES[archetypeId].defaultTargetMarginPct;
      state.circuitBreaker = defaultCircuitBreakerForArchetype(
        archetypeId,
        state.marginFloorPct
      );
      state.lastCrashTest = state.lastCrashTestByArchetype[archetypeId] ?? null;
      writeState(state);
    }
  } else if (action === "set_margin_floor") {
    const raw = Number(body.marginFloorPct);
    const floor = Number.isFinite(raw) ? Math.min(100, Math.max(-25, raw)) : 65;
    state.marginFloorPct = floor;
    state.circuitBreaker.marginFloorPct = floor;
    // Keep lastCrashTest visible on Page 3 so moving back/forth never wipes prior run data (only Reset wipes it).
    // Note: /api/stripe/deploy still strictly enforces report.marginFloorPct === state.marginFloorPct.
    writeState(state);
  } else if (action === "upload_csv") {
    const csvText = String(body.csvText ?? "");
    const parsed = parseCustomUsageCsv(csvText, state.archetypeId);
    if (parsed.length === 0) {
      return NextResponse.json(
        { error: "Could not parse any rows. Include headers like company,revenue,fast_calls,reasoning_calls" },
        { status: 400 }
      );
    }
    state.customCohort = parsed;
    appendLog(state, {
      mode: isStripeConfigured() ? "live" : "simulated",
      api: "telemetry.csv_import",
      summary: `Imported ${parsed.length} customer LLM usage logs & joined with revenue`,
      status: "success",
    });
    writeState(state);
  } else if (action === "clear_csv") {
    state.customCohort = null;
    writeState(state);
  }

  const customers = getActiveCohort(state);
  const strategies = getDefaultStrategies(state.archetypeId, state.marginFloorPct, customers);
  return NextResponse.json({
    stripeConfigured: isStripeConfigured(),
    archetype: ARCHETYPES[state.archetypeId],
    state,
    customers,
    cohortAuditFeeUsd: calculateCohortAuditFeeUsd(customers.length),
    strategies,
  });
}
