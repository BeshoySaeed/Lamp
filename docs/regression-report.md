# Vesper regression and sanity report

The browser regression ran against an isolated production build and disposable local PostgreSQL databases. The SQLite preview ran in a separate disposable data directory. The responsive sanity scan used the local storefront. Customer checkout, payment callbacks, and order email used test fixtures or simulated provider responses.

## Initial regression results

- Production build, lint, type check, and all 24 unit and PostgreSQL integration tests passed.
- All 48 browser tests passed across the configured scenarios. Fixture-specific cases skipped in other groups ran in their matching groups.
- The 44 desktop and narrow-viewport checks returned HTTP 200 on all tested pages, with no horizontal overflow, browser exceptions, or axe violations in the scanned states.
- The protected HTTPS smoke check passed staging authentication, noindex headers, and database readiness. The simulated payment callback rejected a mismatched signature, and replay did not duplicate the confirmation or queued message.

| Browser group | Passed |
|---|---:|
| Storefront, branding, navigation, search, product tools, SEO, loader, shopper and admin basics | 25 |
| Account recovery, admin MFA, delivery, cash checkout, fulfillment, tracking and refunds | 3 |
| Checkout and review moderation | 1 |
| Administrator bootstrap and shared inventory | 3 |
| Analytics, photo uploads, archive deletion and product checklists | 5 |
| Adaptive catalog, catalog replacement, editorial editing and part compatibility | 4 |
| Empty, single-product and mixed-catalog journeys | 4 |
| Large-catalog sitemap and pagination | 2 |
| Database-free SQLite preview and checkout | 1 |

## Bugs reproduced in the initial run

| Priority | Finding | Reproduction and impact |
|---|---|---|
| Medium | A checkout validation error clears the buyer’s details | Start cash checkout as a guest. Select Egypt and a delivery city, fill the shipping fields, enter `999` as the phone number, and submit. Checkout correctly rejects the order. The generic error gives no phone-specific feedback, and the next page has empty name, email, phone and street address fields. The country and city selection also reset. This makes the customer restart the form to correct one field. |
| Medium | Shipment email can arrive before confirmation | Queue a confirmation and a shipment message for the same order. Make the simulated provider fail the confirmation and accept the shipment. The shipment sends while confirmation waits to retry. The worker does not preserve event order within an order when an earlier message fails. No external email was sent during the test. |

## Checkout and email fixes

- Both checkout forms keep the submitted details and show an error next to each field with invalid input. Focus moves to the first invalid field. The delivery sandbox test covers name, email, country, delivery area, custom city, state or governorate, phone, street address, postal code and payment method. It checks retained values and selections, then places a test cash order after the phone number is corrected. The preview checkout test covers the address fields, a stale bag and an invalid discount code.
- The email worker sends a shipment notice only after the provider has accepted that order's confirmation. The PostgreSQL test verifies the shipment stays queued during confirmation retry and after retry exhaustion, other orders can still send, and concurrent workers send the shipment once after confirmation succeeds.
- The corrected delivery flow passed the 320-pixel layout check and the axe scan while field errors were visible.
- The final rerun passed the production build, lint, type check, 25 unit and PostgreSQL integration tests, 48 browser tests including SQLite checkout, and 44 desktop and mobile sanity checks. Payment and email checks used test fixtures.

## Checks outside the local run

Hosted Paymob sandbox transactions, external email delivery, public-domain search indexing and merchant approval, and physical-device and screen-reader testing require their respective environments. Actual carrier behavior and live payment processing remain unverified.

The desktop and mobile sanity scan covered initial page states. The end-to-end flows separately exercised submitting orders, signing in, administrator actions and interactive tools.
