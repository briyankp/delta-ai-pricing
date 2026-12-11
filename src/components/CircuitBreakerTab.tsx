"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Flame,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import {
  ArchetypeMeta,
  CircuitBreakerAccount,
  GuardrailPolicy,
  GuardrailScenarioId,
} from "@/lib/models";

interface Props {
  archetype: ArchetypeMeta;
  account: CircuitBreakerAccount;
  stripeConfigured: boolean;
  busy: boolean;
  onAction: (
    action: "normal_call" | "whale_spike" | "simulate_topup_paid" | "reset"
  ) => Promise<void>;
  onChangePolicy: (policy: GuardrailPolicy) => Promise<void>;
  onChangeScenario: (scenarioId: GuardrailScenarioId) => Promise<void>;
  onPayTopUpLive: () => Promise<void>;
}

function buildGuardrailScenarios(archetype: ArchetypeMeta): {
  id: GuardrailScenarioId;
  title: string;
  tag: string;
  topUpLabel: string;
  userExperience: string;
  modalTitle: string;
  modalBody: string;
  modalCta: (amt: number) => string;
}[] {
  const baseFee = archetype.currentFlatFeeUsd;
  const stdTopUp = archetype.id === "ai-app-builder" ? 20 : 50;
  const capBase = archetype.id === "voice-ai" ? 149 : archetype.id === "support-agent" ? 199 : 50;
  const capMax = archetype.id === "voice-ai" ? 249 : archetype.id === "support-agent" ? 349 : 100;
  const workNoun =
    archetype.id === "voice-ai"
      ? "voice AI calls"
      : archetype.id === "support-agent"
        ? "AI ticket resolutions"
        : "heavy AI builds";

  return [
    {
      id: "grandfathered_flat",
      title: `Grandfathered Flat ($${baseFee}/mo)`,
      tag: "Existing flat-plan user",
      topUpLabel: `$${stdTopUp} top-up`,
      userExperience: `Existing $${baseFee}/mo flat-plan user spikes AI usage mid-month → guardrail prevents a heavy margin loss and prompts a $${stdTopUp} top-up on Stripe Checkout.`,
      modalTitle: "You've reached this month's included AI usage",
      modalBody: `Add a $${stdTopUp} credit pack to keep running ${workNoun} immediately with zero interruption.`,
      modalCta: (amt) => `Pay $${amt} for Continued Usage`,
    },
    {
      id: "prepaid_topup",
      title: "Prepaid Credits + Top-Up",
      tag: "Pay before use",
      topUpLabel: `$${stdTopUp} credit pack`,
      userExperience: `User finishes their $${baseFee} prepaid credit balance mid-month → usage pauses and Stripe Checkout opens to buy the next $${stdTopUp} credit pack.`,
      modalTitle: "Your prepaid AI credits are depleted",
      modalBody: `Buy your next $${stdTopUp} prepaid credit pack via Stripe Checkout to continue ${workNoun} right where you left off.`,
      modalCta: (amt) => `Buy $${amt} Credit Pack`,
    },
    {
      id: "metered_runaway",
      title: "Metered / Multi-Meter",
      tag: "Runaway loop protection",
      topUpLabel: "$50 security deposit",
      userExperience:
        "Abnormal Day-4 AI spike detected before Day-30 billing → guardrail requires an upfront $50 Credit Grant deposit to prevent Day-30 card-decline losses.",
      modalTitle: "Unusual AI usage spike detected",
      modalBody: `To keep your ${workNoun} running safely before Day-30 billing, add a $50 prepaid credit deposit to your account.`,
      modalCta: (amt) => `Add $${amt} Credit Deposit`,
    },
    {
      id: "hard_cap",
      title: `Hard Cap ($${capBase} / $${capMax} Max)`,
      tag: "Monthly bill ceiling",
      topUpLabel: "$50 cap extension",
      userExperience: `Heavy usage approaches the $${capMax} monthly ceiling → guardrail holds margin until the user explicitly approves a $50 cap extension pack.`,
      modalTitle: "You've reached your monthly spend cap",
      modalBody: `Approve a $50 cap extension pack via Stripe Checkout to continue running ${workNoun} this month.`,
      modalCta: (amt) => `Pay $${amt} to Extend Cap`,
    },
  ];
}

export default function CircuitBreakerTab({
  archetype,
  account,
  stripeConfigured,
  busy,
  onAction,
  onChangePolicy,
  onChangeScenario,
  onPayTopUpLive,
}: Props) {
  const scenarios = buildGuardrailScenarios(archetype);
  const buyerName =
    archetype.id === "voice-ai"
      ? "Maya Lin"
      : archetype.id === "support-agent"
        ? "Jordan Brooks"
        : "Alex Chen";
  const tripped = account.state === "CIRCUIT_TRIPPED_ECONOMY";
  const [showEndUserModal, setShowEndUserModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [lastTopUpAddedUsd, setLastTopUpAddedUsd] = useState<number>(account.topUpAmountUsd ?? 20);
  const prevTrippedRef = useRef(tripped);
  const prevGrantsRef = useRef(account.extraCreditGrantsUsd);

  // Auto-open the End-User Top-Up Modal when guardrail trips,
  // and auto-open the End-User Success Modal the instant payment restores access!
  useEffect(() => {
    if (tripped && !prevTrippedRef.current) {
      setShowSuccessModal(false);
      setShowEndUserModal(true);
    } else if (!tripped && prevTrippedRef.current && account.extraCreditGrantsUsd > prevGrantsRef.current) {
      setLastTopUpAddedUsd(account.extraCreditGrantsUsd - prevGrantsRef.current);
      setShowEndUserModal(false);
      setShowSuccessModal(true);
    } else if (!tripped && prevTrippedRef.current) {
      setShowEndUserModal(false);
    }
    prevTrippedRef.current = tripped;
    prevGrantsRef.current = account.extraCreditGrantsUsd;
  }, [tripped, account.extraCreditGrantsUsd]);

  const totalRevenue = account.planRevenueUsd + account.extraCreditGrantsUsd;
  const topUpUsd = account.topUpAmountUsd ?? 20;
  const activeScenarioId = account.scenarioId ?? "grandfathered_flat";
  const activeScenario =
    scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0];
  const gaugePct = Math.max(0, Math.min(100, account.currentMarginPct));
  const floorMarkerPct = Math.max(0, Math.min(100, account.marginFloorPct));
  const endUserLabel = `${account.contactName ?? "Devon Brooks"} (${account.company})`;

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-medium text-[#635BFF]">
            Live Margin Protection · Rule 2 · End-User Payment Experience
          </p>
          <h2 className="mt-1 text-[26px] font-semibold tracking-[-0.025em] text-[#0A2540]">
            Automatic Spend Guardrail
          </h2>
          <p className="mt-1.5 max-w-4xl text-[14.5px] leading-relaxed text-[#596780]">
            See how your end-user customer experiences mid-month margin protection across every
            pricing model — using only customer ID and AI cost, with zero prompts or API keys.
          </p>
        </div>

        <button
          onClick={() => onAction("reset")}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-medium text-[#0A2540] shadow-[0_1px_2px_rgba(10,37,64,0.04)] hover:bg-[#F8FAFC]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#596780]" />
          Reset Account
        </button>
      </div>

      {/* 4 Real-World Trigger Scenarios (Directly linked to Page 2 Pricing Models!) */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-[#7A869A]">
            Where Automatic Spend Guardrail Kicks In (Pick a Scenario to Simulate)
          </h3>
          <span className="text-[13px] text-[#596780]">
            Same live guardrail protects grandfathered, prepaid, metered &amp; capped accounts
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {scenarios.map((sc) => {
            const selected = sc.id === activeScenarioId;
            return (
              <button
                key={sc.id}
                onClick={() => onChangeScenario(sc.id)}
                disabled={busy}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                  selected
                    ? "border-[#635BFF] bg-[#F7F8FF] ring-2 ring-[#635BFF]/15 shadow-xs"
                    : "border-[#E6EBF1] bg-white hover:border-[#CBD5E1]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[#635BFF]">{sc.tag}</span>
                    <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0A2540] border border-[#E6EBF1]">
                      {sc.topUpLabel}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[14.5px] font-semibold text-[#0A2540]">
                    {sc.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-xl border border-[#E6EBF1] bg-white px-5 py-3.5 text-[13.5px] text-[#425466]">
          <strong className="font-semibold text-[#0A2540]">End-user payment flow: </strong>
          {activeScenario.userExperience}
        </div>
      </div>

      {/* Founder-Controlled Guardrail Action + Payment Mode Selector */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E6EBF1] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(10,37,64,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-[14px] font-semibold text-[#0A2540]">
            When {account.company} drops below your {account.marginFloorPct}% floor, choose what
            happens:
          </div>
          <div className="mt-0.5 text-[13px] text-[#596780]">
            Default uses <strong className="font-medium text-[#0A2540]">User-Approved Stripe Checkout</strong>{" "}
            (SCA/RBI compliant) — startups can also enable opt-in Auto-Reload on saved cards.
          </div>
        </div>
        <div className="inline-flex shrink-0 rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-1">
          <button
            onClick={() => onChangePolicy("pause_topup")}
            disabled={busy}
            className={`rounded-md px-3.5 py-1.5 text-[12.5px] font-medium transition ${
              account.guardrailPolicy === "pause_topup"
                ? "bg-white text-[#0A2540] shadow-xs"
                : "text-[#596780] hover:text-[#0A2540]"
            }`}
          >
            Pause &amp; Prompt ${topUpUsd} Top-Up (Default)
          </button>
          <button
            onClick={() => onChangePolicy("economy_fallback")}
            disabled={busy}
            className={`rounded-md px-3.5 py-1.5 text-[12.5px] font-medium transition ${
              account.guardrailPolicy === "economy_fallback"
                ? "bg-white text-[#0A2540] shadow-xs"
                : "text-[#596780] hover:text-[#0A2540]"
            }`}
          >
            Allow Economy Fallback + Top-Up
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: End-User Monitored Account Card */}
        <div
          className={`rounded-xl border bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)] lg:col-span-7 ${
            tripped ? "border-[#FCA5A5]" : "border-[#E6EBF1]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#635BFF]">
                <UserCheck className="h-3.5 w-3.5" />
                End-User Customer · {activeScenario.title}
              </div>
              <h3 className="mt-1 text-[18px] font-semibold text-[#0A2540]">
                {endUserLabel}
              </h3>
              <div className="text-[12.5px] text-[#7A869A]">
                {account.email} · Separate from Startup CFO buyer ({buyerName} · {archetype.companyName}) in Step 3
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[12.5px] font-semibold ${
                tripped
                  ? "bg-[#FEF2F2] text-[#DC2626]"
                  : "bg-[#ECFDF5] text-[#0E9F6E]"
              }`}
            >
              {tripped ? (
                <>
                  <ShieldAlert className="h-4 w-4" />
                  Top-Up Required
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Active
                </>
              )}
            </span>
          </div>

          {/* Clean Margin Gauge */}
          <div className="mt-6 rounded-xl bg-[#F7F9FC] p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-[13.5px] font-medium text-[#596780]">Live Gross Margin</span>
              <span
                className={`tabular-nums text-[32px] font-semibold tracking-[-0.03em] ${
                  tripped ? "text-[#DC2626]" : "text-[#0E9F6E]"
                }`}
              >
                {account.currentMarginPct.toFixed(1)}%
              </span>
            </div>

            <div className="relative mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  tripped ? "bg-[#DC2626]" : "bg-[#0E9F6E]"
                }`}
                style={{ width: `${gaugePct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#0A2540]"
                style={{ left: `${floorMarkerPct}%` }}
              />
            </div>

            <div className="mt-2 flex justify-between text-[12px] text-[#7A869A]">
              <span>0%</span>
              <span className="font-semibold text-[#0A2540]">
                Margin Floor: {account.marginFloorPct}%
              </span>
              <span>100%</span>
            </div>
          </div>

          {/* 3 Clean Metrics */}
          <div className="mt-5 grid grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#F1F5F9] p-4">
              <div className="text-[12px] text-[#7A869A]">Account Revenue</div>
              <div className="tabular-nums mt-1 text-[20px] font-semibold text-[#0A2540]">
                ${totalRevenue.toFixed(2)}
              </div>
              <div className="mt-0.5 text-[12px] text-[#0E9F6E]">
                +${account.extraCreditGrantsUsd} top-ups
              </div>
            </div>

            <div className="rounded-xl border border-[#F1F5F9] p-4">
              <div className="text-[12px] text-[#7A869A]">Month-to-Date AI Cost</div>
              <div className="tabular-nums mt-1 text-[20px] font-semibold text-[#DC2626]">
                ${account.liveCogsUsd.toFixed(2)}
              </div>
              <div className="mt-0.5 text-[12px] text-[#7A869A]">
                {account.economyCallsToday} standard · {account.reasoningCallsToday} costly
              </div>
            </div>

            <div className="rounded-xl border border-[#F1F5F9] p-4">
              <div className="text-[12px] text-[#7A869A]">Account Access</div>
              <div className="mt-1 flex items-start gap-1.5 text-[13.5px] font-semibold text-[#0A2540]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#635BFF]" />
                <span className="line-clamp-2">{account.activeModel}</span>
              </div>
            </div>
          </div>

          {/* Traffic Buttons */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={() => onAction("normal_call")}
              disabled={busy}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-[13.5px] font-medium text-[#0A2540] transition hover:border-[#635BFF] hover:text-[#635BFF] disabled:opacity-50"
            >
              <Zap className="h-4 w-4 text-[#635BFF]" />
              Log Normal Usage (+$1.24)
            </button>
            <div className="group relative">
              <button
                onClick={() => onAction("whale_spike")}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-xs transition hover:bg-[#B91C1C] disabled:opacity-50"
              >
                <Flame className="h-4 w-4" />
                Trigger Heavy Usage Spike
              </button>
              <div className="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-80 rounded-xl bg-[#0A2540] p-3.5 text-[12px] leading-relaxed text-slate-200 opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100">
                <div className="font-semibold text-white">Live Stripe Guardrail Action:</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  <li>Reads customer_id + ai_cost_usd (zero prompts or API keys)</li>
                  <li>Flips {account.company} to Top-Up Required below {account.marginFloorPct}% floor</li>
                  <li>Creates live ${topUpUsd} Stripe Checkout session &amp; opens user pop-up</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Auto-Generated End-User Stripe Checkout Top-Up */}
          {tripped && (
            <div className="mt-5 rounded-xl border border-[#635BFF]/30 bg-[#F7F8FF] p-4">
              <div className="text-[14px] font-semibold text-[#0A2540]">
                End-User Prompt: Top-Up Required — Instant ${topUpUsd} Stripe Checkout Ready
              </div>
              <p className="mt-1 text-[13px] text-[#596780]">
                Pay as <strong className="text-[#0A2540]">{endUserLabel}</strong> with test card{" "}
                <span className="font-mono">4242</span> to issue a real{" "}
                <strong className="text-[#0A2540]">${topUpUsd} Stripe Credit Grant</strong> on their
                account and restore <strong className="text-[#0E9F6E]">Active</strong> access.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {stripeConfigured ? (
                  <div className="group relative">
                    <button
                      onClick={onPayTopUpLive}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-xs hover:bg-[#5249F5]"
                    >
                      <CreditCard className="h-4 w-4" />
                      Pay ${topUpUsd} Top-Up as {account.company} (Stripe Checkout)
                    </button>
                    <div className="pointer-events-none invisible absolute left-0 top-full z-30 mt-2 w-80 rounded-xl bg-[#0A2540] p-3.5 text-[12px] leading-relaxed text-slate-200 opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100">
                      <div className="font-semibold text-white">Live Stripe Checkout + Webhook:</div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                        <li>Charges end-user {endUserLabel} (${topUpUsd} · card 4242)</li>
                        <li>Webhook creates a real ${topUpUsd} Stripe Credit Grant on their account</li>
                        <li>Auto-restores Active access &amp; shows Verify in Stripe link</li>
                      </ul>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => onAction("simulate_topup_paid")}
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-xs hover:bg-[#5249F5]"
                  >
                    <CreditCard className="h-4 w-4" />
                    Pay ${topUpUsd} Top-Up (Test Card 4242)
                  </button>
                )}
                <button
                  onClick={() => setShowEndUserModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[13px] font-medium text-[#0A2540] hover:border-[#635BFF] hover:text-[#635BFF]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#635BFF]" />
                  Preview User Pop-Up
                </button>
              </div>
            </div>
          )}

          {!tripped && account.extraCreditGrantsUsd > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-[13px] font-medium text-[#065F46]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{account.lastEvent}</span>
              </div>
              {stripeConfigured && (
                <a
                  href={
                    account.stripeCustomerId
                      ? `https://dashboard.stripe.com/test/customers/${account.stripeCustomerId}`
                      : "https://dashboard.stripe.com/test/customers"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#635BFF] hover:underline"
                >
                  View {account.company} Credit Grant in Stripe{" "}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Right: Clean Light Event Feed */}
        <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)] lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#0A2540]">Guardrail Activity</h3>
            <span className="rounded bg-[#F7F9FC] px-2.5 py-0.5 text-[12px] font-medium text-[#596780]">
              Customer ID + Cost Only
            </span>
          </div>

          <div className="mt-4 max-h-[450px] divide-y divide-[#F1F5F9] overflow-auto">
            {account.events.map((ev) => (
              <div key={ev.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      ev.type === "trip"
                        ? "bg-[#FEF2F2] text-[#DC2626]"
                        : ev.type === "webhook_unlock"
                        ? "bg-[#ECFDF5] text-[#0E9F6E]"
                        : ev.type === "stripe_link"
                        ? "bg-[#F4F3FF] text-[#635BFF]"
                        : "bg-slate-100 text-[#596780]"
                    }`}
                  >
                    {ev.type.replace("_", " ")}
                  </span>
                  <span className="font-mono text-[11px] text-[#94A3B8]">{ev.time}</span>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#425466]">{ev.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Interactive End-User In-App Top-Up Dialog (Simulates what the user sees inside the AI app!) */}
      {showEndUserModal && tripped && (
        <div
          onClick={() => setShowEndUserModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2540]/45 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6EBF1] bg-white shadow-2xl"
          >
            {/* Simulated AI App Bar */}
            <div className="flex items-center justify-between border-b border-[#F1F5F9] bg-[#FAFBFD] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#635BFF]" />
                <span className="text-[12px] font-semibold text-[#0A2540]">
                  End-User View · {account.company} inside {archetype.companyName}
                </span>
              </div>
              <button
                onClick={() => setShowEndUserModal(false)}
                className="rounded-md p-1 text-[#7A869A] hover:bg-slate-100 hover:text-[#0A2540]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F3FF] px-3 py-1 text-[12px] font-semibold text-[#635BFF]">
                <Sparkles className="h-3.5 w-3.5" />
                {activeScenario.title}
              </div>

              <h3 className="mt-3 text-[20px] font-semibold tracking-[-0.02em] text-[#0A2540]">
                {activeScenario.modalTitle}
              </h3>

              <p className="mt-2 text-[14px] leading-relaxed text-[#596780]">
                {activeScenario.modalBody}
              </p>

              {/* Compact Account Receipt Pill */}
              <div className="mt-5 flex items-center justify-between rounded-xl border border-[#E6EBF1] bg-[#FAFBFD] px-4 py-3 text-[13px]">
                <div>
                  <div className="font-semibold text-[#0A2540]">{endUserLabel}</div>
                  <div className="text-[12px] text-[#7A869A]">Instant Stripe Credit Grant</div>
                </div>
                <div className="tabular-nums text-[20px] font-semibold text-[#0A2540]">
                  ${topUpUsd}.00
                </div>
              </div>

              {/* Primary Stripe Checkout Action */}
              <div className="mt-5 space-y-2.5">
                {stripeConfigured ? (
                  <button
                    onClick={async () => {
                      setShowEndUserModal(false);
                      await onPayTopUpLive();
                    }}
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#635BFF] px-5 py-3 text-[14.5px] font-semibold text-white shadow-sm transition hover:bg-[#5249F5] disabled:opacity-60"
                  >
                    <CreditCard className="h-4 w-4" />
                    {activeScenario.modalCta(topUpUsd)} →
                  </button>
                ) : (
                  <button
                    onClick={async () => {
                      setShowEndUserModal(false);
                      await onAction("simulate_topup_paid");
                    }}
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#635BFF] px-5 py-3 text-[14.5px] font-semibold text-white shadow-sm transition hover:bg-[#5249F5] disabled:opacity-60"
                  >
                    <CreditCard className="h-4 w-4" />
                    {activeScenario.modalCta(topUpUsd)} (Card 4242) →
                  </button>
                )}

                {account.guardrailPolicy === "economy_fallback" ? (
                  <button
                    onClick={() => setShowEndUserModal(false)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-[13px] font-medium text-[#596780] hover:bg-[#FAFBFD] hover:text-[#0A2540]"
                  >
                    Continue on Standard Model (GPT-5 mini) instead
                  </button>
                ) : (
                  <button
                    onClick={() => setShowEndUserModal(false)}
                    className="w-full rounded-xl px-4 py-2 text-[13px] font-medium text-[#7A869A] hover:text-[#0A2540]"
                  >
                    Not now
                  </button>
                )}
              </div>

              <div className="mt-4 text-center text-[11.5px] text-[#94A3B8]">
                Secured by Stripe Checkout · Credit Grant applies instantly upon payment
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive End-User Top-Up Success Dialog (Auto-opens right after Stripe payment completes!) */}
      {showSuccessModal && !tripped && (
        <div
          onClick={() => setShowSuccessModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2540]/45 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#A7F3D0] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#ECFDF5] bg-[#ECFDF5]/60 px-5 py-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#0E9F6E]" />
                <span className="text-[12px] font-semibold text-[#065F46]">
                  End-User View · {account.company} inside {archetype.companyName}
                </span>
              </div>
              <button
                onClick={() => setShowSuccessModal(false)}
                className="rounded-md p-1 text-[#065F46]/70 hover:bg-emerald-100 hover:text-[#065F46]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0E9F6E]">
                <CheckCircle2 className="h-6 w-6" />
              </div>

              <h3 className="mt-4 text-[21px] font-semibold tracking-[-0.02em] text-[#0A2540]">
                Top-up is successful!
              </h3>

              <p className="mt-2 text-[14px] leading-relaxed text-[#596780]">
                <strong className="text-[#0A2540]">+${lastTopUpAddedUsd.toFixed(2)}</strong> Stripe
                Credit Grant has been added to{" "}
                <strong className="text-[#0A2540]">{endUserLabel}</strong>. Full access is restored
                automatically.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#E6EBF1] bg-[#FAFBFD] p-3.5 text-left text-[13px]">
                <div>
                  <div className="text-[11.5px] text-[#7A869A]">Updated Credits</div>
                  <div className="tabular-nums mt-0.5 text-[17px] font-semibold text-[#0E9F6E]">
                    +${account.extraCreditGrantsUsd.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#7A869A]">Live Account Margin</div>
                  <div className="tabular-nums mt-0.5 text-[17px] font-semibold text-[#0A2540]">
                    {account.currentMarginPct.toFixed(1)}%
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowSuccessModal(false)}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E9F6E] px-5 py-3 text-[14.5px] font-semibold text-white shadow-sm transition hover:bg-[#059669]"
              >
                Click to Continue Where You Left Off →
              </button>

              {stripeConfigured && (
                <a
                  href={
                    account.stripeCustomerId
                      ? `https://dashboard.stripe.com/test/customers/${account.stripeCustomerId}`
                      : "https://dashboard.stripe.com/test/customers"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#635BFF] hover:underline"
                >
                  Verify Credit Grant on {account.company} in Stripe{" "}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
