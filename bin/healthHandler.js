import { setCorsHeaders } from './vercelHandler.js';

async function healthHandler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  }

  return res.status(200).json({ success: true });
}

export { healthHandler };
