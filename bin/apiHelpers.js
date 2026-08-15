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
