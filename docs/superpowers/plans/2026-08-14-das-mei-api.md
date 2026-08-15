# DAS MEI API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an Express API that generates DAS MEI headlessly and returns JSON with PDF base64 and barcode.

**Architecture:** Keep the current CLI entrypoint intact. Add testable API helper functions, make barcode extraction awaitable, make `scraping()` return structured results, expose `POST /api/das-mei` through `bin/server.js`, and run it through `bin/api.js`.

**Tech Stack:** Node.js ESM, Express, built-in `node:test`, Puppeteer/ReBrowser, existing PDF barcode stack.

## Global Constraints

- `cnpj` is required.
- `ano` defaults to the current year.
- `mes` defaults to the current month as two digits.
- API runs with `headless: true`.
- API returns JSON containing `success`, `filename`, `barcode`, `contentType`, and `pdfBase64`.
- Existing CLI must keep working.
- Prefer Node 16/18 for this repo; Node 24 can break `canvas@2.11.2`.

---

### Task 1: API Helper Defaults

**Files:**
- Create: `bin/apiHelpers.js`
- Create: `test/apiHelpers.test.js`

**Interfaces:**
- Produces: `normalizeDasRequest(body, now = new Date()) => { cnpj, year, month, headless }`
- Produces: `pdfToBase64(filePath) => string`

- [ ] **Step 1: Write failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { normalizeDasRequest, pdfToBase64 } from '../bin/apiHelpers.js';

test('normalizes defaults to current year and month with headless true', () => {
  const result = normalizeDasRequest(
    { cnpj: '33.553.353/0001-78' },
    new Date('2026-08-14T12:00:00-03:00')
  );

  assert.deepEqual(result, {
    cnpj: '33553353000178',
    year: '2026',
    month: '08',
    headless: true,
  });
});

test('keeps provided year and month as padded strings', () => {
  const result = normalizeDasRequest(
    { cnpj: '33553353000178', ano: 2025, mes: 7 },
    new Date('2026-08-14T12:00:00-03:00')
  );

  assert.equal(result.year, '2025');
  assert.equal(result.month, '07');
});

test('requires cnpj', () => {
  assert.throws(() => normalizeDasRequest({}, new Date('2026-08-14')), /cnpj/i);
});

test('converts a PDF file to base64', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'das-api-'));
  const file = path.join(dir, 'sample.pdf');
  fs.writeFileSync(file, Buffer.from('%PDF-test'));

  assert.equal(pdfToBase64(file), Buffer.from('%PDF-test').toString('base64'));
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test test/apiHelpers.test.js`

Expected: fail because `bin/apiHelpers.js` does not exist.

- [ ] **Step 3: Implement helper module**

```js
import fs from 'fs';

function normalizeDasRequest(body = {}, now = new Date()) {
  const rawCnpj = body.cnpj;
  if (rawCnpj === undefined || rawCnpj === null || String(rawCnpj).trim() === '') {
    throw new Error('cnpj is required');
  }

  const cnpj = String(rawCnpj).replace(/\D/g, '');
  const year = String(body.ano || body.year || now.getFullYear());
  const rawMonth = body.mes || body.month || now.getMonth() + 1;
  const month = String(rawMonth).padStart(2, '0');

  return { cnpj, year, month, headless: true };
}

function pdfToBase64(filePath) {
  return fs.readFileSync(filePath).toString('base64');
}

export { normalizeDasRequest, pdfToBase64 };
```

- [ ] **Step 4: Run tests and verify GREEN**

Run: `node --test test/apiHelpers.test.js`

Expected: pass.

### Task 2: Awaitable Barcode Extraction

**Files:**
- Modify: `bin/readBarcodePDF.js`
- Modify: `bin/scraping.js`

**Interfaces:**
- Produces: `readBarcodePDF(header) => Promise<string>`
- `scraping(answers)` awaits `readBarcodePDF(...)` and includes `barcode` in the returned success object.

- [ ] **Step 1: Convert callback to Promise**

Wrap `PDFBarcodeJs.decodeSinglePage` in a Promise, reject if no code is found, add DAC, send SMS, log, and resolve barcode.

- [ ] **Step 2: Return structured scraper result**

Replace success returns like `[true, finalFileName]` with `{ success: true, filename: finalFileName, filePath: finalFilePath, barcode }`.

Replace failure returns like `[false, message]` with `{ success: false, error: message }`.

- [ ] **Step 3: Preserve CLI compatibility**

Leave `bin/index.js` fire-and-forget behavior working; it can ignore the returned Promise because logging remains in the scraper.

### Task 3: Express Server

**Files:**
- Create: `bin/server.js`
- Create: `bin/api.js`
- Modify: `package.json`

**Interfaces:**
- Consumes: `normalizeDasRequest`, `pdfToBase64`, `scraping`, `validateCNPJ`, `validateYear`, `validateMonth`
- Produces: `POST /api/das-mei`

- [ ] **Step 1: Add Express route**

Create an Express app with JSON middleware and a `POST /api/das-mei` route.

- [ ] **Step 2: Validate request**

Run existing validators. Return HTTP 400 for validation failures.

- [ ] **Step 3: Generate DAS**

Call `scraping(normalized)` and return HTTP 500 if `success` is false.

- [ ] **Step 4: Return JSON payload**

Read PDF with `pdfToBase64(result.filePath)` and return `success`, `cnpj`, `ano`, `mes`, `filename`, `barcode`, `contentType`, and `pdfBase64`.

- [ ] **Step 5: Add scripts**

Add:

```json
"api": "node ./bin/api.js",
"test": "node --test"
```

### Task 4: Dependency And Verification

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`

- [ ] **Step 1: Install Express**

Run with Node 16/compatible runtime:

```powershell
cmd /c npx.cmd --yes --package node@16 npm install express --cache .npm-cache --no-audit --no-fund
```

- [ ] **Step 2: Run tests**

Run:

```powershell
cmd /c npx.cmd --yes --package node@16 node --test
```

- [ ] **Step 3: Smoke start API**

Run:

```powershell
cmd /c npx.cmd --yes --package node@16 node ./bin/api.js
```

Expected: server listens on default port `3000`.

- [ ] **Step 4: Smoke CLI**

Run CLI manually if user provides input, or report that live PGMEI verification requires CNPJ/month/year and external Receita Federal access.
