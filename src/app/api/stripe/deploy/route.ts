import { NextResponse } from "next/server";
import { appendLog, readState, writeState } from "@/lib/store";

export async function POST() {
  const state = readState();
  const report = state.lastCrashTest;

  // HARD TRUST MECHANISM — DETERMINISTIC BACKEND ENFORCEMENT (cannot be bypassed!)
  if (
    !report ||
    !report.passed ||
    !report.deployUnlocked ||
    report.marginFloorPct !== state.marginFloorPct
  ) {
    appendLog(state, {
      mode: report?.mode === "live_stripe_sandbox" ? "live" : "simulated",
      api: "pre_launch_threshold.blocked",
      summary: "RULE 1 BLOCKED LAUNCH: Plan has not cleared your Pre-Launch Margin Threshold in Stripe Test Run.",
      status: "error",
    });
    writeState(state);
    return NextResponse.json(
      {
        error:
          "Blocked by Rule 1 (Pre-Launch Margin Threshold): Every profile's real Stripe invoice must clear your gross margin floor before publishing live.",
      },
      { status: 403 }
    );
  }

  const deployed = {
    id: `dep_${Date.now().toString(36)}`,
    strategyName: report.strategyName,
    deployedAt: new Date().toISOString(),
    stripeProductId: report.stripeArtifacts.productId,
    stripePriceIds: report.stripeArtifacts.priceIds,
    marginFloorPct: report.marginFloorPct,
  };

  state.deployedPlans = [deployed, ...state.deployedPlans].slice(0, 10);
  appendLog(state, {
    mode: report.mode === "live_stripe_sandbox" ? "live" : "simulated",
    api: "pre_launch_threshold.published",
    summary: `PUBLISHED FOR NEW SIGNUPS: ${report.strategyName} verified ≥ ${report.marginFloorPct}% floor (existing accounts stay grandfathered)`,
    objectId: deployed.stripeProductId,
    status: "success",
  });
  writeState(state);

  return NextResponse.json({ deployed, state });
}
