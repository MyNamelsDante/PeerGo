// Rotas de autenticação. Correspondem às funções de src/services/auth.ts do app.
import bcrypt from 'bcryptjs';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

import { exigirLogin, gerarToken } from '../auth/token.js';
import { db } from '../db.js';
import { ErroApi } from '../erros.js';

const DOMINIO_INSTITUCIONAL = '@unochapeco.edu.br';
const CUSTO_BCRYPT = 10;

// Contra quem tenta adivinhar senhas: no máximo 10 pedidos por minuto por IP
const LIMITE_TENTATIVAS = { rateLimit: { max: 10, timeWindow: '1 minute' } };

// Mesmas regras da tela de cadastro do app
const esquemaCadastro = z.object({
  nome: z
    .string()
    .trim()
    .max(60)
    .refine(nome => nome.split(/\s+/).length >= 2, 'Informe nome e sobrenome.'),
  curso: z.string().trim().min(3, 'Informe seu curso.').max(60),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      email => /^[^@\s]+@unochapeco\.edu\.br$/.test(email),
      `Use seu e-mail institucional (${DOMINIO_INSTITUCIONAL}).`,
    ),
  senha: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres.').max(72),
  telefone: z.string().trim().max(20).optional(),
});

const esquemaLogin = z.object({
  email: z.string().trim().toLowerCase(),
  senha: z.string().min(1, 'Informe a senha.'),
});

// Linha da tabela usuarios. O pg devolve bigint como texto, por isso o id pode vir string.
type LinhaUsuario = {
  id: string;
  nome: string;
  email: string;
  curso: string | null;
  senha_hash?: string;
};

// Formato do tipo Usuario do app (sem a senha, nunca!)
function paraUsuario(linha: LinhaUsuario) {
  return {
    id: Number(linha.id),
    nome: linha.nome,
    email: linha.email,
    curso: linha.curso ?? undefined,
  };
}

// Usado quando o e-mail não existe: compara com um hash qualquer para a resposta
// demorar o mesmo tempo e não dar pista de quais e-mails estão cadastrados
const HASH_FALSO = bcrypt.hashSync('senha-que-ninguem-usa', CUSTO_BCRYPT);

export async function rotasAuth(app: FastifyInstance) {
  // POST /auth/cadastro  { nome, curso, email, senha, telefone? }  ->  201 { token, usuario }
  app.post('/auth/cadastro', { config: LIMITE_TENTATIVAS }, async (request, reply) => {
    const dados = esquemaCadastro.parse(request.body);
    const senhaHash = await bcrypt.hash(dados.senha, CUSTO_BCRYPT);

    const { rows } = await db.query<LinhaUsuario>(
      `INSERT INTO usuarios (nome, email, senha_hash, curso, telefone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, nome, email, curso`,
      [dados.nome, dados.email, senhaHash, dados.curso, dados.telefone ?? null],
    );

    const usuario = paraUsuario(rows[0]);
    return reply.status(201).send({ token: gerarToken(usuario.id), usuario });
  });

  // POST /auth/login  { email, senha }  ->  200 { token, usuario }
  app.post('/auth/login', { config: LIMITE_TENTATIVAS }, async request => {
    const { email, senha } = esquemaLogin.parse(request.body);

    const { rows } = await db.query<LinhaUsuario>(
      'SELECT id, nome, email, curso, senha_hash FROM usuarios WHERE lower(email) = $1',
      [email],
    );
    const linha = rows[0];
    const senhaConfere = await bcrypt.compare(senha, linha?.senha_hash ?? HASH_FALSO);

    if (!linha || !senhaConfere) {
      throw new ErroApi(401, 'E-mail ou senha inválidos');
    }

    const usuario = paraUsuario(linha);
    return { token: gerarToken(usuario.id), usuario };
  });

  // GET /auth/eu  (com token)  ->  200 usuario
  app.get('/auth/eu', { preHandler: exigirLogin }, async request => {
    const { rows } = await db.query<LinhaUsuario>(
      'SELECT id, nome, email, curso FROM usuarios WHERE id = $1',
      [request.usuarioId],
    );
    if (!rows[0]) {
      throw new ErroApi(401, 'Sua conta não foi encontrada. Faça login de novo.');
    }
    return paraUsuario(rows[0]);
  });
}
