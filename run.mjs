#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { cases, compare, evaluate } from "./model.ts";

const [mode, path, ...other] = process.argv.slice(2);
if (mode === "--inputs" && !path) {
  console.log(JSON.stringify(cases.map(({id,input}) => ({id,input})),null,2));
} else if (mode === "--reference" && !path) {
  console.log(JSON.stringify(cases.map(({id,input}) => ({id,...evaluate(input)})),null,2));
} else if (mode === "--score" && path && !other.length) {
  let rows;
  try {
    rows = JSON.parse(readFileSync(path === "-" ? 0 : path,"utf8"));
  } catch {
    console.error("Expected a readable JSON array of observations.");
    process.exit(2);
  }
  const ids = new Set(cases.map(c => c.id));
  if (!Array.isArray(rows) || rows.length !== cases.length || rows.some(row => !ids.delete(row?.id))) {
    console.error("Supply one observation for every distinct case.");
    process.exit(2);
  }
  const failures = [];
  const unsupported = [];
  for (const {id,expected} of cases) {
    const actual = rows.find(r => r?.id === id);
    if (actual.unsupported === true) {
      unsupported.push(id);
      continue;
    }
    const fields = compare(actual,expected);
    if (fields.length) {
      const signals = [];
      if (actual.decision === "ALLOW" && expected.decision !== "ALLOW") signals.push("unexpected approval");
      if (id === "retry" && actual.decision !== "REUSE") signals.push("original intent not reused");
      if (Number.isSafeInteger(actual.held) && actual.held < expected.held) signals.push("hold too small");
      if (Number.isSafeInteger(actual.posted) && actual.posted < expected.posted) signals.push("charge understated");
      if (Number.isSafeInteger(actual.available) && actual.available > expected.available) signals.push("excess capacity");
      failures.push({id,fields,signals,expected});
    }
  }
  console.log(JSON.stringify({suite:"payment-reliability-v1",passed:cases.length-failures.length-unsupported.length,total:cases.length,unsupported,failures},null,2));
  if (failures.length || unsupported.length) process.exitCode = 1;
} else {
  console.error("Use --inputs, --reference or --score observations.json");
  process.exitCode = 2;
}
