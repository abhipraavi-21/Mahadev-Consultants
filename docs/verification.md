# Verification and acceptance

## Local checks

- Next.js production build and representative page routes. Invalid routes returned 404.
- Desktop and mobile Chromium checks at 1440 px and 390 px for the Lo Shu tool and name comparison. Mobile navigation checked at 390 px. An end-to-end browser check covered submitting a consultation enquiry, signing in as the owner and finding that enquiry in the CRM table and pipeline.
- Node calculation tests covering leap dates, digit ordering, punctuation and initials, and bounded arithmetic evaluation.
- MySQL 8.4 local integration checks against a disposable database for migrations, registration, sign-in, sign-out, request creation, cross-customer isolation, unauthorised writes, origin rejection, CRM updates, rule tests, successful owner activation and rejection of failing versions.

## Client UAT checklist

- [ ] Validate migrated service descriptions, prices, GST treatment, price tiers and imagery against the master PDF and approved catalogue.
- [ ] Approve founder credentials, testimonials, all brand assets, legal content and three language versions.
- [ ] Verify calculation examples, expected values, edge cases, compatibility, spelling suggestions and bracelet recommendation rules.
- [ ] Complete a sandbox purchase and verify payment signatures, duplicate webhooks, tax, stock, cancellation, refund and order tracking.
- [ ] Verify booking holds, expiry, rescheduling and cancellation for approved consultation modes.
- [ ] Confirm consultant review, private report generation and delivery in English, Marathi and Hindi.
- [ ] Verify user isolation, role permissions, privileged MFA, backup restoration, data retention and notification preferences.
- [ ] Verify desktop, Android and iPhone UX, PWA installability, offline behavior and core page performance.
- [ ] Approve owner-controlled deployment and complete operational training and handover.

## Catalogue, scheduling and inventory checks

MySQL integration checks passed for catalogue visibility and price changes, overlapping consultant slot protection, concurrent slot reservation, idempotent replay, hold ownership, cancellation, slot blocking and release. Separate checks verified draft product visibility, SKU updates, stock enforcement, customer cart isolation, paise/GST totals, quantity replay, stale-stock handling and cart removal. A mobile Chromium run verified registration, public catalogue changes, product selection, cart totals and removal, and preselection of the booking service from its detail page. Checks used disposable data.

## Report checks

Local MySQL and Chromium checks verified report intake, assignment-based draft access, stale draft rejection, consultant-only approval, successful A4 PDF generation, immutable approved drafts, no-store download responses and denial of cross-customer PDF requests. A browser check exercised a Marathi template version, customer request, CRM assignment, template application, draft save, approval and authorised PDF download. Native-language typesetting and printed output still require acceptance review.

## Sandbox checkout and authenticator checks

MySQL fixture tests checked server-derived totals, concurrent duplicate checkout, order ownership, rejection of tampered signatures, authorized-versus-captured payments, concurrent callback/webhook replay, once-only stock deduction and the competing-order stock review. The gateway was a local fixture. Razorpay-hosted sandbox checkout, delivery to a public signed webhook endpoint and cash settlement were not tested.

Staff authenticator tests checked encrypted account binding, code expiry, CLI enrollment, challenge handling and concurrent replay rejection in MySQL. A mobile browser run also verified the disabled-checkout message and completed enrolled staff sign-in. Production enrollment and recovery procedures remain subject to owner acceptance.

## CMS and private object storage checks

A mobile browser verified CMS draft isolation, preview and publishing, English fallback, Marathi navigation and locale persistence. MySQL API tests also covered Hindi publishing, concurrent editor conflicts, role enforcement, version history and unpublishing. Chromium generated an approved report that was uploaded and retrieved by the real S3 SDK against a local S3 protocol fixture. MySQL retained the object reference, and a different customer was denied download. An owner-controlled S3 bucket has yet to be tested.

## Stock and appointment reservations

MySQL integration checks verified that one sandbox checkout can hold the last unit, another shopper can reserve it after expiry, and a late captured payment enters stock review without consuming the active shopper's stock. Valid capture and duplicate callbacks deducted stock once. Booking checks exercised cross-customer denial, relocation to another slot, unchanged expiry, release of the old time, and cancellation after moving.

## Notification inbox and recovery checks

MySQL integration checks covered report approval events, booking hold/move/cancellation events, customer isolation and repeated mark-as-read requests. Re-ran the checkout fixture against the updated schema. A local MySQL dump was restored into a separate database, and table and row counts matched across 23 tables, including 34 catalogue services. The preview database has little customer data. A staging recovery drill still needs representative records and object files.

## App workspace layout

Chromium verified desktop sidebar collapse, the mobile navigation drawer, active module highlighting, workspace deep links, customer exclusion from admin availability, no horizontal overflow in the customer mobile view and independent public navigation.

## Master PDF additions

MySQL integration verified consent-based intake, saved CRM fields and notes, protected lead access, due-follow-up and stage filters, and spreadsheet-safe CSV output. The checkout fixture was rerun with captured-order CRM creation. Unit tests verify Chaldean letter frequencies for initials.

## Consultation sandbox payments

A MySQL test with a gateway fixture verified hold ownership, concurrent order creation, authorized versus captured payment, duplicate signed webhook and callback processing, retained slots after expiry, a single confirmation notification, and late payment review without reoccupying the slot. The business-owned Razorpay sandbox and confirmed-booking refund policy still require acceptance.

## Saved profiles, activity and product presentation

MySQL tests covered owner isolation, permission and birth-date validation, concurrent profile edit conflicts, deletion, administrator-only audit metadata and category filters that exclude unpublished products. The storefront regression check verified gallery data and existing SKU/cart behavior. Mobile Chromium verified creating and deleting a family profile and opening the separate business profile view.

## Recovery and report email

MySQL integration tests covered generic recovery responses, per-customer cooldown, worker leasing and retry, rejection of altered and expired tokens, concurrent single-use consumption, session revocation and sign-in with the new password. A local email fixture verified the approved report portal link. Real Resend account delivery and bounce verification remain open.

## Vercel API routing

A local production build exercised the embedded Next.js/Express API with the MySQL fixture, exact-origin enforcement, staff authenticator sign-in, secure session cookies, protected CRM metrics and server-rendered service data. The cloud deployment requires a reachable MySQL service and an enrolled administrator.
