// Entrada do servidor BLOCKWORLD para hospedagem (Render, VPS, etc.).
// Reexporta o servidor real (server/index.js, ESM) em modo CommonJS.
// - Node 22.13+ suporta require() de módulos ESM (require(esm)).
// - Node 20/22 antigos usam import() dinâmico como fallback.
// Na hospedagem, use como comando de start: `node server.cjs`
// (ou defina "start": "node server.cjs" no painel do Render).
'use strict';

function start(serverModule) {
  const server = serverModule.start();
  if (server && typeof server.on === 'function') {
    for (const signal of ['SIGTERM', 'SIGINT']) {
      process.once(signal, () => {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 4000).unref();
      });
    }
  }
  return server;
}

let mod;
try {
  mod = require('./server/index.js');
} catch (e) {
  if (e && e.code === 'ERR_REQUIRE_ESM') {
    import('./server/index.js').then(m => start(m)).catch(fail);
  } else {
    fail(e);
  }
}
if (mod) {
  try {
    start(mod);
  } catch (e) {
    fail(e);
  }
}

function fail(e) {
  console.error('BLOCKWORLD server failed to start:', e && e.stack || e);
  process.exit(1);
}
