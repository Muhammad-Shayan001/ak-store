# AK Store — Testing Checklist

Use this checklist before going live. Each section can be tested independently.

---

## 1. Authentication

- [ ] **Sign up** — go to `/signup`, create account with valid email & password
- [ ] **Email verification** — check inbox, click the verification link, confirm it redirects to `/account`
- [ ] **Login** — go to `/login`, sign in with the verified account
- [ ] **Logout** — click logout in account menu, confirm session is ended
- [ ] **Forgot password** — go to `/forgot-password`, enter email, receive reset email
- [ ] **Reset password** — click the reset link, set a new password, confirm login works
- [ ] **Blocked user** — block a user in admin → they should be redirected to `/` on login attempt
- [ ] **Guest browsing** — confirm all public pages load without being logged in

---

## 2. Shop & Products

- [ ] **Homepage** loads with hero, categories, new arrivals, best sellers, testimonials
- [ ] **Shop page** (`/shop`) shows product grid with working filters:
  - [ ] Category filter
  - [ ] Subcategory filter
  - [ ] Price range filter
  - [ ] Sort: Newest / Price low–high / Price high–low / Popular
  - [ ] Search by product name
  - [ ] Pagination works
- [ ] **Product detail page** shows:
  - [ ] Image gallery (click thumbnails to switch main image)
  - [ ] Price and sale price with discount percentage badge
  - [ ] Stock status (In Stock / Out of Stock / Low Stock)
  - [ ] Variant selector (size/color/shade depending on product type)
  - [ ] Quantity selector (can't exceed stock)
  - [ ] Related products section

---

## 3. Cart

- [ ] **Add to cart** (guest) — product appears in cart drawer, persists on page refresh
- [ ] **Add to cart** (logged in) — synced to database, persists across devices/sessions
- [ ] **Update quantity** in cart drawer
- [ ] **Remove item** from cart
- [ ] **Cart page** (`/cart`) shows all items with correct subtotal
- [ ] **Cart badge** in header updates in real time
- [ ] **Guest → login sync** — add items as guest, log in, confirm cart items merge

---

## 4. Checkout & Orders

- [ ] **Guest checkout** — place order without an account
- [ ] **Logged-in checkout** — saved addresses auto-populate
- [ ] **Coupon code** — create a coupon in admin, enter it at checkout, confirm the server-calculated discount applies
- [ ] **Invalid coupon** — enter bad code, confirm error message appears
- [ ] **Free shipping** — order total above Rs. 3,000 shows free shipping
- [ ] **Standard shipping** — order below Rs. 3,000 shows Rs. 200 shipping fee
- [ ] **Stock validation** — reduce product stock to 1, try to order qty 2 → should fail server-side
- [ ] **Order confirmation page** appears after successful checkout (`/order-confirmation/[number]`)
- [ ] **Order confirmation email** received by customer
- [ ] **New order alert email** received by admin

---

## 5. Customer Account

- [ ] **Profile** (`/account`) shows name, email, phone; editable
- [ ] **Saved addresses** — add, view, delete an address
- [ ] **Order history** — all past orders listed with status badge
- [ ] **Order tracking** — click on an order to see items, total, status
- [ ] **Cancel order** — a Pending order has a Cancel button; Confirmed/Shipped orders do not
- [ ] **Stock restored on cancel** — after cancelling, check the product's stock increased back

---

## 6. Wishlist

- [ ] **Add to wishlist** — heart icon on product card / product detail page
- [ ] **Wishlist page** (`/wishlist`) shows all saved products
- [ ] **Remove from wishlist** — untoggle heart, item removed from list
- [ ] **Persist across sessions** — log out and back in, wishlist remains

---

## 7. Reviews

- [ ] **Review form** appears only on products the logged-in user has purchased and had delivered
- [ ] **Submit review** — 1–5 stars, optional title and body
- [ ] **Pending state** — submitted review shows "pending moderation" message, not publicly visible
- [ ] **Admin approves** — go to `/admin/reviews`, approve the review
- [ ] **Review appears** on product page after approval with correct star rating

---

## 8. Contact Form

- [ ] **Contact page** (`/contact`) — submit form with name, email, phone, subject, message
- [ ] **Saved to DB** — check Supabase `contact_messages` table for the entry
- [ ] **Admin email** received with the message content
- [ ] **Admin messages panel** (`/admin/messages`) shows the message; click to expand → marks as read

---

## 9. Email System

- [ ] **Welcome email** received on signup
- [ ] **Order confirmation** received after checkout
- [ ] **New order alert** received by admin after checkout
- [ ] **Status update email** — change order to "Shipped" in admin → customer receives email
- [ ] **Email logs** — check Supabase `email_logs` table; failed emails have `status = 'failed'` with error
- [ ] **Email failure doesn't block order** — temporarily break SMTP credentials → order still places, error logged

---

## 10. Admin Panel

### Dashboard
- [ ] Stat cards show real data (total revenue, orders, customers, low-stock)
- [ ] Recent orders table is correct

### Products
- [ ] Add a new product with images and variants
- [ ] Edit an existing product, change price, save
- [ ] Archive a product (soft delete) — it disappears from shop but not from DB
- [ ] Duplicate a product — creates a copy with "Copy of …" name
- [ ] Bulk actions: select multiple, deactivate/activate

### Categories
- [ ] Create a parent category
- [ ] Create a subcategory under it
- [ ] Edit and delete both

### Orders
- [ ] List shows all orders with correct filters
- [ ] View order detail with items, customer, shipping, totals
- [ ] Change status to "Confirmed" → customer receives email
- [ ] Change status to "Shipped" → customer receives email
- [ ] Change status to "Cancelled" → stock restored

### Customers
- [ ] List shows all customers
- [ ] Block a customer → they can no longer log in
- [ ] Unblock → they can log in again
- [ ] "Orders" link filters orders list by that customer's email

### Reviews
- [ ] Pending reviews appear by default
- [ ] Approve a review → it appears on the product page
- [ ] Reject a review → it's hidden from the product page
- [ ] Delete a review → removed from DB

### Coupons
- [ ] Create a percentage coupon (e.g. 10% off, min order Rs. 500)
- [ ] Create a fixed coupon (e.g. Rs. 200 off)
- [ ] Test coupon at checkout works
- [ ] Set expiry date in the past → coupon shows "Expired" and is rejected at checkout

### Banners
- [ ] Create a hero banner with image URL and title
- [ ] Edit banner
- [ ] Delete banner

### Settings
- [ ] Update store name, shipping fee, free shipping threshold → saves correctly

### Reports
- [ ] Export Orders CSV → opens download, file has headers and data rows
- [ ] Export Products CSV → opens download, file has headers and data rows

### Activity Log
- [ ] Admin actions (product create, order status update, etc.) appear in the log
- [ ] Shows admin email, action, entity, and timestamp

---

## 11. Security Checks

- [ ] **RLS: other user's orders** — log in as User A, try `GET /api/orders/[User-B-order-id]` → 403
- [ ] **Admin route as customer** — log in as non-admin, try to visit `/admin` → redirected to `/`
- [ ] **Admin API as customer** — `GET /api/admin/products` without admin session → 403
- [ ] **Service role key** — search the client-side bundle (`npm run build`) for the string `service_role` → should not appear
- [ ] **Rate limiting** — submit contact form 6+ times in 15 minutes → receives 429 error
- [ ] **Price tampering** — try submitting a checkout with a modified total → server recalculates and uses DB price

---

## 12. Performance & SEO

- [ ] **Sitemap** — visit `/sitemap.xml` → XML with homepage, shop, product, static pages
- [ ] **Robots** — visit `/robots.txt` → disallows `/admin`, `/api`, `/account`
- [ ] **Open Graph** — use [opengraph.xyz](https://www.opengraph.xyz) to preview a product page
- [ ] **Core Web Vitals** — run Lighthouse on homepage and shop page (target score 85+)
- [ ] **Mobile layout** — test on 375px width; all pages usable, no horizontal scroll

---

## Quick Smoke Test (5 minutes)

For a fast end-to-end check after deployment:

1. Open the site → Homepage loads ✓
2. Click a product → detail page loads with images ✓
3. Add to cart → cart count badge increments ✓
4. Go to checkout → fill form, apply an active coupon if configured, place order ✓
5. Check inbox → order confirmation email received ✓
6. Log in to `/admin` → dashboard shows the new order ✓
7. Change order status to "Confirmed" → customer receives status email ✓
