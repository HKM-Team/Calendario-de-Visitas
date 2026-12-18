# Security Specification — Convivência (Guarda Compartilhada)

## 1. Data Invariants
1. **Default Deny**: All unspecified Firestore paths must strictly return `PERMISSION_DENIED` (`allow read, write: if false;`).
2. **Strict 2-UID Family Allowlist**: Only authenticated users whose `request.auth.uid` is explicitly listed in `['SEU_UID_AQUI', 'UID_DA_SUA_FILHA_AQUI']` may read or write any document in `/schedules/{scheduleId}` or `/overrides/{dateKey}`. Unauthenticated users and all other authenticated Firebase users are strictly denied.
3. **Path Variable Hardening**:
   - `schedules/{scheduleId}` only accepts document ID `'main'` (`scheduleId == 'main'`).
   - `overrides/{dateKey}` only accepts valid ISO date keys (`^[0-9]{4}-[0-9]{2}-[0-9]{2}$`) and `incoming().dateKey == dateKey`.
4. **Validation Blueprints & No Shadow Fields**: Every create and update must pass `isValidSchedule(incoming())` or `isValidOverride(incoming(), dateKey)` enforcing exact required keys, `hasOnly(...)`, strict types, `.size()` caps, regex patterns, and bounded array lengths.
5. **Identity & Temporal Integrity**: `updatedBy` must always equal `request.auth.uid`, and `updatedAt` must always equal `request.time` (server timestamp).
6. **Immutable Key on Updates**: `dateKey` on `/overrides/{dateKey}` is immutable across updates (`incoming().dateKey == existing().dateKey`).
7. **Bounded List Queries**: `overrides` list queries require `isAllowedFamilyMember()` and `request.query.limit <= 400`. `schedules` does not expose `allow list` at all.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Public Unauthenticated Read** on `/schedules/main` (`auth: null`).
2. **Public Unauthenticated List** on `/overrides` (`auth: null`).
3. **Unauthorized Third-Party User Read** (`auth.uid: "INTRUDER_UID"`) on `/schedules/main`.
4. **Unauthorized Third-Party User Write** (`auth.uid: "INTRUDER_UID"`) on `/overrides/2026-12-20`.
5. **Shadow Field Injection** on `/schedules/main` (adding `isAdmin: true`).
6. **Identity Spoofing** on `/overrides/2026-12-20` (`updatedBy: "OTHER_UID"` != `auth.uid`).
7. **Client Timestamp Forgery** on `/overrides/2026-12-20` (`updatedAt` != `request.time`).
8. **ID Poisoning** on `/overrides/../../admin` or `/overrides/not-a-date`.
9. **Resource Exhaustion / 1MB Note** on `/overrides/2026-12-20` (`note.size() > 240`).
10. **Array Overflow** on `/overrides/2026-12-20` (`segments.size() > 6` or `handovers.size() > 4`).
11. **Invalid Time Format** on `/schedules/main` (`defaultPickupTime: "99:99"`).
12. **Date Key Mismatch / Mutating Immutable `dateKey`** on `/overrides/2026-12-20` (`dateKey: "2026-12-21"`).
