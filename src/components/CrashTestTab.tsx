"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Lock,
  Play,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
} from "lucide-react";
import { ArchetypeMeta, CrashTestReport, CustomerRecord, PricingStrategyConfig } from "@/lib/models";
import { simulateStrategy } from "@/lib/pricing-engine";

interface Props {
  archetype: ArchetypeMeta;
  strategy: PricingStrategyConfig;
  allStrategies: PricingStrategyConfig[];
  customers: CustomerRecord[];
  onSwitchStrategy: (id: PricingStrategyConfig["id"]) => void;
  marginFloorPct: number;
  auditUnlocked: boolean;
  cohortSize: number;
  cohortAuditFeeUsd: number;
  stripeConfigured: boolean;
  report: CrashTestReport | null;
  running: boolean;
  buyingPack: boolean;
  deploying: boolean;
  deployedPlans: {
    id: string;
    strategyName: string;
    deployedAt: string;
    stripeProductId: string;
    marginFloorPct: number;
  }[];
  onBuyAuditPack: () => Promise<void>;
  onRunCrashTest: (overrideStrategy?: PricingStrategyConfig) => Promise<void>;
  onApplyRecommendedFix: (patch: Partial<PricingStrategyConfig>) => Promise<void>;
  onDeployPlan: () => Promise<{ ok: boolean; message: string }>;
  onGoToCircuitBreaker: () => void;
}

export default function CrashTestTab({
  archetype,
  strategy,
  allStrategies,
  customers,
  onSwitchStrategy,
  marginFloorPct,
  auditUnlocked,
  cohortSize,
  cohortAuditFeeUsd,
  stripeConfigured,
  report,
  running,
  buyingPack,
  deploying,
  deployedPlans,
  onBuyAuditPack,
  onRunCrashTest,
  onApplyRecommendedFix,
  onDeployPlan,
  onGoToCircuitBreaker,
}: Props) {
  const [deployFeedback, setDeployFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [showStripeProof, setShowStripeProof] = useState(false);

  const isReportMatchingCurrent =
    report !== null &&
    report.strategyId === strategy.id &&
    report.marginFloorPct === marginFloorPct &&
    (!report.strategySnapshot ||
      (report.strategySnapshot.baseMonthlyFeeUsd === strategy.baseMonthlyFeeUsd &&
        report.strategySnapshot.includedCreditGrantUsd === strategy.includedCreditGrantUsd &&
        report.strategySnapshot.fastRateUsd === strategy.fastRateUsd &&
        report.strategySnapshot.reasoningRateUsd === strategy.reasoningRateUsd &&
        report.strategySnapshot.monthlyCapUsd === strategy.monthlyCapUsd));

  // Unlocked full-cohort migration & margin impact table for the verified/selected strategy
  const cohortSummary = useMemo(
    () => simulateStrategy(customers, report?.strategySnapshot ?? strategy, marginFloorPct),
    [customers, report?.strategySnapshot, strategy, marginFloorPct]
  );

  const handleDeployClick = async () => {
    setDeployFeedback(null);
    const res = await onDeployPlan();
    setDeployFeedback(res);
  };

  const handleDownloadCohortReport = () => {
    const header =
      "company,tier,country,current_bill_usd,new_plan_bill_usd,ai_cost_usd,current_margin_pct,new_margin_pct,churn_risk,rollout_action";
    const rows = cohortSummary.customers.map((c) => {
      const action =
        c.newRevenueUsd <= c.oldRevenueUsd + 1
          ? "No bill change"
          : "Grandfather - notify before renewal";
      return [
        c.company.replace(/,/g, ""),
        c.segment === "whale" ? "Heavy" : c.segment,
        c.country,
        c.oldRevenueUsd.toFixed(2),
        c.newRevenueUsd.toFixed(2),
        c.cogsUsd.toFixed(2),
        c.oldMarginPct.toFixed(1),
        c.newMarginPct.toFixed(1),
        c.churnRisk,
        action,
      ].join(",");
    });
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `delta-${cohortSummary.customers.length}-account-rollout-report.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const unaffectedCount = cohortSummary.customers.filter(
    (c) => c.newRevenueUsd <= c.oldRevenueUsd + 1
  ).length;

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[13px] font-medium text-[#635BFF]">
            Stripe Test Clocks · Billing Meters · Credit Grants · Real Invoices
          </p>
          <h2 className="mt-1 text-[26px] font-semibold tracking-[-0.025em] text-[#0A2540]">
            Stripe Pricing Test Run
          </h2>
          <p className="mt-1.5 max-w-3xl text-[14.5px] leading-relaxed text-[#596780]">
            Simulate a full 30-day billing cycle inside Stripe on your Light, Median, and Heavy
            user profiles to verify real invoices before publishing for new signups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-[#E6EBF1] bg-white px-3.5 py-2 text-[13px] shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
            <span className="text-[#596780]">Cohort ({cohortSize} accounts): </span>
            <span
              className={`font-semibold ${
                auditUnlocked ? "text-[#0E9F6E]" : "text-[#DC2626]"
              }`}
            >
              {auditUnlocked ? "Unlocked" : "Locked"}
            </span>
            {auditUnlocked && stripeConfigured && (
              <a
                href="https://dashboard.stripe.com/test/payments"
                target="_blank"
                rel="noreferrer"
                className="ml-1 inline-flex items-center gap-1 border-l border-[#E6EBF1] pl-2 text-[12px] font-medium text-[#635BFF] hover:underline"
              >
                Stripe Dashboard <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {!auditUnlocked && (
            <div className="group relative">
              <button
                onClick={onBuyAuditPack}
                disabled={buyingPack}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(99,91,255,0.3)] transition hover:bg-[#5249F5] disabled:opacity-60"
              >
                <CreditCard className="h-4 w-4" />
                {buyingPack
                  ? "Opening Stripe Checkout..."
                  : `Activate Delta (${cohortSize} users · $${cohortAuditFeeUsd.toFixed(0)}/mo)`}
              </button>
              <div className="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-80 rounded-xl bg-[#0A2540] p-3.5 text-[12px] leading-relaxed text-slate-200 opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100">
                <div className="font-semibold text-white">Live Stripe Dashboard Actions:</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  <li>
                    Creates buyer Customer (
                    {archetype.id === "voice-ai"
                      ? "Maya Lin"
                      : archetype.id === "support-agent"
                        ? "Jordan Brooks"
                        : "Alex Chen"}{" "}
                    · {archetype.companyName})
                  </li>
                  <li>Opens live Stripe Checkout (${cohortAuditFeeUsd.toFixed(0)}/mo · card 4242)</li>
                  <li>Webhook unlocks Test Clocks &amp; all {cohortSize} rollout rows</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Strategy Selector + Plain-English Parameter Strip */}
      <div className="rounded-xl border border-[#E6EBF1] bg-white p-5 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="text-[12px] font-medium text-[#596780]">Plan to test</label>
              <select
                value={strategy.id}
                onChange={(e) =>
                  onSwitchStrategy(e.target.value as PricingStrategyConfig["id"])
                }
                className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-1.5 text-[13px] font-medium text-[#0A2540] focus:border-[#635BFF] focus:bg-white focus:outline-none"
              >
                {allStrategies.map((s) => {
                  const shortTag: Record<PricingStrategyConfig["id"], string> = {
                    current_flat: "Fixed fee, no limits",
                    prepaid_credits_topup: "Pay before use",
                    hybrid_credit_grant: "Pay after use · 1 simple rate",
                    dual_meter_model_aware: "Pay after use · fair by cost driver",
                    tiered_usage_cap: "Monthly bill ceiling",
                  };
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name} — {shortTag[s.id] ?? s.badge}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#596780]">
              <span className="rounded-md border border-[#E6EBF1] bg-[#F7F9FC] px-2 py-0.5">
                Base ${strategy.baseMonthlyFeeUsd}/mo
              </span>
              {strategy.includedCreditGrantUsd > 0 && (
                <span className="rounded-md border border-[#E6EBF1] bg-[#F7F9FC] px-2 py-0.5">
                  Credit Grant ${strategy.includedCreditGrantUsd}
                </span>
              )}
              {strategy.id !== "current_flat" && (
                <span className="rounded-md border border-[#E6EBF1] bg-[#F7F9FC] px-2 py-0.5">
                  {strategy.id === "hybrid_credit_grant"
                    ? `Blended Meter $${strategy.fastRateUsd.toFixed(2)}/unit`
                    : `Standard $${strategy.fastRateUsd.toFixed(2)} · Costly $${strategy.reasoningRateUsd.toFixed(2)}`}
                </span>
              )}
              {strategy.monthlyCapUsd !== null && (
                <span className="rounded-md border border-amber-200 bg-[#FFFBEB] px-2 py-0.5 text-[#B45309]">
                  Hard Cap ${strategy.monthlyCapUsd}
                </span>
              )}
              <span className="rounded-md bg-[#F4F3FF] px-2 py-0.5 font-semibold text-[#635BFF]">
                Target Floor &ge; {marginFloorPct}%
              </span>
            </div>
          </div>

          <div className="group relative shrink-0">
            <button
              onClick={() => onRunCrashTest()}
              disabled={running || !auditUnlocked}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0A2540] px-4 py-2.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-[#1A3B5C] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              {running ? (
                <>
                  <Clock className="h-4 w-4 animate-spin" />
                  Running 30-Day Stripe Cycle (~45s)...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Run Stripe Pricing Test
                </>
              )}
            </button>
            <div className="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-80 rounded-xl bg-[#0A2540] p-3.5 text-[12px] leading-relaxed text-slate-200 opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100">
              <div className="font-semibold text-white">Fires 5 Live Stripe Products:</div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                <li>Creates Stripe Product &amp; Graduated Tiered Prices</li>
                <li>Provisions Billing Meters &amp; streams usage Meter Events</li>
                <li>Attaches Light, Median &amp; Heavy profiles + Credit Grants to a Test Clock</li>
                <li>Fast-forwards +32 days &amp; reads real Stripe Invoices</li>
              </ul>
            </div>
          </div>
        </div>

        {!auditUnlocked && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#635BFF]/25 bg-[#F7F8FF] px-4 py-3 text-[13px]">
            <span className="text-[#0A2540]">
              <strong>
                {cohortSize} active customers · ${cohortAuditFeeUsd.toFixed(0)}/mo metered on Stripe
              </strong>{" "}
              ($0.10/user, $20/mo min; $0.04/$0.01 at scale · cancel anytime) — unlocks unlimited
              Stripe Test Runs, all {cohortSize} rollout rows, 1-click publish &amp; 24/7 Spend
              Guardrails.
            </span>
            <button
              onClick={onBuyAuditPack}
              disabled={buyingPack}
              className="shrink-0 font-semibold text-[#635BFF] hover:underline"
            >
              Pay ${cohortAuditFeeUsd.toFixed(0)} on Stripe Checkout →
            </button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {!report && !running && (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-10 text-center">
          <Clock className="mx-auto h-7 w-7 text-[#94A3B8]" />
          <h3 className="mt-3 text-[15px] font-semibold text-[#0A2540]">
            Ready to Verify on Real Stripe Invoices
          </h3>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-[#596780]">
            Click <strong className="text-[#0A2540]">Run Stripe Pricing Test</strong> above to create
            a live Stripe Test Clock, stream 30 days of Light, Median, and Heavy usage, and verify
            every invoice clears your {marginFloorPct}% floor.
          </p>
        </div>
      )}

      {/* Running State — Live Visual Narrator for Stage */}
      {running && (
        <div className="rounded-xl border border-[#635BFF]/25 bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-1 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#635BFF] border-t-transparent" />
              <div>
                <div className="text-[15px] font-semibold text-[#0A2540]">
                  Running Live 30-Day Stripe Billing Cycle (~45s)...
                </div>
                <p className="mt-0.5 text-[13px] text-[#596780]">
                  Executing live inside your Stripe Sandbox — not a spreadsheet calculation:
                </p>
              </div>
            </div>
            {stripeConfigured && (
              <a
                href="https://dashboard.stripe.com/test/billing/subscriptions/simulations"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-1.5 text-[12px] font-medium text-[#635BFF] hover:border-[#635BFF]"
              >
                Watch in Stripe Test Clocks <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "1. Product & Graduated Tiered Prices created in Stripe Catalog",
              "2. Billing Meters & real usage Meter Events streamed",
              "3. Light, Median & Heavy profiles + Credit Grants on Test Clock",
              "4. Advancing +32 days & auditing real Stripe cycle-end Invoices",
            ].map((step) => (
              <div
                key={step}
                className="rounded-lg border border-[#EAEEF4] bg-[#FAFBFD] px-3.5 py-2.5 text-[12.5px] font-medium text-[#425466]"
              >
                {step}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report View */}
      {report && !running && (
        <>
          {!isReportMatchingCurrent && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#92400E]">
              <span>
                Showing previous test (<strong>{report.strategyName}</strong> at{" "}
                {report.marginFloorPct}% floor). Run the test again to verify your updated plan.
              </span>
              <button
                onClick={() => onRunCrashTest()}
                disabled={!auditUnlocked}
                className="font-semibold text-[#B45309] underline disabled:opacity-50"
              >
                Re-run now
              </button>
            </div>
          )}

          {/* Rule 1 Result Banner: Plain English & Actionable */}
          <div
            className={`rounded-xl border p-5 shadow-[0_1px_2px_rgba(10,37,64,0.04)] ${
              report.passed
                ? "border-[#A7F3D0] bg-[#ECFDF5]/60"
                : "border-[#FECACA] bg-[#FEF2F2]/70"
            }`}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    report.passed
                      ? "bg-[#0E9F6E] text-white"
                      : "bg-[#DC2626] text-white"
                  }`}
                >
                  {report.passed ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <ShieldAlert className="h-5 w-5" />
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        report.passed
                          ? "bg-[#0E9F6E]/15 text-[#065F46]"
                          : "bg-[#DC2626]/15 text-[#991B1B]"
                      }`}
                    >
                      {report.passed
                        ? `Passed · Clears ≥ ${report.marginFloorPct}% Pre-Launch Margin Threshold`
                        : `Blocked · Below ${report.marginFloorPct}% Pre-Launch Margin Threshold`}
                    </span>
                    <span className="text-[11px] text-[#596780]">
                      {report.mode === "live_stripe_sandbox" ? "Verified in Live Stripe Sandbox" : "Preview"}
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-[16px] font-semibold text-[#0A2540]">
                    {report.passed
                      ? `${report.strategyName} passed real Stripe invoice verification`
                      : `${report.strategyName} blocked from publishing live`}
                  </h3>

                  {report.passed ? (
                    <p className="mt-1 text-[13px] text-[#065F46]">
                      All 3 user profiles cleared your {report.marginFloorPct}% margin floor on real
                      Stripe invoices. Publish now to activate this plan for{" "}
                      <strong>new signups</strong> (existing {cohortSize} accounts stay
                      grandfathered).
                    </p>
                  ) : (
                    <>
                      {report.failureReason && (
                        <p className="mt-1 text-[13px] text-[#7F1D1D]">{report.failureReason}</p>
                      )}
                      {report.recommendedFix && (
                        <p className="mt-1 text-[13px] text-[#0A2540]">
                          <span className="font-medium">Suggested fix:</span> {report.recommendedFix}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!report.passed && report.recommendedRatePatch && auditUnlocked && (
                  <button
                    onClick={() => onApplyRecommendedFix(report.recommendedRatePatch!)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-[13px] font-medium text-white shadow-xs transition hover:bg-[#5249F5]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Apply Fix &amp; Re-Test
                  </button>
                )}

                {!report.passed && report.strategyId === "current_flat" && (
                  <button
                    onClick={() => onSwitchStrategy("dual_meter_model_aware")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-[13px] font-medium text-white shadow-xs transition hover:bg-[#5249F5]"
                  >
                    Switch to Multi-Meter →
                  </button>
                )}

                <div className="group relative">
                  <button
                    onClick={handleDeployClick}
                    disabled={deploying}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium transition ${
                      report.passed
                        ? "bg-[#0E9F6E] text-white hover:bg-[#059669]"
                        : "border border-[#FCA5A5] bg-white text-[#DC2626] hover:bg-red-50"
                    }`}
                  >
                    {report.passed ? (
                      <>
                        <Unlock className="h-3.5 w-3.5" />
                        {deploying ? "Publishing..." : "Publish for New Signups"}
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        Publishing Blocked (Margin Guard)
                      </>
                    )}
                  </button>
                  <div className="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-80 rounded-xl bg-[#0A2540] p-3.5 text-[12px] leading-relaxed text-slate-200 opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100">
                    {report.passed ? (
                      <>
                        <div className="font-semibold text-white">Live Stripe Publish Action:</div>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                          <li>Activates verified Stripe Product &amp; Prices for new signups</li>
                          <li>Keeps all existing customers grandfathered until renewal</li>
                          <li>Logs verified publish event in Delta Trace</li>
                        </ul>
                      </>
                    ) : (
                      <>
                        <div className="font-semibold text-red-300">Pre-Launch Margin Guard:</div>
                        <p className="mt-1 text-slate-300">
                          Server refuses to publish live (HTTP 403) because a real Stripe invoice
                          fell below your {report.marginFloorPct}% floor. Switch strategy or adjust
                          rates first.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {deployFeedback && (
              <div
                className={`mt-3 border-t pt-3 text-[12px] font-medium ${
                  deployFeedback.ok
                    ? "border-emerald-200 text-[#065F46]"
                    : "border-red-200 text-[#991B1B]"
                }`}
              >
                {deployFeedback.message}
              </div>
            )}

            {deployedPlans.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80 pt-3">
                <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#065F46]">
                  <Rocket className="h-3.5 w-3.5" />
                  Live in Stripe for new signups: <strong>{deployedPlans[0].strategyName}</strong>{" "}
                  <span className="font-mono text-[11px] text-[#596780]">
                    ({deployedPlans[0].stripeProductId})
                  </span>
                  {stripeConfigured && deployedPlans[0].stripeProductId.startsWith("prod_") && (
                    <a
                      href={`https://dashboard.stripe.com/test/products/${deployedPlans[0].stripeProductId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#635BFF] hover:underline"
                    >
                      View in Stripe <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <button
                  onClick={onGoToCircuitBreaker}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#635BFF] hover:underline"
                >
                  Next: Set Up Automatic Spend Guardrail
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* 3 Real Stripe Invoices: Light / Median / Heavy */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[#7A869A]">
                3 Real Stripe Cycle-End Invoices Verified
              </h3>
              <span className="text-[12px] text-[#7A869A]">
                Click &ldquo;View Stripe Invoice&rdquo; on any card to open the real invoice
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {report.personas.map((p) => (
                <div
                  key={p.persona}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)] ${
                    p.passesFloor ? "border-[#E6EBF1]" : "border-[#FCA5A5]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#7A869A]">
                        {p.persona === "whale" ? "Heavy User" : `${p.persona} User`}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
                          p.passesFloor
                            ? "bg-[#ECFDF5] text-[#0E9F6E]"
                            : "bg-[#FEF2F2] text-[#DC2626]"
                        }`}
                      >
                        {p.passesFloor ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {p.verifiedMarginPct.toFixed(1)}% margin
                      </span>
                    </div>

                    <h4 className="mt-2 text-[15px] font-semibold text-[#0A2540]">
                      {p.label.replace(/^.+—\s*/, "").replace(/\)$/, "")}
                    </h4>

                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-[#F7F9FC] p-4">
                      <div>
                        <div className="flex items-center gap-1.5 text-[12px] text-[#7A869A]">
                          <span>
                            {p.invoiceSource === "estimated"
                              ? "Estimated Bill"
                              : p.invoiceSource === "stripe_preview"
                                ? "Stripe Invoice Preview"
                                : "Stripe Invoice"}
                          </span>
                          {p.invoiceSource === "estimated" && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              indexing
                            </span>
                          )}
                        </div>
                        <div className="tabular-nums mt-0.5 text-[22px] font-semibold text-[#0A2540]">
                          ${p.invoicedAmountUsd.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[12px] text-[#7A869A]">AI Token Cost</div>
                        <div className="tabular-nums mt-0.5 text-[22px] font-semibold text-[#596780]">
                          ${p.llmCogsUsd.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-[#F1F5F9] pt-3.5">
                      {p.lineItems.map((li, i) => (
                        <div
                          key={i}
                          className="flex items-start justify-between gap-2 text-[13px] text-[#596780]"
                        >
                          <span className="line-clamp-1">{li.description}</span>
                          <span
                            className={`tabular-nums shrink-0 font-medium ${
                              li.amountUsd < 0 ? "text-[#0E9F6E]" : "text-[#0A2540]"
                            }`}
                          >
                            {li.amountUsd < 0 ? "-" : ""}${Math.abs(li.amountUsd).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-[11px] text-[#7A869A]">
                    <span className="tabular-nums">
                      {p.fastUnitsSent} standard · {p.reasoningUnitsSent} costly
                    </span>
                    {report.mode === "live_stripe_sandbox" && (
                      <a
                        href={
                          p.stripeInvoiceUrl ??
                          `${report.stripeArtifacts.dashboardBaseUrl}/invoices/${p.stripeInvoiceId}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#635BFF] hover:underline"
                      >
                        {p.stripeInvoiceUrl?.includes("/customers/")
                          ? "View in Stripe"
                          : "View Stripe Invoice"}{" "}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* UNLOCKED Full 32-Account Rollout & Margin Report (Payoff from Page 2 Paywall!) */}
          {auditUnlocked && (
            <div className="overflow-hidden rounded-xl border border-[#E6EBF1] bg-white shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EBF1] px-5 py-4">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#0A2540]">
                    Unlocked: Full {cohortSummary.customers.length}-Account Rollout &amp; Margin
                    Report
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[#596780]">
                    <strong className="text-[#0E9F6E]">{unaffectedCount} accounts</strong> pay the
                    same base price (zero friction) ·{" "}
                    <strong className="text-[#0A2540]">
                      {cohortSummary.customers.length - unaffectedCount} accounts
                    </strong>{" "}
                    stay grandfathered until you approve renewal migration.
                  </p>
                </div>
                <button
                  onClick={handleDownloadCohortReport}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0A2540] hover:border-[#635BFF] hover:text-[#635BFF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Rollout CSV
                </button>
              </div>

              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-left text-[14px]">
                  <thead className="sticky top-0 bg-[#FAFBFD] text-[12px] font-medium uppercase text-[#7A869A]">
                    <tr>
                      <th className="px-5 py-2.5">Account</th>
                      <th className="px-3 py-2.5 text-right">Current → New Bill</th>
                      <th className="px-3 py-2.5 text-right">Current → New Margin</th>
                      <th className="px-3 py-2.5 text-right">Churn Risk</th>
                      <th className="px-5 py-2.5 text-right">Rollout Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {cohortSummary.customers.map((c) => {
                      const noChange = c.newRevenueUsd <= c.oldRevenueUsd + 1;
                      return (
                        <tr key={c.customerId} className="hover:bg-[#FAFBFD]">
                          <td className="px-5 py-2.5">
                            <div className="font-medium text-[#0A2540]">{c.company}</div>
                            <div className="text-[11px] capitalize text-[#7A869A]">
                              {c.segment === "whale" ? "Heavy" : c.segment} · {c.country}
                            </div>
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-right">
                            <span className="text-[#7A869A]">${c.oldRevenueUsd.toFixed(0)}</span>
                            <span className="mx-1.5 text-[#CBD5E1]">→</span>
                            <span className="font-medium text-[#0A2540]">
                              ${c.newRevenueUsd.toFixed(2)}
                            </span>
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-right">
                            <span className="text-[#7A869A]">{c.oldMarginPct.toFixed(0)}%</span>
                            <span className="mx-1.5 text-[#CBD5E1]">→</span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[12px] font-semibold ${
                                c.newMarginPct < 0
                                  ? "bg-[#FEF2F2] text-[#DC2626]"
                                  : c.newMarginPct < marginFloorPct
                                  ? "bg-[#FFFBEB] text-[#B45309]"
                                  : "bg-[#ECFDF5] text-[#0E9F6E]"
                              }`}
                            >
                              {c.newMarginPct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                                c.churnRisk === "high"
                                  ? "bg-[#FEF2F2] text-[#DC2626]"
                                  : c.churnRisk === "medium"
                                  ? "bg-[#FFFBEB] text-[#B45309]"
                                  : "bg-slate-100 text-[#596780]"
                              }`}
                            >
                              {c.churnRisk}
                            </span>
                          </td>
                          <td className="px-5 py-2.5 text-right text-[12px]">
                            {noChange ? (
                              <span className="text-[#0E9F6E] font-medium">No bill change</span>
                            ) : (
                              <span className="text-[#596780]">
                                Grandfather · notify on renewal
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Clean Collapsible Stripe Sandbox Proof Drawer (1-click links into Stripe Dashboard!) */}
          <div className="rounded-xl border border-[#E6EBF1] bg-white shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <button
                onClick={() => setShowStripeProof((v) => !v)}
                className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0A2540]"
              >
                <span>Inspect Live Stripe Sandbox Objects &amp; Timeline</span>
                {showStripeProof ? (
                  <ChevronUp className="h-4 w-4 text-[#7A869A]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#7A869A]" />
                )}
              </button>

              <div className="flex flex-wrap items-center gap-3 text-[12px]">
                {report.mode === "live_stripe_sandbox" && (
                  <>
                    <a
                      href={`${report.stripeArtifacts.dashboardBaseUrl}/test-clocks/${report.stripeArtifacts.testClockId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#635BFF] hover:underline"
                    >
                      Open Test Clock <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={`${report.stripeArtifacts.dashboardBaseUrl}/products/${report.stripeArtifacts.productId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#635BFF] hover:underline"
                    >
                      Open Product <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={`${report.stripeArtifacts.dashboardBaseUrl}/meters`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#635BFF] hover:underline"
                    >
                      Open Meters <ExternalLink className="h-3 w-3" />
                    </a>
                  </>
                )}
                <button
                  onClick={onGoToCircuitBreaker}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] px-2.5 py-1 font-medium text-[#0A2540] hover:border-[#635BFF] hover:text-[#635BFF]"
                >
                  Next: Spend Guardrail <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>

            {showStripeProof && (
              <div className="grid grid-cols-1 gap-4 border-t border-[#F1F5F9] p-5 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <h4 className="text-[12px] font-semibold uppercase tracking-wide text-[#7A869A]">
                    Stripe Objects Created
                  </h4>
                  <dl className="mt-3 space-y-2 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#596780]">Test Clock</dt>
                      <dd className="rounded bg-[#F7F9FC] px-2 py-0.5 font-mono text-[11px] text-[#635BFF]">
                        {report.stripeArtifacts.testClockId}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#596780]">Product</dt>
                      <dd className="rounded bg-[#F7F9FC] px-2 py-0.5 font-mono text-[11px] text-[#0A2540]">
                        {report.stripeArtifacts.productId}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#596780]">Billing Meters</dt>
                      <dd className="font-mono text-[11px] text-[#0A2540]">
                        {report.stripeArtifacts.meterIds.length} active
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[#596780]">Credit Grants</dt>
                      <dd className="font-mono text-[11px] text-[#0E9F6E]">
                        {report.stripeArtifacts.creditGrantIds.length} issued
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="lg:col-span-7">
                  <h4 className="text-[12px] font-semibold uppercase tracking-wide text-[#7A869A]">
                    Verification Timeline
                  </h4>
                  <div className="mt-2 divide-y divide-[#F1F5F9]">
                    {report.traceLogs.map((t, idx) => (
                      <div
                        key={idx}
                        className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                      >
                        <div>
                          <div
                            className={`text-[12px] font-semibold ${
                              t.status === "fail"
                                ? "text-[#DC2626]"
                                : t.status === "warn"
                                ? "text-[#B45309]"
                                : "text-[#0A2540]"
                            }`}
                          >
                            {t.step}
                          </div>
                          <p className="mt-0.5 text-[12px] text-[#596780]">{t.detail}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-[#94A3B8]">
                          {t.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
