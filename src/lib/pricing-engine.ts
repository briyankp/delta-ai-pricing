import {
  ArchetypeId,
  CustomerRecord,
  PppRegionCheck,
  PricingStrategyConfig,
  PricingStrategyId,
  SimulatedCustomerImpact,
  StrategySimulationSummary,
} from "./models";
import { ARCHETYPES, buildCohort, round1, round2 } from "./datasets";

function ceilToStep(value: number, step: number): number {
  return round2(Math.ceil(value / step) * step);
}

/**
 * Dynamically calibrates 1 Current Baseline + 4 Proposed Stripe-Native Strategies
 * using simple 1:1 credit math ($20 base = $20 included credits) and auto-adjusting
 * meter rates to clear the founder's chosen Target Margin Floor.
 */
export function getDefaultStrategies(
  archetypeId: ArchetypeId,
  marginFloorPct?: number,
  customersOverride?: CustomerRecord[]
): PricingStrategyConfig[] {
  const meta = ARCHETYPES[archetypeId];
  const floorPct = marginFloorPct ?? meta.defaultTargetMarginPct;
  const cohort =
    customersOverride && customersOverride.length > 0
      ? customersOverride
      : buildCohort(archetypeId);
  const baseFee = meta.currentFlatFeeUsd;

  // Target floor + 2% safety cushion so accounts clear the gate.
  // Supports full -25% (subsidized growth) to 100% (caps internal math at 98% to avoid divide-by-zero).
  const targetFraction =
    floorPct >= 100 ? 0.98 : Math.min(0.97, Math.max(-0.23, (floorPct + 2) / 100));
  const byCogs = [...cohort].sort((a, b) => a.currentCogsUsd - b.currentCogsUsd);
  const heaviest = byCogs[byCogs.length - 1];

  // Domain-specific Stripe Billing Meter names, unit costs, and clean 1:1 credit defaults
  const domain =
    archetypeId === "voice-ai"
      ? {
          blendedName: "Blended Voice Minutes",
          fastName: "Standard Voice Minutes (gpt-realtime-mini)",
          heavyName: "Flagship Realtime Minutes (gpt-realtime)",
          unitWord: "min",
          creditGrant: baseFee,
          topUpPack: 50,
          volThreshold: 1200,
          volFactor: 0.9,
          capBaseUsd: 149,
          capMaxUsd: 249,
        }
      : archetypeId === "support-agent"
      ? {
          blendedName: "Blended Resolved Tickets",
          fastName: "Standard Auto-Resolutions (GPT-5 mini)",
          heavyName: "Complex Action Resolutions (GPT-5 Pro)",
          unitWord: "resolution",
          creditGrant: baseFee,
          topUpPack: 50,
          volThreshold: 2200,
          volFactor: 0.9,
          capBaseUsd: 199,
          capMaxUsd: 349,
        }
      : {
          blendedName: "Blended AI Runs",
          fastName: "Standard Runs (GPT-5 mini)",
          heavyName: "Heavy Agent Builds (GPT-5 Pro)",
          unitWord: "run",
          creditGrant: baseFee,
          topUpPack: 20,
          volThreshold: 500,
          volFactor: 0.9,
          capBaseUsd: 50,
          capMaxUsd: 100,
        };

  // Trim credit grant slightly only at >=80% strict profitability so mid-tier accounts stay above floor
  const multiCreditGrant =
    floorPct >= 80 ? Math.max(10, Math.round(domain.creditGrant * 0.5)) : domain.creditGrant;

  // --- Auto-calibrate Multi-Meter rates (Strategy 3) ---
  const fastEffectiveCogs = heaviest.fastUnitCostUsd + heaviest.computeUnitCostUsd * 0.4;
  const multiFastRate = Math.max(
    0.02,
    ceilToStep(fastEffectiveCogs / (1 - targetFraction), 0.01)
  );

  const reqHeavyTotal = heaviest.currentCogsUsd / (1 - targetFraction);
  const fastTier1 = Math.min(heaviest.fastCalls, domain.volThreshold);
  const fastTier2 = Math.max(0, heaviest.fastCalls - domain.volThreshold);
  const fastRevenueOnHeavy =
    fastTier1 * multiFastRate + fastTier2 * multiFastRate * domain.volFactor;
  const neededFromHeavyMeter = Math.max(
    heaviest.reasoningCalls * (heaviest.reasoningUnitCostUsd / (1 - targetFraction)),
    reqHeavyTotal - baseFee + multiCreditGrant - fastRevenueOnHeavy
  );
  const multiHeavyRate = Math.max(
    0.1,
    ceilToStep(neededFromHeavyMeter / Math.max(1, heaviest.reasoningCalls), 0.05)
  );

  // --- Auto-calibrate Single Blended Meter rate (Strategy 2) ---
  const totalUnitsHeavy = Math.max(1, heaviest.fastCalls + heaviest.reasoningCalls);
  const effectiveUnitsHeavy =
    Math.min(totalUnitsHeavy, domain.volThreshold) +
    Math.max(0, totalUnitsHeavy - domain.volThreshold) * domain.volFactor;
  const neededBlendedRev = Math.max(0, reqHeavyTotal - baseFee + domain.creditGrant);
  const hybridBlendedRate = Math.max(
    0.03,
    ceilToStep(neededBlendedRev / Math.max(1, effectiveUnitsHeavy), 0.01)
  );

  // --- Prepaid Credits + Top-Up Packs (Strategy 1) uses the same cost-driver credit burn rates ---
  const prepaidFastRate = multiFastRate;
  const prepaidHeavyRate = multiHeavyRate;

  // --- Strategy 4 (Prepaid Pack + Hard Cap — $50 credit / $100 max cap for VibeStack) ---
  const cappedFastRate = round2(Math.max(0.03, multiFastRate * 0.85));
  const cappedHeavyRate = round2(Math.max(0.15, multiHeavyRate * 0.8));

  const includedBlendedPrompts = Math.max(1, Math.floor(domain.creditGrant / hybridBlendedRate));
  const includedFastPrompts = Math.max(1, Math.floor(multiCreditGrant / multiFastRate));
  const includedHeavyLoops = Math.max(1, Math.floor(multiCreditGrant / multiHeavyRate));

  const strategies: PricingStrategyConfig[] = [
    {
      id: "current_flat",
      name: `Current: Flat $${baseFee}/mo Unlimited`,
      badge: "Current Plan",
      stripeArchitecture: `1 Base Subscription ($${baseFee}/mo) · No credits, no usage limits`,
      description: `Existing flat $${baseFee}/mo unlimited plan. Heavy power users consume 10–30× more AI tokens than they pay.`,
      stripePrimitives: ["1 Base Subscription"],
      meters: [],
      userExperience: {
        day1: `User pays $${baseFee} and gets unlimited usage all month.`,
        duringMonth: `No extra charges during the month — even when heavy users burn far more in AI costs.`,
        whenYouPay: `No extra charge on Day 30. Simple for the user, but heavy accounts lose money.`,
      },
      baseMonthlyFeeUsd: baseFee,
      includedCreditGrantUsd: 0,
      fastRateUsd: 0,
      reasoningRateUsd: 0,
      volumeDiscountAfterUnits: domain.volThreshold,
      volumeDiscountFactor: 1,
      monthlyCapUsd: null,
    },
    {
      id: "prepaid_credits_topup",
      name: "Prepaid Credits + Top-Up Packs",
      badge: "Pay before use",
      stripeArchitecture: `1 Base Subscription ($${baseFee}/mo) + 1 Credit Grant ($${domain.creditGrant}) + $${domain.topUpPack} Stripe Checkout Top-Ups`,
      description: `Pay upfront, buy top-ups when credits run out — zero unpaid risk and no surprise month-end bills.`,
      stripePrimitives: ["1 Base Subscription", "1 Credit Grant", "Checkout Top-Up Packs"],
      meters: [
        {
          name: domain.fastName,
          unitCogsUsd: round2(heaviest.fastUnitCostUsd),
          rateUsd: prepaidFastRate,
          unitLabel: domain.unitWord,
        },
        {
          name: domain.heavyName,
          unitCogsUsd: round2(heaviest.reasoningUnitCostUsd),
          rateUsd: prepaidHeavyRate,
          unitLabel: domain.unitWord,
        },
      ],
      userExperience: {
        day1: `User pays $${baseFee} and gets $${domain.creditGrant} in prepaid credits for the month.`,
        duringMonth: `Usage draws down their $${domain.creditGrant} credit balance. Light users stay inside included credits and pay $0 extra.`,
        whenYouPay: `When credits hit $0, usage pauses and Stripe Checkout opens to buy a $${domain.topUpPack} top-up pack. Zero unpaid risk.`,
      },
      baseMonthlyFeeUsd: baseFee,
      includedCreditGrantUsd: domain.creditGrant,
      topUpPackUsd: domain.topUpPack,
      fastRateUsd: prepaidFastRate,
      reasoningRateUsd: prepaidHeavyRate,
      volumeDiscountAfterUnits: domain.volThreshold,
      volumeDiscountFactor: 1,
      monthlyCapUsd: null,
    },
    {
      id: "hybrid_credit_grant",
      name: "Prepaid Credits + Metered Usage",
      badge: "Pay after use (1 simple rate)",
      stripeArchitecture: `1 Base Subscription ($${baseFee}/mo) + 1 Credit Grant ($${domain.creditGrant}) + 1 Blended Billing Meter`,
      description: `Included credits plus 1 simple overage rate billed at month-end — simplest pricing page, though light users share the blended rate.`,
      stripePrimitives: ["1 Base Subscription", "1 Credit Grant", "1 Blended Meter"],
      meters: [
        {
          name: domain.blendedName,
          unitCogsUsd: round2(heaviest.currentCogsUsd / totalUnitsHeavy),
          rateUsd: hybridBlendedRate,
          unitLabel: domain.unitWord,
        },
      ],
      userExperience: {
        day1: `User pays $${baseFee} and gets $${domain.creditGrant} in included credits for the month.`,
        duringMonth: `Usage draws from the $${domain.creditGrant} credit first. Extra usage never pauses and is counted on 1 simple blended meter.`,
        whenYouPay: `On Day 30, Stripe charges once for extra usage above $${domain.creditGrant}. Light users pay $0 extra.`,
      },
      baseMonthlyFeeUsd: baseFee,
      includedCreditGrantUsd: domain.creditGrant,
      fastRateUsd: hybridBlendedRate,
      reasoningRateUsd: hybridBlendedRate,
      volumeDiscountAfterUnits: domain.volThreshold,
      volumeDiscountFactor: domain.volFactor,
      monthlyCapUsd: null,
    },
    {
      id: "dual_meter_model_aware",
      name: "Prepaid Credits + Multi-Meter Usage",
      badge: "Pay after use (fair by cost driver)",
      stripeArchitecture: `1 Base Subscription ($${baseFee}/mo) + 1 Credit Grant ($${multiCreditGrant}) + 2 Separate Billing Meters`,
      description: `Included credits plus separate Stripe meters for each cost driver so light users stay affordable and heavy usage pays its true cost.`,
      stripePrimitives: ["1 Base Subscription", "1 Credit Grant", "2 Separate Meters"],
      meters: [
        {
          name: domain.fastName,
          unitCogsUsd: round2(heaviest.fastUnitCostUsd),
          rateUsd: multiFastRate,
          unitLabel: domain.unitWord,
        },
        {
          name: domain.heavyName,
          unitCogsUsd: round2(heaviest.reasoningUnitCostUsd),
          rateUsd: multiHeavyRate,
          unitLabel: domain.unitWord,
        },
      ],
      userExperience: {
        day1: `User pays $${baseFee} and gets $${multiCreditGrant} in included credits for the month.`,
        duringMonth: `Standard and costly tasks draw from credits at separate fair rates. Most light users never pay extra.`,
        whenYouPay: `On Day 30, Stripe automatically subtracts the $${multiCreditGrant} credit and bills only extra usage — zero mid-month interruption.`,
      },
      baseMonthlyFeeUsd: baseFee,
      includedCreditGrantUsd: multiCreditGrant,
      fastRateUsd: multiFastRate,
      reasoningRateUsd: multiHeavyRate,
      volumeDiscountAfterUnits: domain.volThreshold,
      volumeDiscountFactor: domain.volFactor,
      monthlyCapUsd: null,
    },
    {
      id: "tiered_usage_cap",
      name: `Prepaid Credits + Metered Usage + Hard Cap ($${domain.capBaseUsd} / $${domain.capMaxUsd} Max)`,
      badge: "Monthly bill ceiling",
      stripeArchitecture: `1 Base Subscription ($${domain.capBaseUsd}/mo) + 1 Credit Grant ($${domain.capBaseUsd}) + $${domain.capMaxUsd} Hard Cap`,
      description: `Monthly bill ceiling — predictable for buyers, but loses money whenever heavy usage exceeds the cap.`,
      stripePrimitives: [`$${domain.capBaseUsd} Credit Pack`, "2 Separate Meters", `$${domain.capMaxUsd} Hard Cap`],
      meters: [
        {
          name: domain.fastName,
          unitCogsUsd: round2(heaviest.fastUnitCostUsd),
          rateUsd: cappedFastRate,
          unitLabel: domain.unitWord,
        },
        {
          name: domain.heavyName,
          unitCogsUsd: round2(heaviest.reasoningUnitCostUsd),
          rateUsd: cappedHeavyRate,
          unitLabel: domain.unitWord,
        },
      ],
      userExperience: {
        day1: `User pays $${domain.capBaseUsd} upfront and gets $${domain.capBaseUsd} in prepaid credits.`,
        duringMonth: `Extra usage is metered until the running bill reaches $${domain.capMaxUsd}, then charges stop for the month.`,
        whenYouPay: `On Day 30, user never pays more than $${domain.capMaxUsd} — even if their AI cost exceeds $${domain.capMaxUsd}.`,
      },
      baseMonthlyFeeUsd: domain.capBaseUsd,
      includedCreditGrantUsd: domain.capBaseUsd,
      fastRateUsd: cappedFastRate,
      reasoningRateUsd: cappedHeavyRate,
      volumeDiscountAfterUnits: domain.volThreshold,
      volumeDiscountFactor: 0.85,
      monthlyCapUsd: domain.capMaxUsd,
    },
  ];

  // --- Data-Driven CFO Recommendation Engine ---
  // Simulates all 4 proposed strategies on the founder's actual cohort,
  // disqualifies any plan below the Target Margin Floor, and picks the winner
  // by lowest High Churn Risk + highest Churn-Adjusted Retained Profit.
  const proposed = strategies.filter((s) => s.id !== "current_flat");
  const evaluated = proposed.map((s) => {
    const sim = simulateStrategy(cohort, s, floorPct);
    const mediumChurnCount = sim.customers.filter((c) => c.churnRisk === "medium").length;
    const retainedProfitUsd = sim.customers.reduce((acc, c) => {
      const retention =
        c.churnRisk === "high" ? 0.6 : c.churnRisk === "medium" ? 0.85 : 1.0;
      return acc + c.newProfitUsd * retention;
    }, 0);
    const churnPenalty = sim.highChurnRiskCount * 220 + mediumChurnCount * 45;
    const frictionBonus =
      s.id === "dual_meter_model_aware"
        ? 45
        : s.id === "prepaid_credits_topup"
        ? 30
        : s.id === "hybrid_credit_grant"
        ? 20
        : 0;
    const score = retainedProfitUsd - churnPenalty + frictionBonus;
    return { strategy: s, sim, score };
  });

  const passing = evaluated
    .filter((e) => e.sim.passesMarginFloor)
    .sort((a, b) => b.score - a.score);

  if (passing.length > 0) {
    passing[0].strategy.badge = "Recommended";
  }

  return strategies;
}

export function computeCustomerBill(
  customer: CustomerRecord,
  strategy: PricingStrategyConfig
): {
  baseUsd: number;
  grossMeteredUsd: number;
  creditAppliedUsd: number;
  netMeteredUsd: number;
  totalUsd: number;
} {
  if (strategy.id === "current_flat") {
    const base = strategy.baseMonthlyFeeUsd || customer.currentMonthlyRevenueUsd;
    return {
      baseUsd: round2(base),
      grossMeteredUsd: 0,
      creditAppliedUsd: 0,
      netMeteredUsd: 0,
      totalUsd: round2(base),
    };
  }

  let grossMetered = 0;

  if (strategy.id === "hybrid_credit_grant") {
    const totalUnits = customer.fastCalls + customer.reasoningCalls;
    const t = strategy.volumeDiscountAfterUnits;
    const tier1 = Math.min(totalUnits, t);
    const tier2 = Math.max(0, totalUnits - t);
    grossMetered =
      tier1 * strategy.fastRateUsd +
      tier2 * strategy.fastRateUsd * strategy.volumeDiscountFactor;
  } else if (strategy.id === "prepaid_credits_topup") {
    // Credit burn on fast + heavy tasks, replenished in discrete prepaid Stripe Checkout top-up packs!
    grossMetered =
      customer.fastCalls * strategy.fastRateUsd +
      customer.reasoningCalls * strategy.reasoningRateUsd;
    const creditApplied = Math.min(grossMetered, strategy.includedCreditGrantUsd);
    const excessUsage = Math.max(0, grossMetered - creditApplied);
    const packSize = Math.max(10, strategy.topUpPackUsd ?? 20);
    const packsBought = excessUsage > 0 ? Math.ceil(excessUsage / packSize) : 0;
    const netTopUps = packsBought * packSize;
    return {
      baseUsd: round2(strategy.baseMonthlyFeeUsd),
      grossMeteredUsd: round2(grossMetered),
      creditAppliedUsd: round2(creditApplied),
      netMeteredUsd: round2(netTopUps),
      totalUsd: round2(strategy.baseMonthlyFeeUsd + netTopUps),
    };
  } else {
    const t = strategy.volumeDiscountAfterUnits;
    const fastTier1 = Math.min(customer.fastCalls, t);
    const fastTier2 = Math.max(0, customer.fastCalls - t);
    const fastCharge =
      fastTier1 * strategy.fastRateUsd +
      fastTier2 * strategy.fastRateUsd * strategy.volumeDiscountFactor;
    const reasoningCharge = customer.reasoningCalls * strategy.reasoningRateUsd;
    grossMetered = fastCharge + reasoningCharge;
  }

  const creditApplied = Math.min(grossMetered, strategy.includedCreditGrantUsd);
  const netMetered = Math.max(0, grossMetered - creditApplied);
  let total = strategy.baseMonthlyFeeUsd + netMetered;

  if (strategy.monthlyCapUsd !== null && total > strategy.monthlyCapUsd) {
    total = strategy.monthlyCapUsd;
  }

  return {
    baseUsd: round2(strategy.baseMonthlyFeeUsd),
    grossMeteredUsd: round2(grossMetered),
    creditAppliedUsd: round2(creditApplied),
    netMeteredUsd: round2(netMetered),
    totalUsd: round2(total),
  };
}

export function simulateStrategy(
  customers: CustomerRecord[],
  strategy: PricingStrategyConfig,
  marginFloorPct: number
): StrategySimulationSummary {
  let oldTotalRev = 0;
  let newTotalRev = 0;
  let totalCogs = 0;
  let oldTotalProfit = 0;
  let underwaterCount = 0;
  let belowFloorCount = 0;
  let highChurnRiskCount = 0;
  let minMargin = 100;

  const simulated: SimulatedCustomerImpact[] = customers.map((c) => {
    const bill = computeCustomerBill(c, strategy);
    const newRev = bill.totalUsd;
    const cogs = c.currentCogsUsd;
    const newProfit = round2(newRev - cogs);
    const newMargin = newRev > 0 ? round1((newProfit / newRev) * 100) : -100;
    const mult = c.currentMonthlyRevenueUsd > 0 ? round2(newRev / c.currentMonthlyRevenueUsd) : 1;

    oldTotalRev += c.currentMonthlyRevenueUsd;
    newTotalRev += newRev;
    totalCogs += cogs;
    oldTotalProfit += c.currentProfitUsd;

    if (newMargin < minMargin) minMargin = newMargin;
    if (newMargin < 0) underwaterCount += 1;
    if (newMargin < marginFloorPct) belowFloorCount += 1;

    let churnRisk: "low" | "medium" | "high" = "low";
    if (c.segment === "light" || c.segment === "median") {
      if (mult > 1.8) churnRisk = "high";
      else if (mult > 1.35) churnRisk = "medium";
    } else {
      if (mult > 5.0) churnRisk = "medium";
      else if (mult > 2.5) churnRisk = "low";
    }
    if (churnRisk === "high") highChurnRiskCount += 1;

    const status: "healthy" | "thin" | "underwater" =
      newMargin < 0 ? "underwater" : newMargin < marginFloorPct ? "thin" : "healthy";

    return {
      customerId: c.id,
      company: c.company,
      name: c.name,
      country: c.country,
      segment: c.segment,
      oldRevenueUsd: c.currentMonthlyRevenueUsd,
      newRevenueUsd: newRev,
      cogsUsd: cogs,
      oldMarginPct: c.currentMarginPct,
      newMarginPct: newMargin,
      oldProfitUsd: c.currentProfitUsd,
      newProfitUsd: newProfit,
      billMultiplier: mult,
      churnRisk,
      status,
    };
  });

  const oldBlendedMargin = oldTotalRev > 0 ? round1((oldTotalProfit / oldTotalRev) * 100) : 0;
  const totalProfit = round2(newTotalRev - totalCogs);
  const blendedMarginPct = newTotalRev > 0 ? round1((totalProfit / newTotalRev) * 100) : 0;
  const revenueDeltaUsd = round2(newTotalRev - oldTotalRev);
  const revenueDeltaPct = oldTotalRev > 0 ? round1((revenueDeltaUsd / oldTotalRev) * 100) : 0;
  const profitDeltaUsd = round2(totalProfit - oldTotalProfit);
  const marginLiftPts = round1(blendedMarginPct - oldBlendedMargin);
  const passesMarginFloor = belowFloorCount === 0;

  let cfoVerdict = "";
  if (passesMarginFloor && highChurnRiskCount === 0) {
    cfoVerdict = `Clears your ${marginFloorPct}% margin floor across all ${customers.length} accounts (up from ${oldBlendedMargin}%) while keeping light users on your existing base price.`;
  } else if (passesMarginFloor) {
    cfoVerdict = `Clears your ${marginFloorPct}% floor across all accounts, though ${highChurnRiskCount} light/median account(s) see higher bills.`;
  } else if (underwaterCount > 0) {
    cfoVerdict = `Fails Pre-Launch Margin Threshold: ${underwaterCount} account(s) still lose money (lowest customer margin: ${minMargin}%).`;
  } else {
    cfoVerdict = `${belowFloorCount} account(s) fall below your ${marginFloorPct}% floor (lowest customer margin: ${minMargin}%).`;
  }

  return {
    strategy,
    totalRevenueUsd: round2(newTotalRev),
    revenueDeltaUsd,
    revenueDeltaPct,
    totalCogsUsd: round2(totalCogs),
    totalProfitUsd: totalProfit,
    profitDeltaUsd,
    blendedMarginPct,
    marginLiftPts,
    minCustomerMarginPct: round1(minMargin),
    underwaterCount,
    belowFloorCount,
    highChurnRiskCount,
    passesMarginFloor,
    customers: simulated,
    cfoVerdict,
  };
}

export function computePppRegionChecks(
  customers: CustomerRecord[],
  strategy: PricingStrategyConfig,
  marginFloorPct: number
): PppRegionCheck[] {
  const sortedCogs = [...customers].map((c) => c.currentCogsUsd).sort((a, b) => a - b);
  const medianCogs = sortedCogs[Math.floor(sortedCogs.length * 0.5)] || 8;
  const usBaseUsd = Math.max(strategy.baseMonthlyFeeUsd, 20);
  const floorFraction = Math.min(0.92, Math.max(0.2, marginFloorPct / 100));
  const safeMinUsd = round2(medianCogs / (1 - floorFraction));

  const regions = [
    { region: "United States", currency: "USD", symbol: "$", fxToUsd: 1.0, naiveDiscount: 0, roundStep: 1 },
    { region: "United Kingdom", currency: "GBP", symbol: "£", fxToUsd: 1.27, naiveDiscount: 5, roundStep: 1 },
    { region: "Eurozone (EU)", currency: "EUR", symbol: "€", fxToUsd: 1.08, naiveDiscount: 10, roundStep: 1 },
    { region: "Japan", currency: "JPY", symbol: "¥", fxToUsd: 0.0066, naiveDiscount: 25, roundStep: 100 },
    { region: "Brazil", currency: "BRL", symbol: "R$", fxToUsd: 0.175, naiveDiscount: 55, roundStep: 5 },
    { region: "India", currency: "INR", symbol: "₹", fxToUsd: 0.0118, naiveDiscount: 65, roundStep: 50 },
  ];

  return regions.map((r) => {
    const naiveUsd = round2(usBaseUsd * (1 - r.naiveDiscount / 100));
    const naiveLocal = Math.round(naiveUsd / r.fxToUsd);
    const naiveMargin = naiveUsd > 0 ? round1(((naiveUsd - medianCogs) / naiveUsd) * 100) : -100;

    const targetUsd = Math.max(naiveUsd, safeMinUsd);
    const rawSafeLocal = targetUsd / r.fxToUsd;
    const cleanLocal = Math.ceil(rawSafeLocal / r.roundStep) * r.roundStep;
    const cleanUsd = cleanLocal * r.fxToUsd;
    const safeMargin = cleanUsd > 0 ? round1(((cleanUsd - medianCogs) / cleanUsd) * 100) : 0;

    return {
      region: r.region,
      currency: r.currency,
      symbol: r.symbol,
      fxToUsd: r.fxToUsd,
      naivePppDiscountPct: r.naiveDiscount,
      naiveLocalPrice: naiveLocal,
      naiveUsdEquivalent: naiveUsd,
      avgCustomerCogsUsd: round2(medianCogs),
      naiveMarginPct: naiveMargin,
      safeMinUsdPrice: safeMinUsd,
      safeMinLocalPrice: Math.ceil(rawSafeLocal),
      safeCleanLocalPrice: cleanLocal,
      safeMarginPct: safeMargin,
      isNaiveUnderwater: naiveMargin < marginFloorPct,
    };
  });
}

export function pickCrashTestPersonas(customers: CustomerRecord[]): {
  light: CustomerRecord;
  median: CustomerRecord;
  whale: CustomerRecord;
} {
  const byCogs = [...customers].sort((a, b) => a.currentCogsUsd - b.currentCogsUsd);
  const light = byCogs[Math.max(0, Math.floor(byCogs.length * 0.15))];
  const median = byCogs[Math.floor(byCogs.length * 0.5)];
  const whale = byCogs[byCogs.length - 1];
  return { light, median, whale };
}
