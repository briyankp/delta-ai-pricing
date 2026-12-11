"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, CheckCircle2, Clock, ExternalLink, MapPin, ShieldCheck } from "lucide-react";
import DeltaLogo from "@/components/DeltaLogo";

const RUBRIC_ROWS = [
  {
    criterion: "Global customers (no domestic India/UPI)",
    status: "Strong Pass",
    evidence:
      "Global Seed–Series B AI-native companies (US, UK, EU, Singapore) billed in USD — AI app builders (Emergent, Lovable), voice AI (Retell), outcome AI (Intercom Fin).",
  },
  {
    criterion: "Only India-supported Stripe APIs (no US-only previews)",
    status: "Strong Pass",
    evidence:
      "100% live on India Sandbox acct_1Ul3hpSjUrbbzuLR using Billing Subscriptions, Billing Meters + Events, Graduated Tiered Prices, Credit Grants, Test Clocks, Checkout, Invoices & Webhooks.",
  },
  {
    criterion: "Originality (unique customer & angle in Delhi)",
    status: "Strong Pass",
    evidence:
      "Combines per-customer AI margin X-ray + Stripe's own Track 1 dream prompt (Test-Clock billing verification) + HTTP 403 pre-launch gate + end-user Checkout Credit Grant guardrail + 19-strategy Delta Vision.",
  },
  {
    criterion: "Depth of Stripe usage (2+ products working together)",
    status: "Strong Pass",
    evidence:
      "6 real Stripe products orchestrated end-to-end across 2 distinct Stripe Customers: startup buyer Alex Chen (VibeStack AI) and end-user Devon Brooks (Northstar Labs).",
  },
  {
    criterion: "Hard Trust Mechanism (rules the software cannot break)",
    status: "Strong Pass",
    evidence:
      "Rule 1: Server-side HTTP 403 blocks accidental live publishing if any real Test-Clock invoice falls below CFO floor. Rule 2: Deterministic Top-Up Required → live Checkout → automatic Credit Grant.",
  },
  {
    criterion: "Working end-to-end demo (test card charged + visible reaction)",
    status: "Strong Pass",
    evidence:
      "Two live card 4242 Checkouts: (1) $20/mo plan activation unlocking Test Clock + 32 rollout rows, and (2) $20/$50 end-user top-up issuing a real Stripe Credit Grant and restoring Active status.",
  },
  {
    criterion: "Real-world use & pricing (named global customer + price)",
    status: "Strong Pass",
    evidence:
      "Free to diagnose & simulate → One all-inclusive usage-based plan metered on Stripe: $0.10/active customer/mo ($20/mo min up to 200 customers), graduating to $0.04 (1K–50K) and $0.01 (50K–1M+).",
  },
];

const DEPTH_BENCHMARKS = [
  {
    source: "Stripe Dec 10 Email · Depth Benchmark #1",
    quote:
      "A tool for EV charging networks in Europe that shows which fleet customers lose them money, tests a new tiered rate on last quarter's real charging sessions, then moves fleets to it with notice. Built on Billing meters, tiered prices, invoice previews and Subscription Schedules.",
    deltaMatch:
      "Delta does this exact pattern for global AI-native startups: Margin X-Ray exposes loss-making power users, Pricing Strategies benchmarks 4 Stripe-native tiered/hybrid models on real customer usage, Test Clocks verify real Stripe invoices, and Publishing keeps existing customers grandfathered with a Rollout CSV for renewal notice.",
  },
  {
    source: "Stripe Dec 10 Email · Depth Benchmark #2",
    quote:
      "A tool for café and gym franchise brands in the US and UK... fast-forwards 12 months with test clocks to catch any invoice that breaks the agreement. Built on Billing meters, Subscription Schedules, test clocks and Invoicing.",
    deltaMatch:
      "Delta runs a real Stripe Test Clock across Light, Median, and Heavy user profiles, audits the actual cycle-end Stripe Invoices against the CFO's margin floor, and blocks publishing (HTTP 403) if any invoice breaks the margin threshold.",
  },
];

const OFFICIAL_100_MATCHES = [
  {
    track: "Track 1 · Usage-Based (PDF p. 4)",
    title: "Crash tests for billing flows",
    stripeStack: "Test clocks, Subscriptions, Billing meters",
    whyClose:
      "Stripe asked for a service that runs simulated customers through subscription flows ahead of time, flags broken billing before launch, and bills teams worldwide per run. Delta applies this directly to AI-native unit economics & margin protection.",
  },
  {
    track: "Track 1 · Usage-Based (PDF p. 3)",
    title: "Pricing that follows the customer's revenue",
    stripeStack: "Stripe Apps, Billing meters, tiered pricing",
    whyClose:
      "Stripe asked for a Stripe App where early founders don't pay a heavy fixed fee before scaling. Delta's own pricing scales via Stripe graduated metering from $20/mo min ($0.10/user) down to $0.01/user at 50K–1M+ users.",
  },
  {
    track: "Track 1 · Usage-Based (PDF p. 4)",
    title: "Invoices customers can question before they pay",
    stripeStack: "Upcoming invoice previews, Billing meters",
    whyClose:
      "Delta shows transparent end-user payment journeys on every strategy card and previews exact cycle-end Stripe metered invoice line items + Credit Grants before a single customer is billed.",
  },
  {
    track: "Track 1 · Usage-Based (PDF p. 4 & 12)",
    title: "A device lab on demand / Call quality audits by the call",
    stripeStack: "Credit grants / commits + overage, Billing meters, usage alerts",
    whyClose:
      "Same exact Stripe Billing architecture as Delta's Recommended Prepaid Credits + Multi-Meter Usage + Automatic Spend Guardrail.",
  },
  {
    track: "Track 2 · Cross-Border (PDF p. 15)",
    title: "Price tests in every currency",
    stripeStack: "Prices in multiple currencies, Checkout, webhooks",
    whyClose:
      "Delta lets founders test pricing strategies on real customer cohorts before rollout — and maps Strategy #16 (Price by country) inside Delta Vision.",
  },
];

const TECH_DEFENSE = [
  {
    q: "Tech Stack & Architecture",
    a: "Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS 4, and official Stripe Node SDK (v17.7). Deployed live on Vercel from GitHub (briyankp/delta-ai-pricing) with serverless /tmp state persistence (swappable to Postgres/Supabase in production).",
  },
  {
    q: "How the ~50s Live Test Clock Works",
    a: "/api/stripe/crash-test provisions a real Stripe Product, Billing Meters, Graduated Tiered Prices, a Test Clock, 3 customers (Light/Median/Heavy) with $20 Credit Grants, emits real Meter Events, advances +32 days, and polls finalized Invoices + createPreview until metered lines finish indexing.",
  },
  {
    q: "Dual-Path Idempotent Fulfillment",
    a: "Supports both signed Stripe Webhooks (/api/stripe/webhook verifying stripe-signature) AND Checkout session verification (/api/stripe/verify-session + /api/state auto-sync) via one shared idempotent helper (fulfill-checkout.ts) so Credit Grants can never double-fire.",
  },
  {
    q: "Why 3 Profiles on the Test Clock (and Not All 32 or 10,000)?",
    a: "Stripe's Test Clocks API has a hard limit of 3 customers per clock. Delta sorts the cohort by AI cost and picks the exact 3 boundary percentiles — p15 (Light), p50 (Median), and #1 heaviest account (p99) — to prove Base + Credit Grants, Tier 1 exhaustion, and Tier 2 graduated volume discounts inside Stripe's billing engine in one advance. Once verified on real future invoices, Delta projects that verified formula across every account in the Rollout Report.",
  },
  {
    q: "Server-Side Rules (Not Just UI)",
    a: "Rule 1 enforces HTTP 403 directly on the backend in /api/stripe/deploy if the latest Test Clock failed floor. Rule 2 ingests only { customer_id, ai_cost_usd } (zero prompts or LLM API keys) and issues real stripe.billing.creditGrants.create on Devon Brooks (Northstar Labs).",
  },
];

export default function HackathonChecklistPage() {
  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#0A2540]">
      <header className="sticky top-0 z-30 border-b border-[#E6EBF1] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-3">
            <DeltaLogo size={22} />
            <span className="text-[16px] font-semibold tracking-[-0.02em]">Delta</span>
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[12px] font-semibold text-[#92400E]">
              Private Reference · /checklist
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-medium text-[#0A2540] transition hover:border-[#635BFF] hover:text-[#635BFF]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Delta App
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-10 px-6 py-10 sm:px-10">
        {/* Event Logistics & Hard Submission Rules */}
        <section className="rounded-2xl bg-[#0A2540] p-7 text-white sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[12px] font-semibold uppercase tracking-wider text-[#5FD3AE]">
                Make it Count | Stripe × The Product Folks (Delhi)
              </p>
              <h1 className="mt-1.5 text-[28px] font-semibold tracking-[-0.02em]">
                Priyank&apos;s Private Hackathon Checklist &amp; Jury Reference
              </h1>
            </div>
            <a
              href="https://github.com/briyankp/delta-ai-pricing"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-[13px] font-medium text-white hover:bg-white/15"
            >
              GitHub Repo
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#5FD3AE]">
                <Calendar className="h-4 w-4" />
                Earlier Start Time
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#CBD5E1]">
                <strong className="text-white">Sat, Dec 12 · 9:30 AM onwards</strong> (earlier than
                the 10 AM on ticket · runs 9:30 AM – 5:00 PM IST).
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#5FD3AE]">
                <MapPin className="h-4 w-4" />
                Venue &amp; Track
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#CBD5E1]">
                <strong className="text-white">WeWork Platina Tower, MG Road, Gurugram</strong> ·
                Solo · Track 1 (Usage-Based) · Sandbox{" "}
                <span className="font-mono text-[12px] text-white">acct_1Ul3hpSjUrbbzuLR</span>
              </p>
            </div>
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-amber-300">
                <Clock className="h-4 w-4" />
                Hard 2:00 PM Cutoff
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-amber-100">
                &ldquo;Set up your repo, hosting and Stripe keys, and deploy a test page once.{" "}
                <strong className="text-white">Localhost won&apos;t work for the submission.</strong>{" "}
                Submissions close at <strong className="text-white">2 PM</strong> — submit a link to
                your live, deployed product.&rdquo;
              </p>
            </div>
          </div>
        </section>

        {/* Official Judging Rubric Audit Table */}
        <section className="space-y-4">
          <div>
            <h2 className="text-[22px] font-semibold text-[#0A2540]">
              1. Official Stripe Judging Rubric — Strong Pass Audit
            </h2>
            <p className="mt-1 text-[14px] text-[#596780]">
              Verified directly against Stripe&apos;s official{" "}
              <span className="font-mono text-[13px]">Make_it_Count_Problems_to_Build.pdf</span> and
              Dec 10 organizer email.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E6EBF1] bg-white">
            <table className="w-full text-left text-[14px]">
              <thead className="bg-[#FAFBFD] text-[12px] font-semibold uppercase tracking-wide text-[#596780]">
                <tr>
                  <th className="px-5 py-3.5">Stripe Criterion</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                  <th className="px-5 py-3.5">How Delta Proves It Live</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEEF4]">
                {RUBRIC_ROWS.map((row) => (
                  <tr key={row.criterion} className="align-top">
                    <td className="px-5 py-4 font-semibold text-[#0A2540]">{row.criterion}</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[12px] font-semibold text-[#065F46]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0E9F6E]" />
                        {row.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 leading-relaxed text-[#425466]">{row.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Stripe Dec 10 Email — "What Depth Looks Like" */}
        <section className="space-y-4">
          <h2 className="text-[22px] font-semibold text-[#0A2540]">
            2. Stripe&apos;s Dec 10 Email — &ldquo;What Depth Looks Like&rdquo; Benchmarks
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {DEPTH_BENCHMARKS.map((b) => (
              <div
                key={b.source}
                className="rounded-xl border border-[#E6EBF1] bg-white p-6 space-y-3"
              >
                <span className="font-mono text-[12px] font-semibold uppercase tracking-wide text-[#635BFF]">
                  {b.source}
                </span>
                <blockquote className="border-l-2 border-[#635BFF]/40 pl-3.5 text-[14.5px] italic leading-relaxed text-[#425466]">
                  &ldquo;{b.quote}&rdquo;
                </blockquote>
                <p className="text-[14.5px] leading-relaxed text-[#0A2540]">
                  <strong className="font-semibold text-[#0E9F6E]">Delta 1:1 Match: </strong>
                  {b.deltaMatch}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Closest Matches from Stripe's 100 Official Problems */}
        <section className="space-y-4">
          <div>
            <h2 className="text-[22px] font-semibold text-[#0A2540]">
              3. Closest Matches in Stripe&apos;s 100 Official &ldquo;Make it Count&rdquo; Problems
            </h2>
            <p className="mt-1 text-[14px] text-[#596780]">
              Useful to cite if a judge asks how Delta connects to Stripe&apos;s Track 1 Usage-Based
              problem set.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {OFFICIAL_100_MATCHES.map((m) => (
              <div
                key={m.title}
                className="flex flex-col gap-2 rounded-xl border border-[#E6EBF1] bg-white p-5"
              >
                <span className="font-mono text-[11px] font-semibold uppercase text-[#635BFF]">
                  {m.track}
                </span>
                <h3 className="text-[16px] font-semibold text-[#0A2540]">{m.title}</h3>
                <span className="rounded-md bg-[#F7F9FC] px-2.5 py-1 font-mono text-[11.5px] text-[#0B6E55]">
                  {m.stripeStack}
                </span>
                <p className="mt-1 text-[14px] leading-relaxed text-[#425466]">{m.whyClose}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Technical Q&A Cheat Sheet */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#635BFF]" />
            <h2 className="text-[22px] font-semibold text-[#0A2540]">
              4. Quick Technical Defense Cheat Sheet (For Stripe Engineers)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {TECH_DEFENSE.map((item) => (
              <div key={item.q} className="rounded-xl border border-[#E6EBF1] bg-white p-5">
                <h3 className="text-[15px] font-semibold text-[#0A2540]">{item.q}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#425466]">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
        {/* Tightened 2-Minute Live Stage Script & Sources */}
        <section className="space-y-4">
          <div>
            <h2 className="text-[22px] font-semibold text-[#0A2540]">
              5. Tightened 2-Minute Stage Script, Pre-Stage Setup &amp; Sources
            </h2>
            <p className="mt-1 text-[14px] text-[#596780]">
              One-sentence hook:{" "}
              <strong className="text-[#0A2540]">
                &ldquo;Delta won&apos;t let an AI startup launch a price that loses money on its
                heaviest users — and it proves it with real Stripe invoices.&rdquo;
              </strong>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 space-y-3">
              <div className="font-mono text-[12px] font-semibold uppercase tracking-wide text-[#635BFF]">
                10 Minutes Before Going on Stage (Do NOT click Reset after this)
              </div>
              <ul className="list-disc space-y-2 pl-5 text-[14px] leading-relaxed text-[#425466]">
                <li>Laptop on charger, notifications off, Chrome zoom at 110–125%.</li>
                <li>Click <strong>Sync All Customers to Stripe</strong> on Page 1.</li>
                <li>Click <strong>Activate Delta ($20/mo)</strong> and pay once with card <span className="font-mono">4242</span> (Test Runs unlocked).</li>
                <li>Run <strong>Flat $20/mo</strong> so the red <strong>Blocked</strong> screen is already loaded. Refresh once to confirm it stays visible.</li>
                <li>Keep <strong>Tab 2</strong> open on Stripe Dashboard showing an earlier passing Multi-Meter Invoice (backup if venue Wi-Fi lags).</li>
                <li>Avoid demoing Hard Cap on Page 3 — always demo <strong>Flat $20/mo (Blocked)</strong> + <strong>Multi-Meter Usage (Passed)</strong> (100% pure Stripe billing math).</li>
              </ul>
            </div>

            <div className="rounded-xl border border-[#E6EBF1] bg-white p-6 space-y-3">
              <div className="font-mono text-[12px] font-semibold uppercase tracking-wide text-[#0E9F6E]">
                Live 2-Minute Stage Flow (Plain English — Save HTTP 403 for Q&amp;A)
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-[14px] leading-relaxed text-[#425466]">
                <li><strong>0:00–0:15 · Overview:</strong> &ldquo;AI startups price like SaaS: $20/mo unlimited. In AI, one heavy user burns more in model costs than ten normal users pay. Delta finds them in your Stripe data and won&apos;t let you launch a plan that loses money on them.&rdquo;</li>
                <li><strong>0:15–0:35 · Margin X-Ray → Pricing Strategies:</strong> Show 11 heavy users dragging margin negative → click Pricing Strategies showing 4 Stripe-native models and the recommended plan.</li>
                <li><strong>0:35–0:50 · Pre-loaded Flat Block (Page 3):</strong> Show heavy user losing money on real Stripe invoice → click Publish → blocked.</li>
                <li><strong>0:50–1:35 · Live Multi-Meter Test Clock:</strong> Switch to Multi-Meter Usage → click <strong>Run Stripe Pricing Test</strong>. Narrate calmly for ~45s (real Products, Meters, Credit Grants, +32d Test Clock; Delta metered per active customer, $20/mo min). Turns green → open Stripe Invoice ↗ → click <strong>Publish for New Signups</strong> (existing users grandfathered).</li>
                <li><strong>1:35–1:55 · Live 4242 Guardrail (Page 4 — NEVER skip!):</strong> Spike Devon Brooks → pay live with <span className="font-mono">4242</span> → click <strong>Verify Credit Grant ↗</strong> → access restored (zero prompts or API keys).</li>
                <li><strong>1:55–2:00 · Vision Close:</strong> &ldquo;4 models live today, expanding to all 19 AI pricing strategies — a pricing co-pilot instead of setting prices once by gut.&rdquo;</li>
              </ol>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6EBF1] bg-white p-5">
            <div className="text-[13px] font-semibold uppercase tracking-wide text-[#596780]">
              Verified Industry Sources (Safe to Cite Together on Stage &amp; Q&amp;A)
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 text-[13.5px] text-[#425466] md:grid-cols-3">
              <div><strong className="text-[#0A2540]">Bessemer Venture Partners:</strong> <em>State of the Cloud (2024/2025)</em> — AI-native gross margins ~50–60% (early teams 40–55%) vs. 75–85% traditional SaaS.</div>
              <div><strong className="text-[#0A2540]">ICONIQ Growth:</strong> <em>State of AI (2024/2025)</em> — documents persistent LLM COGS margin compression vs. classic SaaS.</div>
              <div><strong className="text-[#0A2540]">Stripe Official Data:</strong> <em>Pricing AI Products Guide &amp; Forbes AI 50 Blog</em> — 56% hybrid, 2 of 3 usage-based, 78% of Forbes AI 50 on Stripe.</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
