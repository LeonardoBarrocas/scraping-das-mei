import path from 'node:path';

function getDownloadPath(env = process.env, cwd = process.cwd()) {
  return env.VERCEL ? '/tmp/das-mei' : path.join(cwd, 'bin');
}

export { getDownloadPath };
