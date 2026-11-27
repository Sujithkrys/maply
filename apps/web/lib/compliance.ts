import type { Project } from "@/lib/mock";

/**
 * Compliance data for client-facing outputs (docs/research/business 00 §3 #2).
 * Approval lines are what the developer declares in the brochure; maply never verifies them.
 */

export type ApprovalKind = "LP" | "BP" | "other";
export interface Approval {
  /** issuing authority, e.g. "HMDA", "DTCP", "GHMC"; null when the line names none */
  authority: string | null;
  /** LP = layout permission (plots), BP = building permission (flats) */
  kind: ApprovalKind;
  /** permission number as declared, e.g. "000123/LO/Plg/HMDA/2026" */
  number: string | null;
  /** full declared line */
  raw: string;
  /** the mock data marks every line "(mock)" */
  mock: boolean;
}

const AUTHORITIES = ["HMDA", "DTCP", "GHMC", "TSIIC", "CDMA", "BDA", "BBMP", "CMDA", "MMRDA", "PMRDA", "Gram Panchayat", "GP"];

export function parseApproval(raw: string | undefined | null): Approval {
  const line = (raw ?? "").trim();
  const mock = /\(mock\)/i.test(line);
  const clean = line.replace(/\(mock\)/i, "").trim();
  const authority = AUTHORITIES.find((a) => new RegExp(`\\b${a}\\b`, "i").test(clean)) ?? null;
  const kind: ApprovalKind = /\bLP\b|layout/i.test(clean) ? "LP" : /\bBP\b|building/i.test(clean) ? "BP" : "other";
  const m = clean.match(/No\.?\s*([A-Za-z0-9/.\-]+)/i);
  return { authority: authority === "GP" ? "Gram Panchayat" : authority, kind, number: m ? m[1] : null, raw: line, mock };
}

/** Authority website by state (for "Verify at …"). */
export const RERA_SITE_BY_STATE: Record<string, string> = {
  Telangana: "rera.telangana.gov.in",
  "Andhra Pradesh": "rera.ap.gov.in",
  Karnataka: "rera.karnataka.gov.in",
  Maharashtra: "maharera.maharashtra.gov.in",
  "Tamil Nadu": "rera.tn.gov.in",
};

export type ComplianceIssue =
  | "rera.missing"      // project has no RERA number: red banner + exports blocked
  | "approval.missing"  // no approval line declared
  | "approval.weak"     // gram panchayat / unknown authority: warn
  | "agent.missing"     // broker has no agent RERA number
  | "agent.expiring"    // agent RERA expires within 60 days
  | "agent.expired";

export interface ComplianceResult {
  /** false = block client exports */
  ok: boolean;
  issues: ComplianceIssue[];
  approval: Approval;
  reraSite: string;
}

const DAY = 24 * 3600 * 1000;

/** Days until an ISO date (yyyy-mm-dd); null when not set or invalid. */
export function daysUntil(iso: string | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.ceil((t - now) / DAY) : null;
}

export function checkCompliance(project: Project | undefined, agent?: { reraAgentNo?: string; reraExpiry?: string }, now = Date.now()): ComplianceResult {
  const issues: ComplianceIssue[] = [];
  const approval = parseApproval(project?.approval);
  const rera = project?.rera?.trim();
  if (!rera) issues.push("rera.missing");
  if (!approval.raw) issues.push("approval.missing");
  else if (!approval.authority || approval.authority === "Gram Panchayat") issues.push("approval.weak");
  if (agent) {
    if (!agent.reraAgentNo?.trim()) issues.push("agent.missing");
    const d = daysUntil(agent.reraExpiry, now);
    if (d !== null && d < 0) issues.push("agent.expired");
    else if (d !== null && d <= 60) issues.push("agent.expiring");
  }
  return {
    ok: !!rera,
    issues,
    approval,
    reraSite: project?.reraSite || (project ? RERA_SITE_BY_STATE[project.state] : "") || "",
  };
}
