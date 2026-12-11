import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe-client";
import { fulfillCheckoutSession } from "@/lib/fulfill-checkout";
import { readState } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const sessionId = String(body?.sessionId ?? "");
  if (!sessionId) {
    return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
  }

  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ mode: "simulated", state: readState() });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const result = await fulfillCheckoutSession(
      stripe,
      session,
      "Stripe Checkout Verified (checkout.session.completed)"
    );
    return NextResponse.json({
      mode: "live",
      paymentStatus: session.payment_status,
      ...result,
      state: readState(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to verify Checkout Session";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
