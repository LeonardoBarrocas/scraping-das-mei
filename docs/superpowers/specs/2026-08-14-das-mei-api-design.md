# DAS MEI Express API Design

## Goal

Expose the existing DAS MEI scraper through an Express API without breaking the current CLI. The API will accept the required business data, apply safe defaults, generate the DAS PDF in headless mode, extract the barcode, and return a JSON payload suitable for later Telegram or WhatsApp delivery.

## API Contract

`POST /api/das-mei`

Request body:

```json
{
  "cnpj": "33553353000178",
  "ano": "2026",
  "mes": "08"
}
```

Rules:

- `cnpj` is required and must pass the existing CNPJ/MEI validation.
- `ano` is optional; default to the current year.
- `mes` is optional; default to the current month as two digits.
- The API always runs with `headless: true`, equivalent to CLI mode "Nao" for interactive browser.

Success response:

```json
{
  "success": true,
  "cnpj": "33553353000178",
  "ano": "2026",
  "mes": "08",
  "filename": "DAS-33553353000178-08-2026.pdf",
  "barcode": "858...",
  "contentType": "application/pdf",
  "pdfBase64": "JVBERi0x..."
}
```

Error response:

```json
{
  "success": false,
  "error": "Mensagem objetiva do erro"
}
```

## Internal Changes

Keep `bin/index.js` as the CLI entrypoint.

Update `bin/readBarcodePDF.js` so barcode extraction can be awaited and returned, while keeping SMS behavior optional.

Update `bin/scraping.js` so `scraping(answers)` returns an object on success:

```js
{
  success: true,
  filename,
  filePath,
  barcode
}
```

On failure, return:

```js
{
  success: false,
  error
}
```

Create `bin/server.js` with the Express app, JSON middleware, request normalization, validation, and the `POST /api/das-mei` route. Create `bin/api.js` as the runnable entrypoint that sets `REBROWSER_PATCHES_RUNTIME_FIX_MODE=addBinding` before importing the server.

Add `express` as a dependency and add a package script:

```json
{
  "api": "node ./bin/api.js"
}
```

The Windows run command should still set:

```powershell
$env:REBROWSER_PATCHES_RUNTIME_FIX_MODE='addBinding'
```

## Defaults

Current date is used at request time:

```js
const now = new Date();
const ano = body.ano || String(now.getFullYear());
const mes = body.mes || String(now.getMonth() + 1).padStart(2, '0');
```

## Output Handling

The API reads the generated PDF from disk, converts it to base64, and returns it in JSON. Generated PDFs remain ignored or treated as runtime artifacts.

This format supports later integrations:

- Telegram: convert base64 back to `Buffer` and send as document.
- WhatsApp Cloud API: upload the buffer or expose/store the PDF first, then send by `media_id` or URL depending on provider.
- Other providers: reuse `filename`, `barcode`, `contentType`, and `pdfBase64`.

## Risks

- The scraper depends on live Receita Federal pages and may fail if selectors or anti-automation behavior change.
- Each API request launches browser automation, so concurrent requests should be limited later if this becomes production.
- Node 24 is not a good runtime for this repo because `canvas@2.11.2` may fall back to native compilation. Prefer Node 16/18 for now.
- `readBarcodePDF` currently uses callback style and must become promise-based to avoid returning before barcode extraction finishes.

## Verification

Verify in this order:

1. Unit/smoke test request normalization defaults for current month and year.
2. Run the API locally and call `POST /api/das-mei` with a known CNPJ.
3. Confirm response includes `success`, `filename`, `barcode`, `contentType`, and non-empty `pdfBase64`.
4. Decode `pdfBase64` and confirm the result starts with `%PDF`.
5. Confirm the existing CLI still runs.
