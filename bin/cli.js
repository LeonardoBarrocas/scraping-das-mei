#!/usr/bin/env node
import path from 'path';
import { fileURLToPath } from 'url';

async function bootstrapCli(importCli = () => import('./index.js')) {
  process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE ||= 'addBinding';
  const { main } = await importCli();
  await main();
}

const currentFile = fileURLToPath(import.meta.url);
const invokedFile = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (invokedFile === currentFile) {
  await bootstrapCli();
}

export { bootstrapCli };
