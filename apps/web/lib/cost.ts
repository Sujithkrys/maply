import { projectById, type Unit } from "@/lib/mock";

/**
 * All-in cost for the deal sheet. EVERYTHING HERE IS INDICATIVE: the rate table is a dated,
 * sourced mock that a CA must confirm before the pilot (docs/research/business 00 §5.3).
 */

export interface DutyTable {
  state: string;
  /** percentages of the sale value */
  stampPct: number;
  transferPct: number;
  registrationPct: number;
  effectiveFrom: string; // ISO date
  source: string;
}

/** Telangana: stamp duty 5.5%, transfer duty 1.5%, registration 0.5% (revised from 22 Jul 2021). */
export const DUTY_TABLES: DutyTable[] = [
  {
    state: "Telangana",
    stampPct: 5.5,
    transferPct: 1.5,
    registrationPct: 0.5,
    effectiveFrom: "2021-07-22",
    source: "Registration & Stamps Dept., Govt. of Telangana (revision of July 2021). Mock table: confirm with your CA.",
  },
];
export const dutyFor = (state: string) => DUTY_TABLES.find((d) => d.state === state) ?? DUTY_TABLES[0];

/** Construction stage per project (mock): GST 5% applies to under-construction flats only. */
export const PROJECT_STAGE: Record<string, "under-construction" | "ready" | "plot"> = {
  "sunrise-meadows": "plot",
  "aranya-greens": "plot",
  "kokapet-heights": "under-construction",
  "lake-view": "ready",
};

export const GST_UC_FLAT_PCT = 5;
/** mock charges for flats */
export const FLAT_CHARGES = { plcEastPerSqft: 100, clubhouse: 250000, corpusPerSqft: 60, floorRisePerSqftPerFloor: 50, floorRiseFrom: 5 };

export interface CostLine { key: "base" | "plc" | "floorRise" | "club" | "corpus" | "gst" | "stamp" | "transfer" | "registration"; amount: number; pct?: number }
export interface CostBreakdown {
  lines: CostLine[];
  /** value the duties are charged on (base + PLC + floor rise) */
  saleValue: number;
  total: number;
  stage: "under-construction" | "ready" | "plot";
}

export interface DutyOverrides { stampPct?: number; transferPct?: number; registrationPct?: number }

const r100 = (n: number) => Math.round(n / 100) * 100;

export function allInCost(u: Unit, ov: DutyOverrides = {}): CostBreakdown {
  const p = projectById(u.projectId);
  const duty = dutyFor(p?.state ?? "Telangana");
  const stage = PROJECT_STAGE[u.projectId] ?? (u.kind === "plot" ? "plot" : "ready");
  const lines: CostLine[] = [];
  let base: number, plc = 0, floorRise = 0, club = 0, corpus = 0;

  if (u.kind === "plot") {
    // mock price = area × rate × corner/facing premium: split the premium out as PLC
    base = r100((u.areaSqYd ?? 0) * (p?.ratePerSqYd ?? 0));
    plc = Math.max(0, u.price - base);
  } else {
    const sup = u.superSqft ?? 0;
    floorRise = Math.max(0, (u.floor ?? 0) - FLAT_CHARGES.floorRiseFrom) * FLAT_CHARGES.floorRisePerSqftPerFloor * sup;
    base = Math.max(0, u.price - floorRise);
    plc = u.facing[0] === "E" ? FLAT_CHARGES.plcEastPerSqft * sup : 0;
    club = FLAT_CHARGES.clubhouse;
    corpus = FLAT_CHARGES.corpusPerSqft * sup;
  }
  const saleValue = base + plc + floorRise;
  const gstPct = stage === "under-construction" ? GST_UC_FLAT_PCT : 0;
  const gst = r100((saleValue * gstPct) / 100);
  const stampPct = ov.stampPct ?? duty.stampPct;
  const transferPct = ov.transferPct ?? duty.transferPct;
  const registrationPct = ov.registrationPct ?? duty.registrationPct;

  lines.push({ key: "base", amount: base });
  lines.push({ key: "plc", amount: plc });
  if (u.kind === "flat") {
    lines.push({ key: "floorRise", amount: floorRise });
    lines.push({ key: "club", amount: club });
    lines.push({ key: "corpus", amount: corpus });
  }
  lines.push({ key: "gst", amount: gst, pct: gstPct });
  lines.push({ key: "stamp", amount: r100((saleValue * stampPct) / 100), pct: stampPct });
  lines.push({ key: "transfer", amount: r100((saleValue * transferPct) / 100), pct: transferPct });
  lines.push({ key: "registration", amount: r100((saleValue * registrationPct) / 100), pct: registrationPct });
  const total = lines.reduce((a, l) => a + l.amount, 0);
  return { lines, saleValue, total, stage };
}

/** Monthly EMI for a loan (annual rate %, tenure in years). */
export function emi(principal: number, annualPct: number, years: number) {
  const n = Math.round(years * 12);
  const r = annualPct / 12 / 100;
  if (principal <= 0 || n <= 0) return 0;
  if (r === 0) return principal / n;
  return (principal * r * (1 + r) ** n) / ((1 + r) ** n - 1);
}

/** Loan amount: banks fund the sale value + GST minus the down payment; duties and deposits are paid upfront. */
export function loanFor(c: CostBreakdown, downPct: number) {
  const gst = c.lines.find((l) => l.key === "gst")?.amount ?? 0;
  return Math.max(0, (c.saleValue + gst) * (1 - downPct / 100));
}
