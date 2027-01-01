# Security Specification — Ndicam Group Event Registration

## 1. Data Invariants
1. **Owner-Only PII Reads & Gate Actions**: Only the verified Google account `wepnyu2025@gmail.com` (`email_verified == true`) may read, list, update (check in), or delete documents in `/guests/{code}` or read/list/delete documents in `/phoneIndex/{phoneKey}`.
2. **Guest Sign-Up Without Sign-In**: Unauthenticated guests may only `create` a paired `/guests/{code}` and `/phoneIndex/{phoneKey}` document in a single atomic batch. They can never read, list, overwrite, or delete any record.
3. **Unique Phone Numbers**: `/phoneIndex/{phoneKey}` cannot be overwritten (`!exists(...)` on create, `allow update: if false`). Creating `/guests/{code}` requires atomically creating a brand-new matching `/phoneIndex/{phoneKey}` in the same write batch (`existsAfter` + `getAfter`).
4. **Unique Access Codes**: `/guests/{code}` must match `^NDC-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$`, equal the document ID `{code}`, and not already exist (`!exists(...)`).
5. **Initial State & Consent Integrity**: On create, `entryConsent` must be `true`, `status` must be `'registered'`, `enteredAt` must be `null`, and `createdAt` must equal `request.time`.
6. **Terminal Check-In Lock**: Once `status` becomes `'entered'`, no further updates are allowed by anyone except immutable preservation. Check-in updates only allow changing `status` and `enteredAt` (where `enteredAt == request.time`).
7. **Strict Schema Enforcement**: `hasAll` + `hasOnly` block all unknown/shadow fields; every string field enforces explicit `.size()` bounds.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated List Scrape**: `GET /guests` without auth → `PERMISSION_DENIED`.
2. **Non-Owner Signed-In Read**: `GET /guests/NDC-4F7K` signed in as `other@gmail.com` (`email_verified: true`) → `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: `GET /guests` with `email: "wepnyu2025@gmail.com"`, `email_verified: false` → `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: Create guest with extra `{ isAdmin: true }` → `PERMISSION_DENIED` (`hasOnly` guard).
5. **Duplicate Phone Number Hijack**: Create second guest batch with existing `phoneKey: "237681352175"` → `PERMISSION_DENIED` (`!exists` on `phoneIndex`).
6. **Orphaned Guest Without Phone Lock**: Create `/guests/NDC-ABCD` without matching `/phoneIndex/{phoneKey}` in the same batch → `PERMISSION_DENIED` (`existsAfter` guard).
7. **Mismatched Phone Lock Cross-Reference**: Create `/guests/NDC-ABCD` with `phoneKey: "237611111111"` while creating `/phoneIndex/237622222222` → `PERMISSION_DENIED` (`getAfter` mismatch).
8. **Pre-Checked-In Forgery**: Create guest with `status: "entered"` or non-null `enteredAt` → `PERMISSION_DENIED`.
9. **Spoofed Client Timestamp**: Create guest with hardcoded past `createdAt` instead of `request.time` → `PERMISSION_DENIED`.
10. **Invalid / Poisoned Document ID**: Create `/guests/../../admin` or 500-char ID → `PERMISSION_DENIED` (`isValidGuestCode` regex + length guard).
11. **Missing Entry Consent**: Create guest with `entryConsent: false` → `PERMISSION_DENIED`.
12. **Check-In Double-Entry / Field Tampering**: Update an already-entered guest or attempt to modify `name`/`phone`/`marketingConsent` during check-in → `PERMISSION_DENIED`.
