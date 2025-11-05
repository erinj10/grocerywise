# TODO: Thorough Testing of Grocerywise Project Authentication and Order Management

## 1. Validate JWT Token Format and Contents
- [ ] Run server/scripts/create-admin.js to ensure an admin user exists in the database.
- [ ] Generate a valid JWT access token for the admin user using the updated generatedAccessToken.js (includes id, email, role).
- [ ] Decode and inspect the JWT token payload to confirm it contains correct id, email, and role fields.
- [ ] Verify the token is not malformed or corrupted (compare with the one in network tab).

## 2. Confirm Authenticated User Has Required Admin Role
- [ ] Query the database (via API or script) to confirm the admin user has role: 'admin', 'Order Manager', 'Product Manager', or 'Delivery Manager'.
- [ ] Test login endpoint with admin credentials to ensure role is included in response.
- [ ] Use curl to test a protected admin endpoint and verify 403 if role is incorrect.

## 3. Test PATCH /api/admin/orders/{id} Endpoint
- [ ] Use curl to send PATCH request to /api/admin/orders/{valid_order_id} with valid JWT token and payload {"orderStatus": "shipped"}.
- [ ] Verify response is 200 OK and order status updates in MongoDB.
- [ ] Test edge cases: invalid order ID (404), invalid status (400), expired token (401), insufficient role (403).
- [ ] Confirm side effects: audit logs created, email notifications sent if applicable.

## 4. Verify WebSocket Connections for Real-Time Updates
- [ ] Launch admin app in browser (http://localhost:5174) and check browser console for WebSocket connection success.
- [ ] Simulate order status change and verify real-time update in admin orders page.
- [ ] Test WebSocket reconnection on server restart.
- [ ] Check server logs for WebSocket connection/disconnection events.

## 5. Test Client-Side Order Status Reflection
- [ ] Launch user app (http://localhost:5173) and navigate to /myAccount/purchases.
- [ ] Update order status via admin API and verify it reflects immediately on user page.
- [ ] Test with multiple browsers/tabs to ensure real-time sync.

## 6. Check CORS Settings
- [ ] Verify server/index.js has correct CORS configuration allowing http://localhost:5174.
- [ ] Use curl with Origin header to test preflight requests.
- [ ] Confirm no CORS errors in browser network tab for admin app requests.

## 7. Additional Edge Case Testing
- [ ] Test unauthenticated requests return 401.
- [ ] Test requests with invalid/malformed tokens return 401.
- [ ] Test role-based access: non-admin users get 403 on admin endpoints.
- [ ] Test rate limiting on repeated requests.
- [ ] Verify database persistence of order updates.
