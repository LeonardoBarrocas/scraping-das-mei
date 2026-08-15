import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';

test('npm start uses a Node CLI entrypoint without shell-specific env syntax', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

  assert.equal(pkg.scripts.start, 'node ./bin/cli.js');
});

test('bootstrapCli sets rebrowser runtime env before importing the interactive CLI', async () => {
  const originalValue = process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE;
  delete process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE;

  try {
    const { bootstrapCli } = await import('../bin/cli.js');
    let imported = false;

    await bootstrapCli(async () => {
      imported = true;
      assert.equal(process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE, 'addBinding');
      return { main: async () => {} };
    });

    assert.equal(imported, true);
  } finally {
    if (originalValue === undefined) {
      delete process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE;
    } else {
      process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE = originalValue;
    }
  }
});
