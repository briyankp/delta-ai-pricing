import fs from "fs";
import path from "path";
import {
  ArchetypeId,
  CircuitBreakerAccount,
  CrashTestReport,
  CustomerRecord,
  GuardrailScenarioId,
  StripeActivityLog,
} from "./models";
import { buildCohort, round1, round2 } from "./datasets";

const STATE_FILE = process.env.VERCEL
  ? path.join("/tmp", ".delta-state.json")
  : path.join(process.cwd(), ".marginproof-state.json");

export interface PersistedState {
  archetypeId: ArchetypeId;
  auditUnlocked: boolean;
  auditedCohortSize: number;
  auditFeePaidUsd: number;
  totalRunsExecuted: number;
  marginFloorPct: number;
  marginProofStripeCustomerId: string | null;
  seededStripeCustomerIds: Record<string, string>;
  customCohort: CustomerRecord[] | null;
  processedCheckoutSessions: string[];
  pendingCheckoutSessionId?: string | null;
  pendingCheckoutKind?: "audit_pack" | "whale_topup" | null;
  deployedPlans: {
    id: string;
    strategyName: string;
    deployedAt: string;
    stripeProductId: string;
    stripePriceIds: string[];
    marginFloorPct: number;
  }[];
  lastCrashTest: CrashTestReport | null;
  lastCrashTestByArchetype?: Partial<Record<ArchetypeId, CrashTestReport | null>>;
  circuitBreaker: CircuitBreakerAccount;
  activityLogs: StripeActivityLog[];
}

export function defaultCircuitBreakerForArchetype(
  archetypeId: ArchetypeId,
  floorPct = 65,
  scenarioId: GuardrailScenarioId = "grandfathered_flat"
): CircuitBreakerAccount {
  const presets: Record<
    ArchetypeId,
    {
      id: string;
      contactName: string;
      company: string;
      email: string;
      rev: number;
      cogs: number;
      calls: number;
    }
  > = {
    "ai-app-builder": {
      id: "heavy-northstar",
      contactName: "Devon Brooks",
      company: "Northstar Labs",
      email: "billing@northstarlabs.io",
      rev: 20,
      cogs: 4.2,
      calls: 11,
    },
    "voice-ai": {
      id: "heavy-apexdental",
      contactName: "Dr. Kevin Ross",
      company: "Apex Dental Group",
      email: "ops@apexdental.io",
      rev: 99,
      cogs: 14.5,
      calls: 42,
    },
    "support-agent": {
      id: "heavy-velvetcart",
      contactName: "Ashley Vance",
      company: "VelvetCart D2C",
      email: "finance@velvetcart.io",
      rev: 149,
      cogs: 21.0,
      calls: 58,
    },
  };
  const p = presets[archetypeId] ?? presets["ai-app-builder"];

  // Smart scenario-specific base & top-up denominations matching Page 2 exactly!
  const isHardCap = scenarioId === "hard_cap";
  const hardCapBase =
    archetypeId === "voice-ai" ? 149 : archetypeId === "support-agent" ? 199 : 50;
  const planRev = isHardCap ? hardCapBase : p.rev;
  const startCogs = isHardCap ? round2(planRev * 0.24) : p.cogs;
  const topUpAmountUsd =
    scenarioId === "grandfathered_flat" || scenarioId === "prepaid_topup"
      ? archetypeId === "ai-app-builder"
        ? 20
        : 50
      : 50;

  return {
    customerId: p.id,
    contactName: p.contactName,
    company: p.company,
    email: p.email,
    stripeCustomerId: null,
    scenarioId,
    topUpAmountUsd,
    planRevenueUsd: planRev,
    extraCreditGrantsUsd: 0,
    liveCogsUsd: startCogs,
    reasoningCallsToday: p.calls,
    economyCallsToday: 35,
    marginFloorPct: floorPct,
    currentMarginPct: round1(((planRev - startCogs) / planRev) * 100),
    guardrailPolicy: "pause_topup",
    state: "ACTIVE_REASONING",
    entitlementStatus: "ACTIVE",
    activeModel: "Full Access (All Models)",
    topUpPaymentUrl: null,
    topUpSessionId: null,
    lastEvent: `Monitoring ${p.company} against your ${floorPct}% margin floor.`,
    events: [
      {
        id: "evt-init",
        time: new Date().toLocaleTimeString(),
        type: "usage",
        message: `Monitoring ${p.contactName} (${p.company}) on $${planRev}/mo plan · ${floorPct}% floor — Access: Active.`,
      },
    ],
  };
}

function defaultCircuitBreaker(floorPct = 65): CircuitBreakerAccount {
  return defaultCircuitBreakerForArchetype("ai-app-builder", floorPct);
}

function initialState(): PersistedState {
  return {
    archetypeId: "ai-app-builder",
    auditUnlocked: false, // Unlocks via real Stripe Checkout ($20 min up to 200 customers) + webhook!
    auditedCohortSize: 0,
    auditFeePaidUsd: 0,
    totalRunsExecuted: 0,
    marginFloorPct: 65,
    marginProofStripeCustomerId: null,
    seededStripeCustomerIds: {},
    customCohort: null,
    processedCheckoutSessions: [],
    pendingCheckoutSessionId: null,
    pendingCheckoutKind: null,
    deployedPlans: [],
    lastCrashTest: null,
    circuitBreaker: defaultCircuitBreaker(65),
    activityLogs: [],
  };
}

export function calculateCohortAuditFeeUsd(customerCount: number): number {
  return round2(Math.max(20, customerCount * 0.1));
}

export function readState(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        ...initialState(),
        ...parsed,
        circuitBreaker: {
          ...defaultCircuitBreaker(parsed.marginFloorPct ?? 65),
          ...(parsed.circuitBreaker ?? {}),
        },
      };
    }
  } catch {
    // Fallback to clean state if file corrupted
  }
  return initialState();
}

export function writeState(state: PersistedState): void {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Ignore write failures in read-only edge envs
  }
}

export function resetState(): PersistedState {
  const fresh = initialState();
  writeState(fresh);
  return fresh;
}

export function appendLog(
  state: PersistedState,
  entry: Omit<StripeActivityLog, "id" | "timestamp">
): void {
  const item: StripeActivityLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString(),
    ...entry,
  };
  state.activityLogs = [item, ...state.activityLogs].slice(0, 40);
}

export function getActiveCohort(state: PersistedState): CustomerRecord[] {
  const base = state.customCohort ?? buildCohort(state.archetypeId);
  return base.map((c) => ({
    ...c,
    stripeCustomerId: state.seededStripeCustomerIds[c.id] ?? c.stripeCustomerId,
  }));
}

export function applyCohortAuditUnlock(
  state: PersistedState,
  sessionId: string,
  cohortSize: number,
  amountUsd: number,
  mode: "live" | "simulated",
  sourceLabel: string
): boolean {
  if (state.processedCheckoutSessions.includes(sessionId)) {
    return false;
  }
  state.processedCheckoutSessions.push(sessionId);
  state.auditUnlocked = true;
  state.auditedCohortSize = cohortSize;
  state.auditFeePaidUsd = amountUsd;
  appendLog(state, {
    mode,
    api: "webhook: checkout.session.completed",
    summary: `${sourceLabel}: Unlocked Test-Clock Certification for ${cohortSize} customers ($${amountUsd.toFixed(2)})`,
    objectId: sessionId,
    status: "success",
  });
  writeState(state);
  return true;
}

export function applyCircuitBreakerTopUp(
  state: PersistedState,
  sessionId: string,
  topUpAmountUsd: number,
  creditGrantId: string,
  mode: "live" | "simulated"
): boolean {
  if (state.processedCheckoutSessions.includes(sessionId)) {
    return false;
  }
  state.processedCheckoutSessions.push(sessionId);
  const cb = state.circuitBreaker;
  cb.extraCreditGrantsUsd = round2(cb.extraCreditGrantsUsd + topUpAmountUsd);
  const totalRev = cb.planRevenueUsd + cb.extraCreditGrantsUsd;
  cb.currentMarginPct = round1(((totalRev - cb.liveCogsUsd) / totalRev) * 100);

  if (cb.currentMarginPct >= cb.marginFloorPct) {
    cb.state = "ACTIVE_REASONING";
    cb.entitlementStatus = "ACTIVE";
    cb.activeModel = "Full Access (All Models)";
    cb.topUpPaymentUrl = null;
    cb.topUpSessionId = null;
    cb.lastEvent = `Webhook verified! Stripe Credit Grant (+$${topUpAmountUsd}) applied → Margin restored to ${cb.currentMarginPct}%. Status: ACTIVE.`;
  } else {
    cb.lastEvent = `+$${topUpAmountUsd} Credit Grant applied (Margin now ${cb.currentMarginPct}%, still below ${cb.marginFloorPct}% floor).`;
  }

  cb.events = [
    {
      id: `evt-${Date.now()}`,
      time: new Date().toLocaleTimeString(),
      type: "webhook_unlock" as const,
      message: `Stripe webhook checkout.session.completed → Issued Credit Grant ${creditGrantId} (+$${topUpAmountUsd}). Live margin: ${cb.currentMarginPct}% → Status restored to ACTIVE.`,
    },
    ...cb.events,
  ].slice(0, 20);

  appendLog(state, {
    mode,
    api: "webhook → billing.creditGrants.create",
    summary: `Applied $${topUpAmountUsd} top-up Credit Grant & restored account entitlement to ACTIVE`,
    objectId: creditGrantId,
    status: "success",
  });
  writeState(state);
  return true;
}
