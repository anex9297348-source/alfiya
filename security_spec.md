# Alfiya Firestore Security Specification

## 1. Data Invariants
1. **Strict Single-Teacher Isolation (PII Protection)**: Every document lives under `/users/{userId}/...`. Access (`get`, `list`, `create`, `update`, `delete`) is strictly limited to the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). No cross-user reads or blanket `isSignedIn()` reads exist.
2. **Referential Integrity**: A `recitation` or `revision` cannot be created unless its referenced `studentId` exists in `/users/{userId}/students/{studentId}` (except during atomic batch writes where `existsAfter` confirms the student is created in the same batch).
3. **Immutable Ownership & Creation Metadata**: `id`, `ownerId`, and `createdAt` cannot be modified after creation. `ownerId` must always equal `request.auth.uid`.
4. **Verse Bounds & Enum Integrity**: `fromVerse` and `toVerse` must be integers in `[1, 1002]` with `fromVerse <= toVerse`. `stage` must be an integer in `[1, 4]`. `status`, `type`, `result`, `theme`, and `language` are strictly allowlisted.
5. **Bounded Sizes & Temporal Integrity**: All string fields enforce `.size()` caps, `mistakeVerses` is capped at `<= 200` integers, document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `syncedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Student Read**: `get /users/teacher1/students/stu-1` with `auth = null`.
2. **Cross-Tenant PII Leak**: `get /users/teacher1/students/stu-1` as authenticated `teacher2` (exposes student phone number).
3. **Unverified Email Spoof**: `create /users/teacher1/students/stu-1` with `auth.uid == 'teacher1'` and `email_verified == false`.
4. **Identity Spoofing on Create**: `create /users/teacher1/students/stu-1` with `ownerId: 'teacher2'`.
5. **Shadow / Ghost Field Injection**: `create /users/teacher1/students/stu-1` including undeclared key `isAdmin: true`.
6. **ID Poisoning Attack**: `create /users/teacher1/students/invalid$id!with*bad#chars` or 1.5KB ID string.
7. **Denial-of-Wallet String Overflow**: `create /users/teacher1/students/stu-1` with `notes` string > 2000 characters.
8. **Orphaned Recitation Creation**: `create /users/teacher1/recitations/rec-1` referencing non-existent `studentId: 'missing-stu'`.
9. **Invalid Verse Range / Value Poisoning**: `create /users/teacher1/recitations/rec-1` with `fromVerse: 500, toVerse: 10` or `toVerse: 9999`.
10. **Array Overflow / Type Poisoning**: `create /users/teacher1/recitations/rec-1` with `mistakeVerses: ["not-a-number"]` or `> 200` elements.
11. **Immutable Field Tampering**: `update /users/teacher1/students/stu-1` attempting to alter `createdAt` or `ownerId`.
12. **Client-Forged Timestamp**: `create /users/teacher1/revisions/rev-1` with `syncedAt` set to a client timestamp instead of `request.time`.
