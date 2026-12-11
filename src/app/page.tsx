"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Compass,
  KeyRound,
  RotateCcw,
  X,
} from "lucide-react";
import DeltaLogo from "@/components/DeltaLogo";
import {
  ArchetypeId,
  ArchetypeMeta,
  CustomerRecord,
  GuardrailPolicy,
  GuardrailScenarioId,
  PricingStrategyConfig,
  PricingStrategyId,
} from "@/lib/models";
import type { PersistedState } from "@/lib/store";
import MarginXRayTab from "@/components/MarginXRayTab";
import PricingLabTab from "@/components/PricingLabTab";
import CrashTestTab from "@/components/CrashTestTab";
import CircuitBreakerTab from "@/components/CircuitBreakerTab";
import OverviewPage, { OverviewSubView } from "@/components/OverviewPage";

type TabId = "xray" | "lab" | "crash-test" | "circuit-breaker";

interface ApiStatePayload {
  stripeConfigured: boolean;
  webhookSecretConfigured?: boolean;
  archetype: ArchetypeMeta;
  allArchetypes?: ArchetypeMeta[];
  state: PersistedState;
  customers: CustomerRecord[];
  cohortAuditFeeUsd?: number;
  strategies: PricingStrategyConfig[];
}

export default function DeltaApp() {
  const [data, setData] = useState<ApiStatePayload | null>(null);
  const [showOverview, setShowOverview] = useState(true);
  const [overviewSubView, setOverviewSubView] = useState<OverviewSubView>("summary");
  const [activeTab, setActiveTab] = useState<TabId>("xray");
  const [selectedStrategyId, setSelectedStrategyId] = useState<PricingStrategyId>(
    "dual_meter_model_aware"
  );
  const [customOverrides, setCustomOverrides] = useState<
    Record<string, Partial<PricingStrategyConfig>>
  >({});

  const [seeding, setSeeding] = useState(false);
  const [buyingPack, setBuyingPack] = useState(false);
  const [runningCrashTest, setRunningCrashTest] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [cbBusy, setCbBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showStripeDrawer, setShowStripeDrawer] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [pollingCheckout, setPollingCheckout] = useState(false);
  const checkoutPopupRef = React.useRef<Window | null>(null);

  const switchTab = useCallback((next: TabId) => {
    setActiveTab(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);
  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5500);
  }, []);

  const refreshState = useCallback(async () => {
    const res = await fetch("/api/state", { cache: "no-store" });
    const json = (await res.json()) as ApiStatePayload;
    setData(json);
  }, []);

  useEffect(() => {
    const init = async () => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab") as TabId | null;
      const sessionId = params.get("session_id");

      if (tabParam && ["xray", "lab", "crash-test", "circuit-breaker"].includes(tabParam)) {
        setActiveTab(tabParam);
        setShowOverview(false);
      }

      if (sessionId) {
        setShowOverview(false);
        try {
          const vRes = await fetch("/api/stripe/verify-session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
          });
          const vJson = await vRes.json();
          if (vRes.ok && vJson.paymentStatus === "paid") {
            if (vJson.kind === "whale_topup") {
              showToast("success", "Webhook verified: +$50 Credit Grant applied, full access restored.");
            } else {
              showToast("success", "Checkout verified: Stripe Pricing Test Run unlocked.");
            }
          }
        } catch {
          // Non-fatal
        }
        window.history.replaceState({}, "", "/");
      }

      await refreshState();
    };
    init();
  }, [refreshState, showToast]);

  // Auto-poll Stripe ONLY while a live Checkout tab has actually been opened by the user (auto-stops after 3m or once paid)
  useEffect(() => {
    const pendingId = data?.state.pendingCheckoutSessionId;
    const pendingKind = data?.state.pendingCheckoutKind;
    if (!pollingCheckout || !pendingId) return;

    const startedAt = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - startedAt > 180_000) {
        setPollingCheckout(false);
        return;
      }
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        const next = (await res.json()) as ApiStatePayload;
        if (!next.state.pendingCheckoutSessionId) {
          setPollingCheckout(false);
          setData(next);
          try {
            if (checkoutPopupRef.current && !checkoutPopupRef.current.closed) {
              checkoutPopupRef.current.close();
            }
            checkoutPopupRef.current = null;
            window.focus();
          } catch {
            // Non-fatal
          }
          if (pendingKind === "whale_topup" && next.state.circuitBreaker.state === "ACTIVE_REASONING") {
            const amt = next.state.circuitBreaker.topUpAmountUsd ?? 20;
            showToast(
              "success",
              `Stripe payment verified: +$${amt} Credit Grant applied to ${next.state.circuitBreaker.company} & access restored.`
            );
          } else if (next.state.auditUnlocked) {
            showToast("success", "Stripe payment verified: Stripe Pricing Test Run unlocked.");
          }
        }
      } catch {
        // Non-fatal
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [pollingCheckout, data?.state.pendingCheckoutSessionId, data?.state.pendingCheckoutKind, showToast]);

  const effectiveStrategies = useMemo(() => {
    if (!data) return [];
    return data.strategies.map((s) => ({
      ...s,
      ...(customOverrides[s.id] ?? {}),
    }));
  }, [data, customOverrides]);

  const activeStrategy = useMemo(() => {
    return (
      effectiveStrategies.find((s) => s.id === selectedStrategyId) ??
      effectiveStrategies.find((s) => s.id === "dual_meter_model_aware") ??
      effectiveStrategies[0]
    );
  }, [effectiveStrategies, selectedStrategyId]);

  const handleArchetypeChange = async (archetypeId: ArchetypeId) => {
    setCustomOverrides({});
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_archetype", archetypeId }),
    });
    const json = await res.json();
    setData((prev) => ({ ...(prev ?? {}), ...json, allArchetypes: prev?.allArchetypes }));
    showToast("success", `Switched to ${json.archetype.companyName}`);
  };

  const handleMarginFloorChange = async (floor: number) => {
    // Clear manual overrides and auto-select whichever strategy wins the data-driven CFO score
    setCustomOverrides({});
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_margin_floor", marginFloorPct: floor }),
    });
    const json = (await res.json()) as ApiStatePayload;
    const winner = json.strategies?.find((s) => s.badge === "Recommended");
    if (winner) setSelectedStrategyId(winner.id);
    setData((prev) => ({ ...(prev ?? {}), ...json, allArchetypes: prev?.allArchetypes }));
  };

  const handleResetDemo = async () => {
    setCustomOverrides({});
    showToast("success", "Cleaning up Stripe Sandbox & resetting demo...");
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    const json = await res.json();
    setData((prev) => ({ ...(prev ?? {}), ...json, allArchetypes: prev?.allArchetypes }));
    setActiveTab("xray");
    showToast("success", "Demo & Stripe Sandbox test objects reset cleanly.");
  };

  const handleSeedStripe = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/stripe/seed", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Seed failed");
      await refreshState();
      showToast(
        "success",
        json.mode === "live"
          ? `Seeded ${json.seededCount} live Stripe Sandbox subscriptions.`
          : `Synced ${json.seededCount} demo accounts.`
      );
    } catch (e) {
      showToast("error", e instanceof Error ? e.message : "Failed to seed Stripe");
    } finally {
      setSeeding(false);
    }
  };

  const handleUploadCsv = async (csvText: string) => {
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upload_csv", csvText }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "CSV parse failed");
    setData((prev) => ({ ...(prev ?? {}), ...json, allArchetypes: prev?.allArchetypes }));
    showToast("success", `Imported ${json.customers.length} accounts from CSV.`);
  };

  const handleClearCsv = async () => {
    const res = await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear_csv" }),
    });
    const json = await res.json();
    setData((prev) => ({ ...(prev ?? {}), ...json, allArchetypes: prev?.allArchetypes }));
    showToast("success", "Restored default cohort.");
  };

  const handleBuyAuditPack = async () => {
    setBuyingPack(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "audit_pack" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Checkout failed");

      if (json.mode === "live" && json.url) {
        await refreshState();
        setPollingCheckout(true);
        const popup = window.open(json.url, "_blank");
        if (popup) {
          checkoutPopupRef.current = popup;
          showToast(
            "success",
            "Stripe Checkout opened — this page will auto-unlock as soon as payment succeeds."
          );
        } else {
          window.location.href = json.url;
        }
        return;
      }

      await refreshState();
      showToast(
        "success",
        `Webhook verified: Stripe Pricing Test Run unlocked ($${Number(json.amountUsd ?? 20).toFixed(0)} for ${json.cohortSize} customers).`
      );
    } catch (e) {
      showToast("error", e instanceof Error ? e.message : "Checkout failed");
    } finally {
      setBuyingPack(false);
    }
  };

  const handleRunCrashTest = async (overrideStrategy?: PricingStrategyConfig) => {
    const target = overrideStrategy ?? activeStrategy;
    if (!target || !data) return;
    setRunningCrashTest(true);
    try {
      const res = await fetch("/api/stripe/crash-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy: target,
          marginFloorPct: data.state.marginFloorPct,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Crash test failed");
      await refreshState();
      showToast(
        json.report.passed ? "success" : "error",
        json.report.passed
          ? "Stripe Test Run passed — ready to publish for new signups."
          : "Blocked by Pre-Launch Margin Threshold — see suggested fix."
      );
    } catch (e) {
      showToast("error", e instanceof Error ? e.message : "Crash test error");
    } finally {
      setRunningCrashTest(false);
    }
  };

  const handleApplyRecommendedFix = async (patch: Partial<PricingStrategyConfig>) => {
    if (!activeStrategy) return;
    const nextStrategy = { ...activeStrategy, ...patch };
    setCustomOverrides((prev) => ({
      ...prev,
      [activeStrategy.id]: { ...(prev[activeStrategy.id] ?? {}), ...patch },
    }));
    await handleRunCrashTest(nextStrategy);
  };

  const handleDeployPlan = async (): Promise<{ ok: boolean; message: string }> => {
    setDeploying(true);
    try {
      const res = await fetch("/api/stripe/deploy", { method: "POST" });
      const json = await res.json();
      await refreshState();
      if (!res.ok) {
        const msg = json.error || "Blocked by margin floor (HTTP 403)";
        showToast("error", msg);
        return { ok: false, message: `HTTP 403 — ${msg}` };
      }
      const msg = `Published ${json.deployed.strategyName} for new signups (${json.deployed.stripeProductId}) — existing customers stay grandfathered.`;
      showToast("success", msg);
      return { ok: true, message: msg };
    } finally {
      setDeploying(false);
    }
  };

  const handleCircuitBreakerAction = async (
    action: "normal_call" | "whale_spike" | "simulate_topup_paid" | "reset"
  ) => {
    setCbBusy(true);
    try {
      const res = await fetch("/api/stripe/circuit-breaker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Circuit-breaker error");
      await refreshState();
      if (action === "whale_spike" && json.circuitBreaker.state === "CIRCUIT_TRIPPED_ECONOMY") {
        const amt = json.circuitBreaker.topUpAmountUsd ?? 20;
        showToast(
          "error",
          `Spend guardrail triggered — ${json.circuitBreaker.company} set to Top-Up Required & $${amt} Stripe Checkout created.`
        );
      } else if (action === "simulate_topup_paid") {
        const amt = json.circuitBreaker.topUpAmountUsd ?? 20;
        showToast(
          "success",
          `Webhook verified: +$${amt} Credit Grant applied to ${json.circuitBreaker.company} & access restored.`
        );
      }
    } catch (e) {
      showToast("error", e instanceof Error ? e.message : "Action failed");
    } finally {
      setCbBusy(false);
    }
  };

  const handleChangeGuardrailPolicy = async (policy: GuardrailPolicy) => {
    setCbBusy(true);
    try {
      const res = await fetch("/api/stripe/circuit-breaker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_policy", policy }),
      });
      if (!res.ok) throw new Error("Policy update failed");
      await refreshState();
    } finally {
      setCbBusy(false);
    }
  };

  const handleChangeGuardrailScenario = async (scenarioId: GuardrailScenarioId) => {
    setCbBusy(true);
    try {
      const res = await fetch("/api/stripe/circuit-breaker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_scenario", scenarioId }),
      });
      if (!res.ok) throw new Error("Scenario update failed");
      await refreshState();
    } finally {
      setCbBusy(false);
    }
  };

  const handlePayTopUpLive = async () => {
    if (!data) return;
    const existingUrl = data.state.circuitBreaker.topUpPaymentUrl;
    if (existingUrl && existingUrl.startsWith("http")) {
      setPollingCheckout(true);
      const popup = window.open(existingUrl, "_blank");
      if (popup) {
        checkoutPopupRef.current = popup;
        showToast(
          "success",
          "Stripe Checkout opened — access will auto-restore once paid."
        );
      } else {
        window.location.href = existingUrl;
      }
      return;
    }
    setCbBusy(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "whale_topup" }),
      });
      const json = await res.json();
      if (json.url) {
        await refreshState();
        setPollingCheckout(true);
        const popup = window.open(json.url, "_blank");
        if (popup) {
          checkoutPopupRef.current = popup;
          showToast(
            "success",
            "Stripe Checkout opened — access will auto-restore once paid."
          );
        } else {
          window.location.href = json.url;
        }
      } else {
        await refreshState();
      }
    } finally {
      setCbBusy(false);
    }
  };

  if (!data || !activeStrategy) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFBFD]">
        <div className="flex items-center gap-3 rounded-xl border border-[#E6EBF1] bg-white px-5 py-3.5 text-[13px] font-medium text-[#0A2540] shadow-xs">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#635BFF] border-t-transparent" />
          Loading Delta...
        </div>
      </div>
    );
  }

  const tabs: { id: TabId; num: string; label: string }[] = [
    { id: "xray", num: "1", label: "Margin X-Ray" },
    { id: "lab", num: "2", label: "Pricing Strategies" },
    { id: "crash-test", num: "3", label: "Pricing Test Run" },
    { id: "circuit-breaker", num: "4", label: "Automatic Spend Guardrail" },
  ];

  if (showOverview) {
    return (
      <>
        <OverviewPage
          stripeConfigured={data.stripeConfigured}
          initialSubView={overviewSubView}
          onStartDemo={() => {
            setShowOverview(false);
            setOverviewSubView("summary");
            setActiveTab("xray");
            window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
          }}
          onOpenSetup={() => setShowSetupModal(true)}
        />
        {showSetupModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2540]/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#0A2540]">
                  <KeyRound className="h-4 w-4 text-[#635BFF]" />
                  Connect Stripe Sandbox
                </h3>
                <button
                  onClick={() => setShowSetupModal(false)}
                  className="rounded p-1 text-[#7A869A] hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-[13px] text-[#596780]">
                Add your test keys to{" "}
                <span className="font-mono text-[#0A2540]">.env.local</span> and
                restart the server to run live Stripe Checkout, Test Clocks, Meters &amp; Invoices.
              </p>
              <div className="mt-4 rounded-lg border border-[#E6EBF1] bg-[#F7F9FC] p-3.5 font-mono text-[12px] text-[#0A2540]">
                <div>STRIPE_SECRET_KEY=sk_test_...</div>
                <div>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...</div>
                <div>NEXT_PUBLIC_APP_URL=http://localhost:3000</div>
              </div>
              <div className="mt-5 flex justify-end">
                <button
                  onClick={() => setShowSetupModal(false)}
                  className="rounded-lg bg-[#635BFF] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#5249F5]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFBFD] pb-24">
      {/* Clean Stripe / Metronome White Frosted Header */}
      <header className="sticky top-0 z-30 border-b border-[#E6EBF1] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between gap-4 px-6 sm:px-12">
          {/* Brand — click to return to Judge Overview */}
          <button
            onClick={() => {
              setOverviewSubView("summary");
              setShowOverview(true);
              window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
            }}
            title="Back to Judge Overview"
            className="flex shrink-0 items-center gap-2.5 text-left transition hover:opacity-80"
          >
            <DeltaLogo size={22} />
            <span className="text-[17px] font-semibold tracking-[-0.02em] text-[#0A2540]">
              Delta
            </span>
          </button>

          {/* Center 4-Step Segmented Tabs */}
          <nav className="hidden items-center gap-1 rounded-lg bg-[#F1F5F9]/80 p-1 md:flex">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => switchTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-[13px] font-medium transition ${
                    active
                      ? "bg-white text-[#0A2540] shadow-[0_1px_2px_rgba(10,37,64,0.08)]"
                      : "text-[#596780] hover:text-[#0A2540]"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold ${
                      active ? "bg-[#635BFF] text-white" : "bg-[#E2E8F0] text-[#596780]"
                    }`}
                  >
                    {t.num}
                  </span>
                  {t.label}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex shrink-0 items-center gap-2.5">
            <select
              value={data.state.archetypeId}
              onChange={(e) => handleArchetypeChange(e.target.value as ArchetypeId)}
              className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2 text-[13px] font-medium text-[#0A2540] focus:border-[#635BFF] focus:bg-white focus:outline-none"
            >
              {(data.allArchetypes ?? [data.archetype]).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.companyName}
                </option>
              ))}
            </select>

            <button
              onClick={() => setShowSetupModal(true)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-[13px] font-medium transition ${
                data.stripeConfigured
                  ? "border-emerald-200 bg-[#ECFDF5] text-[#065F46]"
                  : "border-[#E2E8F0] bg-white text-[#596780] hover:border-[#635BFF] hover:text-[#0A2540]"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  data.stripeConfigured ? "bg-[#0E9F6E]" : "bg-[#F59E0B]"
                }`}
              />
              {data.stripeConfigured ? "Live Sandbox" : "Preview Mode"}
            </button>

            <button
              onClick={() => {
                setOverviewSubView("vision");
                setShowOverview(true);
                window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
              }}
              title="Delta Vision — Beyond the Demo (19 Strategies)"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-[#596780] transition hover:border-[#635BFF] hover:text-[#635BFF]"
            >
              <Compass className="h-3.5 w-3.5 text-[#635BFF]" />
              <span className="hidden xl:inline">Vision</span>
            </button>

            <button
              onClick={() => setShowStripeDrawer((v) => !v)}
              title="Stripe API & Webhook Trace"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-[#596780] transition hover:border-[#635BFF] hover:text-[#0A2540]"
            >
              <Activity className="h-3.5 w-3.5 text-[#635BFF]" />
              <span className="hidden sm:inline">Trace</span>
              <span className="tabular-nums rounded bg-[#F1F5F9] px-1.5 text-[11px] font-semibold text-[#0A2540]">
                {data.state.activityLogs.length}
              </span>
            </button>

            <button
              onClick={handleResetDemo}
              title="Reset Demo & Clean Stripe Sandbox"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-[#596780] transition hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Reset</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="flex gap-1 overflow-x-auto border-t border-[#E6EBF1] px-4 py-2 md:hidden">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 rounded-md px-3 py-1.5 text-[12px] font-medium ${
                activeTab === t.id
                  ? "bg-[#635BFF] text-white"
                  : "bg-[#F1F5F9] text-[#596780]"
              }`}
            >
              {t.num}. {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Toast (Bottom-Center — never overlaps top buttons) */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2">
          <div
            className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-medium shadow-lg ${
              toast.type === "success"
                ? "border-emerald-200 bg-white text-[#065F46]"
                : "border-red-200 bg-white text-[#991B1B]"
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-[1520px] px-6 pt-9 sm:px-12">
        {activeTab === "xray" && (
          <MarginXRayTab
            archetype={data.archetype}
            customers={data.customers}
            stripeConfigured={data.stripeConfigured}
            onSeedStripe={handleSeedStripe}
            onUploadCsv={handleUploadCsv}
            onClearCsv={handleClearCsv}
            hasCustomCsv={Boolean(data.state.customCohort)}
            seeding={seeding}
            onNextStep={() => switchTab("lab")}
          />
        )}

        {activeTab === "lab" && (
          <PricingLabTab
            archetype={data.archetype}
            customers={data.customers}
            strategies={data.strategies}
            selectedStrategyId={selectedStrategyId}
            customOverrides={customOverrides[selectedStrategyId] ?? {}}
            marginFloorPct={data.state.marginFloorPct}
            cohortAuditFeeUsd={
              data.cohortAuditFeeUsd ??
              Math.max(20, Math.round(data.customers.length * 0.1 * 100) / 100)
            }
            onSelectStrategy={(id) => {
              setSelectedStrategyId(id);
              setCustomOverrides((prev) => {
                if (!prev[id]) return prev;
                const next = { ...prev };
                delete next[id];
                return next;
              });
            }}
            onChangeOverride={(patch) =>
              setCustomOverrides((prev) => ({
                ...prev,
                [selectedStrategyId]: { ...(prev[selectedStrategyId] ?? {}), ...patch },
              }))
            }
            onResetOverrides={() =>
              setCustomOverrides((prev) => {
                const next = { ...prev };
                delete next[selectedStrategyId];
                return next;
              })
            }
            onChangeMarginFloor={handleMarginFloorChange}
            onLaunchCrashTest={(strat) => {
              setSelectedStrategyId(strat.id);
              switchTab("crash-test");
            }}
          />
        )}

        {activeTab === "crash-test" && (
          <CrashTestTab
            archetype={data.archetype}
            strategy={activeStrategy}
            allStrategies={effectiveStrategies}
            customers={data.customers}
            onSwitchStrategy={(id) => setSelectedStrategyId(id)}
            marginFloorPct={data.state.marginFloorPct}
            auditUnlocked={data.state.auditUnlocked}
            cohortSize={data.customers.length}
            cohortAuditFeeUsd={
              data.cohortAuditFeeUsd ?? Math.max(20, Math.round(data.customers.length * 0.1 * 100) / 100)
            }
            stripeConfigured={data.stripeConfigured}
            report={data.state.lastCrashTest}
            running={runningCrashTest}
            buyingPack={buyingPack}
            deploying={deploying}
            deployedPlans={data.state.deployedPlans}
            onBuyAuditPack={handleBuyAuditPack}
            onRunCrashTest={handleRunCrashTest}
            onApplyRecommendedFix={handleApplyRecommendedFix}
            onDeployPlan={handleDeployPlan}
            onGoToCircuitBreaker={() => switchTab("circuit-breaker")}
          />
        )}

        {activeTab === "circuit-breaker" && (
          <CircuitBreakerTab
            archetype={data.archetype}
            account={data.state.circuitBreaker}
            stripeConfigured={data.stripeConfigured}
            busy={cbBusy}
            onAction={handleCircuitBreakerAction}
            onChangePolicy={handleChangeGuardrailPolicy}
            onChangeScenario={handleChangeGuardrailScenario}
            onPayTopUpLive={handlePayTopUpLive}
          />
        )}
      </main>

      {/* Stripe API Trace Popover (Anchored cleanly beneath Header) */}
      {showStripeDrawer && (
        <div className="fixed top-16 right-5 z-40 w-[min(92vw,520px)] rounded-xl border border-[#E6EBF1] bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#E6EBF1] px-4 py-3">
            <span className="text-[13px] font-semibold text-[#0A2540]">
              Stripe API &amp; Webhook Log
            </span>
            <button
              onClick={() => setShowStripeDrawer(false)}
              className="rounded p-1 text-[#7A869A] hover:bg-slate-100 hover:text-[#0A2540]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="max-h-72 divide-y divide-[#F1F5F9] overflow-auto px-4 py-2">
            {data.state.activityLogs.length === 0 ? (
              <div className="py-6 text-center text-[12px] text-[#7A869A]">
                No API calls yet.
              </div>
            ) : (
              data.state.activityLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          log.mode === "live"
                            ? "bg-[#ECFDF5] text-[#0E9F6E]"
                            : "bg-[#FFFBEB] text-[#B45309]"
                        }`}
                      >
                        {log.mode}
                      </span>
                      <span className="font-mono font-medium text-[#635BFF]">{log.api}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#94A3B8]">{log.timestamp}</span>
                  </div>
                  <div className="mt-1 text-[#425466]">{log.summary}</div>
                  {log.objectId && (
                    <div className="mt-1 font-mono text-[11px] text-[#7A869A]">{log.objectId}</div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Setup Modal */}
      {showSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2540]/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-[#E6EBF1] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#0A2540]">
                <KeyRound className="h-4 w-4 text-[#635BFF]" />
                Connect Stripe Sandbox
              </h3>
              <button
                onClick={() => setShowSetupModal(false)}
                className="rounded p-1 text-[#7A869A] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-[13px] text-[#596780]">
              Add your test keys to <span className="font-mono text-[#0A2540]">.env.local</span> and
              restart the server to run live Stripe Checkout, Test Clocks, Meters &amp; Invoices.
            </p>
            <div className="mt-4 rounded-lg border border-[#E6EBF1] bg-[#F7F9FC] p-3.5 font-mono text-[12px] text-[#0A2540]">
              <div>STRIPE_SECRET_KEY=sk_test_...</div>
              <div>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...</div>
              <div>NEXT_PUBLIC_APP_URL=http://localhost:3000</div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setShowSetupModal(false)}
                className="rounded-lg bg-[#635BFF] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#5249F5]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
