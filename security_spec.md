# Thozhil Real-Time Messaging Security Specification

## 1. Data Invariants
1. **Authenticated Identity Only**: No unauthenticated or demo-switched user can read, list, or write any Firestore messaging document; `request.auth != null && request.auth.token.email_verified == true` is mandatory.
2. **PII Isolation**: Contact `phone` lives strictly inside `/users/{userId}` with owner-only `get` access (`request.auth.uid == userId`) and zero `list` access. Verified chat discovery uses `/directory_profiles/{userId}` which stores zero PII.
3. **Deterministic Duplicate-Free Conversations**: A conversation ID MUST match `conv_${jobId}_${hirerId}_${workerId}` with `hirerId != workerId` and `participants == [hirerId, workerId]`, preventing duplicate conversations for the same hirer, worker, and job.
4. **Strict Participant Access**: Only `request.auth.uid in resource.data.participants` can `get` or `list` conversations and messages. Third-party hirers, workers, or outsiders receive `PERMISSION_DENIED`.
5. **Anti-Impersonation & Sender Integrity**: On message `create`, `senderId == request.auth.uid`, parent `/conversations/{conversationId}` must exist via `get()`, both `senderId` and `receiverId` must be members of `conv.participants`, and `receiverId != senderId`.
6. **Atomic Parent Metadata Sync**: Creating a message requires an atomic `writeBatch` update (`getAfter`) on `/conversations/{conversationId}` updating `lastSenderId` and `lastMessageAt == request.time`.
7. **Receiver-Only Read Receipts & Immutable Messages**: Messages cannot be deleted or text-edited; only `receiverId == request.auth.uid` may transition `isRead` from `false` to `true` with `readAt == request.time`.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of conversations**: `getDoc(doc(db, 'conversations', 'conv_1_h1_w1'))` with `auth == null` -> `PERMISSION_DENIED`.
2. **Sender impersonation**: Authenticated as `w1`, attempt `setDoc` on `messages/m1` with `senderId: 'h1'`, `receiverId: 'w1'` -> `PERMISSION_DENIED`.
3. **Cross-conversation eavesdropping**: Authenticated as outsider `u3`, attempt `getDocs` on `conversations/conv_1_h1_w1/messages` -> `PERMISSION_DENIED`.
4. **Duplicate / non-deterministic conversation ID**: Authenticated as `w1`, attempt `setDoc` at `conversations/random_id_99` with `hirerId: 'h1', workerId: 'w1', jobId: '1'` -> `PERMISSION_DENIED`.
5. **Same-user self-conversation**: Authenticated as `h1`, attempt `setDoc` at `conversations/conv_1_h1_h1` -> `PERMISSION_DENIED` (`hirerId != workerId`).
6. **PII scrape via `/users` list**: Authenticated as `w1`, attempt `getDocs(collection(db, 'users'))` -> `PERMISSION_DENIED`.
7. **PII read of another user's `/users/{uid}`**: Authenticated as `w1`, attempt `getDoc(doc(db, 'users', 'h1'))` -> `PERMISSION_DENIED`.
8. **Shadow field ("Ghost Key") injection**: Authenticated as `w1`, attempt `setDoc` on `messages/m2` including extra field `isAdmin: true` -> `PERMISSION_DENIED`.
9. **Spoofed timestamp**: Authenticated as `w1`, attempt `setDoc` on `messages/m3` with backdated `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
10. **Sender forging read receipt**: Authenticated as sender `w1`, attempt `updateDoc` on `messages/m1` setting `isRead: true` -> `PERMISSION_DENIED` (`existing().receiverId == request.auth.uid` fails).
11. **Message tampering / text overwrite**: Authenticated as `w1`, attempt `updateDoc` on `messages/m1` modifying `text` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['isRead', 'readAt'])` fails).
12. **Oversized Denial-of-Wallet payload**: Authenticated as `w1`, attempt `setDoc` on `messages/m4` with a 5,000-character `text` string -> `PERMISSION_DENIED` (`text.size() <= 2000` fails).

## 3. Red Team Conflict Report Checklist
- **Identity Spoofing**: Blocked by `uid == request.auth.uid`, `senderId == request.auth.uid`, and `hirerUid == request.auth.uid`.
- **State Shortcutting**: Blocked by `isRead == false` & `readAt == null` on create, `existing().isRead == false && incoming().isRead == true` on mark-read, and terminal `'completed'` lock on jobs/applications.
- **Resource Poisoning**: Blocked by `isValidId()` regex (`^[a-zA-Z0-9_\\-]+$`, <= 128 chars) on every path variable and `.size()` bounds on every string and array.
- **Value Poisoning & Shadow Fields**: Every `create` and `update` invokes `isValid[Entity](incoming())` plus strict `keys().hasAll(...)` / `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`.
