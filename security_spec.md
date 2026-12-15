# Security Specification — Yashil Maktab Firestore Rules

## 1. Data Invariants
1. **Default Deny**: Any unmatched path in Firestore MUST reject all reads and writes.
2. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) MUST validate `{adminUid}` and `{workId}` with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
3. **Public vs Admin Read Isolation**:
   - `/admins/{adminUid}` contains administrator email (PII) and MUST ONLY be readable by the matching owner (`request.auth.uid == adminUid`) or a verified admin. Never readable by unauthenticated users or non-admin signed-in users.
   - `/ecoWorks/{workId}` may only be read publicly (`get` and `list`) when `resource.data.status == 'approved'`. Non-approved (`pending`/`rejected`) works are readable ONLY by verified admins.
4. **Admin-Only Writes & Anti-Spoofing**:
   - All writes to `/ecoWorks/{workId}` require `isSignedIn()`, `request.auth.token.email_verified == true`, and `isAdmin()`.
   - `publishedByUid` MUST match `request.auth.uid` on create and remain immutable on update.
   - `createdAt` MUST equal `request.time` on create and remain immutable on update; `updatedAt` MUST equal `request.time` on create and update.
5. **Strict Schema & Bounded Arrays**:
   - `imageUrls` MUST be a list of length `1..6`, with `imageUrls[0]` verified as a non-empty string (`<= 500` chars) and never accepting unbounded arrays or base64 blobs.
   - Shadow fields (ghost keys) are strictly blocked via `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Anonymous client attempts to create `/ecoWorks/work-999` → `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: User with email `biloliddinakramov85@gmail.com` and `email_verified: false` attempts to create `/ecoWorks/work-1` → `PERMISSION_DENIED`.
3. **Self-Assigned Admin Escalation**: Regular verified user attempts to write `/admins/{theirUid}` with `{ role: "admin" }` → `PERMISSION_DENIED`.
4. **PII Leak Attempt**: Non-admin signed-in user attempts to `get` `/admins/other-uid` or `list` `/admins` → `PERMISSION_DENIED`.
5. **Pending Work Scraping**: Public unauthenticated user attempts to `list` `/ecoWorks` without `where('status', '==', 'approved')` → `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Verified admin attempts to create `/ecoWorks/work-10` with extra key `{ isSuperAdmin: true }` → `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: Verified admin attempts to create `/ecoWorks/<200-char-invalid-id>` → `PERMISSION_DENIED`.
8. **Over-Limit Images Array**: Verified admin attempts to create `/ecoWorks/work-11` with 7 items in `imageUrls` → `PERMISSION_DENIED`.
9. **Empty Images Array**: Verified admin attempts to create `/ecoWorks/work-12` with `imageUrls: []` → `PERMISSION_DENIED`.
10. **Author UID Spoofing**: Verified admin attempts to create `/ecoWorks/work-13` with `publishedByUid: "someone-else"` → `PERMISSION_DENIED`.
11. **Backdated Timestamp Spoofing**: Verified admin attempts to create `/ecoWorks/work-14` with client-forged `createdAt` instead of `request.time` → `PERMISSION_DENIED`.
12. **Immutable Field Tampering**: Verified admin attempts to update `/ecoWorks/work-1` changing `createdAt` or `publishedByUid`, or setting `title` to a boolean/oversized string → `PERMISSION_DENIED`.
