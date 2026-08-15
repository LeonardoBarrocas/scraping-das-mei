import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNormalizedRequest } from '../bin/dasService.js';

test('validateNormalizedRequest rejects invalid month', async () => {
  await assert.rejects(
    () => validateNormalizedRequest({
      cnpj: '33553353000178',
      year: '2026',
      month: '13',
      headless: true,
    }),
    /mes|mês|mês válido|mês valido/i
  );
});
