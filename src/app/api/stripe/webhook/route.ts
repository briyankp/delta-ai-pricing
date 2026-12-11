import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe-client";
import { fulfillCheckoutSession } from "@/lib/fulfill-checkout";
import { appendLog, readState, writeState } from "@/lib/store";

export async function POST(req: Request) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ received: true, mode: "simulated" });
  }

  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event: Stripe.Event;
  try {
    if (webhookSecret && !webhookSecret.includes("your_webhook_secret") && sig) {
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } else {
      event = JSON.parse(rawBody) as Stripe.Event;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid webhook signature";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    await fulfillCheckoutSession(stripe, session, "Stripe Webhook (checkout.session.completed)");
  } else if (event.type === "invoice.paid" || event.type === "billing.alert.triggered") {
    const state = readState();
    appendLog(state, {
      mode: "live",
      api: `webhook: ${event.type}`,
      summary: `Received Stripe webhook event ${event.type}`,
      objectId: event.id,
      status: "success",
    });
    writeState(state);
  }

  return NextResponse.json({ received: true, eventType: event.type });
}
