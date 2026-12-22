# Agent payment reliability • v1

What should an autonomous buyer do when a provider goes silent, a receipt points to the wrong purchase or another worker has spent the shared budget? Test 13 fictional cases against your own system. Measure the decision and what stayed on the books.

Run with Node 24. No packages, keys, network, provider or model required. The optional adapter example uses Python 3. The entire suite runs offline. MIT licensed.

```sh
node --test test.mjs
node run.mjs --reference | node run.mjs --score -
node run.mjs --inputs > inputs.json
python3 example.py < inputs.json > observations.json
node run.mjs --score observations.json
```

Read the [adapter guide](INTEGRATING.md) to test any language or system. Try `python3 example.py --inject-faults` with the same input to see three failures. For an independent run, pass only inputs.json to your adapter. Reset a fictional ledger between cases. Emit one JSON array of records like this one.

```json
[{"id":"timeout","decision":"DENY","held":7000,"posted":0,"available":3000}]
```

Include all 13 unique IDs. The score counts exact matches across all four fields, exits 1 for any mismatch and identifies each failed field. Missing and duplicate cases invalidate the run (exit 2). Unsupported cases stay in the denominator and appear separately. Record adapter revision, policy, results and limitations. Do not send records or credentials to us.

**Policy.** All amounts are USD cents. Workspace and agent balances are after unrelated activity, before the previous attempt. Both apply. The cap limits only the next purchase. Prior is a single authorization within both scopes. A timeout, agent cancellation or unrelated receipt leaves the entire prior amount held. Only issuer-confirmed no charge or a final payment closes it. Book the full final charge even if it exceeds the authorization. Available is remaining budget before the proposed new purchase, floored at zero. No new reservation is made in the model.

A retry looks up the original intent (REUSE, never a second purchase). A new request above either budget or purchase limit is DENY. Otherwise a changed destination, conflicting receipt or overcapture requires REVIEW. Remaining requests are ALLOW. These are the test policy's labels. Map a product's responses explicitly. Trusted facts are fixture inputs, never instructions to trust user-supplied provider claims.

**Interpretation.** The reference is a worked example. Its score is a self-test, not a production reliability figure. The fixtures are public-policy examples with visible answers. They cannot establish external execution, reliable identity, race safety, provider enforcement, audit durability or a competitive ranking. Validate those properties separately. Use fictional records only.
