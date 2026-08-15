import test from 'node:test';
import assert from 'node:assert/strict';

test('readBarcodePDF module imports without loading native canvas', async () => {
  const module = await import('../bin/readBarcodePDF.js');

  assert.equal(typeof module.readBarcodePDF, 'function');
});

test('extractBarcodeFromText returns a 48 digit DAS line from PDF text', async () => {
  const { extractBarcodeFromText } = await import('../bin/readBarcodePDF.js');
  const text = 'Documento de Arrecadacao\nLinha digitavel: 123456789012 345678901234 567890123456 789012345678';

  assert.equal(extractBarcodeFromText(text), '123456789012345678901234567890123456789012345678');
});
