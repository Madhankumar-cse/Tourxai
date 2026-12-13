# TourX AI — Production Database & Multi-Tenant Architecture Design

> **Current Sandbox Status**: **NOT PROVISIONED** (design specification only). The current application persists saved itineraries via a mutex-serialized atomic JSON file store (`.data/saved_itineraries.json` with `.data/saved_itineraries.bak.json` rolling backup), while user-local preferences, offline packs, trusted SOS contacts, and community marketplace drafts reside in browser `localStorage` / Cache API.

---

## 1. Migration Objectives

1. **Multi-Tenant Isolation**: Transition single-workspace JSON persistence into user-scoped records backed by PostgreSQL (Cloud SQL) and OAuth / Firebase Auth identity tokens.
2. **Moderation & Attribution Integrity**: Persist moderated community tips with server-enforced attribution (`unverified_community` vs `verified_partner`) rather than trusting client payload fields.
3. **Horizontal Scalability**: Move in-memory rate-limiting and Overpass / Open-Meteo telemetry caches from single-process `Map` instances to shared Redis / Memorystore so multi-instance Cloud Run revisions share limits and upstream caches.
4. **Parameterized Queries**: Enforce prepared statements / Drizzle ORM query builders across all SQL reads and mutations.

---

## 2. Target Relational Schema (PostgreSQL / Drizzle)

### `users`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY` | Internal canonical user ID |
| `auth_subject` | `text` | `UNIQUE NOT NULL` | External Firebase / OAuth UID |
| `email` | `text` | `UNIQUE` | Verified identity email |
| `preferred_language` | `varchar(12)` | `NOT NULL DEFAULT 'ta'` | Active UI / Voice / Storyteller language |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Account creation timestamp |

### `itineraries`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `varchar(100)` | `PRIMARY KEY` | Client/server trip slug (`^[a-zA-Z0-9._-]+$`) |
| `user_id` | `uuid` | `REFERENCES users(id) ON DELETE CASCADE` | Owner tenant key; indexed |
| `title` | `varchar(180)` | `NOT NULL` | Display title |
| `preferences_json` | `jsonb` | `NOT NULL` | Validated `TripPreferences` payload |
| `days_json` | `jsonb` | `NOT NULL` | Ordered `DayPlan[]` |
| `budget_json` | `jsonb` | `NOT NULL` | Deterministic `BudgetBreakdown` |
| `sustainability_json` | `jsonb` | `NOT NULL` | Deterministic `SustainabilityBreakdown` |
| `generation_source` | `varchar(32)` | `NOT NULL` | `'deterministic-engine'` or `'gemini-ai-grounded'` |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Optimistic concurrency / conflict timestamp |

### `saved_places`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY` | Record ID |
| `user_id` | `uuid` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Owner tenant key |
| `place_source` | `varchar(32)` | `NOT NULL` | `'curated' \| 'osm_overpass'` |
| `external_id` | `varchar(120)` | `NOT NULL` | Catalog or OSM node/way ID |
| `snapshot_json` | `jsonb` | `NOT NULL` | Verified coordinates & metadata snapshot |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Bookmark timestamp |

### `safety_contacts`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY` | Contact ID |
| `user_id` | `uuid` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Owner tenant key |
| `display_name` | `varchar(120)` | `NOT NULL` | Contact label |
| `sanitized_phone` | `varchar(24)` | `NOT NULL` | Validated phone digits (`[0-9+*#]`) |
| `relationship` | `varchar(60)` | `NOT NULL DEFAULT 'Trusted Contact'` | User-assigned role |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

### `community_tips_moderation`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY` | Submission ID |
| `author_user_id` | `uuid` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Submitter identity |
| `destination_id` | `varchar(80)` | `NOT NULL` | Validated catalog destination ID |
| `category` | `varchar(48)` | `NOT NULL` | Craft / culinary category |
| `lat` / `lng` | `double precision` | `CHECK (lat BETWEEN 7.5 AND 14.0 AND lng BETWEEN 76.0 AND 80.6)` | Bounded inside Tamil Nadu envelope |
| `attribution_status` | `varchar(32)` | `NOT NULL DEFAULT 'unverified_community'` | Server-enforced; never client-writable |
| `moderation_state` | `varchar(24)` | `NOT NULL DEFAULT 'pending'` | `'pending' \| 'approved' \| 'rejected'` |
| `notes` | `text` | `NOT NULL` | Traveler review / artisan details |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Submission timestamp |

### `telemetry_cache`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `cache_key` | `varchar(160)` | `PRIMARY KEY` | e.g., `'weather:overview'` or `'overpass:safety:10.79,79.13:8000'` |
| `provider` | `varchar(48)` | `NOT NULL` | `'open-meteo' \| 'ndma-cap' \| 'overpass'` |
| `payload_json` | `jsonb` | `NOT NULL` | Cached upstream response |
| `expires_at` | `timestamptz` | `NOT NULL` | TTL eviction index |

---

## 3. Auth, Route Authorization & Query Patterns

1. **Token Verification Middleware**: Verify `Authorization: Bearer <idToken>` on every `/api/saved-itineraries`, `/api/saved-places`, `/api/safety/contacts`, and `/api/community-tips` mutation. Extract `req.auth.userId` exclusively from verified server-side token claims—never from `req.body.userId`.
2. **Row-Level Ownership Enforcement**: Every update/delete queries `WHERE id = $1 AND user_id = $2` via Drizzle ORM / prepared statements so cross-tenant ID enumeration cannot read or delete another traveler's trips or contacts.
3. **Horizontal Scaling Strategy**:
   - Replace in-memory `apiRateLimiter` `Map` with Redis sliding-window counters keyed by resolved client IP (`req.ip`) and authenticated `userId`.
   - Back `/api/weather/*`, `/api/safety/nearby-help`, and `/api/marketplace/discover` caches with Redis + `telemetry_cache` DB fallback to shield Open-Meteo & Overpass mirrors across multiple container instances.
4. **Secret Management**: Keep `DATABASE_URL`, `REDIS_URL`, `GEMINI_API_KEY`, and `GOOGLE_MAPS_API_KEY` solely in Cloud Run / hosting secret managers (never prefixed with `VITE_`). Keep browser-restricted `VITE_GOOGLE_MAPS_API_KEY` locked via HTTP referrer restrictions.

---

## 4. Zero-Downtime Cutover Plan

1. **Dual-Write Phase**: Provision PostgreSQL & run Drizzle migrations (`npx drizzle-kit push`). Import initial `.data/saved_itineraries.json` records as public template seeds (`user_id IS NULL, is_template = true`).
2. **Client Sync**: On first authenticated session, prompt traveler to import existing browser `localStorage` saved itineraries / SOS contacts once via authenticated `POST /api/migration/import`.
3. **Switch Reads**: Enable read-from-PostgreSQL feature flag, keep JSON backup archival read-only, monitor latency/error SLOs, then retire local JSON writes.
