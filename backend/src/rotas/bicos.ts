// Rotas de bicos e interesses. Correspondem às funções de src/services/bicos.ts do app.
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

import { exigirLogin } from '../auth/token.js';
import { db, transacao } from '../db.js';
import { ErroApi } from '../erros.js';

// Colunas no formato do tipo Bico do app (camelCase, id como texto).
// prazo sai como texto AAAA-MM-DD para o fuso horário não mudar o dia.
export const COLUNAS_BICO = `
  b.id::text                       AS id,
  b.titulo,
  b.descricao,
  b.categoria_id                   AS categoria,
  b.valor::float8                  AS valor,
  b.bairro,
  to_char(b.prazo, 'YYYY-MM-DD')   AS prazo,
  b.contratante_id::int            AS "contratanteId",
  b.status,
  b.criado_em                      AS "criadoEm",
  b.prestador_id::int              AS "prestadorId"`;

type LinhaBico = {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  valor: number;
  bairro: string;
  prazo: string;
  contratanteId: number;
  status: string;
  criadoEm: Date;
  prestadorId: number | null;
  avaliacao?: number | null;
};

// Tira os campos vazios (o app espera "ausente", e não null)
export function paraBico(linha: LinhaBico) {
  const { prestadorId, avaliacao, ...resto } = linha;
  return {
    ...resto,
    ...(prestadorId !== null ? { prestadorId } : {}),
    ...(avaliacao !== null && avaliacao !== undefined ? { avaliacao } : {}),
  };
}

// :id da URL. Ids que não são números positivos viram "não existe"
export const esquemaId = z.object({ id: z.string() }).transform(({ id }, ctx) => {
  const numero = Number(id);
  if (!/^\d{1,15}$/.test(id) || numero <= 0) {
    ctx.addIssue({ code: 'custom', message: 'id inválido' });
    return z.NEVER;
  }
  return numero;
});

export function lerId(params: unknown, mensagem404: string): number {
  const resultado = esquemaId.safeParse(params);
  if (!resultado.success) throw new ErroApi(404, mensagem404);
  return resultado.data;
}

const NAO_EXISTE = 'Este bico não existe mais.';

const esquemaFiltro = z.object({
  categoria: z.string().trim().max(30).optional(),
});

// Data AAAA-MM-DD de hoje, no fuso do Brasil (o app manda a data local)
function hojeNoBrasil(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

// Mesmas regras da tela "Criar bico" do app
const esquemaNovoBico = z.object({
  titulo: z.string().trim().min(5, 'Escreva um título com pelo menos 5 letras.').max(60),
  descricao: z.string().trim().min(15, 'Conte um pouco mais (mínimo 15 caracteres).').max(500),
  categoria: z.string().trim().min(1, 'Escolha uma categoria.').max(30),
  valor: z
    .number()
    .positive('Informe um valor maior que zero.')
    .max(5000, 'O valor máximo é R$ 5.000,00.')
    // centavos no máximo: 10.5 ok, 10.555 não. Com tolerância, porque no computador
    // 19.99 * 100 dá 1998.9999999999998 (ponto flutuante)
    .refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Use no máximo dois dígitos de centavos.'),
  bairro: z.string().trim().min(1, 'Informe o bairro.').max(40),
  prazo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha um prazo.')
    .refine(p => !Number.isNaN(Date.parse(`${p}T00:00:00Z`)), 'Escolha um prazo.')
    .refine(p => p >= hojeNoBrasil(), 'O prazo não pode estar no passado.'),
});

const esquemaAvaliacao = z.object({
  nota: z.number().int('Escolha de 1 a 5 estrelas.').min(1, 'Escolha de 1 a 5 estrelas.').max(5, 'Escolha de 1 a 5 estrelas.'),
  comentario: z.string().trim().max(500, 'O comentário pode ter no máximo 500 caracteres.').optional(),
});

const esquemaAceite = z.object({
  usuarioId: z.number().int().positive(),
});

export async function rotasBicos(app: FastifyInstance) {
  // Todas as rotas daqui exigem login
  app.addHook('preHandler', exigirLogin);

  // GET /bicos?categoria=pets  ->  Bico[] abertos e dentro do prazo, mais recentes primeiro
  app.get('/bicos', async request => {
    const { categoria } = esquemaFiltro.parse(request.query);
    const { rows } = await db.query<LinhaBico>(
      `SELECT ${COLUNAS_BICO}
         FROM bicos b
        WHERE b.status = 'aberto'
          AND b.prazo >= CURRENT_DATE
          AND ($1::text IS NULL OR b.categoria_id = $1)
        ORDER BY b.criado_em DESC`,
      [categoria || null],
    );
    return rows.map(paraBico);
  });

  // GET /bicos/meus  ->  { publicados, trabalhos } de quem está logado (todos os status)
  //   publicados: bicos que eu criei, com o número de interessados
  //   trabalhos:  bicos de outras pessoas em que demonstrei interesse ou que fui aceito para fazer
  app.get('/bicos/meus', async request => {
    const eu = request.usuarioId;
    const [publicados, trabalhos] = await Promise.all([
      db.query<LinhaBico & { interessados: number }>(
        `SELECT ${COLUNAS_BICO},
                (SELECT count(*)::int FROM interesses i WHERE i.bico_id = b.id) AS interessados
           FROM bicos b
          WHERE b.contratante_id = $1
          ORDER BY b.criado_em DESC`,
        [eu],
      ),
      db.query<LinhaBico & { meuInteresse: string | null }>(
        `SELECT ${COLUNAS_BICO}, i.status AS "meuInteresse"
           FROM bicos b
           LEFT JOIN interesses i ON i.bico_id = b.id AND i.usuario_id = $1
          WHERE b.contratante_id <> $1
            AND (b.prestador_id = $1 OR i.usuario_id IS NOT NULL)
          ORDER BY b.criado_em DESC`,
        [eu],
      ),
    ]);
    return {
      publicados: publicados.rows.map(({ interessados, ...b }) => ({ ...paraBico(b), interessados })),
      trabalhos: trabalhos.rows.map(({ meuInteresse, ...b }) => ({ ...paraBico(b), meuInteresse })),
    };
  });

  // GET /bicos/:id  ->  Bico + interessados (número) + meuInteresse + minhaAvaliacao
  app.get('/bicos/:id', async request => {
    const id = lerId(request.params, NAO_EXISTE);
    const { rows } = await db.query<
      LinhaBico & { interessados: number; meuInteresse: string | null; minhaAvaliacao: number | null }
    >(
      `SELECT ${COLUNAS_BICO},
              (SELECT count(*)::int FROM interesses i WHERE i.bico_id = b.id) AS interessados,
              (SELECT i.status FROM interesses i
                WHERE i.bico_id = b.id AND i.usuario_id = $2)                 AS "meuInteresse",
              (SELECT a.nota::int FROM avaliacoes a
                WHERE a.bico_id = b.id AND a.avaliador_id = $2)               AS "minhaAvaliacao"
         FROM bicos b
        WHERE b.id = $1`,
      [id, request.usuarioId],
    );
    if (!rows[0]) throw new ErroApi(404, NAO_EXISTE);
    const { interessados, meuInteresse, minhaAvaliacao, ...bico } = rows[0];
    return { ...paraBico(bico), interessados, meuInteresse, minhaAvaliacao };
  });

  // POST /bicos/:id/concluir  (só o contratante, bico em andamento)  ->  Bico
  app.post('/bicos/:id/concluir', async request => {
    const id = lerId(request.params, NAO_EXISTE);
    const { rows } = await db.query<{ status: string; contratanteId: number }>(
      'SELECT status, contratante_id::int AS "contratanteId" FROM bicos WHERE id = $1',
      [id],
    );
    const bico = rows[0];
    if (!bico) throw new ErroApi(404, NAO_EXISTE);
    if (bico.contratanteId !== request.usuarioId) {
      throw new ErroApi(403, 'Só quem publicou o bico pode marcá-lo como concluído.');
    }
    if (bico.status !== 'em_andamento') {
      throw new ErroApi(409, 'Só dá para concluir um bico que está em andamento.');
    }

    const atualizado = await db.query<LinhaBico>(
      `UPDATE bicos AS b SET status = 'concluido', concluido_em = now()
        WHERE b.id = $1
       RETURNING ${COLUNAS_BICO}`,
      [id],
    );
    return paraBico(atualizado.rows[0]);
  });

  // POST /bicos/:id/avaliacoes  { nota, comentario? }  ->  201
  // Contratante e prestador avaliam um ao outro, uma vez cada, depois de concluído.
  app.post('/bicos/:id/avaliacoes', async (request, reply) => {
    const id = lerId(request.params, NAO_EXISTE);
    const { nota, comentario } = esquemaAvaliacao.parse(request.body);

    const { rows } = await db.query<{ status: string; contratanteId: number; prestadorId: number | null }>(
      `SELECT status, contratante_id::int AS "contratanteId", prestador_id::int AS "prestadorId"
         FROM bicos WHERE id = $1`,
      [id],
    );
    const bico = rows[0];
    if (!bico) throw new ErroApi(404, NAO_EXISTE);

    const eu = request.usuarioId;
    const participa = eu === bico.contratanteId || eu === bico.prestadorId;
    if (!participa || bico.prestadorId === null) {
      throw new ErroApi(403, 'Só quem participou do bico pode avaliar.');
    }
    if (bico.status !== 'concluido') {
      throw new ErroApi(409, 'O bico precisa estar concluído para ser avaliado.');
    }

    // Quem avalia é quem está logado; o avaliado é sempre a outra pessoa
    const avaliado = eu === bico.contratanteId ? bico.prestadorId : bico.contratanteId;
    await db.query(
      `INSERT INTO avaliacoes (bico_id, avaliador_id, avaliado_id, nota, comentario)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, eu, avaliado, nota, comentario || null],
    );
    return reply.status(201).send({ ok: true });
  });

  // POST /bicos  { titulo, descricao, categoria, valor, bairro, prazo }  ->  201 Bico
  app.post('/bicos', async (request, reply) => {
    const dados = esquemaNovoBico.parse(request.body);

    const categoria = await db.query('SELECT 1 FROM categorias WHERE id = $1', [dados.categoria]);
    if (categoria.rowCount === 0) throw new ErroApi(400, 'Escolha uma categoria válida.');

    const { rows } = await db.query<LinhaBico>(
      `INSERT INTO bicos AS b (titulo, descricao, categoria_id, valor, bairro, prazo, contratante_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUNAS_BICO}`,
      [dados.titulo, dados.descricao, dados.categoria, dados.valor, dados.bairro, dados.prazo, request.usuarioId],
    );
    return reply.status(201).send(paraBico(rows[0]));
  });

  // POST /bicos/:id/interesses  ->  201 (repetir não dá erro)
  app.post('/bicos/:id/interesses', async (request, reply) => {
    const id = lerId(request.params, NAO_EXISTE);
    const { rows } = await db.query<{ status: string; contratanteId: number; vencido: boolean }>(
      `SELECT status, contratante_id::int AS "contratanteId", prazo < CURRENT_DATE AS vencido
         FROM bicos WHERE id = $1`,
      [id],
    );
    const bico = rows[0];
    if (!bico) throw new ErroApi(404, NAO_EXISTE);
    if (bico.contratanteId === request.usuarioId) {
      throw new ErroApi(403, 'Você não pode se candidatar ao próprio bico.');
    }
    if (bico.status !== 'aberto') throw new ErroApi(409, 'Este bico não está mais disponível.');
    if (bico.vencido) throw new ErroApi(409, 'O prazo deste bico já passou.');

    await db.query(
      `INSERT INTO interesses (bico_id, usuario_id) VALUES ($1, $2)
       ON CONFLICT (bico_id, usuario_id) DO NOTHING`,
      [id, request.usuarioId],
    );
    return reply.status(201).send({ ok: true });
  });

  // GET /bicos/:id/interessados  (só o contratante)  ->  [{ bicoId, usuarioId, status, criadoEm, perfil }]
  app.get('/bicos/:id/interessados', async request => {
    const id = lerId(request.params, NAO_EXISTE);
    const dono = await db.query<{ contratanteId: number }>(
      'SELECT contratante_id::int AS "contratanteId" FROM bicos WHERE id = $1',
      [id],
    );
    if (!dono.rows[0]) throw new ErroApi(404, NAO_EXISTE);
    if (dono.rows[0].contratanteId !== request.usuarioId) {
      throw new ErroApi(403, 'Só quem publicou o bico vê os interessados.');
    }

    const { rows } = await db.query(
      `SELECT i.bico_id::text      AS "bicoId",
              i.usuario_id::int    AS "usuarioId",
              i.status,
              i.criado_em          AS "criadoEm",
              json_build_object(
                'id', p.id, 'nome', p.nome, 'curso', p.curso, 'nota', p.nota,
                'avaliacoes', p.avaliacoes, 'servicosPrestados', p.servicos_prestados
              )                    AS perfil
         FROM interesses i
         JOIN perfis_publicos p ON p.id = i.usuario_id
        WHERE i.bico_id = $1
        ORDER BY i.criado_em`,
      [id],
    );
    return rows;
  });

  // POST /bicos/:id/aceitar  { usuarioId }  (só o contratante, bico aberto)  ->  { conversaId }
  app.post('/bicos/:id/aceitar', async request => {
    const id = lerId(request.params, NAO_EXISTE);
    const { usuarioId } = esquemaAceite.parse(request.body);

    const conversaId = await transacao(async cliente => {
      // Trava o bico: dois aceites ao mesmo tempo não passam
      const { rows } = await cliente.query<{ status: string; contratanteId: number }>(
        'SELECT status, contratante_id::int AS "contratanteId" FROM bicos WHERE id = $1 FOR UPDATE',
        [id],
      );
      const bico = rows[0];
      if (!bico) throw new ErroApi(404, NAO_EXISTE);
      if (bico.contratanteId !== request.usuarioId) {
        throw new ErroApi(403, 'Só quem publicou o bico pode aceitar interessados.');
      }
      if (bico.status !== 'aberto') throw new ErroApi(409, 'Este bico já tem um prestador definido.');

      const interesse = await cliente.query(
        'SELECT 1 FROM interesses WHERE bico_id = $1 AND usuario_id = $2',
        [id, usuarioId],
      );
      if (interesse.rowCount === 0) {
        throw new ErroApi(400, 'Esta pessoa não demonstrou interesse neste bico.');
      }

      await cliente.query(
        `UPDATE interesses
            SET status = CASE WHEN usuario_id = $2 THEN 'aceito' ELSE 'recusado' END
          WHERE bico_id = $1`,
        [id, usuarioId],
      );
      await cliente.query(
        `UPDATE bicos SET status = 'em_andamento', prestador_id = $2 WHERE id = $1`,
        [id, usuarioId],
      );
      const conversa = await cliente.query<{ id: string }>(
        `INSERT INTO conversas (bico_id, contratante_id, prestador_id)
         VALUES ($1, $3, $2)
         ON CONFLICT (bico_id, prestador_id) DO UPDATE SET bico_id = EXCLUDED.bico_id
         RETURNING id::text AS id`,
        [id, usuarioId, request.usuarioId],
      );
      return conversa.rows[0].id;
    });

    return { conversaId };
  });
}
