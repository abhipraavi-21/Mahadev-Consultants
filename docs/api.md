# REST API

Every route uses `/api/v1`. Successful responses use `{ "data": ... }`, with `hasMore` on paginated lists. Errors use `{ "error": "..." }` with optional validation field names. Mutations require the configured browser Origin. JSON bodies are limited to 16 KB. Send the session cookie for authorised routes.

| Method and route | Access | Contract |
|---|---|---|
| GET /health | Public | Checks the MySQL connection |
| GET /session | Public | Current session user or null |
| POST /register | Public | name, email, password of 12–128 characters. Registers a customer and sets a session cookie |
| POST /login | Public | email, password. Sets a session cookie for an active user |
| POST /logout | Public | Revokes the current session and clears its cookie |
| POST /leads | Public | name, email, mobile, subject, source, optional message and consent=true. Returns a reference after database write |
| GET /leads | Role scoped | Optional search and page. Customers see owned records; consultant and staff see assigned records; admin and owner see all leads |
| GET /lead-summary | Admin, owner | Count of leads by pipeline stage |
| GET /lead-assignees | Admin, owner | Active consultant and staff choices |
| PATCH /leads/:id | Admin, owner | status and/or assignedTo. Set assignedTo to null to remove an assignment |
| GET /rules | Admin, owner | Latest rule versions, their test definitions, and active status |
| POST /rules/test | Admin, owner | key, formula and samples. Evaluates supplied tests |
| POST /rules | Admin, owner | Same payload. Saves a draft version and returns test results |
| POST /rules/:id/publish | Owner | Activates a version after rechecking its saved tests |

## Services and consultation schedule

| Method and route | Access | Contract |
|---|---|---|
| GET /services | Public | Visible services and current pricing |
| GET /schedule/services | Admin, owner | All services, including hidden entries |
| PATCH /schedule/services/:id | Admin, owner | description, nullable price, nullable gst, nullable note and available boolean |
| GET /slots?service=:id | Public | Available times with UTC timestamps |
| GET /schedule/slots | Admin, owner | Upcoming slots, including blocked and reserved slots |
| POST /schedule/slots | Admin, owner | consultantId, serviceId, UTC startsAt and duration in minutes |
| PATCH /schedule/slots/:id | Admin, owner | blocked boolean; active holds must first be cancelled |
| GET /booking-requests | Role scoped | Customer-owned, consultant-assigned or admin-visible holds |
| POST /booking-requests | Customer | slotId, mobile and consent=true; creates a 15-minute hold and a CRM lead |
| DELETE /booking-requests/:id | Customer owner, admin, owner | Releases an active hold |

## Bracelet catalogue and cart

| Method and route | Access | Contract |
|---|---|---|
| GET /store/products | Public | Published product list with page and hasMore |
| GET /store/products/:slug | Public | Published product and active variations |
| GET /inventory/products | Admin, owner | Product list including drafts |
| POST /inventory/products | Admin, owner | slug, name, description, nullable HTTPS imageUrl, visible boolean |
| PUT /inventory/products/:id | Admin, owner | Same product fields |
| GET /inventory/products/:id/variants | Admin, owner | Current SKUs, stock and thresholds |
| POST /inventory/products/:id/variants | Admin, owner | sku, label, pricePaise, gst, stock, lowStock and active boolean |
| PUT /inventory/variants/:id | Admin, owner | Same variant fields |
| GET /cart | Customer | Current lines, stock status and available subtotal and GST in paise |
| PUT /cart/:variant | Customer | Set quantity from 0–99. Zero removes the item |

## Report requests and templates

| Method and route | Access | Contract |
|---|---|---|
| POST /report-requests | Customer | typeId, language, mobile and consent=true. Creates request and CRM lead together |
| GET /report-requests | Customer, consultant, admin, owner | Customer-owned, consultant-assigned or administrator-visible report request list |
| GET /report-requests/:id/draft | Assigned consultant, admin, owner | Draft sections and current revision |
| PUT /report-requests/:id/draft | Assigned consultant, admin, owner | revision and content array of title and body sections. Rejects stale and approved revisions |
| POST /report-requests/:id/approve | Assigned consultant | revision. Generates and releases the PDF if the draft remains assigned and unchanged |
| GET /report-requests/:id/pdf | Customer owner, assigned consultant, admin, owner | Approved A4 PDF attachment with no-store caching |
| GET /report-templates | Consultant, admin, owner | Template versions filtered by typeId and language |
| POST /report-templates | Admin, owner | typeId, language and content array. Saves an immutable template version |

Draft and template writes accept a 448 KB JSON body. Other routes retain the 16 KB limit.

## Sandbox checkout and staff authentication

| Method and route | Access | Contract |
|---|---|---|
| GET /checkout/config | Public | Enabled flag and configured sandbox shipping charge |
| POST /checkout/orders | Customer | requestKey UUID and delivery address. Snapshots a cart and creates or resumes its gateway order |
| POST /checkout/orders/:id/verify | Owning customer | paymentId and proof. Requires a matching server-fetched captured payment to finalize |
| POST /webhooks/razorpay | Razorpay | Raw JSON authenticated by X-Razorpay-Signature. Repeated captures do not deduct inventory twice |
| GET /orders | Customer, admin, owner | Scoped sandbox order history |

Staff login accepts an optional six-digit `authenticator` field. After valid password verification, enrolled staff who omit it receive `AUTHENTICATOR_REQUIRED`. Production staff without enrollment are denied sign-in.

## Website content

| Method and route | Access | Contract |
|---|---|---|
| GET /content/published?locale=:locale&slugs=:slugs | Public | Published content for comma-separated slugs, including English fallback |
| GET /content/editor/:slug/:locale | Admin, owner | Current draft, active published revision and ten latest saved versions |
| PUT /content/editor/:slug/:locale | Admin, owner | revision, draft document and publish boolean. Rejects stale writes |
| POST /content/editor/:slug/:locale/unpublish | Admin, owner | revision. Clears the public version and preserves the draft |

CMS draft writes use the 448 KB body parser. A draft has a title, summary, kicker, accent and ordered heading/body sections. Public responses never include drafts.

## Reservation expiry and appointment moves

- Sandbox checkout reserves stock for 15 minutes. Calling order creation again with an expired request key returns `expired`. A capture after expiry is recorded as `stock_review`.
- `PATCH /booking-requests/:id/time` accepts a new `slotId`. It moves the signed-in customer's active hold to an available time for the same service, preserving the original expiry and updating the CRM assignment.

## Customer notifications

- `GET /notifications` returns items, unread count and an optional next-page cursor. Use `?before=<cursor>` for older items.
- `PATCH /notifications/:id/read` marks a notification read for the owning customer. Repeating it preserves the original read timestamp.

## CRM details and export

- `GET /crm/overview` gives manager-only operational counts.
- `GET /crm/leads` supports search, stage, due=yes and page filters. Assigned staff and consultants see only assigned leads.
- `GET /crm/leads/:id` returns scoped details, recent notes and linked reports. `PUT` saves the detailed fields and optionally appends a note.
- `GET /crm/export.csv` exports up to 5,000 filtered leads for administrators. It omits birth details and internal notes.
- `POST /leads` optionally accepts structured intake with birthDate, need and address. Consent is mandatory.

## Sandbox consultation payments

- `GET /booking-payments/config` reports enabled status and eligible sandbox service IDs.
- `POST /booking-requests/:id/payment` creates or resumes the Razorpay order for the owning customer's active hold on an explicitly enabled service.
- `POST /booking-requests/:id/payment/verify` accepts paymentId and proof, verifies capture and returns pending, confirmed or review. The signed Razorpay payment webhook can also finalize the same booking once.

## Profiles, product presentation and activity

- `GET /profiles?kind=family|business` lists the signed-in customer's saved profiles. `POST /profiles` accepts the relevant profile fields. Family profiles require permission to save the person's information.
- `PUT /profiles/:id` accepts `{revision,data}`. `DELETE /profiles/:id?revision=...` deletes the matching revision. Stale revisions and requests across customer accounts are rejected.
- `GET /activity` is admin-only and supports an optional action prefix and before cursor. It returns action metadata without internal payloads.
- Public store categories are listed at `GET /store/categories`. `GET /store/products` accepts an optional category; product responses include category and gallery. Inventory writes accept optional category and up to six HTTPS gallery URLs.

## Customer password recovery

- `GET /password-recovery/config` reports whether email recovery is configured.
- `POST /password-recovery` accepts email and responds with the same accepted message for known and unknown accounts. It queues mail only for eligible customers.
- `POST /password-recovery/confirm` accepts token and password, consumes the active token and revokes existing sessions.
