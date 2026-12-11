export type ArchetypeId = "ai-app-builder" | "voice-ai" | "support-agent";

export type CustomerSegment = "light" | "median" | "power" | "whale";

export type PricingStrategyId =
  | "current_flat"
  | "prepaid_credits_topup"
  | "hybrid_credit_grant"
  | "dual_meter_model_aware"
  | "tiered_usage_cap";

export interface ModelCostSpec {
  id: string;
  label: string;
  tier: "economy" | "balanced" | "reasoning";
  inputPer1M: number; // USD
  outputPer1M: number; // USD
  avgCostPerCall: number; // USD blended per typical agent loop / call
}

export const LLM_MODELS: Record<string, ModelCostSpec> = {
  "claude-opus-4": {
    id: "claude-opus-4",
    label: "Claude Opus 4 (Reasoning)",
    tier: "reasoning",
    inputPer1M: 15.0,
    outputPer1M: 75.0,
    avgCostPerCall: 0.32,
  },
  "gpt-5": {
    id: "gpt-5",
    label: "GPT-5 (Frontier)",
    tier: "reasoning",
    inputPer1M: 5.0,
    outputPer1M: 20.0,
    avgCostPerCall: 0.19,
  },
  "claude-sonnet-4": {
    id: "claude-sonnet-4",
    label: "Claude Sonnet 4 (Balanced)",
    tier: "balanced",
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    avgCostPerCall: 0.065,
  },
  "claude-haiku-4": {
    id: "claude-haiku-4",
    label: "Claude Haiku 4 (Fast)",
    tier: "economy",
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    avgCostPerCall: 0.018,
  },
  "gpt-4o-mini": {
    id: "gpt-4o-mini",
    label: "GPT-4o mini (Economy)",
    tier: "economy",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    avgCostPerCall: 0.008,
  },
};

export interface CustomerRecord {
  id: string;
  name: string;
  company: string;
  email: string;
  country: string;
  segment: CustomerSegment;
  planName: string;
  stripeCustomerId?: string;
  currentMonthlyRevenueUsd: number;
  fastCalls: number; // Fast/economy model invocations or standard minutes
  reasoningCalls: number; // Heavy reasoning loops or complex escalations
  computeUnits: number; // Sandbox containers / voice telephony minutes / tool runs
  fastUnitCostUsd: number;
  reasoningUnitCostUsd: number;
  computeUnitCostUsd: number;
  currentCogsUsd: number;
  currentProfitUsd: number;
  currentMarginPct: number;
  primaryModel: string;
}

export interface ArchetypeMeta {
  id: ArchetypeId;
  companyName: string;
  tagline: string;
  realWorldRef: string;
  unitFastLabel: string;
  unitReasoningLabel: string;
  currentPlanLabel: string;
  currentFlatFeeUsd: number;
  defaultTargetMarginPct: number;
  buyerProfile: string;
}

export interface PricingStrategyConfig {
  id: PricingStrategyId;
  name: string;
  badge: string;
  stripeArchitecture: string;
  description: string;
  stripePrimitives: string[];
  meters: { name: string; unitCogsUsd: number; rateUsd: number; unitLabel: string }[];
  userExperience: {
    day1: string;
    duringMonth: string;
    whenYouPay: string;
  };
  baseMonthlyFeeUsd: number;
  includedCreditGrantUsd: number; // Stripe Credit Grant applied to metered charges
  topUpPackUsd?: number; // Discrete prepaid top-up pack size for prepaid_credits_topup
  fastRateUsd: number; // Per fast unit (or blended unit if single meter)
  reasoningRateUsd: number; // Per heavy reasoning unit (if dual-meter)
  volumeDiscountAfterUnits: number; // Graduated tier threshold
  volumeDiscountFactor: number; // e.g. 0.78 = 22% cheaper above threshold
  monthlyCapUsd: number | null; // Optional hard cap
}

export interface SimulatedCustomerImpact {
  customerId: string;
  company: string;
  name: string;
  country: string;
  segment: CustomerSegment;
  oldRevenueUsd: number;
  newRevenueUsd: number;
  cogsUsd: number;
  oldMarginPct: number;
  newMarginPct: number;
  oldProfitUsd: number;
  newProfitUsd: number;
  billMultiplier: number;
  churnRisk: "low" | "medium" | "high";
  status: "healthy" | "thin" | "underwater";
}

export interface StrategySimulationSummary {
  strategy: PricingStrategyConfig;
  totalRevenueUsd: number;
  revenueDeltaUsd: number;
  revenueDeltaPct: number;
  totalCogsUsd: number;
  totalProfitUsd: number;
  profitDeltaUsd: number;
  blendedMarginPct: number;
  marginLiftPts: number;
  minCustomerMarginPct: number;
  underwaterCount: number;
  belowFloorCount: number;
  highChurnRiskCount: number;
  passesMarginFloor: boolean;
  customers: SimulatedCustomerImpact[];
  cfoVerdict: string;
}

export interface PppRegionCheck {
  region: string;
  currency: string;
  symbol: string;
  fxToUsd: number;
  naivePppDiscountPct: number;
  naiveLocalPrice: number;
  naiveUsdEquivalent: number;
  avgCustomerCogsUsd: number;
  naiveMarginPct: number;
  safeMinUsdPrice: number;
  safeMinLocalPrice: number;
  safeCleanLocalPrice: number;
  safeMarginPct: number;
  isNaiveUnderwater: boolean;
}

export interface CrashTestPersonaResult {
  persona: "light" | "median" | "whale";
  label: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  stripeInvoiceId: string;
  stripeInvoiceUrl: string | null;
  invoiceSource?: "stripe_invoice" | "stripe_preview" | "estimated";
  fastUnitsSent: number;
  reasoningUnitsSent: number;
  creditGrantAppliedUsd: number;
  invoicedAmountUsd: number;
  llmCogsUsd: number;
  verifiedMarginPct: number;
  passesFloor: boolean;
  lineItems: { description: string; amountUsd: number }[];
}

export interface CrashTestReport {
  runId: string;
  mode: "live_stripe_sandbox" | "local_simulation";
  createdAt: string;
  strategyId: PricingStrategyId;
  strategyName: string;
  strategySnapshot: PricingStrategyConfig;
  marginFloorPct: number;
  passed: boolean;
  deployUnlocked: boolean;
  failureReason: string | null;
  recommendedFix: string | null;
  recommendedRatePatch: Partial<PricingStrategyConfig> | null;
  stripeArtifacts: {
    testClockId: string;
    productId: string;
    meterIds: string[];
    priceIds: string[];
    creditGrantIds: string[];
    auditMeterEventId: string | null;
    dashboardBaseUrl: string;
  };
  personas: CrashTestPersonaResult[];
  traceLogs: { step: string; detail: string; status: "ok" | "warn" | "fail"; timestamp: string }[];
}

export type GuardrailPolicy = "pause_topup" | "economy_fallback";

export type GuardrailScenarioId =
  | "grandfathered_flat"
  | "prepaid_topup"
  | "metered_runaway"
  | "hard_cap";

export interface CircuitBreakerAccount {
  customerId: string;
  contactName?: string;
  company: string;
  email: string;
  stripeCustomerId?: string | null;
  scenarioId?: GuardrailScenarioId;
  topUpAmountUsd?: number;
  planRevenueUsd: number;
  extraCreditGrantsUsd: number;
  liveCogsUsd: number;
  reasoningCallsToday: number;
  economyCallsToday: number;
  marginFloorPct: number;
  currentMarginPct: number;
  guardrailPolicy: GuardrailPolicy;
  state: "ACTIVE_REASONING" | "CIRCUIT_TRIPPED_ECONOMY";
  entitlementStatus: "ACTIVE" | "TOP_UP_REQUIRED";
  activeModel: string;
  topUpPaymentUrl: string | null;
  topUpSessionId: string | null;
  lastEvent: string;
  events: {
    id: string;
    time: string;
    type: "usage" | "trip" | "stripe_link" | "webhook_unlock";
    message: string;
  }[];
}

export interface StripeActivityLog {
  id: string;
  timestamp: string;
  mode: "live" | "simulated";
  api: string;
  summary: string;
  objectId?: string;
  status: "success" | "warning" | "error";
}
