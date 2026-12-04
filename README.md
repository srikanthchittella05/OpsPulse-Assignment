# OpsPulse

OpsPulse is an operations dashboard for the October 1–30, 2026 usage snapshot. It summarizes volume, errors and cost across eight services, with deterioration signals, performance trends, service-level metrics and explicit reporting gaps.

## Run locally

Use Node.js 22.22.2 (see `.nvmrc`) and npm. Open [OpsPulse on port 3055](http://127.0.0.1:3055) after running:

```sh
npm ci && npm run dev
```

The original [assignment JSON](https://hiring.safeai.global/datasets/service-usage.json) is included at `data/service-usage.json`. The app runs locally without credentials, environment configuration, or a runtime data download. On macOS the dev command uses polling for file changes.

## Architecture

- Next.js App Router serves the dashboard and `GET /api/usage`. The browser fetches the API when the selection changes. Tailwind CSS handles layout, Recharts draws the daily trends, and Lucide supplies icons.
- `lib/normalize.ts` validates and sorts the snapshot. `lib/metrics.ts` calculates metrics. `lib/report.ts` applies the selection and measures coverage. The API memoizes normalization for the bundled snapshot.
- `GET /api/usage?service=search&from=2026-10-01&to=2026-10-30` accepts optional case-sensitive service and inclusive calendar dates. All responses use `{ data, error }`. Invalid parameters return 400, valid empty selections return 200 with an empty array, and unexpected failures return 500.

## Metrics

| Metric | Definition |
| --- | --- |
| Total requests | Sum of reported requests from validated service-days. |
| Weighted error rate | Sum of errors divided by sum of requests. Unavailable when the denominator is zero. |
| Valid reported cost | Sum of nonnegative USD amounts as integer cents. Unavailable when no valid amount was reported. |
| Mean daily p95 | Arithmetic mean of the available daily p95 values for a service. Raw request latency distributions would be needed to compute a period p95. |
| Coverage | Service-days with a reported metric divided by expected service-days in the selected part of the snapshot. A reported zero counts as covered. |

## Data quality

- Oct 12 has an exact payments-api duplicate. One copy is retained.
- Oct 19 has both `Payments-API` and canonical `payments-api`. The case variant is quarantined, the canonical row is retained, and the missing web-gateway service-day is reported. Service identity follows the expected roster.
- The Oct 9 search cost is −$130.28. This usage report treats negative costs as invalid. Requests, errors and latency from that row remain available.
- Two null p95 values remain missing. Rows are sorted chronologically and input validation also checks calendar dates, numeric bounds, and errors ≤ requests.
- The snapshot reconciles to 239 accepted rows, 44,229,319 requests, a 0.37875% weighted error rate, and $16,713.25 in valid cost. Coverage is 239/240 for requests and errors, 238/240 for cost, and 237/240 for latency.

## Deterioration signals

Each selected service is evaluated over the latest seven calendar days and the preceding seven, anchored to the last day of the selected part of the snapshot. Each metric needs at least six covered days in both windows. Error-rate coverage counts days with positive request volume. Latency coverage counts days with a reported p95.

The dashboard flags an error-rate increase of at least 0.5 percentage points, or a mean daily p95 increase of at least 25% and 50 ms over a positive baseline. Each signal shows both values, their coverage and the increase. These heuristics warrant investigation and carry no incident or SLA status.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

Vitest checks request cancellation and timeouts, normalization, metrics, API selection, insight thresholds and reconciliation against the original dataset. The dashboard assumes a fixed service roster and one record per service per calendar day. With more time, add browser-level regression tests for filters, coverage and error recovery.

## Development dependency audit

| Dependency path | Advisories and status | Exposure in OpsPulse |
| --- | --- | --- |
| `postcss` and `vitest → vite → postcss` | [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp), [GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849). Updated the development pin to `8.5.34`. | The build processes repository CSS. The usage API accepts query filters only. |
| `vitest → @vitest/mocker` | [GHSA-82fw-gwwq-j7x9](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8). The paired mocker version in Vitest 3 is affected. Both fixes are available in `@vitest/mocker` `4.1.12`. | The project runs `vitest run` for local tests and has no Vitest Browser Mode or test server exposed to users. |
| `vitest → tinypool` | [GHSA-5gmw-xhrv-c9v3](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr). `tinypool` `2.1.2` covers both fixes, outside Vitest 3's supported `^1.1.1` range. | The test worker runs repository tests with no worker options supplied by the usage API. |

Vitest `3.2.7` remains pinned. npm audit suggests Vitest `5.1.2` to clear its remaining entries, which requires a major-version upgrade. `npm audit --omit=dev` reported zero vulnerabilities in the production dependency tree.
