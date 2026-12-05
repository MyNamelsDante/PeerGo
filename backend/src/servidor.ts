import { criarApp } from './app.js';
import { config } from './config.js';
import { db } from './db.js';

const app = criarApp();

// Confere o banco antes de abrir a porta, com uma mensagem clara se falhar
try {
  await db.query('SELECT 1');
} catch (erro) {
  console.error(
    '\nNão consegui conectar no PostgreSQL.\n' +
      'Confira se o serviço do Postgres está ligado e se o DATABASE_URL do arquivo .env está certo.\n',
  );
  console.error(erro);
  process.exit(1);
}

// host 0.0.0.0 para o emulador Android (10.0.2.2) e o celular na mesma rede conseguirem acessar
await app.listen({ port: config.porta, host: '0.0.0.0' });

// Fecha tudo com calma ao apertar Ctrl+C
for (const sinal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sinal, async () => {
    await app.close();
    await db.end();
    process.exit(0);
  });
}
