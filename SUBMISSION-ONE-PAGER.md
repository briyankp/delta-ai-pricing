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

## 5. 2-Minute Live Judge Demo (Tightened Stage Script)
**One-Sentence Hook:** *"Delta won't let an AI startup launch a price that loses money on its heaviest users — and it proves it with real Stripe invoices."*

**10 Mins Before Stage (Pre-Stage Setup):** Click **Sync All Customers to Stripe**, complete **Activate Delta (`$20/mo`)** with card `4242`, run **Flat `$20/mo`** so the red **Blocked** screen is loaded, and keep Tab 2 open on an earlier passing Stripe Invoice as backup.

1. **0:00–0:15 · Overview:** Deliver the one-sentence hook (plain English — save `HTTP 403` for technical Q&A).
2. **0:15–0:35 · Margin X-Ray & Pricing Strategies:** Show 11 heavy power users dragging blended margin negative (`-25%`), then show 4 Stripe-native models side-by-side with the recommended strategy.
3. **0:35–0:50 · Pre-Loaded Flat Block (Page 3):** Show Flat `$20/mo` failing on the heavy user's real Stripe invoice → click Publish → blocked.
4. **0:50–1:35 · Live Multi-Meter Test Clock (Page 3):** Switch to **Prepaid Credits + Multi-Meter Usage** → click **Run Stripe Pricing Test**. Narrate calmly while Stripe provisions real Products, Meters, Credit Grants, and advances the Test Clock `+32 days` (~45s). When **Passed**, open the real **Stripe Invoice ↗** and click **Publish for New Signups** (existing users stay grandfathered). *(If Test Clock runs past 1:30 on venue Wi-Fi, flip to Backup Stripe Tab so you never skip step 5!)*
5. **1:35–1:55 · Live Card `4242` Spend Guardrail (Page 4):** Trigger heavy usage spike on end-user **Devon Brooks (Northstar Labs)** → pay live with card `4242` → click **Verify Credit Grant ↗** showing real Stripe Credit Grant + restored Active status (zero prompts or API keys).
6. **1:55–2:00 · Vision Close:** Mention **Delta Vision** (4 models live today, expanding to all 19 AI pricing strategies).

## 6. Market Benchmarks & Sources
- **Bessemer Venture Partners (*State of the Cloud 2024/2025*):** AI-native gross margins average ~50–60% (40–55% early-stage) vs. 75–85% in traditional SaaS.
- **ICONIQ Growth (*State of AI 2024/2025*):** Documents persistent inference COGS margin compression on flat plans.
- **Stripe (*Pricing AI Products Guide & Forbes AI 50 Blog*):** 56% of AI leaders use hybrid pricing, 2 of 3 Forbes AI 50 use usage-based pricing, and 78% run on Stripe.
