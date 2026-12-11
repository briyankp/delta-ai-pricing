# △ Delta — Make it Count One-Page Submission & 2-Minute Demo Script

**Builder:** Priyank Boob (Solo) · **Event:** Make it Count Delhi (12 Dec 2026) · **Track:** Track 1 — Usage-Based

---

## 1. Customer & Problem
- **Customer:** **Seed to Series B AI-native companies** globally (US, UK, EU, Singapore) — including AI app builders (Emergent, Lovable), voice AI platforms (Retell), and outcome-based AI companies (Intercom Fin).
- **Problem:** In traditional SaaS, power users drive 85% gross margin. In AI, power users burn 5–10× their flat subscription in LLM token costs (Bessemer/ICONIQ benchmarks show average AI gross margins at 45–52%). Founders set pricing once by gut, cannot verify real Stripe invoice math before launch, and have no way to stop mid-month token spikes.

## 2. Solution & Two Hard Rules Enforced in Code
**Delta** sits on top of **Stripe Billing** to guard per-customer margins, recommend the best pricing, verify real invoices, and show the end-user checkout experience — driving adoption across *Stripe Subscriptions, Billing Meters, Credit Grants, Test Clocks & Checkout*.
1. **Rule 1 — Pre-Launch Margin Threshold (`HTTP 403`):** Always runs the live Stripe Test Clock across Light, Median, and Heavy user profiles so the founder sees real cycle-end Invoices, then deterministically blocks accidentally publishing a plan live (`HTTP 403`) if any profile falls below the CFO's own margin floor. Once verified, publishes for **new signups** while keeping existing customers **grandfathered** until approved.
2. **Rule 2 — Automatic Spend Guardrail:** Consumes only `{ customer_id, ai_cost_usd }` (never prompts or API keys). When live margin drops below floor, flips the end-user account to **Top-Up Required**, shows an in-app payment prompt (`$20` or `$50` depending on plan) with a live Stripe Checkout link, and automatically issues a real **Stripe Credit Grant** via webhook to restore access.

## 3. Core Stripe Stack (4 Pillars)
- **Stripe Billing** (Subscriptions, Graduated Tiered Prices, Credit Grants & Invoices)
- **Billing Meters** (Standard & Costly model meters + Delta's own `delta_customers_audited` meter)
- **Test Clocks** (32-day invoice verification across Light, Median, and Heavy profiles)
- **Checkout & Webhooks** (live card payments for both startup buyer & end-user top-ups + real-time fulfillment)

## 4. Business Model (Usage-Based on Stripe)
- **Free to Diagnose & Simulate:** Margin X-Ray + 4-strategy simulator (`$0`, no card required).
- **One All-Inclusive Usage-Based Plan:** Metered monthly on Stripe by active customer count — **`$0.10 / active customer / month`** (`$20/mo` minimum up to 200 customers), graduating automatically to **`$0.04`** (1K–50K) and **`$0.01`** (50K–1M+ active users). Covers unlimited Test Runs, rollout CSV, 1-click Stripe setup, live drift tracking, and 24/7 Automatic Spend Guardrails — cancel anytime.

---

## 5. 2-Minute Live Judge Demo
1. **0:00–0:20 · Overview Page:** Give the 15-second pitch while judges scan the 6 structured rows (with **Delta Vision**, **Click-by-Click Demo Map**, and **FAQ & Market Proof** one click away) → click **Start Demo**.
2. **0:20–0:45 · Page 1 (Margin X-Ray) & Page 2 (Pricing Strategies):**
   - Click **Sync All Customers to Stripe** (creates 1 Product, 32 Customers, 32 active Subscriptions live in Stripe) and show `-25%` blended margin + `-$453/mo` loss from 11 power users (plus OpenAI sample CSV import).
   - Open **Pricing Strategies**: compare all 4 Stripe-native models (`Prepaid Credits + Top-Up Packs`, `Metered Usage`, `Multi-Meter Usage`, `Hard Cap`), click `(i) User Flow` to show the plain-English end-user payment journey, drag the Target Margin Floor slider (`-25%` to `100%`) to watch the data-driven recommendation adapt, and click **Verify in Stripe Pricing Test**.
3. **0:45–1:30 · Page 3 (Stripe Pricing Test Run — Live Card #1 + Test Clock):**
   - Click **Activate Delta (`$20/mo`)** → pay with test card `4242...` as startup buyer **Alex Chen (VibeStack AI)** → auto-unlocks Test Runs & all 32 rollout rows.
   - Run **Flat `$20/mo`** → red **Blocked** (`-532%` Heavy User) → click `Publish Blocked (HTTP 403)`.
   - Switch to **Prepaid Credits + Multi-Meter Usage** → run live Stripe Test Clock (~50s) → green **Passed** across Light, Median & Heavy real Stripe Invoices → open live **Stripe Invoice ↗** → click **Publish for New Signups** (existing accounts stay grandfathered; export full 32-account Rollout CSV).
4. **1:30–1:55 · Page 4 (Automatic Spend Guardrail — Live Card #2 + End-User Experience):**
   - Pick any plan scenario (`Grandfathered Flat $20`, `Prepaid Top-Up $20`, `Metered $50`, or `Hard Cap $50`) and click **Trigger Heavy Usage Spike** on end-user **Devon Brooks (Northstar Labs)**.
   - In-app **Top-Up Required** dialog pops open → pay via live Stripe Checkout (`4242...`) → **Top-Up Successful** screen appears → click **Verify Credit Grant on Northstar Labs in Stripe ↗** showing the real Stripe Credit Grant + restored Active status.
5. **1:55–2:00 · Vision Close:** Click **Vision** in the top bar to show the **19 AI Pricing Strategies** map and close on *"From one recommendation to a pricing co-pilot that runs all year."*
