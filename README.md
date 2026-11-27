# Mahadevv Consultant

Local application foundation for the unified business platform. The customer-facing site, calculation demonstrations, session-based access, CRM enquiries, rule version management, editable service catalogue, appointment holds, bracelet inventory, persistent carts and consultant-approved PDF reports, sandbox checkout, staff authenticator sign-in, a multilingual content editor and optional private S3-compatible report storage are implemented. See the requirements matrix for the remaining work and owner dependencies.

## Run locally

Use Node.js 24 and MySQL 8.4. Create a MySQL database with `utf8mb4` and a dedicated account. Copy `.env.example` to `.env` and set the real database URL.

```sh
npm ci
npm run migrate
npm run api
```

Run `npm run dev` in a second terminal and open http://localhost:3000. Keep `APP_ORIGIN` aligned with the URL used by the browser. Next.js forwards versioned API calls to `API_ORIGIN`.

The homepage and on-device tools can render without MySQL. The live service catalogue, booking holds, bracelet inventory, cart and workspaces require the Express API and MySQL. Inventory starts empty so that the owner can publish approved products. Set `CHROME_PATH` to a local Chromium or Chrome binary for PDF rendering and install a Devanagari font on the browser host for Marathi and Hindi text.

## Local CRM demo

After migrating a local development database, run `npm run seed:demo-leads` to add eight fictional leads for a client demo. Open the admin dashboard and choose **CRM leads** to view them. The command is optional and preserves demo records that are already present, including edits made during a previous demo.

## Project documentation

- [Requirements traceability](docs/requirements.md)
- [Architecture, deployment, backup, and handover](docs/operations.md)
- [REST API](docs/api.md)
- [Formula syntax and approval](docs/formulas.md)
- [Admin manual](docs/admin.md)
- [Verification report and UAT](docs/verification.md)
