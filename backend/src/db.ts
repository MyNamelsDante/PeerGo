import pg from 'pg';

import { config } from './config.js';

// Conjunto de conexões reaproveitadas com o Postgres
export const db = new pg.Pool({ connectionString: config.databaseUrl });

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
