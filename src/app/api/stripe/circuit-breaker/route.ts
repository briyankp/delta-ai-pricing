import { NextResponse } from "next/server";
import { ARCHETYPES, round1, round2 } from "@/lib/datasets";
import { GuardrailScenarioId } from "@/lib/models";
import {
  ensureEndUserStripeCustomer,
  getAppUrl,
  getStripe,
  isStripeConfigured,
} from "@/lib/stripe-client";
import {
  appendLog,
  applyCircuitBreakerTopUp,
  defaultCircuitBreakerForArchetype,
  readState,
  writeState,
} from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json();
  const action = body.action as
    | "normal_call"
    | "whale_spike"
    | "simulate_topup_paid"
    | "set_policy"
    | "set_scenario"
    | "reset";
  const state = readState();
  const cb = state.circuitBreaker;
  const meta = ARCHETYPES[state.archetypeId];
  const stripe = getStripe();
  const live = Boolean(stripe && isStripeConfigured());
  const topUpUsd = cb.topUpAmountUsd ?? 20;

  if (action === "set_scenario") {
    const scenarioId = (body.scenarioId as GuardrailScenarioId) ?? "grandfathered_flat";
    const existingStripeCust = cb.stripeCustomerId ?? null;
    const existingPolicy = cb.guardrailPolicy;
    state.circuitBreaker = defaultCircuitBreakerForArchetype(
      state.archetypeId,
      state.marginFloorPct,
      scenarioId
    );
    state.circuitBreaker.stripeCustomerId = existingStripeCust;
    state.circuitBreaker.guardrailPolicy = existingPolicy;
    writeState(state);
    return NextResponse.json({
      circuitBreaker: state.circuitBreaker,
      mode: live ? "live" : "simulated",
    });
  }

  if (action === "set_policy") {
    const policy = body.policy === "economy_fallback" ? "economy_fallback" : "pause_topup";
    cb.guardrailPolicy = policy;
    if (cb.state === "CIRCUIT_TRIPPED_ECONOMY") {
      cb.activeModel =
        policy === "pause_topup"
          ? `Paused · Awaiting $${topUpUsd} Top-Up`
          : "Economy Fallback · Top-Up Pending";
    }
    writeState(state);
    return NextResponse.json({ circuitBreaker: cb, mode: live ? "live" : "simulated" });
  }

  if (action === "reset") {
    const existingStripeCust = cb.stripeCustomerId ?? null;
    const existingPolicy = cb.guardrailPolicy;
    state.circuitBreaker = defaultCircuitBreakerForArchetype(
      state.archetypeId,
      state.marginFloorPct,
      cb.scenarioId ?? "grandfathered_flat"
    );
    state.circuitBreaker.stripeCustomerId = existingStripeCust;
    state.circuitBreaker.guardrailPolicy = existingPolicy;
    writeState(state);
    return NextResponse.json({
      circuitBreaker: state.circuitBreaker,
      mode: live ? "live" : "simulated",
    });
  }

  if (action === "simulate_topup_paid") {
    const simSession = `cs_sim_topup_${Date.now()}`;
    const grantId = `cg_sim_${Date.now()}`;
    applyCircuitBreakerTopUp(state, simSession, topUpUsd, grantId, "simulated");
    return NextResponse.json({ circuitBreaker: state.circuitBreaker, mode: "simulated" });
  }

  if (action === "normal_call") {
    if (cb.state === "CIRCUIT_TRIPPED_ECONOMY") {
      if (cb.guardrailPolicy === "pause_topup") {
        cb.events = [
          {
            id: `evt-${Date.now()}`,
            time: new Date().toLocaleTimeString(),
            type: "trip" as const,
            message: `Blocked while Top-Up Required ($0 extra AI cost). Waiting for ${cb.company}'s $${topUpUsd} Stripe Checkout payment.`,
          },
          ...cb.events,
        ].slice(0, 20);
      } else {
        cb.economyCallsToday += 5;
        cb.liveCogsUsd = round2(cb.liveCogsUsd + 5 * 0.018);
        cb.events = [
          {
            id: `evt-${Date.now()}`,
            time: new Date().toLocaleTimeString(),
            type: "usage" as const,
            message: `Economy Fallback active (5 standard runs · $0.09 cost) while $${topUpUsd} top-up is pending.`,
          },
          ...cb.events,
        ].slice(0, 20);
      }
    } else {
      cb.reasoningCallsToday += 4;
      cb.liveCogsUsd = round2(cb.liveCogsUsd + 4 * 0.31);
      cb.events = [
        {
          id: `evt-${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          type: "usage" as const,
          message: "Logged normal usage (+$1.24 AI cost).",
        },
        ...cb.events,
      ].slice(0, 20);
    }
  } else if (action === "whale_spike") {
    if (cb.state === "CIRCUIT_TRIPPED_ECONOMY") {
      if (cb.guardrailPolicy === "pause_topup") {
        cb.lastEvent = `Additional spike blocked ($0 extra cost) — access remains paused until $${topUpUsd} Stripe Checkout is paid.`;
        cb.events = [
          {
            id: `evt-${Date.now()}`,
            time: new Date().toLocaleTimeString(),
            type: "trip" as const,
            message: `Guardrail held ($0 extra AI cost): heavy requests paused until $${topUpUsd} Stripe top-up clears.`,
          },
          ...cb.events,
        ].slice(0, 20);
      } else {
        cb.economyCallsToday += 25;
        cb.liveCogsUsd = round2(cb.liveCogsUsd + 25 * 0.018);
        cb.lastEvent = `Spike routed to Economy Fallback ($0.45 cost). $${topUpUsd} top-up still required for full access.`;
        cb.events = [
          {
            id: `evt-${Date.now()}`,
            time: new Date().toLocaleTimeString(),
            type: "trip" as const,
            message: `Economy Fallback absorbed spike ($0.45 cost). Status stays Top-Up Required until $${topUpUsd} clears.`,
          },
          ...cb.events,
        ].slice(0, 20);
      }
    } else {
      const totalRevNow = cb.planRevenueUsd + cb.extraCreditGrantsUsd;
      const targetCogs = round2(totalRevNow * (1 - (cb.marginFloorPct - 10) / 100));
      const spikeCost = round2(Math.max(4.8, targetCogs - cb.liveCogsUsd));
      const spikeLoops = Math.max(15, Math.round(spikeCost / 0.31));
      cb.reasoningCallsToday += spikeLoops;
      cb.liveCogsUsd = round2(cb.liveCogsUsd + spikeCost);
      cb.events = [
        {
          id: `evt-${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          type: "usage" as const,
          message: `Heavy usage spike logged (+$${spikeCost.toFixed(2)} AI cost across ${spikeLoops} costly runs).`,
        },
        ...cb.events,
      ].slice(0, 20);
    }
  }

  const totalRev = cb.planRevenueUsd + cb.extraCreditGrantsUsd;
  cb.currentMarginPct = round1(((totalRev - cb.liveCogsUsd) / totalRev) * 100);

  // DETERMINISTIC RULE 2: if live margin < CFO floor, flip to Top-Up Required & create Stripe Checkout for the end user!
  if (cb.currentMarginPct < cb.marginFloorPct && cb.state !== "CIRCUIT_TRIPPED_ECONOMY") {
    cb.state = "CIRCUIT_TRIPPED_ECONOMY";
    cb.entitlementStatus = "TOP_UP_REQUIRED";
    cb.activeModel =
      cb.guardrailPolicy === "pause_topup"
        ? `Paused · Awaiting $${topUpUsd} Top-Up`
        : "Economy Fallback · Top-Up Pending";
    cb.lastEvent = `Spend Guardrail activated: Live margin hit ${cb.currentMarginPct}% (< ${cb.marginFloorPct}% floor). Set to Top-Up Required & $${topUpUsd} Stripe Checkout created for ${cb.company}.`;

    cb.events = [
      {
        id: `evt-trip-${Date.now()}`,
        time: new Date().toLocaleTimeString(),
        type: "trip" as const,
        message: `Rule 2 triggered: Live margin ${cb.currentMarginPct}% < ${cb.marginFloorPct}% floor → Status set to Top-Up Required.`,
      },
      ...cb.events,
    ].slice(0, 20);

    if (live && stripe) {
      try {
        const endUserCustomerId = await ensureEndUserStripeCustomer(stripe, state);
        const appUrl = getAppUrl(req);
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
                  name: `${meta.companyName} — Credit Top-Up Pack ($${topUpUsd})`,
                  description: `Instant $${topUpUsd} Stripe Credit Grant for ${cb.company} triggered by Delta Automatic Spend Guardrail.`,
                },
              },
              quantity: 1,
            },
          ],
          metadata: { delta_kind: "whale_topup", topup_usd: String(topUpUsd) },
          success_url: `${appUrl}/?tab=circuit-breaker&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${appUrl}/?tab=circuit-breaker&canceled=true`,
        });

        cb.topUpPaymentUrl = session.url;
        cb.topUpSessionId = session.id;
        state.pendingCheckoutSessionId = session.id;
        state.pendingCheckoutKind = "whale_topup";
        cb.events = [
          {
            id: `evt-link-${Date.now()}`,
            time: new Date().toLocaleTimeString(),
            type: "stripe_link" as const,
            message: `Generated live $${topUpUsd} Stripe Checkout for ${cb.contactName ?? "Devon Brooks"} (${cb.company}): ${session.id}`,
          },
          ...cb.events,
        ].slice(0, 20);

        appendLog(state, {
          mode: "live",
          api: "spend_guardrail → checkout.sessions.create",
          summary: `Margin floor breached (${cb.currentMarginPct}%) → Set ${cb.company} to Top-Up Required & created $${topUpUsd} Stripe Checkout`,
          objectId: session.id,
          status: "warning",
        });
      } catch (err) {
        appendLog(state, {
          mode: "live",
          api: "spend_guardrail.checkout_error",
          summary: err instanceof Error ? err.message : "Could not generate top-up checkout",
          status: "error",
        });
      }
    } else {
      cb.topUpPaymentUrl = "#simulate-topup";
      cb.topUpSessionId = `cs_sim_trip_${Date.now()}`;
      cb.events = [
        {
          id: `evt-link-${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          type: "stripe_link" as const,
          message: `Generated $${topUpUsd} Stripe Checkout Top-Up link for ${cb.company} (Preview Mode).`,
        },
        ...cb.events,
      ].slice(0, 20);

      appendLog(state, {
        mode: "simulated",
        api: "spend_guardrail → checkout.sessions.create",
        summary: `Margin floor breached (${cb.currentMarginPct}%) → Set Top-Up Required & generated $${topUpUsd} Top-Up link`,
        objectId: cb.topUpSessionId,
        status: "warning",
      });
    }
  }

  writeState(state);
  return NextResponse.json({ circuitBreaker: cb, mode: live ? "live" : "simulated" });
}
