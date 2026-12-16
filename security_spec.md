# Masters Tire Oshawa — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Inventory Integrity**: Only verified admins (`isAdmin()`) may create, update, or delete `/inventory/{itemId}` documents. All visitors can browse `/inventory` (no PII stored in inventory).
2. **Booking PII Isolation**: `/bookings/{bookingId}` contains customer PII (`customerEmail`, `customerPhone`, `customerName`, `vin`). Only the verified customer owner (`customerId == request.auth.uid`) or a verified admin (`isAdmin()`) can read or list bookings. Blanket reads are forbidden.
3. **Booking Lifecycle & Terminal State Locking**: New bookings MUST start with `status == 'pending_sms'` and `smsConfirmed == false`. Customers may only transition their own booking from `pending_sms` to `confirmed` (via SMS reply `1` or `YES` + matching confirmation code) or to `cancelled`, or attach their `calendarEventId` / `emailSent` sync status. Once `status` reaches terminal state `completed` or `cancelled`, non-admins cannot mutate the document.
4. **Admin Privilege Protection**: Non-admins cannot create, update, or delete `/admins/{adminUid}` documents. Bootstrapped admin email (`venus.nirav@gmail.com`) requires `request.auth.token.email_verified == true`.
5. **Temporal & Volumetric Integrity**: Every `createdAt` on create and `updatedAt` on create/update must equal `request.time`. All string fields enforce explicit `.size()` bounds and IDs enforce `isValidId()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Inventory**: Admin sends valid `InventoryItem` plus ghost field `isFree: true` -> Denied by `hasOnly(...)`.
2. **Unverified Admin Email Spoof**: User with `email: 'venus.nirav@gmail.com'` and `email_verified: false` tries to create inventory -> Denied by `isVerified()`.
3. **Non-Admin Inventory Mutation**: Signed-in verified customer tries to update `/inventory/rim-1` price to `1` -> Denied by `isAdmin()`.
4. **Cross-User Booking PII Read**: User B attempts `get` on User A's `/bookings/bk-101` -> Denied by `existing().customerId == request.auth.uid || isAdmin()`.
5. **Unscoped Booking List Scrape**: User B attempts `list` on `/bookings` without `where('customerId', '==', uid)` -> Denied by `allow list` evaluating `resource.data.customerId == request.auth.uid`.
6. **Booking Identity Spoofing**: User A tries to create a booking with `customerId: 'user-b-uid'` -> Denied by `incoming().customerId == request.auth.uid`.
7. **Booking State Shortcutting**: Customer tries to create a booking directly with `status: 'confirmed'` and `smsConfirmed: true` -> Denied by `incoming().status == 'pending_sms' && incoming().smsConfirmed == false`.
8. **Terminal State Mutation**: Customer tries to reopen a `completed` booking back to `confirmed` -> Denied by terminal lock `existing().status != 'completed' && existing().status != 'cancelled'`.
9. **Resource Poisoning via Oversized ID**: Attacker tries to create `/bookings/` with a 200-char ID or special characters `../admin` -> Denied by `isValidId()`.
10. **Value Poisoning on Allowed Update Field**: Customer tries to update `smsReplyText` with a 10KB string or boolean -> Denied by `isValidBooking(incoming())` wrapping the update block.
11. **Self-Promotion to Admin**: Customer tries to write `/admins/{ownUid}` with `role: 'admin'` -> Denied by `isAdmin()`.
12. **Forged Timestamp**: Client submits `createdAt` set to a past date instead of `request.time` -> Denied by `incoming().createdAt == request.time`.
