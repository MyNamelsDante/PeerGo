# PeerGo — API (back-end)

Node.js + TypeScript + [Fastify](https://fastify.dev) + PostgreSQL.
As rotas seguem o contrato de `../database/API.md`.

## Rodar pela primeira vez

1. **Ligue o PostgreSQL** (serviço `postgresql-x64-17` no Windows).

2. **Crie o banco** (só na primeira vez; pede a senha do usuário `postgres`):

   ```bash
   psql -U postgres -c "CREATE DATABASE peergo"
   psql -U postgres -d peergo -f ../database/schema.sql
   psql -U postgres -d peergo -f ../database/seed.sql
   ```

   Se o `psql` não for encontrado, use o caminho completo:
   `"C:\Program Files\PostgreSQL\17\bin\psql.exe"`.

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
  rotas/auth.ts   /auth/cadastro, /auth/login, /auth/eu
```

**Para criar uma rota nova:** crie um arquivo em `src/rotas/`, siga o modelo de
`rotas/auth.ts` e registre-o em `app.ts` com `app.register(...)`.
Para exigir login, use `{ preHandler: exigirLogin }` e pegue o usuário em
`request.usuarioId`.

Todas as respostas de erro saem como `{ "erro": "mensagem" }`, já em português,
prontas para o app mostrar.

## Rotas prontas

| Rota | O que faz |
|---|---|
| `GET /saude` | confere se a API está no ar |
| `POST /auth/cadastro` | cria a conta e devolve `{ token, usuario }` |
| `POST /auth/login` | devolve `{ token, usuario }` |
| `GET /auth/eu` | devolve o usuário do token |

As outras rotas (bicos, interesses, chat e perfis) estão descritas em
`../database/API.md` e ainda precisam ser feitas.
