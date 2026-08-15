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
