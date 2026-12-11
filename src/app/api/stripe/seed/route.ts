import { NextResponse } from "next/server";
import { ARCHETYPES } from "@/lib/datasets";
import { getStripe, isStripeConfigured, US_EXPORT_ADDRESS } from "@/lib/stripe-client";
import { appendLog, getActiveCohort, readState, writeState } from "@/lib/store";

export const maxDuration = 60;

export async function POST() {
  const state = readState();
  const cohort = getActiveCohort(state);
  const meta = ARCHETYPES[state.archetypeId];
  // Only create accounts not already synced so clicking Seed twice never duplicates customers!
  const toSeed = cohort.filter((c) => !state.seededStripeCustomerIds[c.id]);

  const stripe = getStripe();

  if (!stripe || !isStripeConfigured()) {
    for (const c of toSeed) {
      state.seededStripeCustomerIds[c.id] = `cus_sim_${c.id.replace(/[^a-z0-9]/gi, "")}`;
    }
    appendLog(state, {
      mode: "simulated",
      api: `customers.create + subscriptions.create (×${cohort.length})`,
      summary: `Synced all ${cohort.length} ${meta.companyName} accounts (Preview Mode)`,
      objectId: "prod_sim_baseline",
      status: "success",
    });
    writeState(state);
    return NextResponse.json({
      mode: "simulated",
      seededCount: cohort.length,
      newlyCreated: toSeed.length,
      seededIds: state.seededStripeCustomerIds,
    });
  }

  if (toSeed.length === 0) {
    return NextResponse.json({
      mode: "live",
      seededCount: cohort.length,
      newlyCreated: 0,
      seededIds: state.seededStripeCustomerIds,
    });
  }

  try {
    const product = await stripe.products.create({
      name: `${meta.companyName} — ${meta.currentPlanLabel}`,
      description: `Baseline AI plan synced by Delta for ${meta.companyName}`,
      metadata: { delta_seed: "true", archetype: state.archetypeId },
    });

    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: Math.round(meta.currentFlatFeeUsd * 100),
      currency: "usd",
      recurring: { interval: "month" },
    });

    // Sync all accounts in parallel batches of 8 (fast ~6-8s, safe for Stripe rate limits)
    const BATCH_SIZE = 8;
    for (let i = 0; i < toSeed.length; i += BATCH_SIZE) {
      const batch = toSeed.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (c) => {
          const cust = await stripe.customers.create({
            name: `${c.name} (${c.company})`,
            email: c.email,
            address: {
              ...US_EXPORT_ADDRESS,
              country: c.country === "IN" ? "US" : c.country,
            },
            metadata: {
              delta_customer_id: c.id,
              segment: c.segment,
              llm_cogs_usd: String(c.currentCogsUsd),
            },
          });

          await stripe.subscriptions.create({
            customer: cust.id,
            collection_method: "send_invoice",
            days_until_due: 30,
            items: [{ price: price.id }],
            metadata: { delta_baseline: "true" },
          });

          state.seededStripeCustomerIds[c.id] = cust.id;
        })
      );
    }

    appendLog(state, {
      mode: "live",
      api: `products + prices + customers + subscriptions (×${toSeed.length})`,
      summary: `Synced all ${cohort.length} live Stripe Sandbox subscriptions for ${meta.companyName} ($${meta.currentFlatFeeUsd}/mo)`,
      objectId: product.id,
      status: "success",
    });
    writeState(state);

    return NextResponse.json({
      mode: "live",
      seededCount: cohort.length,
      newlyCreated: toSeed.length,
      productId: product.id,
      priceId: price.id,
      seededIds: state.seededStripeCustomerIds,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync Stripe Sandbox";
    appendLog(state, {
      mode: "live",
      api: "seed.error",
      summary: message,
      status: "error",
    });
    writeState(state);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
