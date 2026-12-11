"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  FileUp,
  Search,
  Upload,
} from "lucide-react";
import { ArchetypeMeta, CustomerRecord } from "@/lib/models";

interface Props {
  archetype: ArchetypeMeta;
  customers: CustomerRecord[];
  stripeConfigured: boolean;
  onSeedStripe: () => Promise<void>;
  onUploadCsv: (csvText: string) => Promise<void>;
  onClearCsv: () => Promise<void>;
  hasCustomCsv: boolean;
  seeding: boolean;
  onNextStep: () => void;
}

function buildOpenRouterSampleCsv(customers: CustomerRecord[], archetype: ArchetypeMeta): string {
  const header =
    "customer_id,company,email,country,stripe_mrr_usd,model_fast,fast_calls,model_reasoning,reasoning_calls,llm_cost_usd";
  const fastModel =
    archetype.id === "voice-ai" ? "gpt-realtime-mini" : "gpt-5-mini";
  const heavyModel =
    archetype.id === "voice-ai" ? "gpt-realtime" : "gpt-5-pro";

  const rows = customers.map((c) =>
    [
      c.id,
      c.company.replace(/,/g, ""),
      c.email,
      c.country,
      c.currentMonthlyRevenueUsd.toFixed(2),
      fastModel,
      c.fastCalls,
      heavyModel,
      c.reasoningCalls,
      c.currentCogsUsd.toFixed(2),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

export default function MarginXRayTab({
  archetype,
  customers,
  stripeConfigured,
  onSeedStripe,
  onUploadCsv,
  onClearCsv,
  hasCustomCsv,
  seeding,
  onNextStep,
}: Props) {
  const [search, setSearch] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<string>("all");
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [csvDraft, setCsvDraft] = useState("");
  const [csvError, setCsvError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    const totalRev = customers.reduce((s, c) => s + c.currentMonthlyRevenueUsd, 0);
    const totalCogs = customers.reduce((s, c) => s + c.currentCogsUsd, 0);
    const totalProfit = totalRev - totalCogs;
    const blendedMargin = totalRev > 0 ? (totalProfit / totalRev) * 100 : 0;
    const underwater = customers.filter((c) => c.currentMarginPct < 0);
    const profitable = customers.filter((c) => c.currentMarginPct >= 0);
    const underwaterLoss = underwater.reduce((s, c) => s + Math.abs(c.currentProfitUsd), 0);
    const profitableGain = profitable.reduce((s, c) => s + c.currentProfitUsd, 0);
    const seededCount = customers.filter((c) => Boolean(c.stripeCustomerId)).length;
    return {
      totalRev,
      totalCogs,
      totalProfit,
      blendedMargin,
      underwaterCount: underwater.length,
      profitableCount: profitable.length,
      underwaterLoss,
      profitableGain,
      seededCount,
    };
  }, [customers]);

  const sortedByMargin = useMemo(
    () => [...customers].sort((a, b) => a.currentMarginPct - b.currentMarginPct),
    [customers]
  );

  const filtered = useMemo(() => {
    return sortedByMargin.filter((c) => {
      if (segmentFilter !== "all" && c.segment !== segmentFilter) return false;
      if (
        search &&
        !c.company.toLowerCase().includes(search.toLowerCase()) &&
        !c.name.toLowerCase().includes(search.toLowerCase()) &&
        !c.country.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [sortedByMargin, segmentFilter, search]);

  const handleDownloadSampleCsv = () => {
    const csv = buildOpenRouterSampleCsv(customers, archetype);
    setCsvDraft(csv);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `openrouter-usage-${customers.length}-accounts.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvDraft(text);
    setCsvError(null);
    try {
      await onUploadCsv(text);
      setShowCsvPanel(false);
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : "Could not parse CSV file");
    } finally {
      e.target.value = "";
    }
  };

  const handleImport = async () => {
    setCsvError(null);
    const content = csvDraft.trim() || buildOpenRouterSampleCsv(customers, archetype);
    try {
      await onUploadCsv(content);
      setShowCsvPanel(false);
    } catch (e) {
      setCsvError(e instanceof Error ? e.message : "Import failed");
    }
  };

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-medium text-[#635BFF]">
            Current Snapshot · {archetype.companyName} ({archetype.currentPlanLabel} ·{" "}
            {customers.length} accounts)
          </p>
          <h2 className="mt-1 text-[26px] font-semibold tracking-[-0.025em] text-[#0A2540]">
            Per-Customer Margin X-Ray
          </h2>
          <p className="mt-1.5 text-[14.5px] text-[#596780]">
            Factual snapshot of current Stripe subscription revenue vs. LLM usage costs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="group relative">
            <button
              onClick={onSeedStripe}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-[13.5px] font-medium text-[#0A2540] shadow-[0_1px_2px_rgba(10,37,64,0.04)] transition hover:border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5 text-[#635BFF]" />
              {seeding
                ? `Syncing ${customers.length} to Stripe...`
                : stats.seededCount === customers.length && customers.length > 0
                ? `${stats.seededCount}/${customers.length} Synced in Stripe`
                : stats.seededCount > 0
                ? `Sync All Customers (${stats.seededCount}/${customers.length} synced)`
                : stripeConfigured
                ? "Sync All Customers to Stripe"
                : "Sync Demo Customers"}
            </button>

            <div className="pointer-events-none absolute top-full right-0 z-30 mt-2 hidden w-72 rounded-xl border border-[#E6EBF1] bg-[#0A2540] p-3.5 text-left text-[12px] leading-relaxed text-slate-200 shadow-xl group-hover:block">
              <div className="font-semibold text-white">Creates live in Stripe Dashboard:</div>
              <ul className="mt-1.5 space-y-1">
                <li>
                  • <strong className="text-white">1 Product</strong> ({archetype.companyName} —{" "}
                  {archetype.currentPlanLabel}) in Product catalog
                </li>
                <li>
                  • <strong className="text-white">{customers.length} Customers</strong> in
                  Customers
                </li>
                <li>
                  • <strong className="text-white">{customers.length} active Subscriptions</strong>{" "}
                  (${archetype.currentFlatFeeUsd}/mo) in Subscriptions
                </li>
              </ul>
            </div>
          </div>

          <button
            onClick={() => {
              if (!csvDraft) setCsvDraft(buildOpenRouterSampleCsv(customers, archetype));
              setShowCsvPanel((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-[13.5px] font-medium text-[#0A2540] shadow-[0_1px_2px_rgba(10,37,64,0.04)] transition hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
          >
            <Upload className="h-3.5 w-3.5 text-[#596780]" />
            {hasCustomCsv ? "CSV Imported" : "Import CSV"}
          </button>

          <button
            onClick={onNextStep}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(99,91,255,0.3)] transition hover:bg-[#5249F5]"
          >
            Pricing Strategies
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible OpenRouter-Format CSV Importer Drawer */}
      {showCsvPanel && (
        <div className="rounded-xl border border-[#E6EBF1] bg-white p-5 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-semibold text-[#0A2540]">
                Import AI Usage Cost CSV (OpenRouter / Helicone / Langfuse format)
              </h3>
              <p className="text-[12px] text-[#596780]">
                Format:{" "}
                <span className="font-mono">
                  customer_id, company, email, country, stripe_mrr_usd, fast_calls, reasoning_calls,
                  llm_cost_usd
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasCustomCsv && (
                <button
                  onClick={onClearCsv}
                  className="rounded-md border border-[#E2E8F0] px-2.5 py-1.5 text-[12px] font-medium text-[#596780] hover:bg-slate-50"
                >
                  Restore Default
                </button>
              )}
              <button
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#635BFF] hover:bg-[#F7F8FF]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample CSV ({customers.length} accounts)
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-1.5 text-[12px] font-medium text-[#0A2540] hover:border-[#635BFF]"
              >
                <FileUp className="h-3.5 w-3.5 text-[#635BFF]" />
                Upload .CSV File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <textarea
            value={csvDraft}
            onChange={(e) => setCsvDraft(e.target.value)}
            rows={5}
            className="mt-3 w-full rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-3 font-mono text-[11px] text-[#0A2540] focus:border-[#635BFF] focus:bg-white focus:outline-none"
          />
          {csvError && <p className="mt-2 text-[12px] font-medium text-red-600">{csvError}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <button
              onClick={() => setShowCsvPanel(false)}
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#596780] hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              className="rounded-lg bg-[#635BFF] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#5249F5]"
            >
              Apply CSV &amp; Compute Margins
            </button>
          </div>
        </div>
      )}

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
          <div className="text-[13px] font-medium text-[#596780]">Blended Gross Margin</div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className={`tabular-nums text-[32px] font-semibold tracking-[-0.03em] ${
                stats.blendedMargin < 0
                  ? "text-[#DC2626]"
                  : stats.blendedMargin < 50
                    ? "text-[#D97706]"
                    : "text-[#0E9F6E]"
              }`}
            >
              {stats.blendedMargin > 0 ? "+" : ""}
              {stats.blendedMargin.toFixed(1)}%
            </span>
            <span className="text-[13px] text-[#7A869A]">
              {stats.blendedMargin < 0
                ? "loss-making"
                : stats.blendedMargin < 50
                  ? "thin margin"
                  : "healthy"}
            </span>
          </div>
          <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[#EDF2F7]">
            <div
              className={`h-full rounded-full ${
                stats.blendedMargin < 0
                  ? "bg-[#DC2626]"
                  : stats.blendedMargin < 50
                    ? "bg-[#D97706]"
                    : "bg-[#0E9F6E]"
              }`}
              style={{ width: `${Math.max(4, Math.min(100, stats.blendedMargin))}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
          <div className="text-[13px] font-medium text-[#596780]">Monthly Revenue vs. COGS</div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="tabular-nums text-[32px] font-semibold tracking-[-0.03em] text-[#0A2540]">
              ${stats.totalRev.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
            <span className="tabular-nums text-[13px] text-[#596780]">
              ${stats.totalCogs.toLocaleString(undefined, { maximumFractionDigits: 0 })} COGS
            </span>
          </div>
          <div className="mt-2.5 text-[13px] text-[#7A869A]">
            Net profit{" "}
            <span
              className={`tabular-nums font-medium ${
                stats.totalProfit < 0 ? "text-[#DC2626]" : "text-[#0E9F6E]"
              }`}
            >
              {stats.totalProfit < 0 ? "-" : "+"}$
              {Math.abs(stats.totalProfit).toLocaleString(undefined, { maximumFractionDigits: 0 })}
              /mo
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
          <div className="text-[13px] font-medium text-[#596780]">Loss-Making Power Users</div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="tabular-nums text-[32px] font-semibold tracking-[-0.03em] text-[#DC2626]">
              {stats.underwaterCount}
            </span>
            <span className="text-[13px] text-[#7A869A]">of {customers.length} accounts</span>
          </div>
          <div className="mt-2.5 text-[13px] text-[#7A869A]">
            {Math.round((stats.underwaterCount / Math.max(1, customers.length)) * 100)}% of accounts
            burn more than they pay
          </div>
        </div>

        <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
          <div className="text-[13px] font-medium text-[#596780]">
            Loss from {stats.underwaterCount} Power Users
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="tabular-nums text-[32px] font-semibold tracking-[-0.03em] text-[#DC2626]">
              -${stats.underwaterLoss.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[13px] text-[#7A869A]">/ month</span>
          </div>
          <div className="mt-2.5 text-[13px] text-[#7A869A]">
            {stats.profitableCount} healthy accounts earn{" "}
            <span className="tabular-nums font-medium text-[#0E9F6E]">
              +${stats.profitableGain.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>{" "}
            · net{" "}
            <span className="tabular-nums font-medium text-[#DC2626]">
              {stats.totalProfit < 0 ? "-" : "+"}$
              {Math.abs(stats.totalProfit).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>
      </div>

      {/* Margin Distribution Chart */}
      <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#0A2540]">
              Customer Margin Distribution
            </h3>
            <p className="mt-0.5 text-[13.5px] text-[#596780]">
              Current snapshot sorted worst to best. Hover any bar for account details.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[13px] text-[#596780]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#EF4444]" /> Loss-Making (&lt; 0%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Thin (0–50%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Healthy (50%+)
            </span>
          </div>
        </div>

        <div className="mt-5 flex h-40 items-end gap-1.5 rounded-lg bg-[#F7F9FC] px-4 pt-6 pb-3">
          {sortedByMargin.map((c) => {
            const maxAbs = Math.max(
              ...sortedByMargin.map((x) => Math.abs(x.currentProfitUsd)),
              25
            );
            const heightPct = Math.max(
              8,
              Math.round((Math.abs(c.currentProfitUsd) / maxAbs) * 100)
            );
            const color =
              c.currentMarginPct < 0
                ? "bg-[#EF4444]/90 hover:bg-[#DC2626]"
                : c.currentMarginPct < 50
                ? "bg-[#F59E0B]/85 hover:bg-[#D97706]"
                : "bg-[#10B981]/85 hover:bg-[#059669]";

            return (
              <div key={c.id} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className={`w-full rounded-t-[3px] transition-all ${color}`}
                  style={{ height: `${heightPct}%` }}
                />
                <div className="pointer-events-none absolute -top-2 left-1/2 z-20 hidden w-48 -translate-x-1/2 -translate-y-full rounded-lg bg-[#0A2540] p-3 text-[12px] text-white shadow-lg group-hover:block">
                  <div className="font-semibold">{c.company}</div>
                  <div className="text-[11px] text-slate-300">
                    {c.country} · {c.segment === "whale" ? "Heavy" : c.segment}
                  </div>
                  <div className="mt-1.5 flex justify-between tabular-nums text-[11px]">
                    <span className="text-slate-300">Revenue</span>
                    <span>${c.currentMonthlyRevenueUsd.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between tabular-nums text-[11px]">
                    <span className="text-slate-300">LLM COGS</span>
                    <span>${c.currentCogsUsd.toFixed(2)}</span>
                  </div>
                  <div className="mt-1 flex justify-between border-t border-white/15 pt-1 font-semibold tabular-nums text-[11px]">
                    <span>Margin</span>
                    <span className={c.currentMarginPct < 0 ? "text-red-300" : "text-emerald-300"}>
                      {c.currentMarginPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Clean Customer Ledger */}
      <div className="rounded-xl border border-[#E6EBF1] bg-white shadow-[0_1px_2px_rgba(10,37,64,0.04)]">
        <div className="flex flex-col gap-3 border-b border-[#E6EBF1] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#0A2540]">
            Accounts <span className="ml-1 font-normal text-[#7A869A]">({filtered.length})</span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter accounts..."
                className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] py-1.5 pr-3 pl-8 text-[13px] text-[#0A2540] placeholder:text-[#94A3B8] focus:border-[#635BFF] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-0.5">
              {(["all", "whale", "power", "median", "light"] as const).map((seg) => (
                <button
                  key={seg}
                  onClick={() => setSegmentFilter(seg)}
                  className={`rounded-md px-2.5 py-1 text-[12px] font-medium capitalize transition ${
                    segmentFilter === seg
                      ? "bg-white text-[#0A2540] shadow-xs"
                      : "text-[#596780] hover:text-[#0A2540]"
                  }`}
                >
                  {seg === "whale" ? "Heavy" : seg}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-left text-[14px]">
            <thead className="sticky top-0 bg-[#FAFBFD] text-[12px] font-medium tracking-wide text-[#7A869A] uppercase">
              <tr>
                <th className="px-5 py-3">Account</th>
                <th className="px-3 py-3">Segment</th>
                <th className="px-3 py-3 text-right">Stripe Rev</th>
                <th className="px-3 py-3 text-right">Usage (Std / Heavy)</th>
                <th className="px-3 py-3 text-right">LLM COGS</th>
                <th className="px-3 py-3 text-right">Profit</th>
                <th className="px-5 py-3 text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((c) => {
                const isRed = c.currentMarginPct < 0;
                const isYellow = !isRed && c.currentMarginPct < 50;
                return (
                  <tr key={c.id} className="transition hover:bg-[#FAFBFD]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 font-medium text-[#0A2540]">
                        <span>{c.company}</span>
                        <span className="text-[11px] font-normal text-[#7A869A]">{c.country}</span>
                      </div>
                      {c.stripeCustomerId && (
                        <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-[#635BFF]">
                          <CheckCircle2 className="h-3 w-3" />
                          {c.stripeCustomerId}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${
                          c.segment === "whale"
                            ? "bg-red-50 text-[#DC2626]"
                            : c.segment === "power"
                            ? "bg-amber-50 text-[#B45309]"
                            : "bg-slate-100 text-[#596780]"
                        }`}
                      >
                        {c.segment === "whale" ? "Heavy" : c.segment}
                      </span>
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-[#0A2540]">
                      ${c.currentMonthlyRevenueUsd.toFixed(2)}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-[#596780]">
                      {c.fastCalls} / <span className="font-medium text-[#0A2540]">{c.reasoningCalls}</span>
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-[#0A2540]">
                      ${c.currentCogsUsd.toFixed(2)}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-3 text-right font-medium ${
                        c.currentProfitUsd < 0 ? "text-[#DC2626]" : "text-[#0E9F6E]"
                      }`}
                    >
                      {c.currentProfitUsd < 0 ? "-" : "+"}${Math.abs(c.currentProfitUsd).toFixed(2)}
                    </td>
                    <td className="tabular-nums px-5 py-3 text-right">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[12px] font-semibold ${
                          isRed
                            ? "bg-[#FEF2F2] text-[#DC2626]"
                            : isYellow
                            ? "bg-[#FFFBEB] text-[#B45309]"
                            : "bg-[#ECFDF5] text-[#0E9F6E]"
                        }`}
                      >
                        {c.currentMarginPct.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
