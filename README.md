# △ Delta — Pricing & Margin Intelligence for AI-Native Founders

Built for **Make it Count | Stripe × The Product Folks (Delhi — Track 1: Usage-Based)**.

- **Live Deployed Demo:** https://delta-ai-pricing-production.up.railway.app
- **Builder:** Priyank Boob ([LinkedIn](https://www.linkedin.com/in/priyankboob/))

**Delta** sits on top of **Stripe Billing** to guard per-customer margins, recommend the best pricing, verify real invoices, and show the end-user checkout experience — metered per active customer, and driving adoption across *Stripe Subscriptions, Billing Meters, Credit Grants, Test Clocks & Checkout*.

---

## Core Architecture

Delta diagnoses per-customer margins for **Seed to Series B AI-native companies** (AI app builders like Emergent/Lovable, voice AI platforms like Retell, and outcome-based AI companies like Intercom Fin) and recommends the best Stripe-native pricing strategy (**4 live in today's demo, expanding to 19 in Delta Vision**). Deterministic backend code enforces two hard rules:

1. **Rule 1 — Pre-Launch Margin Threshold (`HTTP 403`):** Delta creates real Stripe `Products`, `Billing Meters`, `Tiered Prices`, `Credit Grants`, and a `Test Clock` in Stripe Sandbox, replays Light / Median / Heavy user profiles across a 32-day billing cycle, and verifies the **real Stripe Invoices**. If any profile falls below the CFO's own margin floor, Delta deterministically blocks accidentally publishing the plan live (`HTTP 403`) until pricing is adjusted or the CFO intentionally lowers the floor. Once verified, publishing launches the plan for **new signups** while keeping existing customers **grandfathered** until approved.
2. **Rule 2 — Automatic Spend Guardrail (Zero-Prompt Privacy):** Consuming only `customer_id` and `ai_cost_usd` (never prompts or LLM API keys), Delta flips any end-user account dipping below the margin floor to **Top-Up Required**, opens an interactive in-app payment prompt (`$20` or `$50` depending on plan) with a live **Stripe Checkout** link, and automatically applies a real **Stripe Credit Grant** on that end-user's account via webhook to restore access.

---

## 4 Core Stripe Building Blocks

1. **Stripe Billing** — Subscriptions, Graduated Tiered Prices, Credit Grants & auto-generated cycle-end Invoices.
2. **Billing Meters** — Tracks both the AI startup's Standard/Costly model usage and Delta's own per-customer metered billing (`delta_customers_audited`).
3. **Test Clocks** — Fast-forwards Light, Median, and Heavy user profiles +32 days to verify real Stripe Invoices before launch.
4. **Checkout & Webhooks** — Collects live card payments for two separate Stripe customers: the startup buyer (**Alex Chen · VibeStack AI**, `$0.10/active customer/mo`, `$20/mo` min) and the end-user account (**Devon Brooks · Northstar Labs**, `$20` or `$50` top-up → real Stripe Credit Grant).

---

## Business Model (Usage-Based on Stripe)

- **Free to Diagnose & Simulate:** Connect read-only Stripe + cost CSV to run Margin X-Ray and compare strategies at `$0` (no card required).
- **One All-Inclusive Usage-Based Plan (metered monthly on Stripe by active customer count):**
  - **`$0.10 / active customer / month`** (`$20/mo` minimum up to 200 customers), automatically graduating down to **`$0.04`** (1K–50K) and **`$0.01`** (50K–1M+ active users).
  - Includes unlimited Stripe Pricing Test Runs, full rollout & grandfathering CSV, 1-click Stripe setup, live drift tracking, and 24/7 Automatic Spend Guardrails — cancel anytime.

---

## Beyond the Demo — Delta Vision (19 AI Pricing Strategies)

Click **Delta Vision** in the header to view the full platform roadmap mapping all **19 AI pricing strategies across 4 families** (*Pay for access, Pay for usage, Mixes, Pay for results*) + 12 add-ons, with today's 4 live demo strategies tagged directly on the map.

---

## How the Project Is Organized (Plain-English File Guide)

Built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS 4**, and the official **Stripe Node SDK (`stripe` v17.7)**.

### Core Engine & Data (`src/lib/`)
| File | What It Does (Plain English) |
|---|---|
| `src/lib/datasets.ts` | Holds the 3 realistic default sample customer cohorts — **VibeStack AI** (32 accounts), **VoxPulse AI** (18 accounts), and **ResolveOS** (15 accounts) — plus the CSV parser when a founder uploads their own usage cost CSV. |
| `src/lib/pricing-engine.ts` | Deterministic pricing & margin simulator: joins Stripe revenue against AI model costs, compares all 4 Stripe-native strategies side-by-side, calculates churn risk, and recommends the best plan for the founder's margin floor. |
| `src/lib/stripe-client.ts` | Initializes the official Stripe SDK, handles safe Preview Mode fallback when keys aren't set, and creates/reuses Stripe Customers & Billing Meters cleanly. |
| `src/lib/fulfill-checkout.ts` | Idempotent fulfillment helper shared by Stripe Webhooks and Checkout verification — unlocks Test Runs (`$20/mo` min) and issues real Stripe Credit Grants (`$20`/`$50`) without ever double-crediting. |
| `src/lib/store.ts` | Lightweight JSON state store tracking the active cohort, Stripe object IDs, latest Test-Clock report, Spend Guardrail status, and live Stripe API trace logs. |
| `src/lib/models.ts` | Shared TypeScript types for customers, pricing strategies, Test-Clock invoices, and Guardrail accounts. |

### Live Stripe API Endpoints (`src/app/api/`)
| Route | What It Does |
|---|---|
| `/api/state` | Loads app state, auto-syncs pending Checkouts, switches company presets, imports CSVs, updates margin floor, and powers the 1-click **Reset** that cleans Stripe Sandbox objects. |
| `/api/stripe/seed` | Syncs all accounts from the active cohort (`datasets.ts` or uploaded CSV) into live Stripe Products, Customers, and active Subscriptions. |
| `/api/stripe/checkout` | Creates live Stripe Checkout sessions for both the startup buyer (**Alex Chen · VibeStack AI**) and end-user guardrail top-ups (**Devon Brooks · Northstar Labs**). |
| `/api/stripe/crash-test` | Runs the live 32-day **Stripe Test Clock** across Light, Median, and Heavy profiles (creating real Products, Billing Meters, Graduated Tiered Prices, Credit Grants, Meter Events & reading back real Stripe Invoices). |
| `/api/stripe/deploy` | **Pre-Launch Margin Guard (`HTTP 403`):** blocks publishing live if any profile's real Stripe invoice falls below the CFO's floor; otherwise publishes for new signups while keeping existing customers grandfathered. |
| `/api/stripe/circuit-breaker` | Runs the **Automatic Spend Guardrail**: detects live margin drops using only `{ customer_id, ai_cost_usd }`, flips status to `Top-Up Required`, and generates instant Checkout links. |
| `/api/stripe/webhook` & `/verify-session` | Receives signed Stripe `checkout.session.completed` events (and verifies sessions on return) to apply real Stripe Credit Grants and restore access automatically. |

### User Interface (`src/components/` & `src/app/`)
| File | Screen |
|---|---|
| `src/components/OverviewPage.tsx` | Judge Overview one-pager + **Click-by-Click Demo Map** + **FAQ & Market Proof**. |
| `src/components/VisionPage.tsx` | **Delta Vision** — full 19 AI Pricing Strategies roadmap across 4 families + Retell AI worked example. |
| `src/components/MarginXRayTab.tsx` | **Step 1:** Per-customer Margin X-Ray, Stripe Sync, and OpenAI-format CSV download/upload. |
| `src/components/PricingLabTab.tsx` | **Step 2:** 4 Stripe-native strategy comparisons, end-user payment journeys `(i)`, live sliders, and rollout teaser. |
| `src/components/CrashTestTab.tsx` | **Step 3:** Live Stripe Test Clock runner, real invoice cards, `HTTP 403` publish guard, and full rollout CSV export. |
| `src/components/CircuitBreakerTab.tsx` | **Step 4:** Interactive end-user **Top-Up Required** dialog, live Checkout top-up, and Stripe Credit Grant verification. |

---

## Quick Start

```bash
npm install
cp .env.example .env.local
# Add STRIPE_SECRET_KEY=sk_test_... and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use the 1-click **Reset** button in the top-right bar anytime to cleanly wipe demo test objects from Stripe Sandbox and start fresh.
