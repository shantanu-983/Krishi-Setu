# KRISHI SETU — LOCATION SYNC ENDPOINT SECURITY FIX REPORT

**Date:** 2026-12-15  
**Target Endpoint:** `POST /api/v1/locations/sync`  
**Status:** FIXED & VERIFIED (Stopped Before Phase 4)

---

## 1. ROOT CAUSE

In [location.routes.ts](file:///c:/Users/admin/Desktop/krishi%20setu/backend/src/modules/location/location.routes.ts), `POST /api/v1/locations/sync` calls `administrativeService.syncLgdData()` to execute bulk database upserts (`500`-operation `bulkWrite` batches across `36` States/UTs, districts, and sub-districts) into `AdministrativeDivision`.

Previously, the route handler had **no authentication or authorization middleware**, allowing any unauthenticated caller or normal farmer account on the network to repeatedly trigger heavy database write operations.

Cross-repository inspection across `backend/src` and `frontend/src` confirmed:
- The frontend does **not** call `/api/v1/locations/sync`.
- Existing administrative/data-sync endpoints (`/auth/admin/provision`, `/schemes/admin/*`, `/admin/data-sync/*`) use the project's established `requireAdminOrApiKey` guard in [auth.middleware.ts](file:///c:/Users/admin/Desktop/krishi%20setu/backend/src/shared/auth.middleware.ts), while interactive Yantra admin/KYC routes enforce `requireAdminJwt`.

---

## 2. FILES MODIFIED (`2` FILES ONLY)

| File | Change Type | Purpose (with Hinglish Comments) |
|---|---|---|
| `backend/src/modules/location/location.routes.ts` | Security middleware guard + Hinglish comment | Applied existing `requireAdminOrApiKey` middleware to `POST /api/v1/locations/sync`; request/response format and `syncLgdData()` logic preserved identically. |
| `backend/src/tests/location.test.ts` | Regression tests + Hinglish comments | Added 2 security regression tests covering `401` unauthenticated, `403` wrong `x-admin-key`, `403` farmer JWT, `200` Admin JWT, and `200` valid `x-admin-key`. |

- **Untouched Scope Verified:** No unrelated backend modules, no auth middleware rewrites, no frontend files, and no legacy `section1/` (`9` files) or `section2/Section2.jsx` files were modified. Phase 4 has **not** started.

---

## 3. MIDDLEWARE APPLIED

Applied **`requireAdminOrApiKey`** (imported from `backend/src/shared/auth.middleware.ts`) directly onto `locationRouter.post('/sync', requireAdminOrApiKey, ...)`.

How `requireAdminOrApiKey` enforces authorization without introducing any new auth mechanism:
- If `x-admin-key` header is present: verifies it using SHA-256 + `crypto.timingSafeEqual` against `config.ADMIN_API_KEY`; invalid keys return **403 `FORBIDDEN`**.
- Otherwise delegates to `requireAuth` (`Bearer <JWT>` check -> **401 `AUTHENTICATION_REQUIRED`** if missing/expired/invalid) followed by `requireAdmin` (`user.role === 'admin'` -> **403 `FORBIDDEN`** for `'farmer'` role).
- Never accepts API keys via query strings.

---

## 4. BEFORE vs AFTER AUTHORIZATION BEHAVIOUR

| Caller / Request Type | Before Fix | After Fix | Response Body Preservation |
|---|---|---|---|
| **Unauthenticated (`POST /api/v1/locations/sync`)** | `200 OK` (executed DB bulkWrite) | **`401 Unauthorized`** (`AUTHENTICATION_REQUIRED`) | Standard `AppError` JSON error envelope |
| **Wrong `x-admin-key` header** | `200 OK` (ignored header, ran sync) | **`403 Forbidden`** (`FORBIDDEN`) | `'Invalid admin API key.'` |
| **Authenticated Farmer JWT (`role: 'farmer'`)** | `200 OK` (executed DB bulkWrite) | **`403 Forbidden`** (`FORBIDDEN`) | `'Admin access required for this operation.'` |
| **Authenticated Admin JWT (`role: 'admin'`)** | `200 OK` | **`200 OK`** (`success: true`) | Exact sync response (`{ message, states: 36, districts, subDistricts }`) |
| **Valid Server `x-admin-key` (`config.ADMIN_API_KEY`)** | `200 OK` | **`200 OK`** (`success: true`) | Exact sync response (`{ message, states: 36, districts, subDistricts }`) |

---

## 5. BUILD & REGRESSION TEST RESULTS (POST-FIX)

| Check | Command | Observed Result |
|---|---|---|
| **Backend TypeScript Build** | `cd backend && npm run build` (`tsc`) | **PASS (Exit 0)** — zero compiler errors |
| **Location Module + Security Tests** | `src/tests/location.test.ts` | **PASS — 10 / 10 tests passed** (includes `2` new security regression tests for `/locations/sync`) |
| **Core REST API Tests** | `src/tests/api.test.ts` | **PASS — 19 / 19 tests passed** |
| **Authentication Tests** | `src/tests/auth.test.ts` | **PASS — 11 / 11 tests passed** |
| **Production Hardening Security Tests** | `src/tests/production-hardening.test.ts` | **PASS — 7 / 7 tests passed** |
| **Combined Suite** | `npx vitest run src/tests/location.test.ts src/tests/api.test.ts src/tests/auth.test.ts src/tests/production-hardening.test.ts` | **PASS — 4 / 4 files, 47 / 47 tests passed (`33.66s`)** |

---

## 6. REMAINING LIMITATIONS

1. If automated CLI / ops scripts previously invoked `POST /api/v1/locations/sync` without credentials, they must now pass either an `x-admin-key` header (`ADMIN_API_KEY`) or an Admin `Authorization: Bearer <JWT>` token.
2. Public read-only location routes (`GET /states`, `GET /districts`, `GET /sub-districts`, and `POST /validate`) remain intentionally public because frontend forms (`CropEngine`, `MandiEngine`, `YantraEngine`, `AuthModal`, `ProfileView`) depend on them for unauthenticated and farmer workflows.
3. No rate limiter was added to `/locations/sync` since access is now strictly restricted to authenticated Admins / API-key holders.

---

**STOPPED AFTER SECURITY FIX AS INSTRUCTED.**  
Phase 4 (`crop`, `soil`, `weather`, `schemes`, `ai`, `yantra`) has **not** started. Awaiting your explicit approval to begin Phase 4.
