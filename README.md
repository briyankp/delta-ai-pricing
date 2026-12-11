# △ Delta — Pricing & Margin Intelligence for AI-Native Founders

Built for **Make it Count | Stripe × The Product Folks (Delhi — Track 1: Usage-Based)**.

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

## Quick Start

```bash
npm install
cp .env.example .env.local
# Add STRIPE_SECRET_KEY=sk_test_... and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use the 1-click **Reset** button in the top-right bar anytime to cleanly wipe demo test objects from Stripe Sandbox and start fresh.
