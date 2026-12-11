import Stripe from "stripe";
import { PersistedState, appendLog, writeState } from "./store";

let stripeSingleton: Stripe | null = null;

export function isStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  return (
    (key.startsWith("sk_test_") || key.startsWith("sk_live_")) &&
    !key.includes("your_key_here")
  );
}

export function getStripe(): Stripe | null {
  if (!isStripeConfigured()) return null;
  if (!stripeSingleton) {
    stripeSingleton = new Stripe(process.env.STRIPE_SECRET_KEY!);
  }
  return stripeSingleton;
}

export function getAppUrl(req?: Request): string {
  if (req) {
    const forwardedHost = req.headers.get("x-forwarded-host");
    const forwardedProto = req.headers.get("x-forwarded-proto") ?? "https";
    if (forwardedHost) {
      return `${forwardedProto}://${forwardedHost}`.replace(/\/$/, "");
    }
    try {
      const url = new URL(req.url);
      return `${url.protocol}//${url.host}`.replace(/\/$/, "");
    } catch {
      // Fall through to env var
    }
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}

// Valid non-India US export address required by Stripe India for USD export transactions
export const US_EXPORT_ADDRESS: Stripe.AddressParam = {
  line1: "548 Market St",
  city: "San Francisco",
  state: "CA",
  postal_code: "94104",
  country: "US",
};

export async function ensureActiveMeter(
  stripe: Stripe,
  eventName: string,
  displayName: string
): Promise<Stripe.Billing.Meter> {
  const existing = await stripe.billing.meters.list({ status: "active", limit: 100 });
  const match = existing.data.find((m) => m.event_name === eventName);
  if (match) return match;

  return stripe.billing.meters.create({
    display_name: displayName,
    event_name: eventName,
    default_aggregation: { formula: "sum" },
    customer_mapping: {
      event_payload_key: "stripe_customer_id",
      type: "by_id",
    },
    value_settings: {
      event_payload_key: "value",
    },
  });
}

export async function ensureDeltaCustomer(
  stripe: Stripe,
  state: PersistedState
): Promise<string> {
  if (state.marginProofStripeCustomerId) {
    try {
      const c = await stripe.customers.retrieve(state.marginProofStripeCustomerId);
      if (!("deleted" in c) || !c.deleted) {
        return c.id;
      }
    } catch {
      // Recreate below if deleted from sandbox
    }
  }

  const buyerByArchetype = {
    "ai-app-builder": {
      name: "Alex Chen (VibeStack AI Inc.)",
      email: "cfo@vibestack-ai.io",
    },
    "voice-ai": {
      name: "Maya Lin (VoxPulse AI Inc.)",
      email: "cfo@voxpulse-ai.io",
    },
    "support-agent": {
      name: "Jordan Brooks (ResolveOS Inc.)",
      email: "cfo@resolveos.io",
    },
  } as const;
  const buyer = buyerByArchetype[state.archetypeId] ?? buyerByArchetype["ai-app-builder"];

  const created = await stripe.customers.create({
    name: buyer.name,
    email: buyer.email,
    description: "Delta — Startup Account (US Export)",
    address: US_EXPORT_ADDRESS,
    metadata: {
      source: "delta_platform",
      archetype: state.archetypeId,
    },
  });

  state.marginProofStripeCustomerId = created.id;
  appendLog(state, {
    mode: "live",
    api: "customers.create",
    summary: "Created Delta startup billing account in Stripe Sandbox",
    objectId: created.id,
    status: "success",
  });
  writeState(state);
  return created.id;
}

/**
 * Ensures a dedicated Stripe Customer for the monitored End-User account
 * (e.g., Devon Brooks · Northstar Labs), completely separate from the Startup CFO buyer
 * who pays Delta in Step 3.
 */
export async function ensureEndUserStripeCustomer(
  stripe: Stripe,
  state: PersistedState
): Promise<string> {
  const cb = state.circuitBreaker;
  if (cb.stripeCustomerId) {
    try {
      const c = await stripe.customers.retrieve(cb.stripeCustomerId);
      if (!("deleted" in c) || !c.deleted) {
        return c.id;
      }
    } catch {
      // Recreate below if deleted from sandbox
    }
  }

  // Reuse the seeded Stripe customer if already synced in Step 1!
  const seededId = state.seededStripeCustomerIds[`${state.archetypeId}-1`];
  if (seededId) {
    try {
      const c = await stripe.customers.retrieve(seededId);
      if (!("deleted" in c) || !c.deleted) {
        cb.stripeCustomerId = c.id;
        writeState(state);
        return c.id;
      }
    } catch {
      // Fall through to create
    }
  }

  const displayName = `${cb.contactName ?? "Devon Brooks"} (${cb.company})`;
  const created = await stripe.customers.create({
    name: displayName,
    email: cb.email,
    description: `End-User Customer of ${state.archetypeId} — Monitored by Delta Spend Guardrail`,
    address: US_EXPORT_ADDRESS,
    metadata: {
      source: "delta_end_user",
      company: cb.company,
    },
  });

  cb.stripeCustomerId = created.id;
  appendLog(state, {
    mode: "live",
    api: "customers.create",
    summary: `Created end-user Stripe customer ${displayName} for Automatic Spend Guardrail`,
    objectId: created.id,
    status: "success",
  });
  writeState(state);
  return created.id;
}
