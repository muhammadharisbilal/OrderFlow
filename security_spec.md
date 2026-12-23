# OrderFlow Firestore Security Specification

## 1. Data Invariants
1. Every business-owned document under `/workspaces/{workspaceId}/...` belongs strictly to `workspaceId` and cannot be read or written by non-members.
2. Membership and roles (`owner`, `manager`, `staff`) are stored in `/workspaces/{workspaceId}/members/{memberId}` and cannot be escalated by non-owners.
3. Private user profiles under `/users/{userId}` are readable and writable only by `request.auth.uid == userId`.
4. `expenses` (operating financial data) are restricted to `owner` and `manager` (`staff` cannot read or modify expenses).
5. `inventoryMovements` and `activityLogs` are append-only audit records (`update` and `delete` forbidden for clients).
6. `/publicStorefronts/{slug}` contains only public catalog metadata (no purchase costs, no customer PII, no order records).
7. `/publicStorefronts/{slug}/incomingOrders/{orderId}` is write-only for public customers (only when `enabled == true`), and readable/deletable exclusively by authorized workspace members.
8. `workspaceId`, `ownerId`, `createdBy`, and `createdAt` fields are immutable on update.
9. All string inputs have explicit `.size()` bounds and all arrays have explicit size limits to prevent resource exhaustion.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-workspace read**: Non-member queries `/workspaces/ws_victim/orders` -> `PERMISSION_DENIED`.
2. **Self role escalation**: Staff updates `/workspaces/ws_1/members/{staffUid}` setting `role: "owner"` -> `PERMISSION_DENIED`.
3. **Shadow field injection**: Member creates product with unexpected `isFeatured: true` -> `PERMISSION_DENIED` (`hasOnly` check).
4. **Cross-workspace write spoofing**: Member of `ws_A` writes order under `ws_A` with `workspaceId: "ws_B"` -> `PERMISSION_DENIED`.
5. **Unverified email write**: User with `email_verified: false` attempts to create a workspace -> `PERMISSION_DENIED`.
6. **Public storefront PII leak**: Unauthenticated user calls `get` on `/workspaces/ws_1/customers/c_1` -> `PERMISSION_DENIED`.
7. **Public storefront dropbox snooping**: Unauthenticated user calls `list` on `/publicStorefronts/my-shop/incomingOrders` -> `PERMISSION_DENIED`.
8. **Disabled storefront order spam**: Unauthenticated user submits order to a storefront where `enabled == false` -> `PERMISSION_DENIED`.
9. **Staff modifying workspace settings**: Staff updates `/workspaces/ws_1` -> `PERMISSION_DENIED`.
10. **Staff reading expenses**: Staff queries `/workspaces/ws_1/expenses` -> `PERMISSION_DENIED`.
11. **Audit log tampering**: Owner attempts to `update` or `delete` `/workspaces/ws_1/inventoryMovements/m_1` -> `PERMISSION_DENIED`.
12. **ID poisoning / oversized payload**: Attacker writes doc with 1,500-char doc ID or 20KB product name -> `PERMISSION_DENIED`.
