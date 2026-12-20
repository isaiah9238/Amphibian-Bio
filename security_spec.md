# Firestore Security Specification (`security_spec.md`)

## Data Invariants
1. **Default Deny**: No collection or document is accessible unless explicitly matched.
2. **Owner-Only Isolation**: Every document in `/experiments/{experimentId}`, `/userStats/{userId}`, and `/musicTracks/{trackId}` belongs strictly to the authenticated, email-verified user matching `request.auth.uid`.
3. **Immutable Ownership & Creation Time**: `userId` and `createdAt` can never change after creation.
4. **Strict Keys & Bounded Sizes**: No shadow/ghost fields are allowed; every string and integer is strictly type- and size-bounded to prevent storage exhaustion.
5. **Server Temporal Integrity**: `createdAt` (on create) and `updatedAt` (on update) must equal `request.time`.
6. **Read-Only Health Ping**: `/test/connection` allows single-document `get` only; `list`, `create`, `update`, and `delete` are denied.
7. **No Unbounded Binary Blobs**: `musicTracks.audioUrl` only accepts HTTPS URLs (`<= 1000` chars), never base64 `data:` blobs.

## "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-user create spoof**: User A creates `/experiments/exp1` with `userId: "USER_B"`.
2. **Cross-user update hijack**: User A updates User B's `/experiments/expB` while setting `incoming.userId: "USER_A"`.
3. **Ownership transfer**: User A updates own doc to set `incoming.userId: "USER_B"`.
4. **Unverified email write**: Signed-in user with `email_verified: false` creates an experiment.
5. **Shadow/ghost field injection**: Valid experiment create payload plus `isAdmin: true`.
6. **Oversized `data` bomb**: Valid experiment with `data` length `> 25000` chars.
7. **ID poisoning**: Creating `/experiments/<150-char string with spaces/symbols>`.
8. **Forged `createdAt`**: Client supplies `new Date('2020-01-01')` instead of `serverTimestamp()`.
9. **Update without `updatedAt`**: Updating `title` without `updatedAt: serverTimestamp()`.
10. **Unscoped list query**: Querying `collection(db, 'experiments')` without `where('userId', '==', auth.uid)`.
11. **Public write to health ping**: Unauthenticated write to `/test/connection`.
12. **Negative counter or cross-user stats read**: Reading `/userStats/USER_B` or writing `entryCount: -5`.
13. **Base64 audio blob injection**: Creating `/musicTracks/t1` with `audioUrl: "data:audio/mpeg;base64,..."`.

## Red Team Audit Summary
- **Previous vulnerability (CRITICAL)**: `resource == null || resource.data.userId == request.auth.uid || request.resource.data.userId == request.auth.uid` allowed cross-user creation, ownership transfer, and cross-user overwrites via the `||` branch.
  - **Fix**: Split `get`, `list`, `create`, `update`, `delete`; enforced `incoming().userId == request.auth.uid` on create and `existing().userId == request.auth.uid && incoming().userId == existing().userId` on update.
- **Previous vulnerability (HIGH)**: `/test/connection` allowed `read, write: if true`.
  - **Fix**: Restricted to `allow get: if true; allow list, create, update, delete: if false;`.
- **Previous vulnerability (MEDIUM)**: No key allowlisting, size validation, `email_verified`, or `request.time` enforcement.
  - **Fix**: Added `isValidExperimentCreate`, `isValidExperimentUpdate`, `isValidUserStats`, and `isValidMusicTrack` helpers wrapping every write block.
