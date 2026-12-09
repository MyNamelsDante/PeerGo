import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { z, ZodError } from 'zod';

import { ErroApi } from './erros.js';
import { rotasAuth } from './rotas/auth.js';
import { rotasBicos } from './rotas/bicos.js';
import { rotasConversas } from './rotas/conversas.js';
import { rotasUsuarios } from './rotas/usuarios.js';

// Mensagens de validação do zod em português
z.config(z.locales.pt());

// Mensagens amigáveis para as regras que o próprio banco barra (database/schema.sql)
const MENSAGENS_DO_BANCO: Record<string, string> = {
  usuarios_email_unico: 'Já existe uma conta com este e-mail.',
  email_institucional: 'Use seu e-mail institucional (@unochapeco.edu.br).',
  avaliacoes_pkey: 'Você já avaliou este bico.',
};

export function criarApp() {
  const app = Fastify({ logger: { level: process.env.LOG ?? 'info' } });

  app.decorateRequest('usuarioId', 0);

  // Para conferir se a API está no ar
  app.get('/saude', async () => ({ ok: true }));

  // Limite de tentativas: desligado por padrão, ligado só nas rotas que pedem
  // (ex.: login), com { config: { rateLimit: ... } }
  app.register(rateLimit, { global: false });

  app.register(rotasAuth);
  app.register(rotasBicos);
  app.register(rotasUsuarios);
  app.register(rotasConversas);

  // Toda resposta de erro sai no formato { erro: "mensagem" }
  app.setErrorHandler((erro, request, reply) => {
    if (erro instanceof ErroApi) {
      return reply.status(erro.status).send({ erro: erro.message });
    }

    if (erro instanceof ZodError) {
      return reply.status(400).send({ erro: erro.issues[0]?.message ?? 'Dados inválidos.' });
    }

    // Erros do Postgres: 23505 = registro repetido, 23514 = regra (CHECK) violada
    const detalhe = erro as { code?: string; constraint?: string; statusCode?: number };
    if (detalhe.code === '23505' || detalhe.code === '23514') {
      const mensagem =
        (detalhe.constraint && MENSAGENS_DO_BANCO[detalhe.constraint]) ||
        (detalhe.code === '23505' ? 'Esse registro já existe.' : 'Dados inválidos.');
      return reply.status(detalhe.code === '23505' ? 409 : 400).send({ erro: mensagem });
    }

    if (detalhe.statusCode === 429) {
      return reply.status(429).send({ erro: 'Muitas tentativas. Espere um minuto e tente de novo.' });
    }

    // Erros do próprio Fastify (ex.: JSON mal formatado)
    if (detalhe.statusCode && detalhe.statusCode < 500) {
      return reply.status(detalhe.statusCode).send({ erro: 'Requisição inválida.' });
    }

    request.log.error(erro);
    return reply.status(500).send({ erro: 'Erro interno. Tente novamente.' });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({ erro: 'Rota não encontrada.' });
  });

  return app;
}
