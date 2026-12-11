"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import {
  ArchetypeMeta,
  CustomerRecord,
  PricingStrategyConfig,
  PricingStrategyId,
  StrategySimulationSummary,
} from "@/lib/models";
import { simulateStrategy } from "@/lib/pricing-engine";

interface Props {
  archetype: ArchetypeMeta;
  customers: CustomerRecord[];
  strategies: PricingStrategyConfig[];
  selectedStrategyId: PricingStrategyId;
  customOverrides: Partial<PricingStrategyConfig>;
  marginFloorPct: number;
  cohortAuditFeeUsd: number;
  onSelectStrategy: (id: PricingStrategyId) => void;
  onChangeOverride: (patch: Partial<PricingStrategyConfig>) => void;
  onResetOverrides: () => void;
  onChangeMarginFloor: (floor: number) => void;
  onLaunchCrashTest: (strategy: PricingStrategyConfig) => void;
}

const STRATEGY_TAGLINES: Record<PricingStrategyId, string> = {
  current_flat: "No credits, no usage limits",
  prepaid_credits_topup: "Pay before use",
  hybrid_credit_grant: "Pay after use (1 simple rate)",
  dual_meter_model_aware: "Pay after use (fair by cost driver)",
  tiered_usage_cap: "Monthly bill ceiling",
};

function formatAnnualUsd(monthlyUsd: number): string {
  const arr = monthlyUsd * 12;
  const abs = Math.abs(arr);
  const sign = arr < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M/yr`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K/yr`;
  return `${sign}$${Math.round(abs)}/yr`;
}

function buildLiveArchitectureLine(s: PricingStrategyConfig): string {
  if (s.id === "current_flat") {
    return `1 Base Subscription ($${s.baseMonthlyFeeUsd}/mo) · No credits, no meters`;
  }
  if (s.id === "prepaid_credits_topup") {
    const pack = s.topUpPackUsd ?? 20;
    return `1 Base Subscription ($${s.baseMonthlyFeeUsd}/mo) + 1 Credit Grant ($${s.includedCreditGrantUsd}) + $${pack} Checkout Top-Ups`;
  }
  if (s.id === "hybrid_credit_grant") {
    return `1 Base Subscription ($${s.baseMonthlyFeeUsd}/mo) + 1 Credit Grant ($${s.includedCreditGrantUsd}) + 1 Blended Meter`;
  }
  if (s.id === "tiered_usage_cap") {
    const cap = s.monthlyCapUsd ?? 100;
    return `1 Base Subscription ($${s.baseMonthlyFeeUsd}/mo) + 1 Credit Grant ($${s.includedCreditGrantUsd}) + $${cap} Hard Cap`;
  }
  return `1 Base Subscription ($${s.baseMonthlyFeeUsd}/mo) + 1 Credit Grant ($${s.includedCreditGrantUsd}) + 2 Separate Meters`;
}

function buildUserFlowCopy(s: PricingStrategyConfig) {
  if (s.id === "current_flat") {
    return {
      day1: `User pays $${s.baseMonthlyFeeUsd} and gets unlimited usage all month.`,
      duringMonth: `No extra charges during the month — even when heavy users burn far more in AI costs.`,
      whenPays: `No extra bill on Day 30. Simple for the user, but heavy accounts lose money.`,
    };
  }
  if (s.id === "prepaid_credits_topup") {
    const pack = s.topUpPackUsd ?? 20;
    return {
      day1: `User pays $${s.baseMonthlyFeeUsd} and gets $${s.includedCreditGrantUsd} in prepaid credits for the month.`,
      duringMonth: `Usage draws down the $${s.includedCreditGrantUsd} balance. Light users stay inside included credits and pay $0 extra.`,
      whenPays: `When credits hit $0, usage pauses and Stripe Checkout opens to buy a $${pack} top-up pack. Zero unpaid risk.`,
    };
  }
  if (s.id === "hybrid_credit_grant") {
    return {
      day1: `User pays $${s.baseMonthlyFeeUsd} and gets $${s.includedCreditGrantUsd} in included credits for the month.`,
      duringMonth: `Usage draws from the $${s.includedCreditGrantUsd} credit first. Extra usage never pauses and is counted on 1 blended meter.`,
      whenPays: `On Day 30, Stripe charges once for extra usage above $${s.includedCreditGrantUsd}. Light users pay $0 extra.`,
    };
  }
  if (s.id === "tiered_usage_cap") {
    const cap = s.monthlyCapUsd ?? 100;
    return {
      day1: `User pays $${s.baseMonthlyFeeUsd} upfront and gets $${s.includedCreditGrantUsd} in prepaid credits.`,
      duringMonth: `Usage above $${s.includedCreditGrantUsd} is metered until the running bill reaches $${cap}, then charges stop.`,
      whenPays: `On Day 30, user never pays more than $${cap} — even if their AI cost exceeds $${cap}.`,
    };
  }
  return {
    day1: `User pays $${s.baseMonthlyFeeUsd} and gets $${s.includedCreditGrantUsd} in included credits for the month.`,
    duringMonth: `Standard and costly tasks draw from credits at separate fair rates. Most light users never pay extra.`,
    whenPays: `On Day 30, Stripe automatically subtracts the $${s.includedCreditGrantUsd} credit and bills only extra usage — zero mid-month interruption.`,
  };
}

function buildRecommendationReason(
  winner: StrategySimulationSummary | undefined,
  singleMeter: StrategySimulationSummary | undefined,
  marginFloorPct: number
): string {
  if (marginFloorPct >= 100 || !winner) {
    return `No plan can hit 100% gross margin while AI token costs are > $0 — lower the floor to 95% or below to see valid plans.`;
  }
  if (
    winner.strategy.id === "dual_meter_model_aware" &&
    singleMeter &&
    singleMeter.highChurnRiskCount > winner.highChurnRiskCount
  ) {
    const diff = singleMeter.highChurnRiskCount - winner.highChurnRiskCount;
    return `Recommended: ${winner.strategy.name} — clears ${marginFloorPct}% floor with ${diff} fewer high-churn account${diff === 1 ? "" : "s"} than Single Meter (keeps standard usage affordable instead of overcharging light users).`;
  }
  if (winner.strategy.id === "prepaid_credits_topup") {
    return `Recommended: ${winner.strategy.name} — clears ${marginFloorPct}% floor with ${winner.highChurnRiskCount} high-churn risk and upfront prepaid cash collection.`;
  }
  if (winner.strategy.id === "hybrid_credit_grant") {
    return `Recommended: ${winner.strategy.name} — clears ${marginFloorPct}% floor with the simplest 1-meter setup and ${winner.highChurnRiskCount} high-churn risk.`;
  }
  return `Recommended: ${winner.strategy.name} — best balance of clearing your ${marginFloorPct}% floor (${winner.highChurnRiskCount} high-churn risk) and retained profit.`;
}

export default function PricingLabTab({
  archetype,
  customers,
  strategies,
  selectedStrategyId,
  customOverrides,
  marginFloorPct,
  cohortAuditFeeUsd,
  onSelectStrategy,
  onChangeOverride,
  onResetOverrides,
  onChangeMarginFloor,
  onLaunchCrashTest,
}: Props) {
  const [openInfoId, setOpenInfoId] = useState<PricingStrategyId | null>(null);

  // Top benchmark cards stay LOCKED to Delta's auto-calibrated recommendations
  const benchmarkSummaries = useMemo(
    () => strategies.map((s) => simulateStrategy(customers, s, marginFloorPct)),
    [strategies, customers, marginFloorPct]
  );

  const baselineSummary =
    benchmarkSummaries.find((s) => s.strategy.id === "current_flat") ?? benchmarkSummaries[0];
  const proposedSummaries = benchmarkSummaries.filter((s) => s.strategy.id !== "current_flat");

  const winnerSummary = proposedSummaries.find((s) => s.strategy.badge === "Recommended");
  const singleMeterSummary = proposedSummaries.find(
    (s) => s.strategy.id === "hybrid_credit_grant"
  );

  // Bottom customizer + live preview card reflect the founder's slider edits
  const baseSelectedStrategy = useMemo(
    () =>
      strategies.find((s) => s.id === selectedStrategyId) ??
      strategies.find((s) => s.badge === "Recommended") ??
      strategies.find((s) => s.id === "dual_meter_model_aware") ??
      strategies[0],
    [strategies, selectedStrategyId]
  );

  const customizedStrategy = useMemo<PricingStrategyConfig>(
    () => ({
      ...baseSelectedStrategy,
      ...customOverrides,
    }),
    [baseSelectedStrategy, customOverrides]
  );

  const customSummary = useMemo(
    () => simulateStrategy(customers, customizedStrategy, marginFloorPct),
    [customers, customizedStrategy, marginFloorPct]
  );

  const hasEdits = Object.keys(customOverrides).length > 0;

  // Pick 3 clear sample rows (1 Heavy, 1 Median, 1 Light) for the free teaser table
  const { sampleRows, lockedRows, lockedCount } = useMemo(() => {
    const all = customSummary.customers;
    const heavy = all.find((c) => c.segment === "whale") ?? all[0];
    const median =
      all.find((c) => c.segment === "median" && c.customerId !== heavy?.customerId) ?? all[1];
    const light =
      [...all]
        .reverse()
        .find(
          (c) =>
            c.segment === "light" &&
            c.customerId !== heavy?.customerId &&
            c.customerId !== median?.customerId
        ) ?? all[all.length - 1];

    const picked = [heavy, median, light].filter(Boolean);
    const pickedIds = new Set(picked.map((p) => p.customerId));
    const remaining = all.filter((c) => !pickedIds.has(c.customerId));

    return {
      sampleRows: picked,
      lockedRows: remaining.slice(0, 3),
      lockedCount: remaining.length,
    };
  }, [customSummary.customers]);

  const auditFeeLabel = `$${cohortAuditFeeUsd.toFixed(0)}`;
  const recommendationReason = buildRecommendationReason(
    winnerSummary,
    singleMeterSummary,
    marginFloorPct
  );

  return (
    <div className="space-y-8">
      {/* Clean Page Header */}
      <div>
        <p className="text-[13px] font-medium text-[#635BFF]">
          {archetype.companyName} · Stripe-Native Pricing Strategies
        </p>
        <h2 className="mt-1 text-[26px] font-semibold tracking-[-0.025em] text-[#0A2540]">
          Pricing Strategies
        </h2>
        <p className="mt-1.5 max-w-4xl text-[14.5px] leading-relaxed text-[#596780]">
          Set your target margin floor and click{" "}
          <strong className="font-medium text-[#0A2540]">(i)</strong> on any plan to see how the
          user pays. Benchmarked on your {customers.length} accounts — Step 3 publishes the new
          plan for <strong className="font-medium text-[#0A2540]">new signups</strong> while
          existing customers stay grandfathered until you approve migration.
        </p>
      </div>

      {/* Target Margin Floor Bar (-25% to 100%) */}
      <div className="rounded-xl border border-[#635BFF]/25 bg-[#F7F8FF] px-6 py-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#635BFF]" />
            <div>
              <div className="text-[15px] font-semibold text-[#0A2540]">
                Target Gross-Margin Floor (&ge; {marginFloorPct}%)
              </div>
              <p className="mt-1 text-[13.5px] text-[#596780]">{recommendationReason}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3.5">
            <span className="tabular-nums text-[12px] font-medium text-[#7A869A]">-25%</span>
            <input
              type="range"
              min={-25}
              max={100}
              step={5}
              value={marginFloorPct}
              onChange={(e) => onChangeMarginFloor(Number(e.target.value))}
              className="w-48 cursor-pointer accent-[#635BFF]"
            />
            <span className="tabular-nums text-[12px] font-medium text-[#7A869A]">100%</span>
            <span
              className={`tabular-nums min-w-[74px] rounded-lg px-3 py-1.5 text-center text-[14px] font-semibold text-white ${
                marginFloorPct >= 100 ? "bg-[#DC2626]" : "bg-[#635BFF]"
              }`}
            >
              &ge; {marginFloorPct}%
            </span>
          </div>
        </div>
      </div>

      {/* Current Baseline Strip (Locked Benchmark) */}
      {baselineSummary && (
        <div
          onClick={() => onSelectStrategy("current_flat")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") onSelectStrategy("current_flat");
          }}
          className={`relative cursor-pointer rounded-xl border p-5 transition-all ${
            selectedStrategyId === "current_flat" && !hasEdits
              ? "border-[#635BFF] bg-white ring-2 ring-[#635BFF]/15 shadow-sm"
              : "border-[#E6EBF1] bg-white hover:border-[#CBD5E1]"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="rounded-md bg-[#FEF2F2] px-2.5 py-0.5 text-[12px] font-medium text-[#DC2626]">
                  Current Plan
                </span>
                <span className="text-[13px] text-[#596780]">
                  {baselineSummary.strategy.stripeArchitecture}
                </span>
              </div>
              <div className="mt-2 text-[17px] font-semibold text-[#0A2540]">
                {baselineSummary.strategy.name}
              </div>
              <div className="mt-1 text-[13px] text-[#596780]">
                Lowest account:{" "}
                <strong className="tabular-nums text-[#DC2626]">
                  {baselineSummary.minCustomerMarginPct.toFixed(0)}%
                </strong>{" "}
                ({baselineSummary.underwaterCount} losing money)
              </div>
            </div>

            <div className="flex items-center gap-8">
              <div>
                <div className="text-[12px] text-[#7A869A]">Blended Margin</div>
                <div className="tabular-nums text-[24px] font-semibold text-[#DC2626]">
                  {baselineSummary.blendedMarginPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[#7A869A]">Current MRR</div>
                <div className="tabular-nums text-[24px] font-semibold text-[#0A2540]">
                  $
                  {baselineSummary.totalRevenueUsd.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                  <span className="text-[13px] font-normal text-[#7A869A]">/mo</span>
                </div>
                <div className="tabular-nums text-[12px] text-[#7A869A]">
                  {formatAnnualUsd(baselineSummary.totalRevenueUsd)}
                </div>
              </div>
              <button
                type="button"
                title="See how the user pays"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenInfoId(openInfoId === "current_flat" ? null : "current_flat");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-1.5 text-[12.5px] font-medium text-[#596780] hover:border-[#635BFF] hover:text-[#635BFF]"
              >
                <Info className="h-3.5 w-3.5" />
                User Flow
              </button>
            </div>
          </div>

          {openInfoId === "current_flat" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-3 rounded-lg border border-[#E6EBF1] bg-[#FAFBFD] p-3.5 text-[12px] text-[#425466]"
            >
              <div className="flex items-center justify-between font-semibold text-[#0A2540]">
                <span>How the user pays</span>
                <button
                  type="button"
                  onClick={() => setOpenInfoId(null)}
                  className="text-[#7A869A] hover:text-[#0A2540]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {(() => {
                const ux = buildUserFlowCopy(baselineSummary.strategy);
                return (
                  <ul className="mt-2 space-y-1">
                    <li>
                      <strong className="text-[#0A2540]">Day 1:</strong> {ux.day1}
                    </li>
                    <li>
                      <strong className="text-[#0A2540]">During the month:</strong>{" "}
                      {ux.duringMonth}
                    </li>
                    <li>
                      <strong className="text-[#0A2540]">When the user pays:</strong> {ux.whenPays}
                    </li>
                  </ul>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* 4 Proposed Stripe-Native Strategy Cards (Locked Benchmarks) */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-[#7A869A]">
            4 Proposed Stripe-Native Strategies
          </h3>
          <span className="text-[13px] text-[#7A869A]">Click any plan to customize below</span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {proposedSummaries.map((sum) => {
            const isSelected = sum.strategy.id === selectedStrategyId && !hasEdits;
            const isRec = sum.strategy.badge === "Recommended";
            const infoOpen = openInfoId === sum.strategy.id;
            const ux = buildUserFlowCopy(sum.strategy);
            const tagline = STRATEGY_TAGLINES[sum.strategy.id];
            const annualLiftUsd = (sum.totalRevenueUsd - baselineSummary.totalRevenueUsd) * 12;

            return (
              <div
                key={sum.strategy.id}
                onClick={() => onSelectStrategy(sum.strategy.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelectStrategy(sum.strategy.id);
                }}
                className={`flex cursor-pointer flex-col justify-between rounded-xl border p-6 text-left transition-all ${
                  isSelected
                    ? "border-[#635BFF] bg-white ring-2 ring-[#635BFF]/15 shadow-sm"
                    : "border-[#E6EBF1] bg-white hover:border-[#CBD5E1]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {isRec ? (
                        <span className="rounded-md bg-[#F4F3FF] px-2.5 py-0.5 text-[12px] font-semibold text-[#635BFF]">
                          Recommended
                        </span>
                      ) : (
                        <span
                          className={`rounded-md px-2.5 py-0.5 text-[12px] font-medium ${
                            sum.passesMarginFloor
                              ? "bg-[#F1F5F9] text-[#425466]"
                              : "bg-[#FEF2F2] text-[#DC2626]"
                          }`}
                        >
                          {sum.passesMarginFloor ? "Passes Floor" : "Below Floor"}
                        </span>
                      )}
                      <span className="text-[13px] text-[#596780]">{tagline}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {sum.passesMarginFloor ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0E9F6E]" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                      )}
                      <button
                        type="button"
                        title="See how the user pays"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenInfoId(infoOpen ? null : sum.strategy.id);
                        }}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[12px] font-medium transition ${
                          infoOpen
                            ? "border-[#635BFF] bg-[#F4F3FF] text-[#635BFF]"
                            : "border-[#E2E8F0] bg-[#FAFBFD] text-[#596780] hover:border-[#635BFF] hover:text-[#635BFF]"
                        }`}
                      >
                        <Info className="h-3.5 w-3.5" />
                        User Flow
                      </button>
                    </div>
                  </div>

                  <h4 className="mt-3 text-[17px] font-semibold text-[#0A2540]">
                    {sum.strategy.name}
                  </h4>

                  <p className="mt-2.5 rounded-lg bg-[#F7F9FC] px-3 py-2 text-[13px] font-medium text-[#425466]">
                    {sum.strategy.stripeArchitecture}
                  </p>

                  {infoOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 rounded-lg border border-[#635BFF]/25 bg-[#F7F8FF] p-4 text-[13px] leading-relaxed text-[#425466]"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#0A2540]">
                        <span>How the user pays</span>
                        <button
                          type="button"
                          onClick={() => setOpenInfoId(null)}
                          className="text-[#7A869A] hover:text-[#0A2540]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <ul className="mt-2 space-y-1.5">
                        <li>
                          <strong className="text-[#0A2540]">Day 1:</strong> {ux.day1}
                        </li>
                        <li>
                          <strong className="text-[#0A2540]">During the month:</strong>{" "}
                          {ux.duringMonth}
                        </li>
                        <li>
                          <strong className="text-[#0A2540]">When the user pays:</strong>{" "}
                          {ux.whenPays}
                        </li>
                      </ul>
                    </div>
                  )}

                  {/* Blended Margin + Est. MRR & Annual Impact */}
                  <div className="mt-5 grid grid-cols-2 gap-5 border-t border-[#F1F5F9] pt-5">
                    <div>
                      <div className="text-[12px] font-medium text-[#7A869A]">Blended Margin</div>
                      <div
                        className={`tabular-nums mt-1 text-[28px] font-semibold tracking-[-0.025em] ${
                          sum.passesMarginFloor ? "text-[#0E9F6E]" : "text-[#DC2626]"
                        }`}
                      >
                        {sum.blendedMarginPct.toFixed(1)}%
                      </div>
                      <div className="mt-0.5 text-[12.5px] text-[#596780]">
                        up from {baselineSummary.blendedMarginPct.toFixed(0)}% today
                      </div>
                    </div>

                    <div>
                      <div className="text-[12px] font-medium text-[#7A869A]">Est. MRR</div>
                      <div className="tabular-nums mt-1 text-[28px] font-semibold tracking-[-0.025em] text-[#0A2540]">
                        $
                        {sum.totalRevenueUsd.toLocaleString(undefined, {
                          maximumFractionDigits: 0,
                        })}
                        <span className="text-[14px] font-normal text-[#7A869A]">/mo</span>
                      </div>
                      <div className="tabular-nums mt-0.5 text-[12.5px] text-[#596780]">
                        <strong className="font-medium text-[#0A2540]">
                          {formatAnnualUsd(sum.totalRevenueUsd)}
                        </strong>{" "}
                        <span
                          className={
                            annualLiftUsd >= 0 ? "text-[#0E9F6E]" : "text-[#DC2626]"
                          }
                        >
                          ({annualLiftUsd >= 0 ? "+" : ""}
                          {formatAnnualUsd(annualLiftUsd / 12).replace("/yr", "")}/yr)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer: Lowest Account + Churn Risk */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-4 text-[13px]">
                  <span className="text-[#596780]">
                    Lowest account:{" "}
                    <strong
                      className={`tabular-nums ${
                        sum.minCustomerMarginPct < marginFloorPct
                          ? "text-[#DC2626]"
                          : "text-[#0E9F6E]"
                      }`}
                    >
                      {sum.minCustomerMarginPct >= 0 ? "+" : ""}
                      {sum.minCustomerMarginPct.toFixed(0)}%
                    </strong>
                  </span>
                  <div className="flex items-center gap-3">
                    <span
                      className={`tabular-nums font-medium ${
                        sum.highChurnRiskCount > 0 ? "text-[#B45309]" : "text-[#0E9F6E]"
                      }`}
                    >
                      {sum.highChurnRiskCount} high churn risk
                    </span>
                    {sum.underwaterCount > 0 && (
                      <span className="tabular-nums font-medium text-[#DC2626]">
                        · {sum.underwaterCount} losing money
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Split: Customize Sliders (Left) + Live Custom Card & 3-Row Teaser Paywall (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Customize Plan Sliders */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)] lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#635BFF]" />
                <h3 className="text-[15px] font-semibold text-[#0A2540]">Customize Plan</h3>
              </div>
              {hasEdits && (
                <button
                  onClick={onResetOverrides}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#596780] hover:text-[#0A2540]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <p className="mt-1 text-[12px] text-[#596780]">
              Starting from{" "}
              <strong className="font-medium text-[#0A2540]">{baseSelectedStrategy.name}</strong>.
              Adjust sliders to preview your custom version on the right.
            </p>

            {/* Transparent Cost-to-Price Formula Box */}
            {customizedStrategy.meters.length > 0 && (
              <div className="mt-4 space-y-2 rounded-lg border border-[#E6EBF1] bg-[#FAFBFD] p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7A869A]">
                  Auto-Priced From Your AI Costs (Floor &ge; {marginFloorPct}%)
                </div>
                {customizedStrategy.meters.map((m, idx) => {
                  const liveRate =
                    idx === 0 ? customizedStrategy.fastRateUsd : customizedStrategy.reasoningRateUsd;
                  return (
                    <div
                      key={m.name}
                      className="flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <span className="font-medium text-[#0A2540]">
                        Meter {idx + 1}: {m.name}
                      </span>
                      <span className="tabular-nums shrink-0 font-mono text-[12px] text-[#596780]">
                        costs ${m.unitCogsUsd.toFixed(2)} → priced at{" "}
                        <strong className="text-[#635BFF]">${liveRate.toFixed(2)}</strong>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Interactive Parameter Sliders */}
            <div className="mt-5 space-y-4">
              <div>
                <div className="flex justify-between text-[13px]">
                  <span className="text-[#596780]">Monthly Base Fee</span>
                  <span className="tabular-nums font-semibold text-[#0A2540]">
                    ${customizedStrategy.baseMonthlyFeeUsd}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(150, archetype.currentFlatFeeUsd * 2)}
                  step={1}
                  value={customizedStrategy.baseMonthlyFeeUsd}
                  onChange={(e) =>
                    onChangeOverride({ baseMonthlyFeeUsd: Number(e.target.value) })
                  }
                  className="mt-1.5 w-full accent-[#635BFF]"
                />
              </div>

              {customizedStrategy.id !== "current_flat" && (
                <>
                  <div>
                    <div className="flex justify-between text-[13px]">
                      <span className="text-[#596780]">Included Stripe Credit Grant</span>
                      <span className="tabular-nums font-semibold text-[#0A2540]">
                        ${customizedStrategy.includedCreditGrantUsd}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(100, archetype.currentFlatFeeUsd * 2)}
                      step={5}
                      value={customizedStrategy.includedCreditGrantUsd}
                      onChange={(e) =>
                        onChangeOverride({ includedCreditGrantUsd: Number(e.target.value) })
                      }
                      className="mt-1.5 w-full accent-[#635BFF]"
                    />
                  </div>

                  {customizedStrategy.id === "prepaid_credits_topup" && (
                    <div>
                      <div className="flex justify-between text-[13px]">
                        <span className="text-[#596780]">Top-Up Pack Size</span>
                        <span className="tabular-nums font-semibold text-[#0A2540]">
                          ${customizedStrategy.topUpPackUsd ?? 20} / pack
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={10}
                        value={customizedStrategy.topUpPackUsd ?? 20}
                        onChange={(e) =>
                          onChangeOverride({ topUpPackUsd: Number(e.target.value) })
                        }
                        className="mt-1.5 w-full accent-[#635BFF]"
                      />
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-[13px]">
                      <span className="text-[#596780]">
                        {customizedStrategy.id === "hybrid_credit_grant"
                          ? "Meter 1: Blended Rate"
                          : "Meter 1: Standard Cost Driver"}
                      </span>
                      <span className="tabular-nums font-semibold text-[#0A2540]">
                        ${customizedStrategy.fastRateUsd.toFixed(2)} /{" "}
                        {customizedStrategy.meters[0]?.unitLabel ?? "unit"}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.02}
                      max={Math.max(1.5, Math.ceil(customizedStrategy.fastRateUsd * 1.5))}
                      step={0.01}
                      value={customizedStrategy.fastRateUsd}
                      onChange={(e) =>
                        onChangeOverride({
                          fastRateUsd: Number(e.target.value),
                          ...(customizedStrategy.id === "hybrid_credit_grant"
                            ? { reasoningRateUsd: Number(e.target.value) }
                            : {}),
                        })
                      }
                      className="mt-1.5 w-full accent-[#635BFF]"
                    />
                  </div>

                  {customizedStrategy.id !== "hybrid_credit_grant" && (
                    <div>
                      <div className="flex justify-between text-[13px]">
                        <span className="text-[#596780]">Meter 2: Heavy Cost Driver</span>
                        <span className="tabular-nums font-semibold text-[#635BFF]">
                          ${customizedStrategy.reasoningRateUsd.toFixed(2)} /{" "}
                          {customizedStrategy.meters[1]?.unitLabel ?? "unit"}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={Math.max(3.5, Math.ceil(customizedStrategy.reasoningRateUsd * 1.5))}
                        step={0.05}
                        value={customizedStrategy.reasoningRateUsd}
                        onChange={(e) =>
                          onChangeOverride({ reasoningRateUsd: Number(e.target.value) })
                        }
                        className="mt-1.5 w-full accent-[#635BFF]"
                      />
                    </div>
                  )}

                  {customizedStrategy.id === "tiered_usage_cap" && (
                    <div>
                      <div className="flex justify-between text-[13px]">
                        <span className="text-[#596780]">Hard Monthly Cap</span>
                        <span className="tabular-nums font-semibold text-[#B45309]">
                          ${customizedStrategy.monthlyCapUsd ?? 100}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={650}
                        step={10}
                        value={customizedStrategy.monthlyCapUsd ?? 100}
                        onChange={(e) =>
                          onChangeOverride({ monthlyCapUsd: Number(e.target.value) })
                        }
                        className="mt-1.5 w-full accent-[#B45309]"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-[#F1F5F9] pt-4">
            <button
              onClick={() => onLaunchCrashTest(customizedStrategy)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#635BFF] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(99,91,255,0.3)] transition hover:bg-[#5249F5]"
            >
              Run Stripe Pricing Test ({auditFeeLabel})
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right: Live Customized Plan Card + 3-Account Teaser Paywall Table */}
        <div className="space-y-4 lg:col-span-7">
          {/* Dynamic Live Preview Card — highlights purple when customized */}
          <div
            className={`rounded-xl border bg-white p-5 transition-all ${
              hasEdits
                ? "border-[#635BFF] ring-2 ring-[#635BFF]/15 shadow-sm"
                : "border-[#E6EBF1] shadow-[0_1px_2px_rgba(10,37,64,0.04)]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    hasEdits
                      ? "bg-[#635BFF] text-white"
                      : "bg-[#F1F5F9] text-[#596780]"
                  }`}
                >
                  {hasEdits ? "Active · Your Customized Plan" : "Selected Plan Preview"}
                </span>
                <span className="text-[14px] font-semibold text-[#0A2540]">
                  {customizedStrategy.name}
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  customSummary.passesMarginFloor
                    ? "bg-[#ECFDF5] text-[#065F46]"
                    : "bg-[#FEF2F2] text-[#991B1B]"
                }`}
              >
                {customSummary.passesMarginFloor ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0E9F6E]" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-[#DC2626]" />
                )}
                {customSummary.passesMarginFloor
                  ? `Clears ${marginFloorPct}% floor`
                  : `Below ${marginFloorPct}% floor`}
              </span>
            </div>

            {/* Live-Updated Stripe Building Blocks */}
            <p className="mt-2.5 rounded-md bg-[#F7F9FC] px-3 py-1.5 text-[12px] font-medium text-[#425466]">
              {buildLiveArchitectureLine(customizedStrategy)}
            </p>

            {/* 3 Live KPI Metrics (with MRR + Annual Benefit) */}
            <div className="mt-4 grid grid-cols-3 gap-4 border-t border-[#F1F5F9] pt-4">
              <div>
                <div className="text-[11px] font-medium text-[#7A869A]">Blended Margin</div>
                <div
                  className={`tabular-nums mt-0.5 text-[22px] font-semibold tracking-[-0.02em] ${
                    customSummary.passesMarginFloor ? "text-[#0E9F6E]" : "text-[#DC2626]"
                  }`}
                >
                  {customSummary.blendedMarginPct.toFixed(1)}%
                </div>
                <div className="text-[11px] text-[#596780]">
                  up from {baselineSummary.blendedMarginPct.toFixed(0)}%
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-[#7A869A]">Est. MRR / Annual</div>
                <div className="tabular-nums mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#0A2540]">
                  $
                  {customSummary.totalRevenueUsd.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                  <span className="text-[12px] font-normal text-[#7A869A]">/mo</span>
                </div>
                <div className="tabular-nums text-[11px] text-[#0E9F6E]">
                  {formatAnnualUsd(customSummary.totalRevenueUsd)} (
                  {customSummary.profitDeltaUsd >= 0 ? "+" : ""}
                  {formatAnnualUsd(customSummary.profitDeltaUsd).replace("/yr", "")}/yr profit)
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-[#7A869A]">Lowest Account</div>
                <div
                  className={`tabular-nums mt-0.5 text-[22px] font-semibold tracking-[-0.02em] ${
                    customSummary.minCustomerMarginPct < marginFloorPct
                      ? "text-[#DC2626]"
                      : "text-[#0E9F6E]"
                  }`}
                >
                  {customSummary.minCustomerMarginPct >= 0 ? "+" : ""}
                  {customSummary.minCustomerMarginPct.toFixed(0)}%
                </div>
                <div className="text-[11px] text-[#596780]">
                  {customSummary.highChurnRiskCount} high churn risk
                </div>
              </div>
            </div>
          </div>

          {/* Per-Customer Impact: 3 Sample Rows Free + Remaining Locked Behind Stripe Test Run */}
          <div className="overflow-hidden rounded-xl border border-[#E6EBF1] bg-white shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EBF1] px-5 py-3.5">
              <div>
                <h3 className="text-[14px] font-semibold text-[#0A2540]">
                  Per-Customer Impact{" "}
                  <span className="font-normal text-[#7A869A]">(3-Account Preview)</span>
                </h3>
              </div>
              <span className="text-[12px] text-[#596780]">
                High Churn Risk:{" "}
                <strong className="tabular-nums text-[#0A2540]">
                  {customSummary.highChurnRiskCount}
                </strong>{" "}
                of {customers.length}
              </span>
            </div>

            <table className="w-full text-left text-[14px]">
              <thead className="bg-[#FAFBFD] text-[12px] font-medium uppercase text-[#7A869A]">
                <tr>
                  <th className="px-5 py-2.5">Account</th>
                  <th className="px-3 py-2.5 text-right">Old → New Bill</th>
                  <th className="px-3 py-2.5 text-right">Old → New Margin</th>
                  <th className="px-5 py-2.5 text-right">Churn Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {sampleRows.map((c) => (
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
                    <td className="px-5 py-2.5 text-right">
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
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Locked Preview Rows + Unlock Paywall CTA */}
            {lockedCount > 0 && (
              <div className="relative border-t border-[#F1F5F9]">
                <div className="pointer-events-none select-none opacity-45 blur-[3px]">
                  <table className="w-full text-left text-[13px]">
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {lockedRows.map((c) => (
                        <tr key={c.customerId}>
                          <td className="px-5 py-2.5">
                            <div className="font-medium text-[#0A2540]">{c.company}</div>
                            <div className="text-[11px] text-[#7A869A]">{c.country}</div>
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-right text-[#0A2540]">
                            ${c.oldRevenueUsd.toFixed(0)} → ${c.newRevenueUsd.toFixed(2)}
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-right text-[#0E9F6E]">
                            {c.newMarginPct.toFixed(1)}%
                          </td>
                          <td className="px-5 py-2.5 text-right text-[#596780]">{c.churnRisk}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="absolute inset-0 flex items-center justify-center bg-white/75 px-4 backdrop-blur-[1px]">
                  <div className="flex flex-col items-center text-center">
                    <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#0A2540]">
                      <Lock className="h-3.5 w-3.5 text-[#635BFF]" />
                      +{lockedCount} more accounts locked
                    </div>
                    <p className="mt-1 max-w-sm text-[12px] text-[#596780]">
                      Activate Delta ({auditFeeLabel}/mo) to verify real Stripe invoices,
                      unlock all {customers.length} accounts, publish for new signups, and guard
                      live margins 24/7.
                    </p>
                    <button
                      onClick={() => onLaunchCrashTest(customizedStrategy)}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-[12px] font-medium text-white shadow-xs transition hover:bg-[#5249F5]"
                    >
                      Run Stripe Pricing Test ({auditFeeLabel})
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
