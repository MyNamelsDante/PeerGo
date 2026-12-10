# PeerGo — API (back-end)

Node.js + TypeScript + [Fastify](https://fastify.dev) + PostgreSQL.
As rotas seguem o contrato de `../database/API.md`.

## Rodar pela primeira vez

1. **Ligue o PostgreSQL** (serviço `postgresql-x64-17` no Windows; o número muda com a versão).

2. **Crie o banco** (só na primeira vez; pede a senha do usuário `postgres`):

   ```bash
   psql -U postgres -c "CREATE DATABASE peergo"
   psql -U postgres -d peergo -f ../database/schema.sql
   psql -U postgres -d peergo -f ../database/seed.sql
   ```

   Se o `psql` não for encontrado, use o caminho completo:
   `"C:\Program Files\PostgreSQL\17\bin\psql.exe"` (troque o `17` pela sua versão).

   O `seed.sql` usa datas relativas ao dia em que roda, então os bicos de exemplo
   nunca nascem vencidos. Para voltar o banco ao estado inicial, rode de novo o
   `schema.sql` e o `seed.sql`.

3. **Configure o `.env`**: copie `.env.example` para `.env` e troque
   `SUA_SENHA_AQUI` pela senha do Postgres e o `JWT_SEGREDO` por um texto aleatório.
   O `.env` não vai para o git.

4. **Instale e rode:**

   ```bash
   npm install
   npm run dev
   ```

   Abra http://localhost:3333/saude. Se aparecer `{"ok":true}`, a API está no ar.

## Comandos

| Comando | Para quê |
|---|---|
| `npm run dev` | roda a API e reinicia sozinha ao salvar um arquivo |
| `npm start` | roda a API sem reiniciar sozinha |
| `npm run typecheck` | confere os tipos do TypeScript |

## Testar as rotas sem o app

No PowerShell do Windows:

```powershell
$r = Invoke-RestMethod -Method Post -Uri http://localhost:3333/auth/login -ContentType "application/json" -Body '{"email":"aluno@unochapeco.edu.br","senha":"1234"}'
$r
```

A resposta traz um `token`. Para rotas que exigem login, envie o cabeçalho
`Authorization: Bearer <token>`:

```powershell
Invoke-RestMethod -Uri http://localhost:3333/auth/eu -Headers @{ Authorization = "Bearer $($r.token)" }
```

No macOS/Linux (ou no Git Bash):

```bash
curl -X POST http://localhost:3333/auth/login -H "Content-Type: application/json" -d '{"email":"aluno@unochapeco.edu.br","senha":"1234"}'
curl http://localhost:3333/auth/eu -H "Authorization: Bearer COLE_O_TOKEN_AQUI"
```

Todas as contas do seed usam a senha `1234`.

## Acessar a API pelo app

- **Emulador Android:** use `http://10.0.2.2:3333`. O `10.0.2.2` é o "localhost" do PC
  visto de dentro do emulador.
- **Celular físico:** use o IP do PC na rede Wi-Fi (ex.: `http://192.168.0.10:3333`), com
  o celular na mesma rede. O Firewall do Windows pode pedir para liberar a porta.

## Organização

```
src/
  servidor.ts     liga a API (confere o banco antes)
  app.ts          registra as rotas e trata os erros
  config.ts       lê o .env
  db.ts           conexão com o Postgres e transacao()
  erros.ts        ErroApi(status, mensagem)
  auth/token.ts   gera e confere o token; exigirLogin
  rotas/
    auth.ts       /auth/cadastro, /auth/login, /auth/eu
    bicos.ts      /bicos e os interesses (/bicos/:id/interesses, /interessados, /aceitar)
    usuarios.ts   /usuarios/:id, /historico e /contato (perfil público e contato após o aceite)
    conversas.ts  /conversas e /conversas/:id/mensagens (chat)
```

**Para criar uma rota nova:** crie um arquivo em `src/rotas/`, siga o modelo de
`rotas/bicos.ts` e registre-o em `app.ts` com `app.register(...)`.
Para exigir login em todas as rotas do arquivo, use
`app.addHook('preHandler', exigirLogin)` e pegue o usuário em `request.usuarioId`.

Todas as respostas de erro saem como `{ "erro": "mensagem" }`, já em português,
prontas para o app mostrar.

## Rotas prontas

| Rota | O que faz |
|---|---|
| `GET /saude` | confere se a API está no ar |
| `POST /auth/cadastro` | cria a conta e devolve `{ token, usuario }` |
| `POST /auth/login` | devolve `{ token, usuario }` |
| `GET /auth/eu` | devolve o usuário do token |
| `GET /bicos?categoria=` | mural: bicos abertos e dentro do prazo, mais recentes primeiro |
| `GET /bicos/meus` | tela "Meus bicos": os que publiquei e os que vou fazer, em todos os status |
| `GET /bicos/:id` | detalhe do bico, com `interessados`, `meuInteresse` e `minhaAvaliacao` |
| `POST /bicos` | publica um bico (o contratante vem do token) |
| `POST /bicos/:id/interesses` | "Tenho interesse" (não vale no próprio bico nem em bico vencido) |
| `GET /bicos/:id/interessados` | lista de interessados (só quem publicou) |
| `POST /bicos/:id/aceitar` | aceita um interessado, recusa os outros e cria a conversa |
| `POST /bicos/:id/concluir` | o contratante marca o bico em andamento como concluído |
| `POST /bicos/:id/avaliacoes` | contratante e prestador avaliam um ao outro (1 a 5), uma vez cada |
| `GET /usuarios/:id` | perfil público (sem e-mail nem telefone) |
| `GET /usuarios/:id/contato` | e-mail e telefone, só depois do aceite (senão 403) |
| `GET /usuarios/:id/historico` | serviços concluídos como prestador, com a nota recebida |
| `GET /conversas` | conversas de quem está logado, com a última mensagem |
| `GET /conversas/:id` | conversa com todas as mensagens (só os participantes) |
| `POST /conversas/:id/mensagens` | envia uma mensagem |

Os detalhes de cada rota estão em `../database/API.md`. Ainda falta a rota de
categorias vindas do banco (`GET /categorias`).
