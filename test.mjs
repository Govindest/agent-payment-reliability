import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { base, cases, compare, evaluate } from "./model.ts";

test("all cases, both limits and the exact cent boundary", () => {
  for (const c of cases) assert.deepEqual(evaluate(c.input), c.expected,c.id);
  for (const workspace of [0,1,199,200,300,1000]) for (const agent of [0,1,199,200,300,1000]) {
    for (let prior = 0; prior <= 200; prior++) {
      const s = {...base,workspace,agent,prior,request:100};
      const shouldFit = 100 + prior <= workspace && 100 + prior <= agent;
      assert.equal(evaluate(s).decision,shouldFit ? "ALLOW" : "DENY");
      if (prior) assert.deepEqual(evaluate({...s,evidence:"claim"}),evaluate(s));
    }
  }
});
test("bad or mismatched fixture inputs never produce a usable decision", () => {
  for (const request of [0,-1,0.1,NaN,Infinity,"5",2**53]) assert.throws(()=>evaluate({...base,request}));
  for (const change of [{retry:true},{evidence:"untrusted"},{evidence:"paid"},{final:1},{destination:null}])
    assert.throws(()=>evaluate({...base,...change}));
});
test("the CLI catches false releases, duplicate authorizations, changed vendors and omissions", () => {
  const run = (args, rows) => spawnSync(process.execPath,["run.mjs",...args],{
    cwd:import.meta.dirname, encoding:"utf8",input:JSON.stringify(rows)
  });
  const rows = JSON.parse(run(["--reference"]).stdout);
  const score = rows => run(["--score","-"],rows);
  assert.equal(score(rows).status,0);
  for (const id of ["timeout","retry","vendor"]) {
    const entry = rows.find(row=>row.id===id);
    entry.decision = "ALLOW";
    entry.held = 0;
  }
  const result = score(rows);
  assert.equal(result.status,1);
  assert.deepEqual(JSON.parse(result.stdout).failures.map(x=>x.id),["timeout","retry","vendor"]);
  assert.notEqual(score(rows.slice(1)).status,0);
  assert.notEqual(score([...rows.slice(1),rows[1]]).status,0);
  assert.equal(compare(null,cases[0].expected).length,4);
  assert.equal(score(rows.slice(1)).status,2);
  const skipped = JSON.parse(run(["--reference"]).stdout);
  skipped[0].unsupported = true;
  const result2 = score(skipped);
  assert.equal(result2.status,1);
  assert.deepEqual(JSON.parse(result2.stdout).unsupported,["clean"]);
  assert.equal(JSON.parse(result2.stdout).passed,12);
  const malformed = score([{id:"untrusted example text"}]);
  assert.equal(malformed.status,2);
  assert(!malformed.stderr.includes("untrusted example text"));
});
