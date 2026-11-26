import type { FastifyRequest } from 'fastify';
import jwt from 'jsonwebtoken';

import { config } from '../config.js';
import { ErroApi } from '../erros.js';

// Avisa o TypeScript que toda requisição logada tem o id de quem fez o pedido
declare module 'fastify' {
  interface FastifyRequest {
    usuarioId: number;
  }
}

const VALIDADE = '7d';
// Fixar o algoritmo impede que alguém mande um token "assinado" de outro jeito
const ALGORITMO = 'HS256';

export function gerarToken(usuarioId: number): string {
  return jwt.sign({}, config.jwtSegredo, {
    subject: String(usuarioId),
    expiresIn: VALIDADE,
    algorithm: ALGORITMO,
  });
}

// Devolve o id do usuário dono do token, ou null se o token for inválido/vencido
export function lerToken(token: string): number | null {
  try {
    const conteudo = jwt.verify(token, config.jwtSegredo, { algorithms: [ALGORITMO] });
    if (typeof conteudo === 'string' || !conteudo.sub) return null;
    const id = Number(conteudo.sub);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

// Use como preHandler nas rotas que exigem login:
//   app.get('/rota', { preHandler: exigirLogin }, async request => { request.usuarioId ... })
export async function exigirLogin(request: FastifyRequest): Promise<void> {
  const cabecalho = request.headers.authorization;
  const token = cabecalho?.startsWith('Bearer ') ? cabecalho.slice('Bearer '.length) : null;
  const usuarioId = token ? lerToken(token) : null;
  if (!usuarioId) {
    throw new ErroApi(401, 'Faça login para continuar.');
  }
  request.usuarioId = usuarioId;
}
