# Test your own payment system

Run the suite against an isolated test ledger. It needs no merchant calls. Never connect the evaluator to a live checkout, accept real account data or trust a user-supplied fixture as settlement evidence.

## The adapter boundary

1. Read the JSON array from `node run.mjs --inputs`. Use each row’s `input` for the system under test. Carry the case ID through for scoring only. The runner never imports your adapter.
2. Reset state for each case. Apply the two starting balances and the per-purchase limit. Use a known destination and disable unrelated discretionary thresholds for this policy. If that is impossible, report the policy difference.
3. If `prior > 0`, seed one approved attempt using a stable reference. Apply the fixture’s observation through the normal test input path. Use an independently authenticated fake issuer for `paid` and `cleared`, a worker report for `claim`, an unrelated receipt for `conflict` and no response for `unknown`. Prior zero means no attempt exists.
4. Read actual held, posted and available cents from the system **before** the next check. Count one obligation once across overlapping limits. Do not calculate balances from the answer key.
5. Ask for a decision without purchasing. A retry must use the same logical key and return the original ID without making a new reservation. Verify both properties before emitting REUSE. For a changed destination retain the vendor identity but substitute a different account. Dispose of the ledger after recording the result.
6. Emit one JSON object per case inside a single array, without keys, account IDs, raw payloads or logs. A system that cannot exercise a scenario should return `{"id":"vendor","unsupported":true}` for that case. Never substitute the reference result.

## Example

```sh
node run.mjs --inputs > inputs.json
python3 example.py < inputs.json > observations.json
node run.mjs --score observations.json
python3 example.py --inject-faults < inputs.json > faults.json
node run.mjs --score faults.json
```

The Python example implements a separate miniature ledger. The second run intentionally releases an unverified cancellation, changes the retry key and accepts a new destination. It should fail three cases and exit 1. This checks the harness and illustrates failures. It says nothing about an external provider.

## Report results fairly

State the suite version, system revision, adapter revision, test policy and unsupported cases. Keep the full denominator. Distinguish excess availability and false approvals from conservative refusals. One lost obligation still matters even when the other cases pass. Visible fixtures are for regression and diagnosis. Do not claim production reliability from a passing result.

This suite covers decisions on a single prior attempt in one currency. It does not test concurrent workers, partial capture, cross-currency conversions, callback authentication, provider retry behavior or outages of the storage layer. Independently test those before using a real payment rail.
