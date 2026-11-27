# Architecture and operations

## Architecture

Next.js owns server-rendered public pages and client portal components. Browser calls travel through the same-origin Next.js rewrite to versioned Express endpoints. Express checks the request origin, looks up hashed session tokens, scopes the data query by role and persists through the MySQL pool. CRM updates and rule activations write audit entries in the same transaction as the state change.

Sites server hosting runs on Cloudflare Workers. This application requires a Node process, native MySQL connectivity and eventually a PDF worker. Deployment requires owner-controlled Node hosting and a private MySQL instance. No hosted deployment was created.

## Deployment preparation

Provision separate development, staging and production databases. Use a migration account with schema privileges and an application identity with only the required data permissions. Serve Next.js and the browser-facing API under one owner-controlled HTTPS origin. Keep the Express listener reachable only by the reverse proxy or Next.js tier. Supply environment values with the hosting secret manager. Run the migrations before the frontend and API processes.

Complete the acceptance checklist before opening production access. Production staff sign-in requires authenticator enrollment and an application-held encryption key. Confirm TLS, origin checks and cookie attributes in staging.

## Backup and recovery procedure

In an owner-controlled environment, schedule an encrypted consistent MySQL snapshot or use `mysqldump --single-transaction --no-tablespaces --set-gtid-purged=OFF` via a restricted credential store. Keep backups outside the database host. Agree retention and recovery targets with the owner. Test restore into a separate environment, run migrations as needed, verify table counts, account status and access restrictions, and record the restore duration. A local restore drill passed for the preview database. Automated production backups and a staging drill with representative populated data and private object storage remain pending.

## Credential handover and support

Create domain, hosting, MySQL, Razorpay/Cashfree, courier, email, WhatsApp, object storage, Redis and analytics accounts under Mahadevv Consultant ownership as each service is needed. Use the owner’s password manager or secret store to transfer credentials. The repository includes only placeholder values. No commercial response times, support hours, backup retention or recovery guarantees were agreed.

## PDF runtime and storage

Configure `CHROME_PATH` with a sandboxed Chromium executable and install Noto Sans Devanagari for Marathi/Hindi rendering. The API generates PDFs on consultant approval using Puppeteer’s A4 print API. With `REPORTS_S3_BUCKET` configured, new PDFs are written to the private bucket and MySQL stores their object references. Existing and unconfigured PDFs use private MySQL rows. The API authorizes and serves downloads for both storage types. Enable block public access, encryption and versioning on the owner-controlled bucket, grant the API workload role only object read/write/delete on `private-reports/`, and include MySQL and bucket objects in the recovery plan. For an S3-compatible endpoint configure `REPORTS_S3_ENDPOINT`, using HTTPS in production. Queue processing, automated delivery and retries remain open. [Puppeteer PDF API](https://pptr.dev/api/puppeteer.page.pdf) · [AWS SDK for JavaScript S3 examples](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.html)

## Razorpay sandbox

Configure the three Razorpay test variables and an approved sandbox flat shipping amount in paise, including an explicit zero if appropriate. Enable automatic capture on the owner-controlled test account and register the public staging endpoint `/api/v1/webhooks/razorpay` for `payment.captured`. Keep test and live gateway credentials separate. The adapter accepts test key IDs only. [Razorpay checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) · [Webhook signature and replay guidance](https://razorpay.com/docs/webhooks/validate-test/)

Sandbox orders snapshot product prices, tax and shipping. Checkout reserves units for 15 minutes. Expired reservations stop blocking inventory. Verified capture deducts stock once against an active reservation. Late captures, pre-existing pending orders without a reservation, and orders with insufficient physical stock enter stock review. A production checkout still needs approved handling of late captures, live serviceability, automated refunds and fulfilment.

## Staff authenticator enrollment

Generate 32 cryptographically random bytes and store the 64-character hex value as `STAFF_TOTP_KEY_HEX` in the server secret manager. For each staff user, securely create a unique Base32 seed of 32–64 characters and configure a 6-digit SHA-1 authenticator with a 30-second period. Pass that shared seed from the protected secret store via standard input to `npm run enrol-totp -- <staff-email>`. This revokes prior sessions for the account. Store a protected backup of the encryption key separately from database backups. To recover from a lost authenticator, repeat enrollment with a new seed. [TOTP standard](https://www.rfc-editor.org/rfc/rfc6238)

## Consultation sandbox payment setup

After verifying indicative service prices, put the IDs of services approved for test checkout in `SANDBOX_BOOKING_SERVICE_IDS`. Reuse the business-owned Razorpay test credentials and `payment.captured` webhook. Shipping configuration is only needed for merchandise checkout. Active holds convert to sandbox confirmations after valid capture. Late and cancelled holds with a subsequent capture are flagged for review. Confirmed appointments stay occupied and require a separate approved cancellation and refund process.

## Customer recovery and report-ready email

Configure an owner-verified Resend sender and store `RESEND_API_KEY`, `TRANSACTIONAL_EMAIL_FROM` and a separate random 32-byte hex `RECOVERY_TOKEN_KEY_HEX` on the API and worker hosts. Use the same `APP_ORIGIN` and database. Run `npm run email-worker` as a managed process. Set `REPORT_READY_EMAIL=true` on the API to enqueue email on new approvals. The report email directs the customer to authenticated downloads.

The worker uses a transactional MySQL outbox, retry delays, and idempotency keys. Resend acceptance marks an email as sent in the outbox. Inbox delivery, bounce processing and WhatsApp delivery are separate checks. The reset link expires after 30 minutes, and a successful reset revokes the customer's existing sessions. [Resend email API](https://resend.com/docs/api-reference/emails/send-email)

## Vercel frontend and API

Vercel uses a Next.js API function for the Express routes when `API_ORIGIN` is unset. Remove any Vercel `API_ORIGIN` that points to localhost. If using a separately hosted Express service, set `API_ORIGIN` to that service's HTTPS origin instead.

For the embedded API, set the production environment variables in Vercel:

- `DATABASE_URL` for an owner-controlled MySQL database reachable from Vercel. Apply the migrations to this database before testing.
- `APP_ORIGIN` for the exact public HTTPS site origin if it differs from Vercel's production domain. Without it the production site uses the Vercel production URL, and a preview uses its own deployment URL.
- `STAFF_TOTP_KEY_HEX` for encrypted staff authenticator enrollment. Run the owner provisioning and authenticator enrollment commands against the same hosted database using the same encryption key. Local-only accounts are separate.

Redeploy after changing environment values. Check `/api/v1/health`, then verify production staff login with the authenticator. This configuration runs dashboard APIs. PDF generation still needs a Chromium-compatible host and the email worker still needs a managed process. [Vercel Express documentation](https://vercel.com/docs/frameworks/backend/express)
