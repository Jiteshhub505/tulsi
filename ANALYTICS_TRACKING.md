# Comprehensive Website Event Tracking Guide (GTM, GA4 & Meta Pixel)
**Project:** TulsiVeda E-Commerce & Ayurvedic Wellness Platform  
**Tracking Engines:** Google Tag Manager (GTM) + Google Analytics 4 (GA4) + Meta Pixel  
**GTM Container ID:** `GTM-NQZLPW3D` (`NEXT_PUBLIC_GTM_ID`)  
**Meta Pixel ID:** `1682678210318334` (`NEXT_PUBLIC_META_PIXEL_ID`)

---

## 1. Overview & Architecture

This tracking implementation provides centralized, privacy-safe, non-blocking activity tracking across the entire Next.js application (App Router).

### Key Architectural Highlights:
1. **Zero-Crash Safety:** All dataLayer interactions are wrapped in defensive try/catch blocks and verify `typeof window !== 'undefined'`. Tracking failures never break UI functionality or checkout transactions.
2. **Built-in Deduplication:** Rapid duplicate clicks and React StrictMode double executions are debounced/deduplicated using a 250ms timestamp cache in `lib/gtm.ts` and ref tracking in `GtmPageView.tsx`.
3. **GA4 E-commerce Standard Compliant:** E-commerce events clear previous ecommerce state (`{ ecommerce: null }`) before pushing new payloads to prevent parameter pollution in GA4.
4. **Privacy-First (No PII):** Passwords, credit cards, full physical addresses, and sensitive parameters are never pushed to the dataLayer. Phone numbers are masked when passed as identifiers (e.g. `user_xxx1234`).
5. **Configurable Container:** GTM ID is dynamically read from `process.env.NEXT_PUBLIC_GTM_ID` with fallback to `GTM-NQZLPW3D`.

---

## 2. Environment Configuration

In your `.env` (or `.env.local` / `.env.production`):

```bash
# Google Tag Manager Container ID
NEXT_PUBLIC_GTM_ID=GTM-NQZLPW3D
```

If not provided, the system defaults to `GTM-NQZLPW3D`.

---

## 3. Implemented Events Catalog

Below is the complete inventory of events instrumented across TulsiVeda components:

### A. Navigation & Page Views
| Event Name | Trigger | Parameters Sent | Source Component |
| :--- | :--- | :--- | :--- |
| `page_view` | SPA route transition | `page_location`, `page_path`, `page_title`, `timestamp` | `components/analytics/GtmPageView.tsx` |
| `navigation_click` | Header, Mobile Drawer, or Footer navigation link click | `menu_name`, `item_name`, `link_url`, `button_location`, `element_type: 'nav_link'` | `Header.tsx`, `Footer.tsx`, `Categories.tsx` |
| `external_link_click`| User clicks an outbound link (Instagram, Courier Tracking, etc.) | `external_url`, `link_text`, `button_location`, `element_type: 'link'` | `Footer.tsx`, `orders/page.tsx` |

### B. Header, Footer & CTAs
| Event Name | Trigger | Parameters Sent | Source Component |
| :--- | :--- | :--- | :--- |
| `button_click` | CTA click ("Shop Now", "Explore Products", etc.) | `button_name`, `button_location`, `link_url`, `click_text` | `Hero.tsx`, `PromoBanner.tsx`, `SpecialOffers.tsx` |
| `button_click` | Mobile menu toggle open / close | `button_name: 'open_mobile_menu'`, `button_location: 'header'` | `Header.tsx` |
| `button_click` | Cart drawer trigger icon clicked | `button_name: 'open_cart_drawer'`, `button_location: 'header'` | `Header.tsx` |
| `button_click` | Slide carousel navigation arrows & bullets | `button_name: 'hero_prev_slide'` / `'hero_next_slide'` | `Hero.tsx`, `HeroSlider.tsx` |
| `button_click` | Favorite / Wishlist toggled | `button_name: 'toggle_favorite'`, `product_id` | `SingleProduct.tsx`, `shop/page.tsx`, `favorites/page.tsx` |
| `button_click` | Reviews "View More" toggle | `button_name: 'view_more_testimonials'` | `Testimonial.tsx` |
| `language_switch` | Language switcher toggled (English <-> Hindi) | `new_language`, `previous_language`, `button_location` | `Header.tsx` (Desktop & Mobile) |

### C. Communication & Inquiries
| Event Name | Trigger | Parameters Sent | Source Component |
| :--- | :--- | :--- | :--- |
| `whatsapp_click` | WhatsApp doctor/team consultation link clicked | `contact_type: 'whatsapp'`, `phone_number`, `message_context`, `button_location` | `about-us/page.tsx` |
| `phone_click` | Phone call button clicked (`tel:`) | `contact_type: 'phone'`, `phone_number`, `button_location` | `about-us/page.tsx` |
| `email_click` | Support email link clicked (`mailto:`) | `contact_type: 'email'`, `email_address`, `button_location` | `cancellations-refunds/page.tsx` |

### D. E-Commerce (GA4 Standard)
| Event Name | Trigger | Parameters Sent | Source Component |
| :--- | :--- | :--- | :--- |
| `view_item_list` | Product catalog or category grid renders products | `ecommerce: { item_list_name, items: [{ item_id, item_name, price, item_category, index }] }` | `Products.tsx`, `shop/page.tsx` |
| `select_item` | User clicks a product card to view details | `ecommerce: { item_list_name, items: [item] }` | `Products.tsx`, `shop/page.tsx`, `CategoryProductGrid.tsx`, `SingleProduct.tsx` |
| `view_item` | Single product detail page loaded | `ecommerce: { currency: 'INR', value, items: [item] }` | `SingleProduct.tsx` |
| `add_to_cart` | Added product from product page or increased quantity | `ecommerce: { currency: 'INR', value, items: [{ item_id, item_name, price, quantity }] }` | `SingleProduct.tsx`, `CartDrawer.tsx`, `AddToCart.tsx` |
| `remove_from_cart` | Item removed or quantity decreased in cart | `ecommerce: { currency: 'INR', value, items: [{ item_id, item_name, price, quantity }] }` | `CartDrawer.tsx`, `CartItems.tsx` |
| `view_cart` | Cart Drawer opened or `/cart` page loaded | `ecommerce: { currency: 'INR', value, items: [...] }` | `CartDrawer.tsx`, `CartItems.tsx` |
| `begin_checkout` | User clicks "Proceed to Checkout" | `ecommerce: { currency: 'INR', value, items: [...] }` | `CartDrawer.tsx`, `CartItems.tsx`, `SingleProduct.tsx` |
| `add_shipping_info` | User validates address & proceeds to payment | `ecommerce: { currency: 'INR', value, shipping_tier, items }` | `CartItems.tsx` |
| `add_payment_info` | Payment method chosen (COD or Razorpay) | `ecommerce: { currency: 'INR', value, payment_type, items }` | `CartItems.tsx` |
| `purchase` | Order placed via COD or Razorpay payment verified | `ecommerce: { transaction_id, value, tax, shipping, currency: 'INR', coupon, items }` | `CartItems.tsx`, `PlaceOrderButton.tsx` |

### E. Forms & Validation
| Event Name | Trigger | Parameters Sent | Source Component |
| :--- | :--- | :--- | :--- |
| `form_start` | User opens a form or modal (Login, Review, Address) | `form_name`, `form_id`, `button_location` | `LoginModal.tsx`, `ProductReviews.tsx`, `Display.tsx` |
| `form_submit` | Form successfully validated and submitted | `form_name`, `form_id`, `is_success: true` | `LoginModal.tsx`, `ProductReviews.tsx`, `Dialog.tsx`, `support/page.tsx`, `details/page.tsx` |
| `form_error` | Client-side validation fails (missing fields, invalid phone, etc.) | `form_name`, `field_name`, `error_message` | `LoginModal.tsx`, `ProductReviews.tsx`, `CartItems.tsx`, `Dialog.tsx`, `SingleProduct.tsx` |
| `apply_coupon` | Coupon code checked (success or failure) | `coupon_code`, `is_success`, `discount_amount` | `CartItems.tsx` |

### F. Authentication & Gamification
| Event Name | Trigger | Parameters Sent | Source Component |
| :--- | :--- | :--- | :--- |
| `login` | User successfully logs in via SMS OTP or Email | `method: 'sms_otp'` or `'email'`, `button_location` | `LoginModal.tsx`, `Display.tsx` |
| `sign_up` | User registers onboarding details | `method`, `button_location` | `details/page.tsx` |
| `user_verified` | Phone number or identity verified | `user_id` (masked), `verification_method` | `LoginModal.tsx`, `CartItems.tsx`, `SpinWheelModal.tsx`, `Popup.tsx` |
| `spin_to_win` | Spin wheel opened, spun, or reward claimed | `action: 'open'\|'spin'\|'claimed'`, `prize_amount`, `reward_type` | `FloatingSpinToWin.tsx`, `SpinWheelModal.tsx` |
| `support_ticket_interaction` | Support ticket created or message sent | `action: 'create_ticket'\|'send_message'`, `ticket_id` | `support/page.tsx`, `submitticket/[id]/page.tsx` |

---

## 4. List of Modified Files

1. `.env.example` — Added `NEXT_PUBLIC_GTM_ID` template variable.
2. `app/layout.tsx` — Dynamic GTM container initialization + `<noscript>` fallback.
3. `lib/gtm.ts` — Centralized tracking engine, helper functions, and deduplication logic.
4. `components/analytics/GtmPageView.tsx` — SPA route change tracking with duplicate prevention.
5. `components/landing/Header.tsx` — Desktop & mobile menu clicks, login, logout, cart drawer, language switch.
6. `components/landing/Footer.tsx` — Logo click, Instagram external link, and developer credit tracking.
7. `components/landing/Hero.tsx` — "Shop Now", "View All Products", slide arrows, and pagination bullets.
8. `components/landing/HeroSlider.tsx` — Slide CTA, previous, and next controls.
9. `components/landing/Categories.tsx` — Category grid clicks and "View All Products".
10. `components/landing/Products.tsx` — Catalog impressions (`view_item_list`) and product selection (`select_item`).
11. `components/landing/SpecialOffers.tsx` — Special offer card CTA tracking.
12. `components/landing/PromoBanner.tsx` — Promotional banner CTA tracking.
13. `components/landing/Testimonial.tsx` — "View More Reviews" button tracking.
14. `components/landing/CartDrawer.tsx` — Increment (`add_to_cart`), decrement (`remove_from_cart`), and trash deletion.
15. `components/landing/LoginModal.tsx` — Form start, OTP validation errors, and login verification.
16. `components/rewards/FloatingSpinToWin.tsx` — Spin to win trigger button click.
17. `components/rewards/SpinWheelModal.tsx` — OTP verification, wheel spin, and reward claim.
18. `components/rewards/CoinRewardModal.tsx` — Welcome reward OTP verification.
19. `components/shopping/SingleProduct.tsx` — Pincode checker, pack options, related items, and favorites.
20. `components/shopping/ProductReviews.tsx` — Write review form start, search, sort dropdown, validation, and submission.
21. `components/shopping/CategoryProductGrid.tsx` — Category product click tracking (`select_item`).
22. `app/(main)/shop/page.tsx` — Catalog impressions, sidebar category filters, sort selector, and favorites.
23. `app/(main)/about-us/page.tsx` — WhatsApp doctor consults, phone calls, and CTA clicks.
24. `app/(main)/favorites/page.tsx` — Product clicks and favorite removals.
25. `app/cart/components/CartItems.tsx` — Coupon validation, address field error tracking, shipping step, payment step, purchase tracking.
26. `app/(profile)/profile/orders/page.tsx` — Live tracking modal open and courier tracking outbound link.
27. `app/(profile)/profile/support/page.tsx` — Ticket creation tracking.
28. `app/(profile)/profile/support/submitticket/[id]/page.tsx` — Ticket message sending tracking.
29. `app/(profile)/profile/components/Dialog.tsx` — Saved address validation errors and address creation tracking.
30. `app/(profile)/profile/details/components/Popup.tsx` — Phone number validation and save tracking.
31. `app/auth/_components/Display.tsx` — Email login form submit and login tracking.
32. `app/auth/getstarted/details/page.tsx` — Onboarding form submit and signup tracking.

---

## 5. Google Tag Manager (GTM) Configuration Guide

To send these events to Google Analytics 4, configure the following inside your GTM container (`GTM-NQZLPW3D`):

### Step 1: Create GA4 Configuration Tag
- **Tag Type:** Google tag
- **Tag Name:** `GA4 - Configuration`
- **Measurement ID:** `G-XXXXXXXXXX` (Your GA4 Measurement ID)
- **Trigger:** Initialization - All Pages

### Step 2: GA4 E-commerce Event Tag
Create one unified GA4 Event tag for all e-commerce events:
- **Tag Type:** Google Analytics: GA4 Event
- **Tag Name:** `GA4 - Ecommerce Events`
- **Measurement ID:** `{{GA4 Measurement ID}}`
- **Event Name:** `{{Event}}`
- **More Settings -> Send Ecommerce data:** Check **"Send Ecommerce data"** and set Data Source to **"Data Layer"**.
- **Custom Event Trigger:**
  - Trigger Name: `Ecommerce Events Trigger`
  - Event name (Regex match): `^(view_item_list|select_item|view_item|add_to_cart|remove_from_cart|view_cart|begin_checkout|add_shipping_info|add_payment_info|purchase)$`

### Step 3: Custom Interaction Event Tag
For buttons, WhatsApp, forms, and custom activities:
- **Tag Type:** Google Analytics: GA4 Event
- **Tag Name:** `GA4 - Custom Interactions`
- **Measurement ID:** `{{GA4 Measurement ID}}`
- **Event Name:** `{{Event}}`
- **Event Parameters:**
  - `page_path` = `{{dlv - page_path}}`
  - `button_name` = `{{dlv - button_name}}`
  - `button_location` = `{{dlv - button_location}}`
  - `form_name` = `{{dlv - form_name}}`
  - `contact_type` = `{{dlv - contact_type}}`
  - `search_term` = `{{dlv - search_term}}`
- **Custom Event Trigger:**
  - Trigger Name: `Custom Interactions Trigger`
  - Event name (Regex match): `^(button_click|navigation_click|whatsapp_click|phone_click|email_click|external_link_click|form_start|form_submit|form_error|search|language_switch|dropdown_select|spin_to_win|support_ticket_interaction)$`

### Step 4: Data Layer Variables in GTM
Create Data Layer Variables (Version 2) in GTM:
- `dlv - page_path` -> Data Layer Variable Name: `page_path`
- `dlv - button_name` -> Data Layer Variable Name: `button_name`
- `dlv - button_location` -> Data Layer Variable Name: `button_location`
- `dlv - form_name` -> Data Layer Variable Name: `form_name`
- `dlv - contact_type` -> Data Layer Variable Name: `contact_type`
- `dlv - search_term` -> Data Layer Variable Name: `search_term`
- `dlv - new_language` -> Data Layer Variable Name: `new_language`

---

## 6. Testing & Quality Assurance Checklist

### In Browser Developer Console (`F12` -> Console tab):
Run this command in the console to monitor live events:
```javascript
// Monitor dataLayer in real-time
window.dataLayer = window.dataLayer || [];
const originalPush = window.dataLayer.push;
window.dataLayer.push = function(...args) {
  console.group("%c[GTM Event]", "color: #10b981; font-weight: bold;", args[0]?.event || "data update");
  console.log(args[0]);
  console.groupEnd();
  return originalPush.apply(this, args);
};
```

### Verification Checklist:
- [ ] **SPA Route Transitions:** Navigate from `/` -> `/shop` -> `/about-us` -> `/cart`. Verify a single `page_view` fires per page without duplicates.
- [ ] **Catalog Impressions:** Visit `/shop` and `/` bestsellers. Verify `view_item_list` fires with an array of items.
- [ ] **Product Selection:** Click any product card. Verify `select_item` fires with the item details.
- [ ] **Product Detail:** Open `/shop/[id]`. Verify `view_item` fires. Select pack size and verify `button_click` fires.
- [ ] **Add to Cart:** Click "Add to Cart". Verify `add_to_cart` fires with `currency: 'INR'` and correct price.
- [ ] **Cart Drawer:** Open the cart drawer. Increase/decrease quantity or delete an item. Verify `add_to_cart` and `remove_from_cart` fire.
- [ ] **Checkout Flow:** Click "Proceed to Checkout". Verify `begin_checkout` fires.
- [ ] **Form Validations:** In `/cart`, try clicking "Place Order" with an empty address. Verify `form_error` fires for each invalid field.
- [ ] **Coupon Validation:** Apply an invalid coupon and a valid coupon (`KRISH10`). Verify `apply_coupon` fires with `is_success: false` and `true`.
- [ ] **Purchase:** Complete a COD or test order. Verify `purchase` fires with `transaction_id`, items, value, shipping, and currency.
- [ ] **WhatsApp & Contact:** Click the doctor consultation link in `/about-us`. Verify `whatsapp_click` fires with `phone_number: '918178128367'`.
- [ ] **Rewards / Spin to Win:** Click the floating gift button. Verify `spin_to_win` with `action: 'open'`, `action: 'spin'`, and `action: 'claimed'` fires.
- [ ] **Login & OTP:** Open Login modal. Verify `form_start`, `form_submit`, `login`, and `user_verified` fire.


---

## 7. Meta Pixel Integration (`1682678210318334`)

Meta Pixel is initialized in `app/layout.tsx` (`NEXT_PUBLIC_META_PIXEL_ID || "1682678210318334"`) and managed via `lib/meta-pixel.ts` (wired into `lib/gtm.ts` and `GtmPageView.tsx`).

| Meta Event | Trigger | Parameters Sent |
| :--- | :--- | :--- |
| `PageView` | Initial load (`layout.tsx`) & SPA route transitions (`GtmPageView.tsx`) | Standard Meta PageView |
| `ViewContent` | Product detail page load (`SingleProduct.tsx`) | `content_ids`, `content_type: 'product'`, `content_name`, `value`, `currency: 'INR'` |
| `Search` | Site/review search (`ProductReviews.tsx`) | `search_string`, `content_category` |
| `AddToCart` | Add to Cart / quantity increment (`SingleProduct.tsx`, `CartDrawer.tsx`, `AddToCart.tsx`) | `content_ids`, `content_type: 'product'`, `content_name`, `value`, `currency: 'INR'`, `num_items` |
| `InitiateCheckout` | Begin Checkout / Buy Now (`CartDrawer.tsx`, `CartItems.tsx`, `SingleProduct.tsx`) | `value`, `currency: 'INR'`, `num_items`, `content_ids`, `content_type: 'product'` |
| `AddPaymentInfo` | Payment method submitted (`CartItems.tsx`) | `value`, `currency: 'INR'`, `content_ids`, `content_type: 'product'` |
| `Purchase` | Order placed via COD or Razorpay verified (`CartItems.tsx`, `PlaceOrderButton.tsx`) | `value`, `currency: 'INR'`, `content_ids`, `content_type: 'product'`, `order_id`, `num_items` |
