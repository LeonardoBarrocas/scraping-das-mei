#!/usr/bin/env node

process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE ||= 'addBinding';

const { startServer } = await import('./server.js');

startServer();
