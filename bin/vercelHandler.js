import { gerarDasMei } from './dasService.js';

const CLIENT_ERROR_PATTERN = /cnpj|required|ano|m[eê]s|v[aá]lido|d[ií]gitos|n[uú]mero/i;

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key');
}

function getApiKey(req) {
  const value = req.headers?.['x-api-key'] ?? req.headers?.['X-Api-Key'];
  return Array.isArray(value) ? value[0] : value;
}

function createDasMeiHandler({
  apiKey = process.env.DAS_MEI_API_KEY,
  generateDasMei = gerarDasMei,
} = {}) {
  return async function dasMeiHandler(req, res) {
    setCorsHeaders(res);

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, error: 'Método não permitido.' });
    }

    if (!apiKey || getApiKey(req) !== apiKey) {
      return res.status(401).json({ success: false, error: 'API key inválida.' });
    }

    try {
      const result = await generateDasMei(req.body ?? {});
      return res.status(200).json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro inesperado.';
      const status = CLIENT_ERROR_PATTERN.test(message) ? 400 : 500;
      return res.status(status).json({ success: false, error: message });
    }
  };
}

export { createDasMeiHandler, getApiKey, setCorsHeaders };
