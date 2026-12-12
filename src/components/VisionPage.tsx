"use client";

import React from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  Lock,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import DeltaLogo from "@/components/DeltaLogo";

interface VisionPageProps {
  onBackToOverview: () => void;
  onStartDemo: () => void;
}

const BUILDING_BLOCKS = [
  {
    n: "1",
    name: "What they pay for",
    q: "The unit on the invoice.",
    opts: ["access", "seat", "token", "minute", "credit", "action", "outcome", "agent"],
  },
  {
    n: "2",
    name: "How the price is worked out",
    q: "The shape of the bill.",
    opts: ["flat", "per unit", "tiers", "bundle + overage", "fee + usage", "cost + markup"],
  },
  {
    n: "3",
    name: "When and how often they pay",
    q: "Timing and billing period.",
    opts: ["in advance", "after use", "committed upfront", "after the result", "weekly", "monthly", "annually"],
  },
  {
    n: "4",
    name: "Who carries model cost",
    q: "Whose bill moves when model prices move.",
    opts: ["the company", "the customer, passed through", "the customer's own key"],
  },
  {
    n: "5",
    name: "Add-ons",
    q: "Rules on top of any strategy.",
    opts: [
      "free tier",
      "rollover",
      "credits valid 30 / 90 days",
      "auto-recharge",
      "spend caps",
      "minimums",
      "annual prepay discount",
    ],
  },
];

interface StrategyMapItem {
  n: string;
  name: string;
  how: string;
  code: string;
  ex: string;
  liveInDemo?: string;
}

interface StrategyFamily {
  name: string;
  line: string;
  items: StrategyMapItem[];
}

const STRATEGY_FAMILIES: StrategyFamily[] = [
  {
    name: "Pay for access",
    line: "A fixed price, whatever the usage",
    items: [
      {
        n: "01",
        name: "Flat subscription",
        how: "One price a month for a plan.",
        code: "access · flat · in advance · company",
        ex: "Synthesia, Character.ai, Mintlify",
        liveInDemo: "Live in Demo (Baseline)",
      },
      {
        n: "02",
        name: "Per seat",
        how: "A price per user per month.",
        code: "seat · per unit · in advance · company",
        ex: "Harvey, Granola, Fathom, CodeRabbit",
      },
      {
        n: "03",
        name: "Plan with fair-use limits",
        how: "Flat plan with message or time caps.",
        code: "access · flat + caps · in advance · company",
        ex: "Perplexity, Midjourney, Gamma",
      },
      {
        n: "13",
        name: "Bring your own key",
        how: "Customer pays the model provider; you charge for the software.",
        code: "access · flat · in advance · customer's key",
        ex: "Cline, TypingMind, Zed",
      },
      {
        n: "16",
        name: "Price by country",
        how: "Different prices per country or currency.",
        code: "access · per country · in advance · company",
        ex: "Global consumer and prosumer apps",
      },
    ],
  },
  {
    name: "Pay for usage",
    line: "The bill follows what was used",
    items: [
      {
        n: "04",
        name: "Pay as you go",
        how: "Pay per token, minute or request, billed after.",
        code: "token / minute · per unit · after use · company",
        ex: "Retell AI, Deepgram, AssemblyAI",
      },
      {
        n: "05",
        name: "Prepaid credits",
        how: "Buy a credit pack; usage draws it down.",
        code: "credit · per unit · in advance · company",
        ex: "OpenRouter, Poe, Firecrawl",
        liveInDemo: "Live in Demo",
      },
      {
        n: "07",
        name: "Volume tiers",
        how: "The unit price falls as usage grows.",
        code: "unit · tiers · after use · company",
        ex: "ElevenLabs, Deepgram, Browserbase",
      },
      {
        n: "12",
        name: "Model cost plus markup",
        how: "Raw model cost plus a margin, or at cost.",
        code: "token · cost + markup · after use · customer",
        ex: "OpenRouter, Kilo Code, Amp",
      },
      {
        n: "14",
        name: "Different price by model",
        how: "Premium models use more credits.",
        code: "credit · weighted by model · with plan · customer",
        ex: "Poe, Windsurf, Runway",
        liveInDemo: "Live in Demo",
      },
      {
        n: "15",
        name: "Fast vs batch",
        how: "Pay more for fast, less for slow or batch.",
        code: "request · tiered by speed · after use · company",
        ex: "Together AI, Groq, Cursor",
      },
      {
        n: "19",
        name: "Credits by task difficulty",
        how: "Harder tasks use more credits.",
        code: "credit · variable per task · with plan · company",
        ex: "Manus, Lovable, Replit",
      },
    ],
  },
  {
    name: "Mixes",
    line: "A predictable base with usage on top",
    items: [
      {
        n: "06",
        name: "Plan with included usage",
        how: "Plan includes credits; top-ups or overage beyond.",
        code: "credit · bundle + overage · in advance + after · company",
        ex: "Lovable, Bolt, Replit, Emergent, Cursor",
        liveInDemo: "Live in Demo",
      },
      {
        n: "17",
        name: "Seats with a shared pool",
        how: "Each seat adds usage to a team pool.",
        code: "seat + usage · pooled · in advance + after · company",
        ex: "Copy.ai, Fireflies.ai, Hex",
      },
      {
        n: "18",
        name: "Platform fee plus usage",
        how: "A monthly fee, plus metered usage.",
        code: "platform + unit · fee + metered · both · company",
        ex: "Vapi, E2B, Pinecone",
      },
      {
        n: "08",
        name: "Committed spend",
        how: "An annual commitment that usage draws down.",
        code: "$ commitment · commit + overage · upfront · company",
        ex: "PolyAI, Hebbia, Baseten",
      },
    ],
  },
  {
    name: "Pay for results",
    line: "The price follows the work done",
    items: [
      {
        n: "09",
        name: "Per action",
        how: "A fixed price per document, image or task.",
        code: "action · per unit · after use · company",
        ex: "fal, Exa, EvenUp",
      },
      {
        n: "10",
        name: "Per outcome",
        how: "Pay only when the result happens.",
        code: "outcome · per outcome · after result · company",
        ex: "Intercom Fin, Decagon, Sierra",
      },
      {
        n: "11",
        name: "Agent priced like a hire",
        how: "A price per AI agent per month.",
        code: "agent · per agent · in advance · company",
        ex: "Devin, 11x, Artisan",
      },
    ],
  },
];

const ADDONS: { label: string; live?: boolean }[] = [
  { label: "Free tier or free credits" },
  { label: "Daily free credits" },
  { label: "Free trial" },
  { label: "Pay annually, at a discount" },
  { label: "Billed weekly or monthly" },
  { label: "Rollover" },
  { label: "Credits valid for 30 or 90 days" },
  { label: "Auto-recharge" },
  { label: "Spend caps and alerts", live: true },
  { label: "Minimum spend" },
  { label: "Startup discount" },
  { label: "Top-up premium", live: true },
  { label: "Capacity add-ons" },
];

const COST_DRIVERS: {
  trend: "falling" | "new" | "rising";
  title: string;
  text: string;
}[] = [
  {
    trend: "falling",
    title: "Model and compute costs keep falling",
    text: "The same work costs less every few months. Your margin on each customer moves even when your price doesn't.",
  },
  {
    trend: "new",
    title: "New models, new prices",
    text: "Each new model has its own price per token, and customers switch to it. Cost per customer can change overnight.",
  },
  {
    trend: "new",
    title: "New cost inputs keep appearing",
    text: "Tool calls, browsers, code sandboxes, voice minutes, image and video generation, storage. Many aren't tokens, and most pricing ignores them.",
  },
  {
    trend: "rising",
    title: "Agents do longer, multi-step work",
    text: "One request can become dozens of model calls, so the gap between light and heavy users keeps widening.",
  },
  {
    trend: "rising",
    title: "Free startup credits run out",
    text: "Many AI startups run on cloud and model credits at first. Real cost per customer only shows when the credits end.",
  },
  {
    trend: "new",
    title: "Your user base keeps changing",
    text: "New heavy users, new features and new use cases change who costs what. Last quarter's customer mix is not this quarter's.",
  },
];

export default function VisionPage({ onBackToOverview, onStartDemo }: VisionPageProps) {
  return (
    <div className="space-y-14 pb-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={onBackToOverview}
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#635BFF] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Overview
        </button>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-[13px] font-medium text-[#065F46]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0E9F6E]" />4 of 19 strategies live in today&apos;s demo
          </span>
        </div>
      </div>

      {/* Hero Banner — Stripe Navy (#0A2540) */}
      <section className="rounded-2xl bg-[#0A2540] px-8 py-12 text-white shadow-sm sm:px-14 sm:py-16">
        <div className="flex flex-wrap items-center gap-3">
          <DeltaLogo size={32} variant="dark" />
          <span className="text-[22px] font-semibold tracking-[-0.02em] text-white">Delta</span>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-[13px] font-medium text-[#A9B7C6]">
            Beyond the Demo · Product Vision
          </span>
        </div>

        <h1 className="mt-7 max-w-4xl text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] text-white sm:text-[52px]">
          Every AI company is running a pricing experiment it can&apos;t see.
        </h1>

        <p className="mt-5 max-w-3xl text-[18px] leading-[1.6] text-[#CBD5E1]">
          Today&apos;s demo runs 4 of the{" "}
          <strong className="font-semibold text-white">19 pricing strategies</strong> AI companies
          use, end to end on Stripe. But in AI, the cost of serving each customer keeps moving: new
          models, new cost inputs like tool calls and agent runs, falling compute prices, and a user
          base that changes every month. Founders need to keep every customer&apos;s margin healthy
          against their latest cost drivers, and price for it. Delta does that continuously: it
          learns from the public pricing of every AI-native company and, with permission, from the
          companies that use it. Then it tells each founder which price to run next, how much MRR it
          adds, and sets it up in Stripe.
        </p>

        {/* 3 Stripe-Sourced Proof Stats */}
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="border-t border-white/15 pt-5">
            <div className="text-[38px] font-semibold tracking-tight text-[#5FD3AE]">56%</div>
            <p className="mt-1.5 text-[15px] leading-[1.5] text-[#CBD5E1]">
              of AI company leaders use hybrid pricing; 38% use pure usage-based pricing
            </p>
          </div>
          <div className="border-t border-white/15 pt-5">
            <div className="text-[38px] font-semibold tracking-tight text-[#5FD3AE]">2 of 3</div>
            <p className="mt-1.5 text-[15px] leading-[1.5] text-[#CBD5E1]">
              Forbes AI 50 companies use some form of usage-based pricing
            </p>
          </div>
          <div className="border-t border-white/15 pt-5">
            <div className="text-[38px] font-semibold tracking-tight text-[#5FD3AE]">78%</div>
            <p className="mt-1.5 text-[15px] leading-[1.5] text-[#CBD5E1]">
              of the Forbes AI 50 run on Stripe, so the data Delta needs already sits there
            </p>
          </div>
        </div>

        <p className="mt-6 text-[12px] text-[#8FA0B5]">
          Source: Stripe survey and Stripe blog, cited at the bottom of this page.
        </p>
      </section>

      {/* The Problem */}
      <section className="grid grid-cols-1 items-end gap-6 border-b border-[#EAEEF4] pb-12 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            The problem
          </p>
          <h2 className="mt-2.5 text-[30px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0A2540] sm:text-[34px]">
            Pricing is set once by gut, and the cost of a wrong price shows up a quarter later.
          </h2>
        </div>
        <p className="text-[16px] leading-[1.68] text-[#425466] lg:col-span-6">
          Model prices change every few months. One customer uses ten times what another does on the
          same plan. Most founders copy a competitor&apos;s pricing page, then can&apos;t tell which
          customers lose them money, which ones would pay more, or what a change would do before
          they make it.
        </p>
      </section>

      {/* The 5 Building Blocks */}
      <section className="space-y-6">
        <div className="max-w-3xl">
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            The building blocks
          </p>
          <h2 className="mt-2 text-[30px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0A2540] sm:text-[34px]">
            Every AI price is five choices put together.
          </h2>
          <p className="mt-2.5 text-[16px] leading-[1.65] text-[#425466]">
            Pick one answer to each question and you have a pricing strategy. Small tweaks on top
            matter as much as the strategy itself: billing weekly or annually, credits that expire
            after 30 or 90 days, a discount for paying upfront. Each one changes margin and cash
            flow, and Delta tests them too.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {BUILDING_BLOCKS.map((b) => (
            <div
              key={b.n}
              className="flex flex-col gap-2.5 rounded-xl border border-[#E6EBF1] bg-[#FAFBFD] p-5"
            >
              <span className="font-mono text-[26px] font-semibold leading-none text-[#635BFF]">
                0{b.n}
              </span>
              <h3 className="text-[17px] font-semibold leading-snug text-[#0A2540]">{b.name}</h3>
              <p className="text-[14px] leading-relaxed text-[#596780]">{b.q}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {b.opts.map((opt) => (
                  <span
                    key={opt}
                    className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[12px] font-medium text-[#4338CA]"
                  >
                    {opt}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* The Map — 19 Ways AI Companies Charge */}
      <section className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
              The map
            </p>
            <h2 className="mt-2 text-[30px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0A2540] sm:text-[34px]">
              19 ways AI companies charge today, in four families.
            </h2>
            <p className="mt-2.5 text-[16px] leading-[1.65] text-[#425466]">
              Built from the public pricing pages of AI companies across app builders, voice,
              coding, support and infrastructure. Most companies run one main strategy and borrow
              from a second. This is today&apos;s map, not a fixed list: as cost drivers change, new
              strategies appear, and they almost always fit into one of these four families. Delta
              adds each one as it shows up in public pricing and in its customers&apos; data.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-[#ECFDF5] px-3.5 py-2 text-[13px] font-medium text-[#065F46]">
            <span className="h-2 w-2 rounded-full bg-[#0E9F6E]" />
            Highlighted cards are live in today&apos;s Stripe Sandbox demo
          </div>
        </div>

        <div className="space-y-8">
          {STRATEGY_FAMILIES.map((family) => (
            <div key={family.name} className="space-y-4">
              <div className="flex flex-wrap items-baseline gap-3 border-b border-[#EAEEF4] pb-2.5">
                <h3 className="text-[20px] font-semibold text-[#0A2540]">{family.name}</h3>
                <span className="text-[15px] text-[#596780]">{family.line}</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {family.items.map((item) => {
                  const isLive = Boolean(item.liveInDemo);
                  return (
                    <div
                      key={item.n}
                      className={`flex flex-col gap-2 rounded-xl border p-4 transition ${
                        isLive
                          ? "border-emerald-300 bg-[#F7FDF9] shadow-[0_1px_3px_rgba(14,159,110,0.08)]"
                          : "border-[#E6EBF1] bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[12px] font-semibold ${
                              isLive
                                ? "bg-[#0E9F6E] text-white"
                                : "bg-[#0A2540] text-white"
                            }`}
                          >
                            {item.n}
                          </span>
                          <span className="text-[16px] font-semibold leading-tight text-[#0A2540]">
                            {item.name}
                          </span>
                        </div>
                      </div>

                      {isLive && (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46] ring-1 ring-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#0E9F6E]" />
                            {item.liveInDemo}
                          </span>
                        </div>
                      )}

                      <p className="text-[14px] leading-relaxed text-[#425466]">{item.how}</p>
                      <p className="font-mono text-[11px] leading-relaxed text-[#0B6E55]">
                        {item.code}
                      </p>
                      <p className="mt-auto pt-1 text-[13px] text-[#596780]">{item.ex}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* 13 Add-ons Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E6EBF1] bg-[#FAFBFD] px-5 py-4">
          <span className="mr-2 text-[14px] font-semibold text-[#0A2540]">
            Add-ons on top of any strategy:
          </span>
          {ADDONS.map((addon) => (
            <span
              key={addon.label}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${
                addon.live
                  ? "bg-[#ECFDF5] text-[#065F46] ring-1 ring-emerald-200"
                  : "bg-white text-[#425466] ring-1 ring-[#E2E8F0]"
              }`}
            >
              {addon.live && <span className="h-1.5 w-1.5 rounded-full bg-[#0E9F6E]" />}
              {addon.label}
            </span>
          ))}
        </div>
      </section>

      {/* Why It Never Stops — Cost Drivers */}
      <section className="space-y-6">
        <div className="max-w-3xl">
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            Why it never stops
          </p>
          <h2 className="mt-2 text-[30px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0A2540] sm:text-[34px]">
            Your cost drivers never sit still.
          </h2>
          <p className="mt-2.5 text-[16px] leading-[1.65] text-[#425466]">
            In SaaS, serving one more customer cost almost nothing, so a price could last years. In
            AI, every customer has a real cost, and what drives it keeps changing: which models they
            use, which tools agents call, how long tasks run, and who your heaviest users are.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COST_DRIVERS.map((driver) => (
            <div
              key={driver.title}
              className="flex flex-col gap-2.5 rounded-xl border border-[#E6EBF1] bg-white p-5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    driver.trend === "falling"
                      ? "bg-[#ECFDF5] text-[#0E9F6E]"
                      : driver.trend === "rising"
                      ? "bg-[#FEF2F2] text-[#DC2626]"
                      : "bg-[#EEF2FF] text-[#635BFF]"
                  }`}
                >
                  {driver.trend === "falling" ? (
                    <TrendingDown className="h-4 w-4" />
                  ) : driver.trend === "rising" ? (
                    <TrendingUp className="h-4 w-4" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </span>
                <h3 className="text-[16px] font-semibold leading-snug text-[#0A2540]">
                  {driver.title}
                </h3>
              </div>
              <p className="text-[14px] leading-relaxed text-[#425466]">{driver.text}</p>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-[#E6EBF1] bg-[#FAFBFD] px-5 py-4">
          <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-[#635BFF]" />
          <p className="text-[15px] leading-[1.6] text-[#425466]">
            So the job is continuous: keep every customer&apos;s margin healthy against your latest
            cost drivers and your current user base, and adjust pricing when they shift. Delta runs
            that check every month and tells the founder when to change and what to change to.
          </p>
        </div>
      </section>

      {/* The Intelligence and the Moat */}
      <section className="space-y-6">
        <div className="max-w-3xl">
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            The intelligence and the moat
          </p>
          <h2 className="mt-2 text-[30px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0A2540] sm:text-[34px]">
            An AI-native pricing brain that gets smarter with every company.
          </h2>
          <p className="mt-2.5 text-[16px] leading-[1.65] text-[#425466]">
            Today Delta recommends from rules and simulations. Over time it learns what actually
            works, from two kinds of data.
          </p>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_36px_1fr_36px_1fr]">
          {/* Card 1: Public pricing data */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#E6EBF1] bg-white p-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#635BFF]">
                <Database className="h-4 w-4" />
              </span>
              <div className="text-[15px] font-semibold text-[#0A2540]">
                1 · Public pricing data
              </div>
            </div>
            <p className="text-[14px] leading-relaxed text-[#425466]">
              The public pricing pages, plans and model price lists of every AI-native company, kept
              up to date. Anyone can collect this. It&apos;s where Delta starts.
            </p>
          </div>

          {/* Arrow 1 */}
          <div className="hidden items-center justify-center lg:flex">
            <ArrowRight className="h-5 w-5 text-[#635BFF]" />
          </div>

          {/* Card 2: Private pricing data: the moat */}
          <div className="flex flex-col gap-3 rounded-xl bg-[#0A2540] p-6 text-white">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#5FD3AE]">
                <Lock className="h-4 w-4" />
              </span>
              <div className="text-[15px] font-semibold text-[#5FD3AE]">
                2 · Private pricing data: the moat
              </div>
            </div>
            <p className="text-[14px] leading-relaxed text-[#CBD5E1]">
              Companies that connect Stripe to Delta add what they charge, what it costs them, and
              what happened after each price change. No one else has this. It is shared only as
              anonymised patterns, never company by company.
            </p>
          </div>

          {/* Arrow 2 */}
          <div className="hidden items-center justify-center lg:flex">
            <ArrowRight className="h-5 w-5 text-[#635BFF]" />
          </div>

          {/* Card 3: Better recommendations */}
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-[#ECFDF5] p-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#0E9F6E]">
                <RefreshCw className="h-4 w-4" />
              </span>
              <div className="text-[15px] font-semibold text-[#065F46]">
                3 · Better recommendations
              </div>
            </div>
            <p className="text-[14px] leading-relaxed text-[#065F46]">
              Every change a founder makes, and its real result in Stripe, sharpens the next
              recommendation for every company of that type.
            </p>
          </div>
        </div>

        <p className="text-center text-[15px] font-semibold tracking-[-0.01em] text-[#0A2540]">
          More companies → better data → better recommendations → more companies.
        </p>
      </section>

      {/* How Delta Works — In -> Delta -> Out */}
      <section className="space-y-6">
        <div className="max-w-3xl">
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            How Delta works
          </p>
          <h2 className="mt-2 text-[30px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0A2540] sm:text-[34px]">
            Three inputs, one recommendation, applied in Stripe.
          </h2>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_36px_1fr_36px_1fr]">
          {/* IN */}
          <div className="flex flex-col gap-3">
            <span className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#596780]">
              In
            </span>
            <div className="rounded-xl border border-[#E6EBF1] bg-white p-4">
              <div className="text-[15px] font-semibold text-[#0A2540]">
                Stripe data, read-only
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#425466]">
                Customers, subscriptions, invoices, meters and usage, credit grants, one-time
                top-ups, failed payments, countries.
              </p>
            </div>
            <div className="rounded-xl border border-[#E6EBF1] bg-white p-4">
              <div className="text-[15px] font-semibold text-[#0A2540]">Cost data</div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#425466]">
                Public per-token prices for every model from OpenRouter, plus the founder&apos;s
                own cost per customer as a CSV, if they share it.
              </p>
            </div>
            <div className="rounded-xl border border-[#E6EBF1] bg-white p-4">
              <div className="text-[15px] font-semibold text-[#0A2540]">
                AI insight + a few founder answers
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#425466]">
                Delta&apos;s AI answers most questions itself from public pricing data and patterns
                across its customers. The founder adds only what data can&apos;t show: their goal,
                how much price change their customers will accept, and what matters most to them.
              </p>
            </div>
          </div>

          {/* Arrow 1 */}
          <div className="hidden items-center justify-center lg:flex">
            <ArrowRight className="h-5 w-5 text-[#635BFF]" />
          </div>

          {/* DELTA ENGINE */}
          <div className="flex flex-col gap-3">
            <span className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#596780]">
              Delta
            </span>
            <div className="flex flex-1 flex-col justify-between gap-4 rounded-xl bg-[#0A2540] p-6 text-white">
              <div>
                <div className="text-[15px] font-semibold text-[#5FD3AE]">
                  1 · Tag the strategy
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#CBD5E1]">
                  Which strategy they run today, read from how Stripe bills.
                </p>
              </div>
              <div>
                <div className="text-[15px] font-semibold text-[#5FD3AE]">
                  2 · Find the signals
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#CBD5E1]">
                  Revenue concentration, bill swings, top-ups undercutting plans, failed usage
                  invoices, margin by customer.
                </p>
              </div>
              <div>
                <div className="text-[15px] font-semibold text-[#5FD3AE]">3 · Pick one change</div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#CBD5E1]">
                  Tune a price, add an add-on, or switch strategy.
                </p>
              </div>
              <div>
                <div className="text-[15px] font-semibold text-[#5FD3AE]">4 · Simulate it</div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#CBD5E1]">
                  On every real customer: who pays more, who pays less, and the margin if costs were
                  shared.
                </p>
              </div>
            </div>
          </div>

          {/* Arrow 2 */}
          <div className="hidden items-center justify-center lg:flex">
            <ArrowRight className="h-5 w-5 text-[#635BFF]" />
          </div>

          {/* OUT */}
          <div className="flex flex-col gap-3">
            <span className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#596780]">
              Out
            </span>
            <div className="rounded-xl border border-[#E6EBF1] bg-white p-4">
              <div className="text-[15px] font-semibold text-[#0A2540]">One recommendation</div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#425466]">
                In plain words, with the reasons from their own data.
              </p>
            </div>
            <div className="rounded-xl border border-[#E6EBF1] bg-white p-4">
              <div className="text-[15px] font-semibold text-[#0A2540]">
                Impact, customer by customer
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#425466]">
                Revenue, and margin when costs are shared, before anything changes.
              </p>
            </div>
            <div className="rounded-xl border border-[#E6EBF1] bg-white p-4">
              <div className="text-[15px] font-semibold text-[#0A2540]">
                Set up in Stripe, in one click
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#425466]">
                New prices, meters, credit grants, billing alerts or quotes. Webhooks then compare
                real results with the simulation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Worked Example — Voice AI (Live Demo Sample) */}
      <section className="space-y-5">
        <div>
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            Worked example
          </p>
          <h2 className="mt-2 text-[30px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#0A2540] sm:text-[34px]">
            A voice AI company on a flat $99 plan.
          </h2>
          <p className="mt-1.5 text-[15px] text-[#596780]">
            Delta&apos;s sample voice AI company from the live demo: 18 customers on Stripe. Sample
            data, run through the same engine as the demo.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#E6EBF1] bg-white p-6">
            <div className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[#596780]">
              Stripe shows
            </div>
            <p className="mt-2.5 text-[16px] leading-[1.58] text-[#0A2540]">
              Flat $99 a month, unlimited minutes. MRR is $1,782 at a 37.6% margin, and 4 of the 18
              customers cost more than they pay.
            </p>
          </div>

          <div className="rounded-xl border border-[#E6EBF1] bg-white p-6">
            <div className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[#596780]">
              Delta recommends
            </div>
            <p className="mt-2.5 text-[16px] leading-[1.58] text-[#0A2540]">
              Prepaid credits with metered voice minutes, and a separate meter for premium voice
              models. Light users keep a familiar base price.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-[#ECFDF5] p-6">
            <div className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[#065F46]">
              Projected MRR
            </div>
            <div className="mt-2 text-[30px] font-semibold tracking-tight text-[#0E9F6E]">
              +$2,187 / month
            </div>
            <p className="mt-1.5 text-[15px] leading-[1.5] text-[#065F46]">
              MRR from $1,782 to $3,969, margin from 37.6% to 72%, and no customer losing money.
              Shown before anything changes in Stripe.
            </p>
          </div>
        </div>
      </section>

      {/* How Delta Makes Money + Why Stripe, Why Now */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E6EBF1] bg-[#FAFBFD] p-7">
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            How Delta makes money
          </p>
          <h3 className="mt-2 text-[24px] font-semibold leading-snug text-[#0A2540]">
            Free to diagnose. Paid to act.
          </h3>
          <p className="mt-3 text-[16px] leading-[1.65] text-[#425466]">
            The Margin X-Ray, strategy tag, signals, and interactive simulator are free. One
            all-inclusive usage-based plan — metered monthly on Stripe at{" "}
            <strong className="font-medium text-[#0A2540]">
              $0.10 / active customer / month ($20/mo min up to 200 customers)
            </strong>{" "}
            and graduating down to{" "}
            <strong className="font-medium text-[#0A2540]">$0.04 → $0.01</strong> at scale —
            unlocks unlimited Stripe Pricing Test Runs, full rollout reports, 1-click Stripe setup,
            live drift tracking, and 24/7 Automatic Spend Guardrails (cancel anytime).
          </p>
          <p className="mt-3 text-[16px] leading-[1.65] text-[#425466]">
            <strong className="font-medium text-[#0A2540]">Later, as adoption grows:</strong> a
            share of the margin Delta recovers. Delta earns when the founder earns.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6EBF1] bg-[#FAFBFD] p-7">
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#635BFF]">
            Why Stripe, why now
          </p>
          <h3 className="mt-2 text-[24px] font-semibold leading-snug text-[#0A2540]">
            Stripe can bill any price. Nobody tells the founder which one.
          </h3>
          <p className="mt-3 text-[16px] leading-[1.65] text-[#425466]">
            Meters, credit grants, Metronome and token billing make any of the 19 strategies
            possible on Stripe. Delta is the decision layer on top: a Stripe App on a read-only key
            that turns billing data into the next pricing change, and drives more usage of Stripe
            Billing with every change it applies.
          </p>
        </div>
      </section>

      {/* Where This Goes — Dark Closing Card */}
      <section className="rounded-2xl bg-[#0A2540] px-8 py-11 text-white sm:px-12 sm:py-14">
        <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.06em] text-[#5FD3AE]">
          Where this goes
        </p>
        <h2 className="mt-3 max-w-4xl text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] text-white sm:text-[38px]">
          From one recommendation to a pricing co-pilot that runs all year.
        </h2>
        <p className="mt-4 max-w-4xl text-[17px] leading-[1.65] text-[#CBD5E1]">
          Delta becomes the AI-native pricing brain for AI companies. It knows the public pricing of
          every AI company, learns from the private data of every company that uses it, and tells
          each founder what to change next as their cost drivers and customers change. The 19
          strategies are where it starts, not where it stops.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            onClick={onStartDemo}
            className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-6 py-3 text-[15px] font-medium text-white transition hover:bg-[#5249F5]"
          >
            Experience the Live Demo
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            onClick={onBackToOverview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-5 py-3 text-[14px] font-medium text-[#CBD5E1] transition hover:border-white/40 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Overview
          </button>
        </div>
      </section>

      {/* Sources Footer */}
      <footer className="space-y-1.5 border-t border-[#EAEEF4] pt-6 text-[13px] leading-relaxed text-[#596780]">
        <div className="font-semibold text-[#0A2540]">Sources</div>
        <div>
          56% hybrid, 38% usage-based: Stripe survey, in &ldquo;Pricing AI products: Lessons from
          leading AI companies&rdquo; —{" "}
          <a
            href="https://stripe.com/guides/pricing-ai-products-lessons-from-leading-ai-companies"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#635BFF] hover:underline"
          >
            stripe.com/guides/pricing-ai-products-lessons-from-leading-ai-companies
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div>
          78% of the Forbes AI 50 on Stripe: &ldquo;A framework for pricing AI products&rdquo; —{" "}
          <a
            href="https://stripe.com/blog/a-framework-for-pricing-ai-products"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#635BFF] hover:underline"
          >
            stripe.com/blog/a-framework-for-pricing-ai-products
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div>
          Two-thirds of the Forbes AI 50 use usage-based pricing: &ldquo;The &apos;alien&apos;
          economics of AI monetization&rdquo; —{" "}
          <a
            href="https://stripe.com/blog/economics-of-ai-monetization"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#635BFF] hover:underline"
          >
            stripe.com/blog/economics-of-ai-monetization
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div className="pt-1 text-[#7A869A]">
          Company examples are from public pricing pages, checked 8–9 Dec 2026. The worked example
          uses Delta&apos;s sample voice AI company from the live demo, not real customer data.
        </div>
      </footer>
    </div>
  );
}
