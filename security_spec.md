# Farmer360 Firestore Security Specification

## 1. Data Invariants

1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied for both reads and writes.
2. **PII Isolation**: `/users/{userId}` holds verified email addresses and display names; only the owning user (`request.auth.uid == userId`) or a verified `isAdmin()` may read a profile. Blanket `isSignedIn()` reads and non-admin `list` queries are forbidden.
3. **No Self-Assigned Privilege Escalation**: Non-admin users creating their own `/users/{userId}` profile may only set `role == 'Field Officer'` and can never mutate `role` during updates.
4. **Verified Identity & Strict Timestamps**: All writes require `request.auth.token.email_verified == true`. `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` and `uid` are immutable on update, and `updatedAt` must equal `request.time`.
5. **Strict Key Allowlisting & Size Bounds**: Every string field has explicit `.size()` bounds matching `firebase-blueprint.json`, document IDs pass `isValidId()`, and ghost/shadow fields are rejected via `hasOnly()`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)

1. **Unauthenticated Read**: `GET /users/uid123` with `request.auth == null`.
2. **Cross-User PII Read**: `GET /users/victimUid` as verified non-admin `attackerUid`.
3. **Blanket Directory Scrape**: `LIST /users` as verified non-admin `attackerUid`.
4. **Unverified Email Spoofing**: `GET /users/victimUid` with `email == 'jassalsupreet01@gmail.com'` and `email_verified == false`.
5. **Self-Assigned Admin Role on Create**: `CREATE /users/attackerUid` with `{ role: 'FPO Admin', ... }`.
6. **Role Escalation on Update**: `UPDATE /users/attackerUid` changing `role` from `'Field Officer'` to `'FPO Admin'`.
7. **Shadow / Ghost Field Injection**: `CREATE /users/attackerUid` including extra key `isSuperAdmin: true`.
8. **Identity Spoofing**: `CREATE /users/attackerUid` with `uid: 'victimUid'`.
9. **Immutable Field Tampering**: `UPDATE /users/attackerUid` modifying `createdAt` or `uid`.
10. **Client-Forged Timestamp**: `CREATE /users/attackerUid` with a past client timestamp instead of `request.time`.
11. **Oversized String / ID Poisoning**: `CREATE /users/<200-char-invalid-id>` or `displayName` exceeding 100 chars.
12. **Admin Registry Tampering**: `CREATE /admins/attackerUid` as a regular verified user.
