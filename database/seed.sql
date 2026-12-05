-- =============================================================================
-- PeerGo — dados de exemplo
-- Datas relativas ao dia em que o seed roda: os bicos abertos nunca nascem vencidos
-- Rode depois do schema.sql. Todas as contas têm a senha 1234.
-- =============================================================================

-- O arquivo está em UTF-8. Sem isto, o psql do Windows lê na codificação do
-- console e grava acentos errados (ex.: "AcadÃªmico").
SET client_encoding = 'UTF8';

-- crypt()/gen_salt() geram hash bcrypt ($2a$), o mesmo formato das bibliotecas
-- bcrypt de Node/Python, então o back consegue conferir essas senhas.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

INSERT INTO categorias (id, nome, cor, ordem) VALUES
  ('academico',  'Acadêmico',  '#E3EDFA', 1),
  ('pets',       'Pets',       '#FDF0E1', 2),
  ('tecnologia', 'Tecnologia', '#E4F5EC', 3),
  ('design',     'Design',     '#F3E8FA', 4),
  ('entregas',   'Entregas',   '#FCE8E8', 5),
  ('outros',     'Outros',     '#ECEFF3', 6);

INSERT INTO usuarios (id, nome, email, senha_hash, curso, telefone) VALUES
  (1, 'Aluno Teste',   'aluno@unochapeco.edu.br',   crypt('1234', gen_salt('bf', 10)), 'Ciência da Computação', '(49) 99999-0001'),
  (2, 'Mariana Souza', 'mariana@unochapeco.edu.br', crypt('1234', gen_salt('bf', 10)), 'Direito',               '(49) 99999-0002'),
  (3, 'Lucas Pereira', 'lucas@unochapeco.edu.br',   crypt('1234', gen_salt('bf', 10)), 'Medicina Veterinária',  '(49) 99999-0003'),
  (4, 'Ana Ribeiro',   'ana@unochapeco.edu.br',     crypt('1234', gen_salt('bf', 10)), 'Design',                '(49) 99999-0004');

INSERT INTO bicos (id, titulo, descricao, categoria_id, valor, bairro, prazo, contratante_id, prestador_id, status, criado_em, concluido_em) VALUES
  (1, 'Formatar TCC nas normas ABNT',
      'Preciso de ajuda para formatar meu TCC (cerca de 60 páginas): sumário automático, citações, referências e margens conforme a ABNT.',
      'academico', 80, 'Efapi', CURRENT_DATE + 6,  2, 1, 'em_andamento', now() - interval '4 days',  NULL),
  (2, 'Cuidar do meu cachorro no fim de semana',
      'Vou viajar para fazer prova e preciso de alguém para alimentar e passear com a Mel (porte médio, muito dócil) sábado e domingo.',
      'pets', 60, 'Centro', CURRENT_DATE + 2,  4, 1, 'em_andamento', now() - interval '3 days',  NULL),
  (3, 'Aula de reforço de Cálculo I',
      'Duas aulas de 1h30 sobre limites e derivadas antes da prova. Pode ser na biblioteca da universidade.',
      'academico', 50, 'Efapi', CURRENT_DATE + 5,  4, NULL, 'aberto', now() - interval '2 days 6 hours', NULL),
  (4, 'Instalar Windows e programas no notebook',
      'Formatar o notebook, instalar Windows, Office e os programas do curso. Faço backup antes.',
      'tecnologia', 70, 'Passo dos Fortes', CURRENT_DATE + 9,  2, NULL, 'aberto', now() - interval '5 days',  NULL),
  (5, 'Arte para banner de apresentação',
      'Preciso de um banner A1 para apresentação de projeto de extensão. Já tenho o texto e as fotos.',
      'design', 45, 'Jardim Itália', CURRENT_DATE + 7,  3, NULL, 'aberto', now() - interval '1 day 4 hours', NULL),
  (6, 'Buscar encomenda nos Correios',
      'Retirar um pacote na agência central e deixar no bloco A da universidade.',
      'entregas', 20, 'Centro', CURRENT_DATE + 3,  3, NULL, 'aberto', now() - interval '1 day 2 hours', NULL),
  (7, 'Ajuda para montar móveis',
      'Montar um guarda-roupa e uma escrivaninha no apartamento. Tenho as ferramentas.',
      'outros', 90, 'Presidente Médici', CURRENT_DATE + 8,  1, NULL, 'aberto', now() - interval '6 days',  NULL),
  (8, 'Revisão de resumo para prova de Cálculo',
      'Revisar um resumo de 10 páginas e sugerir correções de conteúdo.',
      'academico', 40, 'Efapi', CURRENT_DATE - 30, 3, 1, 'concluido', now() - interval '35 days', now() - interval '31 days'),
  (9, 'Montar slides de apresentação',
      'Transformar um texto em 12 slides para um seminário.',
      'academico', 60, 'Centro', CURRENT_DATE - 20, 2, 1, 'concluido', now() - interval '25 days', now() - interval '21 days');

INSERT INTO interesses (bico_id, usuario_id, status, criado_em) VALUES
  (1, 1, 'aceito',   now() - interval '3 days 23 hours'),
  (2, 1, 'aceito',   now() - interval '2 days 22 hours'),
  (5, 1, 'pendente', now() - interval '1 day'),
  (7, 3, 'pendente', now() - interval '5 days'),
  (7, 4, 'pendente', now() - interval '4 days'),
  (8, 1, 'aceito',   now() - interval '34 days'),
  (9, 1, 'aceito',   now() - interval '24 days');

INSERT INTO conversas (id, bico_id, contratante_id, prestador_id, criada_em) VALUES
  (1, 1, 2, 1, now() - interval '3 days 23 hours'),
  (2, 2, 4, 1, now() - interval '2 days 22 hours');

INSERT INTO mensagens (conversa_id, autor_id, texto, enviada_em) VALUES
  (1, 2, 'Oi! Vi que você se interessou pelo TCC. Quando consegue começar?', now() - interval '3 days 23 hours'),
  (1, 1, 'Oi, Mariana! Consigo começar amanhã à tarde.',                    now() - interval '3 days 22 hours 55 minutes'),
  (2, 4, 'Oi! A Mel é bem tranquila. Pode buscar ela às 8h?',              now() - interval '2 days 21 hours');

INSERT INTO avaliacoes (bico_id, avaliador_id, avaliado_id, nota, comentario) VALUES
  (8, 3, 1, 5, 'Resumo ficou ótimo, entregou antes do prazo.'),
  (9, 2, 1, 4, 'Slides bonitos, só atrasou um pouco.');

-- Como os ids foram informados manualmente, ajusta os contadores para os
-- próximos registros não colidirem
SELECT setval(pg_get_serial_sequence('usuarios',  'id'), (SELECT max(id) FROM usuarios));
SELECT setval(pg_get_serial_sequence('bicos',     'id'), (SELECT max(id) FROM bicos));
SELECT setval(pg_get_serial_sequence('conversas', 'id'), (SELECT max(id) FROM conversas));

COMMIT;
