import test from 'node:test';
import assert from 'node:assert/strict';
import * as serverModule from '../bin/server.js';

const { createApp } = serverModule;

async function withServer(app, callback) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('API defaults to port 3001 to avoid frontend dev server conflicts', () => {
  assert.equal(typeof serverModule.getServerPort, 'function');
  assert.equal(serverModule.getServerPort({}), 3001);
  assert.equal(serverModule.getServerPort({ PORT: '4010' }), 4010);
});

test('API responds to browser preflight for DAS route', async () => {
  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/das-mei`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:3000',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    assert.match(response.headers.get('access-control-allow-methods'), /POST/);
    assert.match(response.headers.get('access-control-allow-headers'), /Content-Type/i);
  });
});
