#!/usr/bin/env node
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { gerarDasMei } from './dasService.js';

function getServerPort(env = process.env) {
  return Number(env.PORT || 3001);
}

function createApp() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    next();
  });

  app.options('/api/das-mei', (_req, res) => {
    res.sendStatus(204);
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ success: true });
  });

  app.post('/api/das-mei', async (req, res) => {
    try {
      const result = await gerarDasMei(req.body);
      res.json(result);
    } catch (err) {
      const message = err.message || 'Erro inesperado.';
      const status = /cnpj|required|ano|m[eê]s|v[aá]lido|d[ií]gitos|n[uú]mero/i.test(message) ? 400 : 500;
      res.status(status).json({ success: false, error: message });
    }
  });

  return app;
}

function startServer() {
  const port = getServerPort();
  const app = createApp();
  app.listen(port, () => {
    console.log(`DAS MEI API listening on port ${port}`);
  });
}

const currentFile = fileURLToPath(import.meta.url);
const invokedFile = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (invokedFile === currentFile) {
  startServer();
}

export { createApp, getServerPort, startServer };
