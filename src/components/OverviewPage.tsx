"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Compass, ExternalLink, Map, User } from "lucide-react";
import DeltaLogo from "@/components/DeltaLogo";
import VisionPage from "@/components/VisionPage";

export type OverviewSubView = "summary" | "vision" | "demo-map" | "faq";

interface Props {
  stripeConfigured: boolean;
  initialSubView?: OverviewSubView;
  onStartDemo: () => void;
  onOpenSetup: () => void;
}

const DEMO_MAP_ROWS = [
  {
    step: "Overview → Start Demo",
    touchesStripe: "No (UI only)",
    products: "—",
    dashboard: "Nothing created yet",
  },
  {
    step: "Page 1 (Margin X-Ray) → Sync All Customers to Stripe",
    touchesStripe: "Yes (Live)",
    products:
      "Stripe Billing: creates 1 baseline Product (VibeStack AI — Flat Pro $20/mo), 1 Price, 32 Customers, and 32 active Subscriptions",
    dashboard: "Product catalog (1) · Customers (32) · Subscriptions → Active (32)",
  },
  {
    step: "Page 1 → Import / Download Sample CSV",
    touchesStripe: "No (Local)",
    products:
      "Downloads/imports OpenAI-format AI cost CSV (customer_id, model such as gpt-5-mini / gpt-5-pro, ai_cost_usd) joined against Stripe revenue",
    dashboard: "No Stripe objects changed",
  },
  {
    step: "Page 2 (Pricing Strategies) → Margin Floor & Sliders",
    touchesStripe: "No (Simulator)",
    products:
      "Fast real-time browser simulator comparing 4 Stripe-native models, churn risk, end-user payment journeys (i), and custom sliders — zero Stripe clutter while experimenting",
    dashboard: "No Stripe objects changed",
  },
  {
    step: "Page 3A (Pricing Test Run) → Activate Delta ($20/mo min) · Card 4242",
    touchesStripe: "Yes (Live)",
    products:
      "Stripe Checkout + Webhook verification: creates startup buyer Customer (Alex Chen · VibeStack AI) and bills $0.10/active customer/mo ($20/mo min up to 200 customers) to unlock Test Runs, rollout CSV, 1-click publish & 24/7 Spend Guardrails",
    dashboard: "Transactions → Succeeded ($20.00) · Customers (Alex Chen)",
  },
  {
    step: "Page 3B → Run Stripe Pricing Test (~45–50s)",
    touchesStripe: "Yes (Live — Core)",
    products:
      "5 Stripe products together: Billing Meters (Customers Audited, Standard Model, Costly Model + live Meter Events), Graduated Tiered Prices, Stripe Test Clock (+32d), Credit Grants ($20/profile), and 3 real cycle-end Invoices",
    dashboard:
      "1-click links on Page 3 → Product catalog · Billing → Meters · Subscriptions → Simulations (Test Clocks) · Hosted Stripe Invoices",
  },
  {
    step: "Page 3C → Publish for New Signups",
    touchesStripe: "Yes (Margin Guard)",
    products:
      "Pre-Launch Margin Guard: backend refuses publishing (HTTP 403) if any profile's real Stripe invoice falls below the CFO's floor; otherwise publishes verified Stripe Product for new signups while existing accounts stay grandfathered (+ Export Rollout CSV)",
    dashboard: "Delta Trace log (pre_launch_threshold.published / .blocked)",
  },
  {
    step: "Page 4 (Spend Guardrail) → Trigger Heavy Usage Spike",
    touchesStripe: "Yes (Live)",
    products:
      "Automatic Spend Guardrail + Stripe Checkout: detects live margin drop across any of the 4 plan scenarios on end-user Devon Brooks (Northstar Labs), opens the in-app Top-Up Required dialog, and creates a live $20 or $50 Stripe Checkout session",
    dashboard: "Delta Trace log (spend_guardrail → checkout.sessions.create)",
  },
  {
    step: "Page 4 → Pay Top-Up via Stripe Checkout · Card 4242",
    touchesStripe: "Yes (Live)",
    products:
      "Stripe Checkout + Webhook + Stripe Credit Grants: end-user Devon Brooks (Northstar Labs) pays $20/$50 → webhook issues a real Stripe Credit Grant on their account → shows Top-Up Successful screen & auto-restores Active status",
    dashboard:
      "1-click link on Page 4 → Customers (Devon Brooks · Northstar Labs → Credit grants) · Transactions → Succeeded",
  },
  {
    step: "Top Header → Reset (1-Click Cleanup)",
    touchesStripe: "Yes (Safe Cleanup)",
    products:
      "Safely deletes Test Clocks & Customers, archives Active Products, and deactivates Active Billing Meters in batches of 8 (never triggers Stripe's lock-out Delete Test Data modal)",
    dashboard: "Customers (0) · Active Subscriptions (0) · Active Products (0) · Active Meters (0) · Test Clocks (0)",
  },
];

const FAQ_ITEMS = [
  {
    q: "Do AI-native founders actually have this problem — and will they pay for it?",
    a: "Yes. Bessemer Venture Partners and ICONIQ benchmarks show AI-native SaaS gross margins average 45%–52% (vs. 75%–85% in traditional SaaS) because heavy power users burn 5–10× their flat monthly subscription in LLM token costs. In 2025–2026, Cursor (flat-to-usage pricing backlash), Replit, and Bolt.new all faced painful pricing migrations — and hypergrowth AI app builders like Emergent ($100M ARR in 8 months — highlighted on Stripe's Make it Count Slide 09) face the exact same per-customer margin challenge at scale.",
  },
  {
    q: "Why would a founder subscribe monthly instead of paying once for a single pricing audit?",
    a: "Because AI pricing is never set-and-forget. Delta delivers value on three continuous cycles — and includes Automatic Spend Guardrails inside the same plan (cancel anytime, no annual lock-in): (1) Every day: 24/7 Automatic Spend Guardrails catch sudden token spikes mid-month and trigger instant $20 or $50 Stripe Checkout top-ups, paying for Delta the first time it stops a runaway account. (2) Every month: Live Margin X-Ray tracks actual Stripe invoices vs. simulated margins and flags grandfathered accounts ready for renewal migration. (3) Every quarter: OpenAI, Anthropic, and Google change model prices or the startup ships heavier AI features (like background agents), so founders re-run unlimited Stripe Pricing Test Runs and deploy updated plans in 1 click whenever costs shift.",
  },
  {
    q: "What unlocks when a founder activates Delta ($0.10/active customer/mo, $20/mo min)?",
    a: "Diagnosing margins and simulating strategies are completely free. Activating Delta unlocks four things spreadsheets cannot deliver: (1) real Stripe Test-Clock invoice verification proving exact graduated-tier, rounding, and Credit Grant math before launch, (2) the full account-by-account rollout & grandfathering CSV, (3) 1-click live Stripe provisioning (Products, Meters, Prices, Credit Grants) saving 1–2 engineering weeks, and (4) 24/7 Automatic Spend Guardrails protecting production margins every day.",
  },
  {
    q: "Why does the Stripe Pricing Test Run verify 3 user profiles instead of all customers?",
    a: "Stripe's Test Clocks API has a hard limit of 3 customers per Test Clock. Instead of picking randomly, Delta deterministically sorts your cohort by AI cost and selects the 3 statistical boundary profiles — 15th percentile (Light), 50th percentile (Median), and #1 heaviest account (p99) — to verify Base + Credit Grants, Tier 1 exhaustion, and Tier 2 volume discounts inside Stripe's own billing engine in one clock advance. Once Stripe proves the billing math on real future invoices, Delta projects that verified pricing across every account in your Rollout Report so you know who sees zero bill change vs. who stays grandfathered until renewal.",
  },
  {
    q: "Won't changing pricing overnight cause backlash from existing customers?",
    a: "Delta never silently changes existing subscribers' bills. Your current accounts serve as your real-world usage benchmark. Publishing launches the verified Stripe plan for new signups immediately, while existing customers stay grandfathered until the founder approves renewal migration — backed by the exported Rollout CSV showing exactly which customers see zero bill change vs. which heavy accounts need advance notice.",
  },
  {
    q: "Do startups need to share user prompts, code, or LLM API keys with Delta?",
    a: "Never. Delta only needs two lightweight fields per account: customer_id and ai_cost_usd (from OpenRouter, Helicone, or Langfuse CSV exports or simple server cost logs). Zero prompts, zero user PII, and zero API keys ever leave the startup's environment.",
  },
  {
    q: "Who controls the end-user experience when the Automatic Spend Guardrail triggers?",
    a: "The startup founder does. When live account margin drops below the CFO's floor, Delta deterministically sets the account status to Top-Up Required and generates an instant Stripe Checkout link ($20 or $50). By default the startup pauses heavy requests and prompts the top-up (or optionally switches to a standard-model fallback). The moment payment succeeds, Stripe's webhook issues a real Credit Grant on that customer's account and restores Active status automatically.",
  },
  {
    q: "What are the two hard rules enforced in deterministic code?",
    a: "Rule 1 — Pre-Launch Margin Threshold (HTTP 403): Delta always runs the live Stripe Test Clock so the founder sees real invoices, then deterministically blocks accidentally publishing a plan live to Stripe if any profile falls below the CFO's own margin floor — until pricing is adjusted or the CFO intentionally lowers the floor. Rule 2 — Automatic Spend Guardrail: in production, any account dipping below the floor is automatically flipped to Top-Up Required with an in-app payment prompt ($20 or $50 Stripe Checkout) until verified payment + Credit Grant restores margin above floor.",
  },
  {
    q: "How does Delta price itself and scale with customers?",
    a: "Free to diagnose and simulate. One all-inclusive usage-based subscription metered monthly on Stripe by active customer count: $0.10/active customer/month ($20/mo minimum up to 200 customers), automatically graduating down to $0.04/user (1K–50K) and $0.01/user (50K–1M+ active accounts). Includes unlimited Stripe Pricing Test Runs, full rollout CSV, 1-click Stripe deployment, live Margin X-Ray drift tracking, and 24/7 Automatic Spend Guardrails — cancel anytime.",
  },
  {
    q: "Why doesn't Stripe Billing (or Metronome) already solve this out of the box?",
    a: "Stripe Billing and Billing Meters execute whatever pricing rules you configure — they don't know your per-customer LLM token COGS and only bill after usage has already happened. Delta is forward-looking: it shows you beforehand how new pricing will actually invoice inside Stripe before you launch, and closes what Metronome CEO Scott Woody calls the 'enforcement gap' between passive billing dashboards and real-time margin protection — sitting on top of Stripe and driving more Stripe Meters, Tiered Prices, Credit Grants, and Checkout adoption.",
  },
];

export default function OverviewPage({
  stripeConfigured,
  initialSubView = "summary",
  onStartDemo,
  onOpenSetup,
}: Props) {
  const [subView, setSubView] = useState<OverviewSubView>(initialSubView);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  const navigateSubView = (next: OverviewSubView) => {
    setSubView(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  return (
    <div className="min-h-screen bg-white text-[#0A2540]">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAEEF4] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between px-6 sm:px-12">
          <button
            onClick={() => navigateSubView("summary")}
            className="flex items-center gap-2.5 text-left transition hover:opacity-80"
          >
            <DeltaLogo size={22} />
            <span className="text-[17px] font-semibold tracking-[-0.02em]">Delta</span>
          </button>

          <div className="flex items-center gap-5">
            <button
              onClick={() => navigateSubView(subView === "vision" ? "summary" : "vision")}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[14px] font-medium transition ${
                subView === "vision"
                  ? "bg-[#EEF2FF] text-[#635BFF]"
                  : "text-[#596780] hover:bg-[#F7F9FC] hover:text-[#0A2540]"
              }`}
            >
              <Compass className="h-4 w-4 text-[#635BFF]" />
              Delta Vision
            </button>

            <button
              onClick={onOpenSetup}
              className="hidden items-center gap-2 whitespace-nowrap text-[14px] font-medium text-[#596780] transition hover:text-[#0A2540] sm:inline-flex"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  stripeConfigured ? "bg-[#0E9F6E]" : "bg-[#D97706]"
                }`}
              />
              {stripeConfigured ? "Live Stripe Sandbox" : "Preview Mode"}
            </button>

            <button
              onClick={onStartDemo}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#635BFF] px-4 py-2 text-[14px] font-medium text-white transition hover:bg-[#5249F5]"
            >
              Start Demo
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1520px] px-6 py-10 sm:px-12 sm:py-12">
        {subView === "summary" && (
          <>
            {/* Title */}
            <div className="border-b border-[#EAEEF4] pb-7">
              <p className="text-[14px] font-medium text-[#635BFF]">
                Built on Stripe · Make it Count Usage-Based Track
              </p>
              <h1 className="mt-2 text-[36px] font-semibold leading-tight tracking-[-0.025em] text-[#0A2540]">
                Delta
              </h1>
              <p className="mt-2.5 text-[16px] font-semibold leading-[1.65] text-[#0A2540]">
                Pricing and margin intelligence tool for AI-native founders and CFOs.
              </p>
              <p className="mt-1.5 text-[16px] leading-[1.65] text-[#596780]">
                Delta sits on top of Stripe Billing to guard per-customer margins, recommend the
                best pricing strategy, verify real invoices before launch, and publish new prices
                in one click. Metered per active customer, while driving adoption across{" "}
                <em className="italic text-[#425466]">
                  Stripe Subscriptions, Billing Meters, Credit Grants, Test Clocks &amp; Checkout
                </em>
                .
              </p>
            </div>

            {/* 6 Clean Fundamental Rows — Uniform 16px Body Typography */}
            <dl className="divide-y divide-[#EAEEF4]">
              <div className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:gap-8">
                <dt className="text-[16px] font-semibold text-[#0A2540] sm:col-span-2">Customer</dt>
                <dd className="text-[16px] leading-[1.65] text-[#425466] sm:col-span-10">
                  <strong className="font-medium text-[#0A2540]">
                    Seed to Series B AI-native companies
                  </strong>{" "}
                  globally (US, UK, EU, Singapore) — including AI app builders (e.g., Emergent,
                  Lovable), voice AI platforms (e.g., Retell), and outcome-based AI companies
                  (e.g., Intercom Fin).
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:gap-8">
                <dt className="text-[16px] font-semibold text-[#0A2540] sm:col-span-2">Problem</dt>
                <dd className="text-[16px] leading-[1.65] text-[#425466] sm:col-span-10">
                  In traditional SaaS, your best users are your most profitable accounts. In AI,
                  your most active users are your most expensive ones — one heavy user can burn
                  5–10&times; their flat subscription in AI model costs, and founders have no way
                  to prove new Stripe pricing before launch or stop mid-month cost spikes.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:gap-8">
                <dt className="text-[16px] font-semibold text-[#0A2540] sm:col-span-2">Solution</dt>
                <dd className="text-[16px] leading-[1.65] text-[#425466] sm:col-span-10">
                  Delta diagnoses per-customer margins for the founder and recommends the best
                  Stripe-native pricing strategy (
                  <strong className="font-medium text-[#0A2540]">
                    4 live in today&apos;s demo, expanding to 19 in Delta Vision
                  </strong>
                  ), simulates Stripe Pricing Test Runs and implements the new pricing in one click
                  while keeping existing customers grandfathered until approved, and continually
                  guards margins in production — without any technical know-how for the founder or
                  CFO.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:gap-8">
                <dt className="text-[16px] font-semibold text-[#0A2540] sm:col-span-2">
                  How it works
                </dt>
                <dd className="space-y-3 text-[16px] leading-[1.65] text-[#425466] sm:col-span-10">
                  <p>
                    Joins the founder&apos;s Stripe revenue with real-world LLM usage costs
                    (customer ID and AI cost from usage CSV/logs), benchmarks{" "}
                    <strong className="font-medium text-[#0A2540]">
                      4 Stripe-native strategies
                    </strong>{" "}
                    side-by-side (with each plan&apos;s end-user payment flow &amp; churn risk),
                    and runs a real{" "}
                    <strong className="font-medium text-[#0A2540]">Stripe Pricing Test Run</strong>{" "}
                    (using Stripe Test Clocks) across Light, Median, and Heavy user profiles to
                    verify actual Stripe Invoices.
                  </p>
                  <div className="space-y-2 border-l-2 border-[#635BFF]/30 pl-4 text-[16px]">
                    <div>
                      <strong className="font-semibold text-[#0A2540]">
                        Pre-Launch Margin Guard:
                      </strong>{" "}
                      Runs a live Stripe Test Clock so the founder sees real invoices — and
                      won&apos;t let you accidentally publish a plan live if any user profile loses
                      money below your margin floor (until you adjust the rates or intentionally
                      lower your floor).
                    </div>
                    <div>
                      <strong className="font-semibold text-[#0A2540]">
                        Automatic Spend Guardrail:
                      </strong>{" "}
                      If an end-user&apos;s usage spikes mid-month and dips below your margin floor,
                      Delta pauses heavy usage as{" "}
                      <strong className="font-medium text-[#0A2540]">Top-Up Required</strong>, opens
                      an instant Stripe Checkout top-up ($20 or $50 depending on plan), and
                      automatically adds a Stripe Credit Grant via webhook to restore full access.
                    </div>
                  </div>
                  <p className="text-[14px] text-[#7A869A]">
                    <strong className="font-medium text-[#596780]">Core Stripe Stack:</strong>{" "}
                    Stripe Billing (Subscriptions, Tiered Prices, Credit Grants &amp; Invoices) ·
                    Billing Meters · Test Clocks · Checkout &amp; Webhooks.
                  </p>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:gap-8">
                <dt className="text-[16px] font-semibold text-[#0A2540] sm:col-span-2">
                  Business model
                </dt>
                <dd className="space-y-2.5 text-[16px] leading-[1.65] text-[#425466] sm:col-span-10">
                  <p>
                    <strong className="font-medium text-[#0A2540]">
                      Free to diagnose &amp; simulate:
                    </strong>{" "}
                    Connect read-only Stripe + cost CSV to run Margin X-Ray and compare strategies
                    at $0 (no card required).
                  </p>
                  <p>
                    <strong className="font-medium text-[#0A2540]">
                      One All-Inclusive Usage-Based Plan (metered monthly by active customer count):
                    </strong>{" "}
                    <strong className="font-medium text-[#0A2540]">
                      $0.10 / active customer / month
                    </strong>{" "}
                    ($20/mo minimum up to 200 customers), graduating on Stripe to{" "}
                    <strong className="font-medium text-[#0A2540]">$0.04</strong> (1K–50K) and{" "}
                    <strong className="font-medium text-[#0A2540]">$0.01</strong> (50K–1M+ active
                    users). Includes unlimited Stripe Pricing Test Runs, full rollout CSV, 1-click
                    Stripe setup, live drift tracking, and 24/7 Automatic Spend Guardrails — cancel
                    anytime.
                  </p>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:gap-8">
                <dt className="text-[16px] font-semibold text-[#0A2540] sm:col-span-2">
                  What the demo shows
                </dt>
                <dd className="sm:col-span-10">
                  <ol className="list-decimal space-y-2 pl-5 text-[16px] leading-[1.65] text-[#425466]">
                    <li>
                      <strong className="font-medium text-[#0A2540]">Margin X-Ray:</strong> Syncs
                      all Stripe subscriptions and joins LLM cost CSVs to expose loss-making power
                      users.
                    </li>
                    <li>
                      <strong className="font-medium text-[#0A2540]">Pricing Strategies:</strong>{" "}
                      Recommends the best of 4 Stripe-native models with margin lift, churn risk,
                      live custom sliders, and each plan&apos;s end-user payment journey.
                    </li>
                    <li>
                      <strong className="font-medium text-[#0A2540]">
                        Stripe Pricing Test Run:
                      </strong>{" "}
                      Founder activates Delta metered by active customer count ($0.10/customer,
                      $20/mo min via live Stripe Checkout, card{" "}
                      <span className="font-mono text-[14px]">4242</span>) to run a real Stripe
                      Test Clock — refusing to publish a loss-making flat plan, verifying real
                      cycle-end Invoices for the recommended plan, and unlocking the full
                      account-by-account rollout CSV.
                    </li>
                    <li>
                      <strong className="font-medium text-[#0A2540]">
                        Automatic Spend Guardrail (End-User Experience):
                      </strong>{" "}
                      Simulates a mid-month usage spike across plan types, shows the end-user&apos;s
                      in-app <strong className="font-medium text-[#0A2540]">Top-Up Required</strong>{" "}
                      prompt ($20 or $50 depending on plan) &rarr; live Stripe Checkout &rarr;
                      automatic Stripe Credit Grant on the end-user&apos;s account &rarr; instant
                      access restored.{" "}
                      <span className="text-[#596780]">
                        (Plus{" "}
                        <button
                          type="button"
                          onClick={() => navigateSubView("vision")}
                          className="font-medium text-[#635BFF] hover:underline"
                        >
                          Delta Vision
                        </button>{" "}
                        mapping all 19 AI pricing strategies.)
                      </span>
                    </li>
                  </ol>
                </dd>
              </div>
            </dl>

            {/* Clean Bottom Bar: Reference Links (Vision + Demo Map + FAQ) + Start Demo */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAEEF4] pt-6">
              <div className="flex flex-wrap items-center gap-6 text-[14px]">
                <button
                  onClick={() => navigateSubView("vision")}
                  className="inline-flex items-center gap-1.5 font-medium text-[#635BFF] hover:underline"
                >
                  <Compass className="h-4 w-4" />
                  Delta Vision (19 Strategies)
                </button>
                <button
                  onClick={() => navigateSubView("demo-map")}
                  className="inline-flex items-center gap-1.5 font-medium text-[#635BFF] hover:underline"
                >
                  <Map className="h-4 w-4" />
                  Click-by-Click Demo Map
                </button>
                <button
                  onClick={() => navigateSubView("faq")}
                  className="inline-flex items-center gap-1.5 font-medium text-[#635BFF] hover:underline"
                >
                  <BookOpen className="h-4 w-4" />
                  FAQ &amp; Market Proof
                </button>
                <a
                  href="https://www.linkedin.com/in/priyankboob/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#596780] transition hover:text-[#0A2540]"
                >
                  <User className="h-4 w-4 text-[#635BFF]" />
                  About Me
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                </a>
                <span className="hidden text-[#7A869A] 2xl:inline">
                  · Click the Delta logo anytime to return here.
                </span>
              </div>

              <button
                onClick={onStartDemo}
                className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-6 py-3 text-[15px] font-medium text-white transition hover:bg-[#5249F5]"
              >
                Start Demo
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}

        {subView === "vision" && (
          <VisionPage
            onBackToOverview={() => navigateSubView("summary")}
            onStartDemo={onStartDemo}
          />
        )}

        {subView === "demo-map" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAEEF4] pb-6">
              <div>
                <button
                  onClick={() => setSubView("summary")}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#635BFF] hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Overview
                </button>
                <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.025em] text-[#0A2540]">
                  Click-by-Click Demo Map
                </h1>
                <p className="mt-1.5 text-[16px] text-[#596780]">
                  Every click in Delta mapped to the exact Stripe product firing live and
                  where to verify it on Stripe Dashboard.
                </p>
              </div>
              <button
                onClick={() => setSubView("faq")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-4 py-2 text-[14px] font-medium text-[#0A2540] hover:border-[#635BFF] hover:text-[#635BFF]"
              >
                <BookOpen className="h-4 w-4 text-[#635BFF]" />
                View FAQ &amp; Market Proof
              </button>
            </div>

            <div className="mt-6 overflow-x-auto rounded-xl border border-[#E6EBF1]">
              <table className="w-full text-left text-[15px]">
                <thead className="bg-[#FAFBFD] text-[13px] font-semibold uppercase tracking-wide text-[#596780]">
                  <tr>
                    <th className="px-5 py-3.5">Page &amp; Action</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Touches Stripe?</th>
                    <th className="px-5 py-3.5">Exact Stripe Products Used</th>
                    <th className="px-5 py-3.5">Where to Verify in Stripe Dashboard</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEEF4]">
                  {DEMO_MAP_ROWS.map((row) => {
                    const isLive = row.touchesStripe.startsWith("Yes");
                    return (
                      <tr key={row.step} className="align-top hover:bg-[#FAFBFD]">
                        <td className="px-5 py-4 font-semibold text-[#0A2540]">{row.step}</td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={`inline-block rounded-md px-2.5 py-0.5 text-[13px] font-medium ${
                              isLive
                                ? "bg-[#ECFDF5] text-[#065F46]"
                                : "bg-[#F1F5F9] text-[#596780]"
                            }`}
                          >
                            {row.touchesStripe}
                          </span>
                        </td>
                        <td className="px-5 py-4 leading-relaxed text-[#425466]">{row.products}</td>
                        <td className="px-5 py-4 leading-relaxed text-[#425466]">
                          {row.dashboard}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-[#EAEEF4] pt-6">
              <div className="flex items-center gap-5">
                <button
                  onClick={() => setSubView("summary")}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#596780] hover:text-[#0A2540]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Overview
                </button>
                <Link
                  href="/checklist"
                  className="text-[12px] text-[#B0BAC9] transition hover:text-[#635BFF]"
                  title="Private Hackathon Checklist"
                >
                  · Reference
                </Link>
              </div>
              <button
                onClick={onStartDemo}
                className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-6 py-3 text-[15px] font-medium text-white transition hover:bg-[#5249F5]"
              >
                Start Demo
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {subView === "faq" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAEEF4] pb-6">
              <div>
                <button
                  onClick={() => setSubView("summary")}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#635BFF] hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Overview
                </button>
                <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.025em] text-[#0A2540]">
                  FAQ &amp; Market Proof
                </h1>
                <p className="mt-1.5 text-[16px] text-[#596780]">
                  Key product, business model, privacy, and market-demand questions answered clearly.
                </p>
              </div>
              <button
                onClick={() => setSubView("demo-map")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-4 py-2 text-[14px] font-medium text-[#0A2540] hover:border-[#635BFF] hover:text-[#635BFF]"
              >
                <Map className="h-4 w-4 text-[#635BFF]" />
                View Click-by-Click Demo Map
              </button>
            </div>

            <dl className="divide-y divide-[#EAEEF4]">
              {FAQ_ITEMS.map((item, idx) => (
                <div
                  key={item.q}
                  className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-12 sm:gap-8"
                >
                  <dt className="text-[16px] font-semibold leading-snug text-[#0A2540] sm:col-span-4">
                    <span className="mr-2 font-mono text-[14px] text-[#635BFF]">
                      0{idx + 1}
                    </span>
                    {item.q}
                  </dt>
                  <dd className="text-[16px] leading-[1.68] text-[#425466] sm:col-span-8">
                    {item.a}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex items-center justify-between border-t border-[#EAEEF4] pt-6">
              <div className="flex items-center gap-5">
                <button
                  onClick={() => setSubView("summary")}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#596780] hover:text-[#0A2540]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Overview
                </button>
                <Link
                  href="/checklist"
                  className="text-[12px] text-[#B0BAC9] transition hover:text-[#635BFF]"
                  title="Private Hackathon Checklist"
                >
                  · Reference
                </Link>
              </div>
              <button
                onClick={onStartDemo}
                className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-6 py-3 text-[15px] font-medium text-white transition hover:bg-[#5249F5]"
              >
                Start Demo
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
