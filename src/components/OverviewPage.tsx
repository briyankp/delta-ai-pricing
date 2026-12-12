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
    a: "Yes. Bessemer Venture Partners and ICONIQ benchmarks show AI-native gross margins average 45%–52% (vs. 75%–85% in traditional SaaS) because heavy users burn 5–10× their flat subscription in model costs. Cursor, Replit, and Bolt.new all suffered public backlash when forced off flat unlimited plans; Stripe's own AI Pricing Guide shows 56% of AI leaders already moved to hybrid pricing; and Stripe's hackathon FAQ #19 literally asks how to stop one heavy user from losing you money.",
  },
  {
    q: "Why can't a founder or CFO just do this margin analysis in Excel or Google Sheets?",
    a: "Spreadsheets break in three places: (1) Stale data — AI usage and model mixes shift weekly, and nobody manually exports Stripe + OpenRouter CSVs every Friday. (2) No Stripe verification — Excel can multiply units × rate, but cannot catch broken graduated tiers, misconfigured Credit Grants, or invoice rounding bugs inside Stripe before Day 30. (3) Zero runtime action — Excel won't pause a runaway user at 3 AM on Sunday and trigger a $20/$50 Stripe Checkout top-up.",
  },
  {
    q: "LLM token prices drop 70–80% every year — won't this problem disappear on its own?",
    a: "The exact opposite happens (Jevons Paradox). As base token prices fall, AI startups ship longer multi-step agent loops, flagship reasoning models (GPT-5 Pro), realtime voice, tool calls, and sandboxes that consume 20–100× more units per task — creating a 10–45× cost gap between standard and flagship models. Every time OpenAI, Anthropic, or Google shifts prices, a startup's existing pricing page goes stale overnight, creating recurring demand for Delta.",
  },
  {
    q: "Why doesn't Stripe Billing, Metronome, Orb, Lago, or Autumn already solve this?",
    a: "Stripe Billing, Metronome, Orb, Lago, and Autumn are billing execution and infrastructure layers — they meter and bill whatever pricing structure you have already decided, after usage happens. Delta is forward-looking and sits one step before Autumn and billing infrastructure: we continually monitor external AI cost drivers and per-customer margins (which Stripe FAQ #12 notes Stripe doesn't see), recommend the best pricing strategy before you build, verify real future Stripe invoices via Test Clocks, and guard margins live. Best of all, Stripe wins whenever Delta wins because every Delta recommendation moves startups off flat plans onto higher-value Stripe Billing Meters, Credit Grants, and Checkout.",
  },
  {
    q: "Who is the exact economic buyer inside the company — Founder, CFO, PM, or CTO?",
    a: "We start with Seed & early-stage founders of AI app builders / vibe-coding apps (0–500 customers): the CEO / Co-Founder owns pricing directly and personally feels the Stripe vs. OpenAI bill shock every month. As those same customers scale into Series A–B (500–50K+ users), the Head of Finance / CFO champions Delta for 65%+ board-ready gross margins — while the CTO loves zero billing engineering sprints and zero prompt/API-key exposure.",
  },
  {
    q: "Why start with Seed & early-stage vibe-coding / AI app builders first — and how do you expand?",
    a: "Focus wins early: AI app builders and coding agents have the sharpest model-cost spread (10–45× gap between quick edits and heavy agent builds), launch on copied flat $20/mo plans with no pricing team, and swipe a card immediately at $20/mo on Stripe. From this wedge we expand vertically into Voice AI (e.g., Retell) and outcome-based AI (e.g., Intercom Fin), and expand naturally into Series A & B as our early customers grow from 200 to 50K–1M active users — with zero enterprise RFP needed on Day 1.",
  },
  {
    q: "How big is the market opportunity? (Bottom-up math)",
    a: "Wedge #1 — Pure-play AI startups ($36M ARR initial SAM): There are 25,000+ funded AI-native companies globally (growing 40%+ YoY), with 78% of the Forbes AI 50 already on Stripe. Under Delta's active-customer tiers, a Seed startup (200–1K users) pays $20–$100/mo ($240–$1,200/yr), a Series A startup (5K–10K users) pays $260–$460/mo ($3.1K–$5.5K/yr), and a Series B winner (50K–250K users) pays $2,060–$4,060/mo ($24.7K–$48.7K/yr) — averaging ~$600/mo ($7.2K blended ACV). Just 5,000 AI startups × $7.2K/yr = $36M ARR initial wedge. How it scales into a $500M+ category: (1) Every SaaS company is evolving into an AI company — 100,000+ SaaS businesses globally are bolting on AI agents and features and hitting the exact same variable-cost margin problem on Stripe. (2) Enterprise ACV jumps 5–10× ($50K–$250K/yr) as larger companies adopt multi-model cost connectors and an optional share of recovered margin where Delta earns directly when the founder earns. (3) Category ownership — anonymised cross-company pricing, margin, and churn data positions Delta as the pricing intelligence layer across the AI economy.",
  },
  {
    q: "Why keep Margin X-Ray and the 4-strategy Simulator free instead of charging upfront?",
    a: "No founder enters a credit card before knowing if they have a margin leak. Giving the Margin X-Ray and strategy simulator for free (just like Stripe Tax's free threshold monitoring) delivers a 60-second 'Aha!' moment exposing exact power-user losses — making the $20/mo upgrade to unlock real Stripe Test Clock verification, full rollout CSV, 1-click Stripe provisioning, and 24/7 Automatic Spend Guardrails a clear no-brainer.",
  },
  {
    q: "Isn't $0.10/active customer ($20/mo min) too cheap for a pricing tool that saves thousands?",
    a: "It is deliberately frictionless at Seed and automatically lucrative at scale — the classic Stripe PLG playbook. Up to 200 users, $20/mo is an instant card swipe with zero sales cycle. Because Delta is metered natively on Stripe graduated tiers ($0.10 first 1K → $0.04 next 49K → $0.01 for 50K–1M+ active users), a startup growing to 50K active users automatically pays $2,060/mo ($24.7K/yr), and at 1M users pays $11,560/mo ($138K/yr) — driving 130%+ Net Dollar Retention without renegotiating a contract.",
  },
  {
    q: "Why would a founder subscribe monthly instead of paying once for a single pricing audit?",
    a: "Because AI pricing is never set-and-forget. Delta delivers value on three continuous cycles — all inside one cancel-anytime plan: (1) Every day: 24/7 Automatic Spend Guardrails catch sudden usage spikes mid-month and trigger instant $20/$50 Stripe Checkout top-ups, paying for Delta the first time it stops a runaway account. (2) Every month: Live Margin X-Ray tracks real Stripe invoices vs. predictions and flags grandfathered accounts ready for renewal migration. (3) Every quarter: Model providers drop new models or shift token rates and startups ship heavier features, so founders re-run unlimited Stripe Pricing Test Runs and publish updates in 1 click.",
  },
  {
    q: "Why charge per active customer today instead of a % of recovered margin?",
    a: "Starting with per-active-customer metering on Stripe avoids endless early CFO attribution disputes ('Did margin rise because of Delta or because we optimized our prompt?'). It is 100% transparent, auditable on every invoice, predictable for finance teams, and scales linearly with customer growth. Later, as adoption matures and Delta holds verified before/after Stripe invoice baselines, we can add an optional enterprise margin-share tier where Delta earns directly when the founder earns.",
  },
  {
    q: "What is Delta's long-term defensible moat?",
    a: "Cross-company AI pricing and margin intelligence. Public pricing pages are where Delta starts, and anyone can scrape them. The moat is private outcome data: companies connecting Stripe to Delta contribute anonymised patterns of what they charged, what it cost them, and what happened to gross margin and churn after each pricing change across all 19 AI pricing strategies. No single startup or passive billing tool has that dataset — creating a compounding flywheel: more companies → better data → better recommendations → more companies.",
  },
  {
    q: "Why does the Stripe Pricing Test Run verify 3 user profiles instead of all customers?",
    a: "Stripe's Test Clocks API enforces a hard limit of 3 customers per Test Clock. Instead of picking randomly, Delta sorts your cohort by AI cost and selects the 3 boundary percentiles — 15th percentile (Light), 50th percentile (Median), and #1 heaviest account (p99) — to prove Base + Credit Grants, Tier 1 exhaustion, and Tier 2 volume discounts inside Stripe's own billing engine in one clock advance. Once Stripe proves the math on real future invoices, Delta projects that verified pricing across every account in your Rollout Report.",
  },
  {
    q: "Won't switching from flat pricing to metered cause customer backlash and churn?",
    a: "Yes — if done recklessly overnight. Delta builds three rollout safeguards in by default: (1) Grandfathering by default — publishing launches the new Stripe plan only for new signups while existing subscribers keep their old price until you approve renewal migration. (2) Account-by-Account Rollout CSV — shows exactly who sees zero bill change (e.g., light users staying at $20) vs. which heavy accounts need advance renewal notice. (3) Multi-Meter fairness — charges costly models separately so light users stay affordable instead of subsidizing heavy users.",
  },
  {
    q: "Do startups need to share user prompts, code, or LLM API keys with Delta?",
    a: "Never — Delta uses a zero-prompt, zero-key architecture. We never sit in your LLM inference path and never ask for prompts, customer code, or OpenAI/Anthropic keys. We only need two lightweight fields per account: customer_id and ai_cost_usd — uploaded via CSV from OpenRouter, Helicone, or Langfuse today, or synced via read-only cost APIs in production.",
  },
  {
    q: "Who controls the end-user UX — and what hard guardrails does Delta enforce?",
    a: "The founder owns 100% of end-user UX, backed by two backend-enforced guardrails: (1) Pre-Launch Margin Guard — Delta always runs the live Stripe Test Clock so you see real invoices, and blocks accidentally publishing a plan live if any profile loses money below your margin floor (until you adjust rates or intentionally lower your floor). (2) Automatic Spend Guardrail — when a live account dips below floor mid-month, Delta flags it as Top-Up Required and provides a live $20/$50 Stripe Checkout link; the founder chooses Pause & Prompt Top-Up (default) or Economy Model Fallback, and Stripe's webhook automatically issues a real Credit Grant to restore access the instant payment succeeds.",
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
                    Starting wedge: Seed &amp; early-stage AI app-builder / vibe-coding founders
                  </strong>{" "}
                  globally (e.g., Emergent, Lovable, Bolt archetype) — expanding next into{" "}
                  <strong className="font-medium text-[#0A2540]">Voice AI</strong> (e.g., Retell)
                  and <strong className="font-medium text-[#0A2540]">outcome-based AI</strong>{" "}
                  (e.g., Intercom Fin), and growing naturally with them into{" "}
                  <strong className="font-medium text-[#0A2540]">Series A &amp; B</strong> as their
                  customer bases scale.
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
                      {String(idx + 1).padStart(2, "0")}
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
