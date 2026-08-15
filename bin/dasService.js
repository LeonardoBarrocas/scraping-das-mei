import { normalizeDasRequest, pdfToBase64 } from './apiHelpers.js';
import { validateCNPJ } from './validateCNPJ.js';
import { validateYear, validateMonth } from './validateDate.js';

async function validateNormalizedRequest(normalized) {
  const yearValid = validateYear(normalized.year);
  if (!yearValid[0]) {
    throw new Error(yearValid[1]);
  }

  const monthValid = validateMonth(normalized.month);
  if (!monthValid[0]) {
    throw new Error(monthValid[1]);
  }

  const cnpjValid = await validateCNPJ(normalized.cnpj);
  if (!cnpjValid[0]) {
    throw new Error(cnpjValid[1]);
  }
}

async function gerarDasMei(body) {
  const normalized = normalizeDasRequest(body);
  await validateNormalizedRequest(normalized);

  const { scraping } = await import('./scraping.js');
  const result = await scraping(normalized);
  if (!result.success) {
    throw new Error(result.error);
  }

  return {
    success: true,
    cnpj: normalized.cnpj,
    ano: normalized.year,
    mes: normalized.month,
    filename: result.filename,
    barcode: result.barcode,
    contentType: 'application/pdf',
    pdfBase64: pdfToBase64(result.filePath),
  };
}

export { gerarDasMei, validateNormalizedRequest };
