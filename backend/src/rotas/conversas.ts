// Rotas do chat. Correspondem às funções de src/services/chat.ts do app.
// Só os dois participantes enxergam a conversa: para qualquer outra pessoa ela
// "não existe" (404, e não 403), para não revelar que existe.
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

import { exigirLogin } from '../auth/token.js';
import { db } from '../db.js';
import { ErroApi } from '../erros.js';
import { lerId } from './bicos.js';

const NAO_ENCONTRADA = 'Conversa não encontrada.';

const esquemaMensagem = z.object({
  texto: z
    .string()
    .trim()
    .min(1, 'Escreva uma mensagem.')
    .max(500, 'A mensagem pode ter no máximo 500 caracteres.'),
});

// Colunas no formato do tipo Mensagem do app
const COLUNAS_MENSAGEM = `
  m.id::text         AS id,
  m.autor_id::int    AS "autorId",
  m.texto,
  m.enviada_em       AS "enviadaEm"`;

type LinhaConversa = {
  id: string;
  bicoId: string;
  contratanteId: number;
  prestadorId: number;
};

// Formato do tipo Conversa do app: participantes = [contratante, prestador]
function paraConversa(linha: LinhaConversa, mensagens: unknown[]) {
  return {
    id: linha.id,
    bicoId: linha.bicoId,
    participantes: [linha.contratanteId, linha.prestadorId],
    mensagens,
  };
}

// Busca a conversa só se quem pede participa dela
async function conversaDoUsuario(id: number, usuarioId: number): Promise<LinhaConversa> {
  const { rows } = await db.query<LinhaConversa>(
    `SELECT id::text AS id, bico_id::text AS "bicoId",
            contratante_id::int AS "contratanteId", prestador_id::int AS "prestadorId"
       FROM conversas
      WHERE id = $1 AND $2 IN (contratante_id, prestador_id)`,
    [id, usuarioId],
  );
  if (!rows[0]) throw new ErroApi(404, NAO_ENCONTRADA);
  return rows[0];
}

export async function rotasConversas(app: FastifyInstance) {
  app.addHook('preHandler', exigirLogin);

  // GET /conversas  ->  Conversa[] do usuário, mais recentes primeiro.
  // Cada uma vem só com a última mensagem (o suficiente para a lista).
  app.get('/conversas', async request => {
    const { rows } = await db.query<LinhaConversa & { ultima: unknown }>(
      `SELECT c.id::text AS id, c.bico_id::text AS "bicoId",
              c.contratante_id::int AS "contratanteId", c.prestador_id::int AS "prestadorId",
              ultima.mensagem AS ultima
         FROM conversas c
         LEFT JOIN LATERAL (
           SELECT json_build_object(
                    'id', m.id::text, 'autorId', m.autor_id::int,
                    'texto', m.texto, 'enviadaEm', m.enviada_em
                  ) AS mensagem,
                  m.enviada_em
             FROM mensagens m
            WHERE m.conversa_id = c.id
            ORDER BY m.enviada_em DESC, m.id DESC
            LIMIT 1
         ) ultima ON true
        WHERE $1 IN (c.contratante_id, c.prestador_id)
        ORDER BY coalesce(ultima.enviada_em, c.criada_em) DESC`,
      [request.usuarioId],
    );
    return rows.map(({ ultima, ...conversa }) => paraConversa(conversa, ultima ? [ultima] : []));
  });

  // GET /conversas/:id  ->  Conversa com todas as mensagens, da mais antiga para a mais nova
  app.get('/conversas/:id', async request => {
    const id = lerId(request.params, NAO_ENCONTRADA);
    const conversa = await conversaDoUsuario(id, request.usuarioId);
    const { rows } = await db.query(
      `SELECT ${COLUNAS_MENSAGEM}
         FROM mensagens m
        WHERE m.conversa_id = $1
        ORDER BY m.enviada_em, m.id`,
      [id],
    );
    return paraConversa(conversa, rows);
  });

  // POST /conversas/:id/mensagens  { texto }  ->  201 Mensagem
  app.post('/conversas/:id/mensagens', async (request, reply) => {
    const id = lerId(request.params, NAO_ENCONTRADA);
    const { texto } = esquemaMensagem.parse(request.body);
    await conversaDoUsuario(id, request.usuarioId);

    const { rows } = await db.query(
      `INSERT INTO mensagens AS m (conversa_id, autor_id, texto)
       VALUES ($1, $2, $3)
       RETURNING ${COLUNAS_MENSAGEM}`,
      [id, request.usuarioId, texto],
    );
    return reply.status(201).send(rows[0]);
  });
}
