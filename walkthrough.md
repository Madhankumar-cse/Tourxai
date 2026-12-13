# TourX AI — Engineering & Security Walkthrough

# Security Summary

**Reviewed Files**: 30
**Issues Resolved**: 7
**Latest Automated Baseline**: 101 passed, 0 failed across 7 suites (`npm test`), zero `tsc --noEmit` errors, and clean `vite build` + PWA precache (`79` entries).

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Concurrent Persistence Race | `server.ts` | 185 | `POST` and `DELETE` itinerary handlers performed unserialized read-modify-write calls on `.data/saved_itineraries.json`, risking lost updates under concurrent requests. | Medium | Fixed | Added an async FIFO store mutex (`withStoreLock` / `updateSavedItineraries`) alongside atomic temp-file renames and `.bak.json` snapshots. |
| API Response Caching | `server.ts` | 630 | `/api/*` responses lacked an explicit `Cache-Control: no-store` header, risking stale proxy/browser caching on trip mutations and telemetry endpoints. | Medium | Fixed | Added `/api` middleware setting `Cache-Control: no-store` on all API routes, paired with Workbox `NetworkOnly` rules for `/api/*`. |
| Dial URI Sanitization | `src/domain/safety-intelligence.ts` | 88 | Phone links (`tel:` / `sms:`) passed contact and OSM phone strings directly into `href` attributes without filtering scheme or control characters. | Medium | Fixed | Added `sanitizeDialNumber` (stripping everything outside `[0-9+*#]`) and applied it across all emergency and marketplace links. |
| AI Input & Context Resilience | `server.ts` | 1403 | AI endpoints (`/api/ai/copilot`, `/api/ai/storyteller`, `/api/voice/command`, `/api/ai/heritage-recognize`) assumed structured fields and clean JSON output from upstream/client payloads without type guards or fence stripping. | Medium | Fixed | Added `parseJsonModelOutput`, `sanitizeShortLangParam`, structural validation for `currentItinerary` & `weatherReportsByDestId`, and length/type checks across parameters. |
| Reverse-Proxy Rate-Limit Spoofing | `server.ts` | 614 | Arbitrary proxy headers could skew client IP bucketing unless reverse-proxy hops were explicitly scoped. | Medium | Fixed | Configured Express `trust proxy` strictly to `loopback, linklocal, uniquelocal` and capped the rate-limiter map size with expiration pruning. |
| Geospatial Coordinate & Radius Bounds | `server.ts` | 922 | Out-of-bounds, `NaN`, or extreme radius inputs on Overpass proxy routes needed strict validation before building upstream Overpass queries. | Low | Fixed | Enforced Tamil Nadu geographic envelope checks (`lat` 7.5–14.0, `lng` 76.0–80.6), `Number.isFinite` validation, and bounded search radii prior to upstream fetches. |
| Community Tip Attribution Integrity | `src/data/marketplaceRepository.ts` | 150 | Cached or user-submitted community marketplace entries needed defensive deserialization checks and forced attribution labeling. | Low | Fixed | Forced `verificationStatus: 'unverified_community'` and filtered malformed entries lacking valid coordinates when loading from storage. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `.env.example` | Private keys (`GEMINI_API_KEY`, server-side `GOOGLE_MAPS_API_KEY`) stay strictly on the Express backend via `process.env` and are never exposed in client bundles or `/api/health` / `/api/maps/config` responses. |
| Safe Rendering | `src/components/*.tsx` | React JSX text bindings render all AI narratives, Overpass metadata, and user inputs without raw HTML injection sinks (`dangerouslySetInnerHTML` / `innerHTML`). |
| Dev & Build Tooling Advisories | `package.json`, `bun.lock` | `bun audit` surfaced 5 advisories strictly inside build/dev transitive dependencies (`vite-plugin-pwa > workbox-build > glob/minimatch/cross-spawn` and `terser`); zero Express/React runtime dependencies are flagged (Status: `Needs Follow-Up`). |

---

## PoC Verification

### Concurrent Saved-Itinerary Mutation Serialization

#### Summary
| Field | Value |
|---|---|
| Issue Type | File-Store Race Condition / Lost Update |
| Impact | Medium |
| Affected File | `server.ts:685-724` |
| Test Scenario | Fire 5 parallel `POST /api/saved-itineraries` requests (`concurrent-trip-1` through `concurrent-trip-5`) via `Promise.all`. |

#### How It Was Fixed
Wrapped every read-modify-write transition inside a promise-chained store lock (`updateSavedItineraries`), ensuring each mutation waits for prior writes and writes through a unique temporary file rename.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Five simultaneous `POST /api/saved-itineraries` requests arrive and pass payload validation (`isValidSavedItineraryPayload`). | Each enters `updateSavedItineraries` |
| 2 | Requests chain sequentially onto `storeMutex` in `createSavedItineraryStore` (`server.ts:185-194`). | Mutations execute one at a time without overlapping reads |
| 3 | Final `GET /api/saved-itineraries` inspects `.data/saved_itineraries.json`. | **Handled Safely** — all 5 concurrent trips are present |

#### Conclusion
**Fix Verified** - Concurrent itinerary saves and deletes are serialized through `updateSavedItineraries`, preventing interleaved reads from dropping parallel changes.

### Reverse-Proxy Rate-Limit Header Spoofing & API Cache Headers

#### Summary
| Field | Value |
|---|---|
| Issue Type | Rate-Limit Bypass via Untrusted Proxy Header & Stale API Caching |
| Impact | Medium |
| Affected File | `server.ts:614, 630` |
| Test Scenario | Send requests with spoofed left-side `X-Forwarded-For: 198.51.100.99, 203.0.113.77` headers after quota exhaustion, plus inspect `Cache-Control` response headers. |

#### How It Was Fixed
Scoped Express `trust proxy` to `loopback, linklocal, uniquelocal` so untrusted client-supplied leftmost `X-Forwarded-For` values cannot rotate the resolved `req.ip` bucket, and added `Cache-Control: no-store` on all `/api/*` responses.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `/api/health` with `X-Forwarded-For: 198.51.100.99, 203.0.113.77`. | `/api` middleware sets `Cache-Control: no-store` |
| 2 | Express resolves `req.ip` against `trust proxy = loopback, linklocal, uniquelocal` (`server.ts:614`) and passes `203.0.113.77` to `apiRateLimiter`. | Matches exhausted client bucket |
| 3 | Rate limiter triggers HTTP `429` with `Retry-After` header. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Rotating arbitrary left-side `X-Forwarded-For` headers does not bypass the per-client rate limiter, and `/api/*` endpoints consistently return `Cache-Control: no-store`.

### Malformed AI Context & Storyteller Input Validation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Object Dereference & Header/Prompt Newline Injection |
| Impact | Medium |
| Affected File | `server.ts:1395-1600` |
| Test Scenario | Send `POST /api/ai/copilot` with `{ currentItinerary: { title: "Broken", days: null }, languageCode: "ta\nINJECTION" }` and `POST /api/ai/storyteller` with `{ destinationId: { bad: true } }`. |

#### How It Was Fixed
Validated `currentItinerary` through `isValidSavedItineraryPayload` before interpolation, stripped control newlines via `sanitizeShortLangParam`, enforced non-empty string checks on `destinationId` and `message`, and parsed Gemini outputs via `parseJsonModelOutput`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/ai/copilot` receives malformed `currentItinerary` and newline-bearing `languageCode`. | `sanitizeShortLangParam` strips `\r\n\t`; `isValidSavedItineraryPayload` rejects invalid trip shape safely |
| 2 | `POST /api/ai/storyteller` receives object `{ bad: true }` as `destinationId`. | Handler rejects non-string `destinationId` with HTTP `400` |
| 3 | Valid `thanjavur` fallback returns cleaned language metadata without newline characters. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Malformed trip payloads, non-string IDs, and control-character language parameters are neutralized before prompt formatting or response serialization.
