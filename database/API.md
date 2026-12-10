# PeerGo — rotas da API (contrato entre o app e o back)

O banco está em `database/schema.sql`, e os dados de exemplo em `database/seed.sql`.
Esta lista diz o que cada rota recebe e devolve. Cada rota corresponde a uma função
do app (`src/services/*.ts`), que a chama pelo `api()` de `src/services/api.ts`.
As rotas marcadas com *(novo)* ainda **não foram implementadas** no back-end.

## Convenções

- **Autenticação:** depois do login, o back devolve um `token` (JWT). O app já guarda
  o token no SecureStore. Todas as rotas, menos as de `/auth`, exigem o cabeçalho
  `Authorization: Bearer <token>`. O back tira o `usuarioId` do token, nunca do corpo
  da requisição.
- **Nomes:** o banco usa `snake_case` (`contratante_id`), e o JSON usa `camelCase`
  (`contratanteId`), igual aos tipos de `src/types/index.ts`.
- **Ids:** no banco são números. A API devolve os ids de bico, conversa e mensagem
  como texto (`"7"`), igual aos tipos do app, e os ids de usuário como número.
- **Erros:** status HTTP + `{ "erro": "mensagem para mostrar ao usuário" }`.
  - `400` dado inválido · `401` sem login · `403` sem permissão · `404` não existe ·
    `409` conflito (ex.: e-mail já cadastrado, bico já tem prestador).
- **Senha:** o back confere com bcrypt (`bcrypt.compare`). Os hashes do seed já estão
  nesse formato, e a senha de todas as contas de exemplo é `1234`.

## Autenticação — `src/services/auth.ts`

| Função no app | Rota | Corpo | Resposta |
|---|---|---|---|
| `cadastrar()` | `POST /auth/cadastro` | `{ nome, curso, email, senha, telefone? }` | `201 { token, usuario }` |
| `login()` | `POST /auth/login` | `{ email, senha }` | `200 { token, usuario }` |
| `obterSessao()` | `GET /auth/eu` | — | `200 usuario` |

- `usuario` = `{ id, nome, email, curso }`. Nunca devolva `senha_hash`.
- O cadastro recusa e-mail fora de `@unochapeco.edu.br` (o banco também barra).
- Login com e-mail ou senha errados devolve `401` com a mesma mensagem nos dois casos,
  para não revelar quais e-mails existem.

## Bicos — `src/services/bicos.ts`

| Função no app | Rota | Quem pode | Resposta |
|---|---|---|---|
| `listarBicos({ categoria })` | `GET /bicos?categoria=pets` | logado | `Bico[]` só abertos e dentro do prazo, mais recentes primeiro |
| `listarMeusBicos()` | `GET /bicos/meus` | logado | `{ publicados, trabalhos }`: bicos que criei (com `interessados`) e bicos em que me candidatei (com `meuInteresse`), todos os status |
| `obterBico(id)` | `GET /bicos/:id` | logado | `Bico` |
| `criarBico(dados)` | `POST /bicos` | logado | `201 Bico` |
| `contarInteressados(id)` | `GET /bicos/:id` → campo `interessados` | logado | número |
| `jaTemInteresse(id)` | `GET /bicos/:id` → campo `meuInteresse` | logado | `'pendente' \| 'aceito' \| 'recusado' \| null` |
| `manifestarInteresse(id)` | `POST /bicos/:id/interesses` | logado, não pode ser o contratante, bico aberto e dentro do prazo | `201` (repetir não dá erro) |
| `obterMeuInteresse(id)` | `GET /bicos/:id` → campo `meuInteresse` | logado | `'pendente' \| 'aceito' \| 'recusado' \| null` |
| `listarInteressados(id)` | `GET /bicos/:id/interessados` | só o contratante | `[{ bicoId, usuarioId, status, criadoEm, perfil }]` |
| `aceitarInteresse(id, usuarioId)` | `POST /bicos/:id/aceitar` `{ usuarioId }` | só o contratante, bico aberto | `200 { conversaId }` |
| `concluirBico(id)` | `POST /bicos/:id/concluir` | só o contratante, bico em andamento | `200 Bico` |
| `avaliarBico(id, nota, comentario?)` | `POST /bicos/:id/avaliacoes` `{ nota, comentario? }` | contratante ou prestador, bico concluído, uma vez cada | `201` |
| `obterMinhaAvaliacao(id)` | `GET /bicos/:id` → campo `minhaAvaliacao` | logado | nota já dada ou `null` |

**Corpo de `POST /bicos`:** `{ titulo, descricao, categoria, valor, bairro, prazo }`,
igual ao tipo `NovoBico`. O `contratanteId` vem do token.

**`GET /bicos/:id`** devolve o bico já com `interessados`, `meuInteresse` e `minhaAvaliacao`.
Assim o app faz uma chamada só na tela de detalhes.

**Aceitar precisa ser uma transação**, para não deixar dados pela metade:

```sql
BEGIN;
-- trava o bico para dois aceites ao mesmo tempo não passarem
SELECT status, contratante_id FROM bicos WHERE id = $1 FOR UPDATE;
-- (no código: confere se o status é 'aberto' e se contratante_id = usuário do token)
UPDATE interesses
   SET status = CASE WHEN usuario_id = $2 THEN 'aceito' ELSE 'recusado' END
 WHERE bico_id = $1;
UPDATE bicos SET status = 'em_andamento', prestador_id = $2 WHERE id = $1;
INSERT INTO conversas (bico_id, contratante_id, prestador_id)
VALUES ($1, $3, $2)
ON CONFLICT (bico_id, prestador_id) DO UPDATE SET bico_id = EXCLUDED.bico_id
RETURNING id;
COMMIT;
```

**Concluir:** `UPDATE bicos SET status = 'concluido', concluido_em = now() WHERE id = $1`.

## Perfis — `src/services/bicos.ts`

| Função no app | Rota | Resposta |
|---|---|---|
| `obterPerfil(id)` | `GET /usuarios/:id` | `PerfilPublico` (view `perfis_publicos`) |
| `listarHistorico(id)` | `GET /usuarios/:id/historico` | `Bico[]` concluídos em que ele foi prestador, com a nota recebida |
| `obterContato(id)` | `GET /usuarios/:id/contato` | `{ email, telefone }` ou `403` (o app mostra no chat) |

**LGPD:** `GET /usuarios/:id/contato` só responde se
`SELECT contato_liberado(:usuarioDoToken, :id)` for verdadeiro, ou seja, se já existir
conversa entre os dois (o interesse foi aceito). Nenhuma outra rota devolve e-mail ou
telefone de outra pessoa.

## Chat — `src/services/chat.ts`

| Função no app | Rota | Resposta |
|---|---|---|
| `listarConversas()` | `GET /conversas` | conversas do usuário, mais recentes primeiro |
| `obterConversa(id)` | `GET /conversas/:id` | `Conversa` com `mensagens` |
| `enviarMensagem(id, texto)` | `POST /conversas/:id/mensagens` `{ texto }` | `201 Mensagem` |

- Só os dois participantes podem ver ou escrever na conversa. Para qualquer outra
  pessoa, responda `404`, não `403`, para não revelar que a conversa existe.
- A conversa nasce dentro de `POST /bicos/:id/aceitar`; não há rota para criar uma.
- `Conversa` = `{ id, bicoId, participantes: [contratanteId, prestadorId], mensagens }`.
  Na lista (`GET /conversas`), `mensagens` traz só a última mensagem (ou fica vazio).
- Mensagem: de 1 a 500 caracteres, sem espaços nas pontas.

## Categorias — `src/constants/categorias.ts`

| Uso | Rota | Resposta |
|---|---|---|
| *(novo)* filtros e formulário | `GET /categorias` | `[{ id, nome, cor }]` ordenado por `ordem` |

Hoje as categorias estão fixas no app. Com essa rota, dá para mudar as categorias
(por exemplo, para as do Figma) só no banco.

## O que o banco já garante sozinho

Mesmo que o back esqueça de validar, estas regras são barradas pelo próprio Postgres
(testado com o seed):

- E-mail fora de `@unochapeco.edu.br` e e-mail repetido (sem diferenciar maiúsculas).
- Interesse no próprio bico, interesse repetido e dois aceitos no mesmo bico.
- Bico aberto com prestador, ou prestador igual ao contratante.
- Valor fora de R$ 0,01 a R$ 5.000, título com menos de 5 letras, descrição com menos
  de 15 letras.
- Bico concluído sem data de conclusão.
- Nota fora de 1 a 5, autoavaliação e avaliar o mesmo bico duas vezes.
- Mensagem vazia ou com mais de 500 caracteres.

O que **fica com o back** (o banco não sabe quem está logado):

- Só o contratante aceita, conclui e vê a lista de interessados.
- Só participantes leem e escrevem na conversa.
- Só quem participou do bico concluído pode avaliar, e o `avaliado_id` é a outra pessoa.
- Contato só com `contato_liberado()`.
