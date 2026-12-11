# The Invoice That Almost Got Paid

## The problem, in my words

City Council clerks retype supplier invoices into a payment system, which creates avoidable transcription errors and makes repeat payments easy to miss. Ledgerly is a small invoice-review prototype: it puts the source beside extracted fields, runs explainable checks, and makes a clerk's decision visible.

## Questions I asked (and the answers), and questions I'd still ask

No council stakeholder or payment-system integration was available for this prototype, so none of these policy questions has a confirmed answer:

- Does an invoice number become unique only within a supplier, or across suppliers and financial years?
- How should credit notes, amended invoices, split payments, and repeated monthly invoices affect duplicate matching?
- What tax rules, currencies, and rounding tolerances does the council use?
- What approval/value thresholds, purchase-order matching rules, and separation-of-duties controls apply?
- How should multi-page invoices, handwritten documents, and non-English invoices be handled?
- Who can override a warning, and what reason or audit record is mandatory?
- Which extraction service is approved for council data, and what are the data-retention and residency requirements?

## Assumptions I made

- Duplicate checks compare normalized supplier + invoice number against the small in-memory payment-history fixture. A possible near-duplicate uses the same supplier, a total within 1% (or £1, whichever is greater), and either a one-character invoice-number difference or an invoice date within 30 days.
- Line sums and subtotal + tax use an absolute £0.02 tolerance. The demo supports GBP, EUR, and USD display; it does not convert currencies.
- Vendor, invoice number, invoice date, due date, and a positive grand total are required. Confidence below 70% asks for human review.
- A single invoice over £10,000 is flagged for second-approver review. This threshold is a documented demo policy, not a council rule.
- Warnings block an unreasoned approval. A clerk may still approve after entering a reason; flagging for follow-up always requires a reason. The demo keeps the decision in the current page session.
- The five built-in invoices and three prior-payment records are synthetic test fixtures. They are not real supplier or council records.

## What I built and how to run it

This is a static frontend with no build step or API key. Open `index.html` in a modern browser, or serve this folder with any static HTTP server. PDF.js and Tesseract.js are loaded from public CDNs at runtime.

- Use the five invoices in the review queue to explore a clean invoice, exact duplicate, near-duplicate, arithmetic mismatch, and blurry/incomplete scan.
- Upload PDF, PNG, JPEG, or WebP. PDF.js reads embedded PDF text and renders textless PDFs page by page for Tesseract.js OCR; Tesseract.js also reads image scans. Files are processed in the browser and are not sent to an application server.
- Extracted text is parsed with simple patterns. Tesseract provides OCR, but this prototype does **not** call a generative AI model or a production structured-document-extraction service. Layout-specific invoices can be misread; the clerk must verify fields against the source.
- Edit extracted fields and line items to see checks update; record an approval or a follow-up flag with a reason where required.

## How I checked it works

The five built-in fixtures provide repeatable manual checks. Expected checks are recalculated in the browser from the fixture values; the document pane is a synthetic preview and not an independent source image.

| Test invoice | System extraction / fixture | What it gets right or wrong | Check and UI handling |
|---|---|---|---|
| Clean standard — `NS-08841` | Northstar Office Supplies; 14 Jun 2024; due 14 Jul 2024; 2 lines; £4,200 subtotal + £840 tax = £5,040; 96% confidence | Complete, legible synthetic fields; line and invoice totals agree | Confirmed both arithmetic checks pass, required fields are present, no duplicate is found, and safe-to-approve guidance appears. |
| Exact duplicate — `BL-24091` | Brightline Facilities Ltd; 12 Jun 2024; £3,475 + £695 = £4,170; 98% confidence | Header and arithmetic are complete; history contains same supplier and number | Confirmed exact-match warning names prior record `PAID-2024-041`; status is Needs a human look and approval requires a reason. |
| Near duplicate / character typo — `GF-1048O` | Greenfield Catering Co.; 10 Jun 2024; £2,916 + £583.20 = £3,499.20; 91% confidence | Last character `O` differs from history number `GF-10480`; amount is within 1% | Confirmed the one-character normalized edit-distance and amount rule catches `PAID-2024-036`; warning asks clerk to confirm. |
| Arithmetic mismatch — `MP-77206` | Meridian Print & Post; one £1,560 line; subtotal £1,560; tax £312; stated total £1,992; 97% confidence | Line sum equals subtotal, but subtotal + tax is £1,872, not £1,992 | Confirmed line check passes and total consistency fails with the calculated difference; status requires human review. |
| Blurry / missing fields — `OR-2024-16` | Oak & River Consulting; unclear line total; missing due date, PO, and grand total; 42% confidence | Deliberately low-quality synthetic scan; amount and due date are not extracted | Confirmed required-field and low-confidence warnings explain what to verify; no safe approval is shown. |
| Uploaded image OCR smoke test | Synthetic PNG with Acme Supplies Ltd, invoice `AC-2024-011`, two dates, £100 subtotal, £20 VAT, and £120 total | OCR and pattern parsing extracted the vendor, number, dates, and totals; no line-item rows were provided in the image | Confirmed the source preview appeared, arithmetic parsed as £100 + £20 = £120, and the missing line-item breakdown prompted a human-review warning. |

Browser interaction checks: selected the duplicate fixture and confirmed the prior-payment warning; attempted an unreasoned override (blocked), supplied a reason and approved; edited an approved invoice and confirmed its previous decision was cleared; corrected the math-mismatch total and confirmed the invoice became safe; confirmed the near-duplicate and missing-field/low-confidence warnings. Live OCR depends on CDN availability and was not verified against a council-approved AI model. The static prototype has no automated test runner.

## How I used AI tools

I used Copilot (AI coding assistant) to draft the static UI, rule logic, and this verification documentation from the challenge specification. I kept extraction limitations explicit rather than presenting a mock model response as real AI extraction. I reviewed the generated source and the deterministic fixtures/rules manually. No invoice or other user data was supplied to an AI model by this app.

## What I'd do next with more time

- Validate duplicate, approval, PO, tax, and audit policies with council staff and test against approved anonymized invoices.
- Integrate an approved, secure document AI service behind a backend with authentication, access controls, retention limits, and audit logging.
- Improve multi-page field aggregation, confidence per field, and review/edit history.
- Add server-side persistence, role-based approval, supplier/PO matching, and payment-system integration.
- Add automated browser tests and deploy the reviewed build; this prototype has no live deployment.

