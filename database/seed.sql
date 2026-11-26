-- =============================================================================
-- PeerGo — dados de exemplo (os mesmos do app simulado: src/services/mock)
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
      'academico', 80, 'Efapi', '2026-11-20', 2, 1, 'em_andamento', '2026-11-10 14:00Z', NULL),
  (2, 'Cuidar do meu cachorro no fim de semana',
      'Vou viajar para fazer prova e preciso de alguém para alimentar e passear com a Mel (porte médio, muito dócil) sábado e domingo.',
      'pets', 60, 'Centro', '2026-11-15', 4, 1, 'em_andamento', '2026-11-11 09:30Z', NULL),
  (3, 'Aula de reforço de Cálculo I',
      'Duas aulas de 1h30 sobre limites e derivadas antes da prova. Pode ser na biblioteca da universidade.',
      'academico', 50, 'Efapi', '2026-11-18', 4, NULL, 'aberto', '2026-11-11 18:45Z', NULL),
  (4, 'Instalar Windows e programas no notebook',
      'Formatar o notebook, instalar Windows, Office e os programas do curso. Faço backup antes.',
      'tecnologia', 70, 'Passo dos Fortes', '2026-11-22', 2, NULL, 'aberto', '2026-11-09 11:10Z', NULL),
  (5, 'Arte para banner de apresentação',
      'Preciso de um banner A1 para apresentação de projeto de extensão. Já tenho o texto e as fotos.',
      'design', 45, 'Jardim Itália', '2026-11-19', 3, NULL, 'aberto', '2026-11-12 08:00Z', NULL),
  (6, 'Buscar encomenda nos Correios',
      'Retirar um pacote na agência central e deixar no bloco A da universidade.',
      'entregas', 20, 'Centro', '2026-11-14', 3, NULL, 'aberto', '2026-11-12 10:20Z', NULL),
  (7, 'Ajuda para montar móveis',
      'Montar um guarda-roupa e uma escrivaninha no apartamento. Tenho as ferramentas.',
      'outros', 90, 'Presidente Médici', '2026-11-21', 1, NULL, 'aberto', '2026-11-08 16:00Z', NULL),
  (8, 'Revisão de resumo para prova de Cálculo',
      'Revisar um resumo de 10 páginas e sugerir correções de conteúdo.',
      'academico', 40, 'Efapi', '2026-10-20', 3, 1, 'concluido', '2026-10-15 10:00Z', '2026-10-19 18:00Z'),
  (9, 'Montar slides de apresentação',
      'Transformar um texto em 12 slides para um seminário.',
      'academico', 60, 'Centro', '2026-10-28', 2, 1, 'concluido', '2026-10-25 14:00Z', '2026-10-27 20:00Z');

INSERT INTO interesses (bico_id, usuario_id, status, criado_em) VALUES
  (1, 1, 'aceito',   '2026-11-11 15:00Z'),
  (2, 1, 'aceito',   '2026-11-12 08:30Z'),
  (5, 1, 'pendente', '2026-11-12 11:00Z'),
  (7, 3, 'pendente', '2026-11-10 12:00Z'),
  (7, 4, 'pendente', '2026-11-11 09:00Z'),
  (8, 1, 'aceito',   '2026-10-15 12:00Z'),
  (9, 1, 'aceito',   '2026-10-25 15:00Z');

INSERT INTO conversas (id, bico_id, contratante_id, prestador_id, criada_em) VALUES
  (1, 1, 2, 1, '2026-11-11 15:00Z'),
  (2, 2, 4, 1, '2026-11-12 08:30Z');

INSERT INTO mensagens (conversa_id, autor_id, texto, enviada_em) VALUES
  (1, 2, 'Oi! Vi que você se interessou pelo TCC. Quando consegue começar?', '2026-11-11 15:00Z'),
  (1, 1, 'Oi, Mariana! Consigo começar amanhã à tarde.',                    '2026-11-11 15:05Z'),
  (2, 4, 'Oi! A Mel é bem tranquila. Pode buscar ela às 8h?',              '2026-11-12 09:00Z');

INSERT INTO avaliacoes (bico_id, avaliador_id, avaliado_id, nota, comentario) VALUES
  (8, 3, 1, 5, 'Resumo ficou ótimo, entregou antes do prazo.'),
  (9, 2, 1, 4, 'Slides bonitos, só atrasou um pouco.');

-- Como os ids foram informados manualmente, ajusta os contadores para os
-- próximos registros não colidirem
SELECT setval(pg_get_serial_sequence('usuarios',  'id'), (SELECT max(id) FROM usuarios));
SELECT setval(pg_get_serial_sequence('bicos',     'id'), (SELECT max(id) FROM bicos));
SELECT setval(pg_get_serial_sequence('conversas', 'id'), (SELECT max(id) FROM conversas));

COMMIT;
