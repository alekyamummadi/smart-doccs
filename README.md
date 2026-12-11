# The Invoice That Almost Got Paid: Alekya Mummadi

## The problem, in my words

Accounts teams receive supplier invoices as PDFs and scans, then often have to type the details into another system by hand. That makes mistakes easier and makes duplicate payments harder to catch.

I built Ledgerly as a review screen for that moment before payment. It puts the invoice next to its extracted details, runs a set of visible checks, and gives the clerk a place to correct information and record a decision.

## Questions I asked (and the answers), and questions I'd still ask

I didn't have access to council staff, so I couldn't get official answers about their payment rules. For this prototype, I chose clear demo rules instead; they are listed below under **Assumptions I made**.

Before using a system like this for real payments, I would ask the council:

- Is an invoice number unique per supplier, or can it repeat across financial years?
- How should the system handle amended invoices, credit notes, split payments, and recurring invoices?
- Which currencies, tax rules, and rounding tolerances should it use?
- What are the purchase-order matching and approval-threshold rules?
- Who may override a warning, and what reason or audit record is required?
- How should it handle multi-page, handwritten, blurry, or non-English invoices?
- Which document-extraction service is approved, and what data-retention rules apply?

## Assumptions I made

- An exact duplicate is a matching normalized supplier name and invoice number in the demo payment history.
- A possible near-duplicate has the same supplier and a total within 1% (or £1, whichever is greater), plus either an invoice-number difference of one character or an invoice date within 30 days.
- Line items are expected to add up to the subtotal, and subtotal plus tax is expected to equal the total. Both checks allow £0.02 for rounding.
- Vendor, invoice number, invoice date, due date, and a positive total are required. Extraction confidence below 70% needs a human check.
- Invoices above £10,000 need a second approver. This is a demo threshold, not a confirmed council policy.
- A clerk must give a reason to approve an invoice with warnings or to flag an invoice for follow-up.
- The sample invoices and payment history are fictional. The app keeps decisions in browser memory; refreshing the page clears them.

## What I built and how to run it

Ledgerly is a small static web app. Open `index.html` in a modern browser, or serve this folder using any static web server. There is no build step or API key. PDF.js and Tesseract.js load from public CDNs.

The review queue contains five sample cases: a clean invoice, an exact duplicate, a possible near-duplicate, a totals mismatch, and a blurry invoice with missing fields. Select an invoice to see its preview, extracted fields, line items, and checks. You can edit fields and amounts, then approve or flag the invoice.

PDF.js reads embedded text from PDFs and can render pages of textless PDFs for OCR. Tesseract.js reads text in image scans. The app then uses simple text patterns to locate familiar labels such as “Invoice number,” “Subtotal,” “VAT,” and “Total due.”

This is not a generative AI model or a production document-extraction service. The parser can miss information when an invoice uses an unexpected layout, so extracted values should always be checked against the original.

## How I checked it works

I tested the review flow in a browser using the five built-in fictional invoices and a generated sample image. The sample previews are demonstrations of the interface, not independent source invoices.

| Test case | What the app read or was given | What I checked |
|---|---|---|
| Clean invoice — `NS-08841` | Northstar Office Supplies; 14 Jun 2024; due 14 Jul 2024; two lines; £4,200 subtotal, £840 tax, £5,040 total; 96% confidence | Both arithmetic checks passed, required fields were present, no duplicate was found, and the invoice showed “Safe to Approve.” |
| Exact duplicate — `BL-24091` | Brightline Facilities Ltd; £3,475 subtotal, £695 tax, £4,170 total; 98% confidence | The matching supplier and invoice number triggered a warning that referenced the prior payment fixture `PAID-2024-041`. An approval without a reason was blocked. |
| Possible near-duplicate — `GF-1048O` | Greenfield Catering Co.; invoice number `GF-1048O`; total £3,499.20; 91% confidence | The number is one character different from `GF-10480` in the fixture history, with a similar amount. The app showed a near-duplicate warning. |
| Arithmetic mismatch — `MP-77206` | Meridian Print & Post; £1,560 line and subtotal, £312 tax, stated total £1,992; 97% confidence | The line sum matched the subtotal, but the app correctly flagged that subtotal plus tax is £1,872, not £1,992. |
| Blurry and incomplete — `OR-2024-16` | Oak & River Consulting; 42% confidence; due date and total absent, line total unclear | Missing-field, line-item, and low-confidence warnings appeared, and the invoice was not marked safe. |
| Image OCR smoke test | Generated PNG showing Acme Supplies Ltd, invoice `AC-2024-011`, two dates, £100 subtotal, £20 VAT, and £120 total | OCR and pattern matching read the supplier, invoice number, dates, and totals. Since no line breakdown was shown, the app asked for human verification. |

I also checked that correcting the Meridian total updates the checks, that an approved invoice returns to review if it is edited, and that trying to override a warning without a reason is blocked. OCR relies on the CDN libraries being available. I haven't tested it against real council invoices or a council-approved AI service, and this static app has no automated test suite.

## How I used AI tools

I used Copilot as a coding assistant to help draft the interface, validation logic, and README from the challenge brief. I reviewed the code and checked the behavior in the browser, including the sample cases and image OCR smoke test.

The app itself does not send invoice data to a generative AI model. OCR runs in the browser with Tesseract.js, and pattern matching turns the recognized text into fields. This approach can misread documents, which is why the app keeps fields editable and asks the clerk to verify them.

## What I'd do next with more time

- Confirm duplicate, tax, purchase-order, approval, and audit rules with council staff.
- Test extraction against approved, anonymized invoices and show confidence for each individual field.
- Use a council-approved document-AI service with secure data handling.
- Add scanned-page and multi-page review improvements, persistent storage, user authentication, and an audit trail.
- Add role-based approvals and connect the app to a payment system.
- Add automated browser tests and deploy the app.

## Demo: [Watch the 3–5 minute video](https://drive.google.com/file/d/117souumBa2jfrZRGLpbfSDk71_FH7cTk/view?usp=drivesdk)
