import { ArchetypeId, ArchetypeMeta, CustomerRecord, CustomerSegment } from "./models";

export const ARCHETYPES: Record<ArchetypeId, ArchetypeMeta> = {
  "ai-app-builder": {
    id: "ai-app-builder",
    companyName: "VibeStack AI",
    tagline: "Full-stack AI App Builder (Emergent / Lovable / Bolt archetype)",
    realWorldRef: "Inspired by Emergent ($100M ARR in 8 mos — Stripe Make it Count Slide 09) & Lovable",
    unitFastLabel: "Standard Runs (GPT-5 mini)",
    unitReasoningLabel: "Heavy Agent Builds (GPT-5 Pro)",
    currentPlanLabel: "Flat Pro $20/mo",
    currentFlatFeeUsd: 20,
    defaultTargetMarginPct: 65,
    buyerProfile: "US / EU / Global AI-Native DevTools CFO ($500K–$20M ARR)",
  },
  "voice-ai": {
    id: "voice-ai",
    companyName: "VoxPulse AI",
    tagline: "Autonomous Voice AI Receptionist & Sales Platform (Retell / Vapi archetype)",
    realWorldRef: "Inspired by Retell AI & B2B Voice Agent platforms selling to US clinics & SMBs",
    unitFastLabel: "Standard Voice Minutes (gpt-realtime-mini)",
    unitReasoningLabel: "Flagship Realtime Minutes (gpt-realtime)",
    currentPlanLabel: "Flat Unlimited SMB $99/mo",
    currentFlatFeeUsd: 99,
    defaultTargetMarginPct: 65,
    buyerProfile: "Global Voice AI Startup Founder / Head of Finance",
  },
  "support-agent": {
    id: "support-agent",
    companyName: "ResolveOS",
    tagline: "Autonomous AI Support Resolution Agent (Intercom Fin / Sierra archetype)",
    realWorldRef: "Inspired by Intercom Fin ($0.99/resolution) transitioning from flat seat pricing",
    unitFastLabel: "Standard Auto-Resolutions (GPT-5 mini)",
    unitReasoningLabel: "Complex Action Resolutions (GPT-5 Pro)",
    currentPlanLabel: "Flat Seat Bundle $149/mo",
    currentFlatFeeUsd: 149,
    defaultTargetMarginPct: 70,
    buyerProfile: "B2B SaaS / AI Support CFO selling into US & UK e-commerce",
  },
};

interface SeedRow {
  company: string;
  name: string;
  country: string;
  segment: CustomerSegment;
  fastCalls: number;
  reasoningCalls: number;
  computeUnits: number;
}

const APP_BUILDER_SEEDS: SeedRow[] = [
  // Whales — top power users destroying flat $20/mo gross margin!
  { company: "Northstar Labs", name: "Devon Brooks", country: "US", segment: "whale", fastCalls: 620, reasoningCalls: 340, computeUnits: 410 },
  { company: "Kinetix Studio", name: "Elena Rostova", country: "GB", segment: "whale", fastCalls: 510, reasoningCalls: 285, computeUnits: 340 },
  { company: "PixelForge Cloud", name: "Marcus Vance", country: "US", segment: "whale", fastCalls: 480, reasoningCalls: 255, computeUnits: 310 },
  { company: "Aether DevOps", name: "Lukas Weber", country: "DE", segment: "whale", fastCalls: 390, reasoningCalls: 215, computeUnits: 260 },
  { company: "ShipFast Agency", name: "Chloe Tan", country: "SG", segment: "whale", fastCalls: 440, reasoningCalls: 195, computeUnits: 240 },
  { company: "Veloce SaaS", name: "Mateo Silva", country: "BR", segment: "whale", fastCalls: 310, reasoningCalls: 160, computeUnits: 190 },
  // Power users — thin or slightly negative margin
  { company: "Launchpad HQ", name: "Sarah Jenkins", country: "US", segment: "power", fastCalls: 280, reasoningCalls: 78, computeUnits: 135 },
  { company: "Nordic Apps", name: "Freja Lindqvist", country: "SE", segment: "power", fastCalls: 250, reasoningCalls: 68, computeUnits: 120 },
  { company: "ByteCraft IO", name: "Kenji Sato", country: "JP", segment: "power", fastCalls: 230, reasoningCalls: 62, computeUnits: 110 },
  { company: "Meridian Tech", name: "Rachel Green", country: "CA", segment: "power", fastCalls: 210, reasoningCalls: 54, computeUnits: 95 },
  { company: "PulseGrid", name: "Omar Al-Mansoor", country: "AE", segment: "power", fastCalls: 195, reasoningCalls: 49, computeUnits: 88 },
  { company: "StackWave", name: "Liam O'Connor", country: "IE", segment: "power", fastCalls: 185, reasoningCalls: 44, computeUnits: 82 },
  { company: "Synthetix Web", name: "Hannah Kim", country: "US", segment: "power", fastCalls: 170, reasoningCalls: 41, computeUnits: 76 },
  { company: "Cortex Build", name: "Daniel Park", country: "US", segment: "power", fastCalls: 160, reasoningCalls: 37, computeUnits: 70 },
  // Median users — healthy margin
  { company: "Maple Digital", name: "Claire Tremblay", country: "CA", segment: "median", fastCalls: 125, reasoningCalls: 18, computeUnits: 45 },
  { company: "Solstice Labs", name: "Noah Patel", country: "GB", segment: "median", fastCalls: 115, reasoningCalls: 15, computeUnits: 40 },
  { company: "Fable Commerce", name: "Sophie Laurent", country: "FR", segment: "median", fastCalls: 108, reasoningCalls: 14, computeUnits: 38 },
  { company: "Driftwood AI", name: "Ethan Wright", country: "AU", segment: "median", fastCalls: 102, reasoningCalls: 13, computeUnits: 35 },
  { company: "Kiteworks", name: "Mei Lin", country: "SG", segment: "median", fastCalls: 95, reasoningCalls: 12, computeUnits: 32 },
  { company: "Verge Health", name: "Jacob Miller", country: "US", segment: "median", fastCalls: 90, reasoningCalls: 11, computeUnits: 30 },
  { company: "Cobalt Media", name: "Sofia Rossi", country: "IT", segment: "median", fastCalls: 84, reasoningCalls: 10, computeUnits: 28 },
  { company: "Bramble Co", name: "Oliver Scott", country: "GB", segment: "median", fastCalls: 78, reasoningCalls: 9, computeUnits: 26 },
  { company: "Lumina Edu", name: "Amara Okafor", country: "US", segment: "median", fastCalls: 72, reasoningCalls: 8, computeUnits: 24 },
  { company: "Helios Ops", name: "Victor Hugo", country: "NL", segment: "median", fastCalls: 68, reasoningCalls: 8, computeUnits: 22 },
  // Light users — high margin, subsidizing whales
  { company: "IndieMaker Co", name: "Maya Lopez", country: "US", segment: "light", fastCalls: 42, reasoningCalls: 3, computeUnits: 12 },
  { company: "Studio Nine", name: "Lucas Meyer", country: "DE", segment: "light", fastCalls: 38, reasoningCalls: 2, computeUnits: 10 },
  { company: "Spark Notes", name: "Grace Lee", country: "US", segment: "light", fastCalls: 35, reasoningCalls: 2, computeUnits: 9 },
  { company: "Cedar & Co", name: "Jack Wilson", country: "AU", segment: "light", fastCalls: 30, reasoningCalls: 2, computeUnits: 8 },
  { company: "Tidepool", name: "Nora Svensson", country: "SE", segment: "light", fastCalls: 26, reasoningCalls: 1, computeUnits: 7 },
  { company: "Origami Dev", name: "Haruto Tanaka", country: "JP", segment: "light", fastCalls: 22, reasoningCalls: 1, computeUnits: 6 },
  { company: "Canopy Labs", name: "Zoe Clark", country: "CA", segment: "light", fastCalls: 19, reasoningCalls: 1, computeUnits: 5 },
  { company: "Pebble Apps", name: "Ben Carter", country: "GB", segment: "light", fastCalls: 16, reasoningCalls: 1, computeUnits: 4 },
];

const VOICE_AI_SEEDS: SeedRow[] = [
  { company: "Apex Dental Group", name: "Dr. Kevin Ross", country: "US", segment: "whale", fastCalls: 1950, reasoningCalls: 640, computeUnits: 2590 },
  { company: "Metro HVAC Dispatch", name: "Tony Morales", country: "US", segment: "whale", fastCalls: 1620, reasoningCalls: 510, computeUnits: 2130 },
  { company: "London MedConcierge", name: "Dr. Priya Shah", country: "GB", segment: "whale", fastCalls: 1410, reasoningCalls: 440, computeUnits: 1850 },
  { company: "SwiftRoofing CallCtr", name: "Derek Cole", country: "US", segment: "whale", fastCalls: 1280, reasoningCalls: 390, computeUnits: 1670 },
  { company: "Sydney AutoGroup", name: "Liam Harris", country: "AU", segment: "power", fastCalls: 780, reasoningCalls: 210, computeUnits: 990 },
  { company: "ClearView Clinics", name: "Amanda Bell", country: "CA", segment: "power", fastCalls: 710, reasoningCalls: 185, computeUnits: 895 },
  { company: "Berlin PropTech", name: "Stefan Klein", country: "DE", segment: "power", fastCalls: 640, reasoningCalls: 160, computeUnits: 800 },
  { company: "Harbor Legal Intake", name: "Jessica Wu", country: "US", segment: "power", fastCalls: 590, reasoningCalls: 145, computeUnits: 735 },
  { company: "Oakridge Vet", name: "Dr. Sam Foster", country: "US", segment: "median", fastCalls: 380, reasoningCalls: 70, computeUnits: 450 },
  { company: "BrightSmile Clinic", name: "Claire Evans", country: "GB", segment: "median", fastCalls: 340, reasoningCalls: 62, computeUnits: 402 },
  { company: "Nordic Spa Booking", name: "Astrid Holm", country: "SE", segment: "median", fastCalls: 310, reasoningCalls: 54, computeUnits: 364 },
  { company: "Pacific Physio", name: "Mark Nguyen", country: "AU", segment: "median", fastCalls: 280, reasoningCalls: 48, computeUnits: 328 },
  { company: "Summit Realty", name: "Natalie Cruz", country: "US", segment: "median", fastCalls: 245, reasoningCalls: 40, computeUnits: 285 },
  { company: "Alpine Dental", name: "Marc Dubois", country: "CH", segment: "light", fastCalls: 135, reasoningCalls: 18, computeUnits: 153 },
  { company: "Urban Fitness", name: "Chris Taylor", country: "US", segment: "light", fastCalls: 110, reasoningCalls: 14, computeUnits: 124 },
  { company: "Sol Studio", name: "Elena Gomez", country: "ES", segment: "light", fastCalls: 92, reasoningCalls: 10, computeUnits: 102 },
  { company: "Harbour Yoga", name: "Tessa Reid", country: "GB", segment: "light", fastCalls: 75, reasoningCalls: 8, computeUnits: 83 },
  { company: "Cedar Chiro", name: "Ryan Brooks", country: "CA", segment: "light", fastCalls: 60, reasoningCalls: 6, computeUnits: 66 },
];

const SUPPORT_AGENT_SEEDS: SeedRow[] = [
  { company: "VelvetCart D2C", name: "Ashley Vance", country: "US", segment: "whale", fastCalls: 3800, reasoningCalls: 890, computeUnits: 4690 },
  { company: "NordicWear Global", name: "Henrik Lind", country: "SE", segment: "whale", fastCalls: 3100, reasoningCalls: 740, computeUnits: 3840 },
  { company: "Kanso Skincare", name: "Yuki Mori", country: "JP", segment: "whale", fastCalls: 2650, reasoningCalls: 610, computeUnits: 3260 },
  { company: "BoltFreight Logistics", name: "Carlos Mendez", country: "US", segment: "whale", fastCalls: 2300, reasoningCalls: 540, computeUnits: 2840 },
  { company: "GlowBox UK", name: "Charlotte Ward", country: "GB", segment: "power", fastCalls: 1450, reasoningCalls: 280, computeUnits: 1730 },
  { company: "TrailPeak Gear", name: "Ryan Cooper", country: "US", segment: "power", fastCalls: 1290, reasoningCalls: 245, computeUnits: 1535 },
  { company: "Maison Home", name: "Camille Laurent", country: "FR", segment: "power", fastCalls: 1180, reasoningCalls: 210, computeUnits: 1390 },
  { company: "BrewCraft Roasters", name: "Ben Hughes", country: "AU", segment: "median", fastCalls: 760, reasoningCalls: 110, computeUnits: 870 },
  { company: "Loom & Linen", name: "Emily Carter", country: "CA", segment: "median", fastCalls: 680, reasoningCalls: 95, computeUnits: 775 },
  { company: "AeroBike Direct", name: "Max Richter", country: "DE", segment: "median", fastCalls: 610, reasoningCalls: 82, computeUnits: 692 },
  { company: "PurePet Nutrition", name: "Laura Adams", country: "US", segment: "median", fastCalls: 540, reasoningCalls: 70, computeUnits: 610 },
  { company: "Peak Audio", name: "Daniel Cho", country: "US", segment: "light", fastCalls: 280, reasoningCalls: 28, computeUnits: 308 },
  { company: "Fjord Candles", name: "Maja Nilsson", country: "SE", segment: "light", fastCalls: 220, reasoningCalls: 20, computeUnits: 240 },
  { company: "CraftPaper Co", name: "Olivia Bell", country: "GB", segment: "light", fastCalls: 175, reasoningCalls: 15, computeUnits: 190 },
  { company: "MintDesk SaaS", name: "Alex Rivera", country: "US", segment: "light", fastCalls: 140, reasoningCalls: 12, computeUnits: 152 },
];

export function buildCohort(archetypeId: ArchetypeId): CustomerRecord[] {
  const meta = ARCHETYPES[archetypeId];
  const seeds =
    archetypeId === "ai-app-builder"
      ? APP_BUILDER_SEEDS
      : archetypeId === "voice-ai"
      ? VOICE_AI_SEEDS
      : SUPPORT_AGENT_SEEDS;

  // Real-world unit COGS per archetype (LLM tokens + auxiliary compute/telephony)
  const costs =
    archetypeId === "ai-app-builder"
      ? { fast: 0.022, reasoning: 0.31, compute: 0.018, model: "GPT-5 Pro + GPT-5 mini" }
      : archetypeId === "voice-ai"
      ? { fast: 0.038, reasoning: 0.165, compute: 0.014, model: "gpt-realtime + gpt-realtime-mini" }
      : { fast: 0.016, reasoning: 0.24, compute: 0.008, model: "GPT-5 Pro + GPT-5 mini" };

  return seeds.map((row, idx) => {
    const rev = meta.currentFlatFeeUsd;
    const cogs = round2(
      row.fastCalls * costs.fast +
        row.reasoningCalls * costs.reasoning +
        row.computeUnits * costs.compute
    );
    const profit = round2(rev - cogs);
    const marginPct = rev > 0 ? round1((profit / rev) * 100) : 0;
    const slug = row.company.toLowerCase().replace(/[^a-z0-9]+/g, "");
    return {
      id: `${archetypeId}-${idx + 1}`,
      name: row.name,
      company: row.company,
      email: `finance@${slug}.io`,
      country: row.country,
      segment: row.segment,
      planName: meta.currentPlanLabel,
      currentMonthlyRevenueUsd: rev,
      fastCalls: row.fastCalls,
      reasoningCalls: row.reasoningCalls,
      computeUnits: row.computeUnits,
      fastUnitCostUsd: costs.fast,
      reasoningUnitCostUsd: costs.reasoning,
      computeUnitCostUsd: costs.compute,
      currentCogsUsd: cogs,
      currentProfitUsd: profit,
      currentMarginPct: marginPct,
      primaryModel: costs.model,
    };
  });
}

export function parseCustomUsageCsv(
  csvText: string,
  archetypeId: ArchetypeId
): CustomerRecord[] {
  const meta = ARCHETYPES[archetypeId];
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const idIdx = idx(["customer_id", "id", "account_id"]);
  const companyIdx = idx(["company", "customer", "customer_name", "account"]);
  const emailIdx = idx(["email", "customer_email"]);
  const countryIdx = idx(["country", "region"]);
  const revIdx = idx(["stripe_mrr_usd", "revenue", "mrr", "stripe_revenue", "monthly_revenue_usd"]);
  const fastIdx = idx(["fast_calls", "fast_units", "standard_calls", "economy_calls"]);
  const reasonIdx = idx(["reasoning_calls", "heavy_calls", "opus_calls", "agent_loops"]);
  const cogsIdx = idx(["llm_cost_usd", "cogs", "llm_cost", "llm_cogs_usd", "cost_usd"]);

  const out: CustomerRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim());
    if (cols.length < 2) continue;

    const company = companyIdx >= 0 && cols[companyIdx] ? cols[companyIdx] : `Account #${i}`;
    const email =
      emailIdx >= 0 && cols[emailIdx]
        ? cols[emailIdx]
        : `cfo@${company.toLowerCase().replace(/[^a-z0-9]/g, "") || "acct"}.io`;
    const country = countryIdx >= 0 && cols[countryIdx] ? cols[countryIdx].toUpperCase() : "US";
    const rev = Math.max(1, Number(revIdx >= 0 ? cols[revIdx] : meta.currentFlatFeeUsd) || meta.currentFlatFeeUsd);
    const fastCalls = Math.max(0, Math.round(Number(fastIdx >= 0 ? cols[fastIdx] : 80) || 0));
    const reasoningCalls = Math.max(0, Math.round(Number(reasonIdx >= 0 ? cols[reasonIdx] : 15) || 0));

    const fastCost = 0.022;
    const reasonCost = 0.31;
    const computeUnits = Math.round((fastCalls + reasoningCalls) * 0.6);
    const computeCost = 0.015;

    const computedCogs =
      cogsIdx >= 0 && Number(cols[cogsIdx]) > 0
        ? round2(Number(cols[cogsIdx]))
        : round2(fastCalls * fastCost + reasoningCalls * reasonCost + computeUnits * computeCost);

    const profit = round2(rev - computedCogs);
    const marginPct = round1((profit / rev) * 100);
    const segment: CustomerSegment =
      marginPct < 0 ? "whale" : marginPct < 45 ? "power" : marginPct < 80 ? "median" : "light";

    const rowId = idIdx >= 0 && cols[idIdx] ? cols[idIdx] : `csv-${i}`;
    out.push({
      id: rowId,
      name: company,
      company,
      email,
      country,
      segment,
      planName: `Imported ($${rev}/mo)`,
      currentMonthlyRevenueUsd: rev,
      fastCalls,
      reasoningCalls,
      computeUnits,
      fastUnitCostUsd: fastCost,
      reasoningUnitCostUsd: reasonCost,
      computeUnitCostUsd: computeCost,
      currentCogsUsd: computedCogs,
      currentProfitUsd: profit,
      currentMarginPct: marginPct,
      primaryModel: "OpenRouter / Gateway CSV",
    });
  }
  return out;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
