# Administration manual

## Local access

With the local API and MySQL running, provision an owner account through `npm run owner -- <email>` with a password piped from protected standard input. The owner script requires at least 16 characters. No account is seeded on migration. To provision another staff role locally, pass the role and display name after the email, for example `npm run owner -- <email> consultant "Consultant Name"`. Password input uses the same protected standard input. Production staff access requires authenticator enrollment. Follow the operations guide to provision or replace an authenticator.

## CRM

1. Open `/login` and sign in.
2. Open CRM leads. Search by customer name or subject and browse pages.
3. Use the table controls to change status or assign an active consultant or staff member.
4. Switch to pipeline view to group the current page by status. The chart summarizes all leads by stage.
5. Sign out when finished.

Customers see the requests they submitted while signed in. Consultants and staff see assigned requests. Guest enquiries remain visible to administrators. Guest-to-account reconciliation is pending.

## Calculation management

Open Calculation rules. Select the owner-supplied calculation, enter JSON and enter reviewed samples. Test to inspect expected and actual values. Save a draft to retain it. From the owner workspace, approve a passing version. To roll back, activate the earlier version. The public calculator remains a birth-date digit demonstration.

## Services and appointment availability

1. Open **Service catalogue** in the admin or owner workspace to change service descriptions, indicative pricing, GST, pricing notes or public visibility.
2. Provision a consultant account. Under **Consultation availability**, choose the consultant and service, enter a start time in IST and enter a duration.
3. Customers see upcoming available slots on the consultation page. A hold expires after 15 minutes. The consultation appears as a CRM lead even if the hold expires.
4. To release a hold, use **Appointment requests**. To withdraw an unreserved slot, use **Block**. These actions do not confirm, refund or reschedule a paid appointment.

## Bracelet catalogue

1. Open **Bracelet inventory** and enter the approved product name, description and optional HTTPS image.
2. Save the product as a draft and add its SKU variations. Enter GST, stock and the low-stock threshold separately for each SKU.
3. Publish the product to show it in the store. Disable a SKU or hide a product to remove it from public selection.
4. The signed-in customer cart shows server-calculated merchandise and GST totals. A cart does not deduct stock or initiate payment.

## Report preparation and release

1. In the customer account, request an available report and choose its language. Report requests create CRM leads.
2. In the admin workspace, use **Report templates** to save a reusable version for the report type and language. Keep templates free of customer data. The supported dynamic fields are `{{customer}}`, `{{reference}}` and `{{reviewer}}`.
3. Match the report's CRM reference and assign the lead to the reviewing consultant. Administrators and assigned consultants may assemble, reorder and save sections in the report draft.
4. The consultant opens the assigned draft, checks the contents, saves any changes and chooses **Approve and generate PDF**. Generation requires Chromium and the applicable fonts on the API host.
5. The signed-in customer downloads the approved PDF under **My reports**. Draft reviews and portal downloads are operational. Automated delivery by email or WhatsApp remains pending.

## Publish website content

1. Open **Website content**, choose a page and select English, Marathi or Hindi. Use **Custom page** and enter a slug for a new page at `/pages/<slug>`.
2. Edit the title, summary and sections. Use **Preview draft** before saving or publishing.
3. **Save draft** preserves the current public revision. **Publish** makes the revision visible. **Unpublish** removes that language's public version while retaining the draft and prior saved versions.
4. To restore earlier copy, open **Version history**, load the version into the editor and publish it as a new revision.
5. Publish owner-approved legal copy to reveal the policy link in the footer. If a selected language has no published version, the site uses the published English version where available.
