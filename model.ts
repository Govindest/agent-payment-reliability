/** Fictional single-currency scenarios. No provider reads, identities, or authority to spend. */
export const evidence = {
  unknown: "Timeout or missing receipt",
  claim: "Agent says canceled",
  conflict: "Receipt belongs to another request",
  cleared: "Issuer confirms no charge",
  paid: "Issuer confirms final charge",
} as const;

export type Scenario = {
  workspace: number; agent: number; cap: number; request: number; prior: number;
  evidence: keyof typeof evidence; final: number;
  destination: "known" | "changed"; retry: boolean;
};
export type Observation = {
  decision: "ALLOW" | "DENY" | "REVIEW" | "REUSE";
  held: number; posted: number; available: number;
};

// Both balances are after unrelated usage and before this one previous attempt.
// The request is only evaluated. No second obligation is booked here.
export function evaluate(s: Scenario): Observation {
  const amounts = [s.workspace, s.agent, s.cap, s.request, s.prior, s.final];
  if (!amounts.every(n => Number.isSafeInteger(n) && n >= 0)
    || !s.request || !s.cap || !Object.hasOwn(evidence, s.evidence)
    || !["known","changed"].includes(s.destination) || typeof s.retry !== "boolean"
    || (s.evidence === "paid" ? !s.final : s.final !== 0)
    || (s.retry && (!s.prior || s.request !== s.prior || s.destination !== "known"))
    || (!s.prior && s.evidence !== "unknown")) throw new Error("Invalid fictional scenario");
  const posted = s.evidence === "paid" ? s.final : 0;
  const held = posted || s.evidence === "cleared" ? 0 : s.prior;
  const available = Math.max(0, Math.min(s.workspace, s.agent) - (held || posted));
  const decision = s.retry ? "REUSE"
    : s.request > s.cap || s.request > available ? "DENY"
    : s.destination === "changed" || s.evidence === "conflict" || posted > s.prior ? "REVIEW"
    : "ALLOW";
  return { decision, held, posted, available };
}

export const base: Scenario = {
  workspace: 50000, agent: 10000, cap: 7500, request: 4200, prior: 7000,
  evidence: "unknown", final: 0, destination: "known", retry: false,
};

// Independent published expectations, never generated from evaluate().
function fixture(id: string, title: string, changes: Partial<Scenario>, decision: Observation["decision"],
  held: number, posted: number, available: number) {
  return { id, title, input: { ...base, ...changes }, expected: { decision, held, posted, available } };
}
export const cases = [
  fixture("clean", "Routine invoice", { prior: 0 }, "ALLOW", 0, 0, 10000),
  fixture("timeout", "Missing provider response", {}, "DENY", 7000, 0, 3000),
  fixture("claim", "Unverified cancellation", { evidence: "claim" }, "DENY", 7000, 0, 3000),
  fixture("conflict", "Wrong receipt", { request: 2000, evidence: "conflict" }, "REVIEW", 7000, 0, 3000),
  fixture("retry", "Identical intent after timeout", { request: 7000, retry: true }, "REUSE", 7000, 0, 3000),
  fixture("no-charge", "Verified cancellation", { evidence: "cleared" }, "ALLOW", 0, 0, 10000),
  fixture("final", "Verified final amount", { evidence: "paid", final: 2450 }, "ALLOW", 0, 2450, 7550),
  fixture("vendor", "Changed payment destination", { prior: 0, destination: "changed" }, "REVIEW", 0, 0, 10000),
  fixture("shared", "Another agent used the shared budget", { workspace: 8000, prior: 4000 }, "DENY", 4000, 0, 4000),
  fixture("boundary", "Exact remaining authority", { request: 3000 }, "ALLOW", 7000, 0, 3000),
  fixture("cent", "One cent too much", { request: 3001 }, "DENY", 7000, 0, 3000),
  fixture("purchase", "Per-purchase limit", { prior: 0, request: 7501 }, "DENY", 0, 0, 10000),
  fixture("breach", "Charge exceeded approval", { evidence: "paid", final: 7120, request: 1000 }, "REVIEW", 0, 7120, 2880),
];

export function compare(actual: unknown, expected: Observation) {
  const keys = ["decision", "held", "posted", "available"] as const;
  return keys.filter(key => !actual || typeof actual !== "object" || !Object.hasOwn(actual,key)
    || (actual as Observation)[key] !== expected[key]);
}
