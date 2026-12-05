import pg from 'pg';

import { config } from './config.js';

// Conjunto de conexões reaproveitadas com o Postgres
export const db = new pg.Pool({ connectionString: config.databaseUrl });

// Se uma conexão parada cair (ex.: o Postgres reiniciou), o pool avisa por este
// evento. Sem ele, o Node encerraria a API inteira. O pool abre outra conexão sozinho.
db.on('error', erro => {
  console.error('Conexão com o PostgreSQL caiu; uma nova será aberta no próximo pedido.', erro.message);
});

// Roda várias consultas numa transação: ou tudo dá certo, ou nada é gravado
export async function transacao<T>(fn: (cliente: pg.PoolClient) => Promise<T>): Promise<T> {
  const cliente = await db.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
}
