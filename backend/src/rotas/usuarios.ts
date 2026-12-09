// Perfis públicos. Correspondem a obterPerfil() e listarHistorico() de src/services/bicos.ts.
// Nenhuma rota daqui devolve e-mail ou telefone (LGPD).
import type { FastifyInstance } from 'fastify';

import { exigirLogin } from '../auth/token.js';
import { db } from '../db.js';
import { ErroApi } from '../erros.js';
import { COLUNAS_BICO, lerId, paraBico } from './bicos.js';

const NAO_EXISTE = 'Este perfil não existe.';

export async function rotasUsuarios(app: FastifyInstance) {
  app.addHook('preHandler', exigirLogin);

  // GET /usuarios/:id  ->  PerfilPublico
  app.get('/usuarios/:id', async request => {
    const id = lerId(request.params, NAO_EXISTE);
    const { rows } = await db.query(
      `SELECT id::int AS id, nome, curso, nota, avaliacoes, servicos_prestados AS "servicosPrestados"
         FROM perfis_publicos
        WHERE id = $1`,
      [id],
    );
    if (!rows[0]) throw new ErroApi(404, NAO_EXISTE);
    return rows[0];
  });

  // GET /usuarios/:id/contato  ->  { email, telefone }
  // LGPD: só responde se já existe conversa entre os dois (o interesse foi aceito)
  app.get('/usuarios/:id/contato', async request => {
    const id = lerId(request.params, NAO_EXISTE);
    const liberado = await db.query<{ ok: boolean }>('SELECT contato_liberado($1, $2) AS ok', [
      request.usuarioId,
      id,
    ]);
    if (!liberado.rows[0]?.ok) {
      throw new ErroApi(403, 'O contato só é liberado depois que o interesse é aceito.');
    }
    const { rows } = await db.query<{ email: string; telefone: string | null }>(
      'SELECT email, telefone FROM usuarios WHERE id = $1',
      [id],
    );
    if (!rows[0]) throw new ErroApi(404, NAO_EXISTE);
    return { email: rows[0].email, telefone: rows[0].telefone };
  });

  // GET /usuarios/:id/historico  ->  Bico[] concluídos em que ele foi o prestador,
  // com a nota que recebeu do contratante (campo avaliacao)
  app.get('/usuarios/:id/historico', async request => {
    const id = lerId(request.params, NAO_EXISTE);
    const { rows } = await db.query(
      `SELECT ${COLUNAS_BICO},
              (SELECT a.nota::int FROM avaliacoes a
                WHERE a.bico_id = b.id AND a.avaliado_id = b.prestador_id) AS avaliacao
         FROM bicos b
        WHERE b.prestador_id = $1 AND b.status = 'concluido'
        ORDER BY b.prazo DESC`,
      [id],
    );
    return rows.map(paraBico);
  });
}
