import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDasMeiHandler } from '../bin/vercelHandler.js';
import { healthHandler } from '../bin/healthHandler.js';
import { getDownloadPath } from '../bin/runtimePaths.js';

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    sendStatus(code) {
      this.statusCode = code;
      return this;
    },
    end() {
      return this;
    },
  };
}

test('rejects DAS requests without the API key', async () => {
  let called = false;
  const handler = createDasMeiHandler({
    apiKey: 'secret',
    generateDasMei: async () => {
      called = true;
      return { success: true };
    },
  });
  const response = makeResponse();

  await handler({ method: 'POST', headers: {}, body: { cnpj: '123' } }, response);

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { success: false, error: 'API key inválida.' });
  assert.equal(called, false);
});

test('accepts a valid API key and returns the DAS result', async () => {
  const requestBody = { cnpj: '12345678000195', ano: '2026', mes: '08' };
  let receivedBody;
  const handler = createDasMeiHandler({
    apiKey: 'secret',
    generateDasMei: async (body) => {
      receivedBody = body;
      return { success: true, barcode: '123' };
    },
  });
  const response = makeResponse();

  await handler({
    method: 'POST',
    headers: { 'x-api-key': 'secret' },
    body: requestBody,
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(receivedBody, requestBody);
  assert.deepEqual(response.body, { success: true, barcode: '123' });
});

test('handles CORS preflight and rejects unsupported methods', async () => {
  const handler = createDasMeiHandler({ apiKey: 'secret', generateDasMei: async () => ({}) });
  const optionsResponse = makeResponse();
  const getResponse = makeResponse();

  await handler({ method: 'OPTIONS', headers: {} }, optionsResponse);
  await handler({ method: 'GET', headers: {} }, getResponse);

  assert.equal(optionsResponse.statusCode, 204);
  assert.equal(optionsResponse.headers['Access-Control-Allow-Headers'], 'Content-Type, x-api-key');
  assert.equal(getResponse.statusCode, 405);
  assert.deepEqual(getResponse.body, { success: false, error: 'Método não permitido.' });
});

test('returns health status without invoking the scraper', async () => {
  const response = makeResponse();

  await healthHandler({ method: 'GET' }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { success: true });
});

test('uses a writable temporary directory on Vercel', () => {
  assert.equal(getDownloadPath({ VERCEL: '1' }, '/project'), '/tmp/das-mei');
  assert.equal(getDownloadPath({}, '/project'), '/project/bin');
});

test('uses the bundled Chromium executable and serverless flags on Vercel', async () => {
  const { getBrowserLaunchOptions } = await import('../bin/scraping.js');
  const options = await getBrowserLaunchOptions({
    env: { VERCEL: '1' },
    chromiumProvider: {
      args: ['--chromium-serverless'],
      executablePath: async () => '/tmp/chromium',
    },
  });

  assert.equal(options.executablePath, '/tmp/chromium');
  assert.equal(options.headless, 'shell');
  assert.ok(options.args.includes('--chromium-serverless'));
  assert.ok(options.args.includes('--no-sandbox'));
});

test('uses the configured local Chrome executable outside Vercel', async () => {
  const { getBrowserLaunchOptions } = await import('../bin/scraping.js');
  const options = await getBrowserLaunchOptions({
    env: {},
    systemChromePath: '/usr/bin/google-chrome',
    headless: true,
  });

  assert.equal(options.executablePath, '/usr/bin/google-chrome');
  assert.equal(options.headless, 'new');
  assert.ok(options.args.includes('--disable-blink-features=AutomationControlled'));
});

test('declares dynamic puppeteer-extra plugins as direct production dependencies', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

  assert.equal(packageJson.dependencies['puppeteer-extra-plugin-user-data-dir'], '^2.4.1');
  assert.equal(packageJson.dependencies['puppeteer-extra-plugin-user-preferences'], '^2.4.1');
});

test('registers user-data-dir statically for serverless bundlers', async () => {
  const source = await readFile(new URL('../bin/scraping.js', import.meta.url), 'utf8');

  assert.match(source, /import UserDataDirPlugin from 'puppeteer-extra-plugin-user-data-dir'/);
  assert.match(source, /puppeteer\.use\(UserDataDirPlugin\(\)\)/);
});

test('uses a bounded DOM-content navigation on Vercel', async () => {
  const { getPageNavigationOptions } = await import('../bin/scraping.js');

  assert.deepEqual(getPageNavigationOptions({ env: { VERCEL: '1' } }), {
    waitUntil: 'domcontentloaded',
    timeout: 15_000,
  });
  assert.deepEqual(getPageNavigationOptions({ env: {} }), {
    waitUntil: 'networkidle2',
    timeout: 40_000,
  });
});

test('skips debug screenshots on Vercel', async () => {
  const { shouldCaptureDebugScreenshot } = await import('../bin/scraping.js');

  assert.equal(shouldCaptureDebugScreenshot({ env: { VERCEL: '1' } }), false);
  assert.equal(shouldCaptureDebugScreenshot({ env: {} }), true);
});

test('bounds browser cleanup when close hangs', async () => {
  const { closeBrowserSafely } = await import('../bin/scraping.js');
  const startedAt = Date.now();

  await closeBrowserSafely({ close: () => new Promise(() => {}) }, { timeout: 10 });

  assert.ok(Date.now() - startedAt < 250);
});
