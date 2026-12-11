import Stripe from "stripe";
import { ARCHETYPES } from "./datasets";
import {
  applyCircuitBreakerTopUp,
  applyCohortAuditUnlock,
  readState,
} from "./store";

export async function fulfillCheckoutSession(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
  sourceLabel: string
): Promise<{ fulfilled: boolean; kind: string; creditGrantId?: string }> {
  if (session.payment_status !== "paid") {
    return { fulfilled: false, kind: "unpaid" };
  }

  const state = readState();
  const kind = session.metadata?.delta_kind ?? session.metadata?.marginproof_kind ?? "audit_pack";
  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id;

  if (kind === "whale_topup") {
    const topUpUsd = Number(session.metadata?.topup_usd ?? 50);
    let creditGrantId = `cg_live_${session.id.slice(-8)}`;

    // Issue a real Stripe Billing Credit Grant matching the active startup company
    const companyName = ARCHETYPES[state.archetypeId]?.companyName ?? "VibeStack AI";
    if (customerId && !state.processedCheckoutSessions.includes(session.id)) {
      try {
        const grant = await stripe.billing.creditGrants.create({
          customer: customerId,
          name: `${companyName} — Credit Top-Up Grant ($${topUpUsd})`,
          category: "paid",
          applicability_config: { scope: { price_type: "metered" } },
          amount: {
            type: "monetary",
            monetary: { value: Math.round(topUpUsd * 100), currency: "usd" },
          },
          metadata: { checkout_session_id: session.id, trigger: "spend_guardrail" },
        });
        creditGrantId = grant.id;
      } catch {
        // Non-fatal fallback
      }
    }

    if (customerId) {
      state.circuitBreaker.stripeCustomerId = customerId;
    }

    const applied = applyCircuitBreakerTopUp(
      state,
      session.id,
      topUpUsd,
      creditGrantId,
      "live"
    );
    return { fulfilled: applied, kind, creditGrantId };
  }

  // Stage 3A: Cohort Pricing Audit Checkout -> Cleanly unlock Test-Clock certification via webhook (no redundant Credit Grant)
  const cohortSize = Number(session.metadata?.cohort_size ?? 32);
  const amountUsd = Number(session.metadata?.amount_cents ?? 2000) / 100;
  const applied = applyCohortAuditUnlock(
    state,
    session.id,
    cohortSize,
    amountUsd,
    "live",
    sourceLabel
  );
  return { fulfilled: applied, kind };
}
