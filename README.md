# PeerGo

Aplicativo de "bicos" entre estudantes universitários. Quem precisa de uma ajuda
pontual publica um bico; quem quer uma renda extra nas horas livres se candidata.
O acesso é restrito ao e-mail institucional (`@unochapeco.edu.br`), formando uma
rede de confiança dentro da universidade.

O nome vem de *peer-to-peer* (de par para par): estudantes trocando serviços,
tempo e renda entre si.

> Projeto da disciplina **Desenvolvimento para Dispositivos Móveis**.

## Perfis de usuário

- **Contratante:** tem uma demanda pontual e pouco tempo livre. Publica o bico e
  escolhe quem vai fazer.
- **Prestador:** busca horários flexíveis para ganhar uma renda extra entre as aulas.
- **Administrador:** monitora a plataforma e cuida da segurança da comunidade
  (previsto no banco, ainda sem telas).

## Funcionalidades

| Funcionalidade | App | Back-end |
|---|---|---|
| Cadastro e login com e-mail institucional | ✅ | ✅ |
| Abrir o app já logado | ✅ | ✅ |
| Mural de bicos com filtro por categoria | ✅ | ✅ |
| Publicar bico (com bairro pela localização) | ✅ | ✅ |
| Detalhes do bico e "Tenho Interesse" | ✅ | ✅ |
| Contratante aceita um interessado | ✅ | ✅ |
| Chat entre contratante e prestador | ✅ | ✅ |
| Perfil com estrelas e histórico | ✅ | ✅ |
| Concluir serviço e avaliar com estrelas | ✅ | ✅ |
| Contato liberado depois do aceite (no chat) | ✅ | ✅ |

✅ pronto

**Importante:** o app inteiro usa o back-end, então ele precisa estar ligado (Passo 5).
Veja [Como o app fala com a API](#como-o-app-fala-com-a-api).

### Regra de privacidade (LGPD)

O contato (e-mail e telefone) de um estudante só fica visível para o outro depois que o
contratante aceita o interesse: ele aparece no topo da conversa, no chat. Antes disso,
cada um vê apenas o perfil público (nome, curso, estrelas e histórico). A regra fica no
banco (`contato_liberado()`) e a API (`GET /usuarios/:id/contato`) responde 403 a quem
ainda não tem esse direito.

## Tecnologias

| Parte | Tecnologia |
|---|---|
| App | React Native + [Expo](https://expo.dev) (SDK 57), Expo Router, TypeScript |
| Back-end | Node.js + TypeScript + [Fastify](https://fastify.dev) |
| Banco | PostgreSQL |
| Login | JWT + senha com bcrypt |

## Passo a passo: do zero até o app rodando

Para quem baixa o projeto numa pasta vazia. Os comandos são para o **PowerShell do
Windows**. No macOS/Linux, os equivalentes estão indicados.

### Passo 0 — Instalar os programas (só uma vez por computador)

| Programa | Versão | Onde baixar |
|---|---|---|
| Git | qualquer recente | https://git-scm.com/downloads |
| Node.js | 20.6 ou mais novo (recomendado: LTS) | https://nodejs.org |
| PostgreSQL | 15 ou mais novo | https://www.postgresql.org/download/ |
| Android Studio | recente | https://developer.android.com/studio |
| JDK (Java) | **17** (não use 21 ou mais novo) | `winget install Microsoft.OpenJDK.17` |

- Na instalação do **PostgreSQL**, anote a **senha do usuário `postgres`**. Ela é pedida
  nos passos 3 e 4.
- No **Android Studio**, abra o programa uma vez e deixe ele baixar o Android SDK. Depois,
  em **Device Manager**, crie um emulador (qualquer celular com Android recente).
- O build Android do React Native exige o **JDK 17**. Depois de instalar, aponte a variável
  `JAVA_HOME` para ele (ex.: `C:\Program Files\Microsoft\jdk-17...`) e abra um terminal novo.
  O `java -version` precisa mostrar 17.
- No **Windows**, ative os caminhos longos (o build do Android usa pastas muito fundas).
  Num PowerShell **como administrador**, rode o comando abaixo e reinicie o PC:

  ```powershell
  New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
  ```
- Deixe pelo menos **15 GB livres** no disco: o primeiro build do Android baixa muita coisa.

Para conferir se ficou tudo instalado, abra um PowerShell novo e rode:

```powershell
git --version
node -v
npm -v
java -version
```

### Passo 1 — Baixar o projeto

```powershell
git clone https://github.com/MyNamelsDante/PeerGo.git
cd PeerGo
```

Enquanto o [PR #1](https://github.com/MyNamelsDante/PeerGo/pull/1) não for mesclado, o
código atual está na branch `feat/mural-bicos-chat`. Nesse caso, rode também
`git checkout feat/mural-bicos-chat`. Depois do merge, a `main` já tem tudo.

### Passo 2 — Instalar as dependências

São duas instalações: uma para o app (pasta principal) e outra para o back-end.

```powershell
npm install
cd backend
npm install
cd ..
```

### Passo 3 — Criar o banco de dados

Confira se o serviço do PostgreSQL está ligado: no Windows, abra **Serviços**
(`services.msc`) e procure por `postgresql-x64-17` (o número muda com a versão).
Ele precisa estar como **Em execução**.

Depois, ainda na pasta `PeerGo`, rode os três comandos. Cada um pede a senha do `postgres`:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -c "CREATE DATABASE peergo"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d peergo -f database/schema.sql
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d peergo -f database/seed.sql
```

- Troque o `17` pela sua versão do PostgreSQL, se for outra.
- No macOS/Linux (ou se o `psql` já estiver no PATH), use só `psql` no lugar do caminho.
- O `schema.sql` **apaga e recria** todas as tabelas. Use só em banco de desenvolvimento.

### Passo 4 — Configurar o back-end

Crie o arquivo de configuração a partir do modelo:

```powershell
copy backend\.env.example backend\.env
```

(no macOS/Linux: `cp backend/.env.example backend/.env`)

Gere um segredo para os tokens de login:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Abra o arquivo para editar:

```powershell
notepad backend\.env
```

E troque duas coisas:

1. Em `DATABASE_URL`, substitua `SUA_SENHA_AQUI` pela senha do `postgres`.
2. Em `JWT_SEGREDO`, cole o texto gerado pelo comando acima.

Salve e feche. O `.env` fica só no seu computador: ele não vai para o git.

### Passo 5 — Ligar o back-end

```powershell
cd backend
npm run dev
```

Deixe esse terminal aberto. Para conferir, abra http://localhost:3333/saude no navegador:
precisa aparecer `{"ok":true}`.

Para testar o login, num **segundo terminal**:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3333/auth/login -ContentType "application/json" -Body '{"email":"aluno@unochapeco.edu.br","senha":"1234"}'
```

A resposta deve trazer um `token` e os dados do usuário.

### Passo 6 — Rodar o app no emulador

1. No Android Studio, em **Device Manager**, ligue o emulador e espere ele terminar de abrir.
2. Num terminal novo, na pasta `PeerGo`:

```powershell
npm run android
```

Na primeira vez demora vários minutos: ele compila o app e instala no emulador. Quando
terminar, o PeerGo abre sozinho.

3. Entre com `aluno@unochapeco.edu.br` e senha `1234`.

O `npm run android` só é necessário na primeira vez e quando mudar uma biblioteca nativa ou
uma permissão no `app.json`. Nos outros dias, com o app já instalado no emulador, basta:

```powershell
npx expo start
```

e apertar `a` no terminal para abrir no Android.

### No dia a dia

| O que | Onde | Comando |
|---|---|---|
| Atualizar o código | `PeerGo` | `git pull` |
| Ligar o back-end | `PeerGo\backend` | `npm run dev` |
| Ligar o app | `PeerGo` | `npx expo start` |

Depois de um `git pull`, se o `package.json` mudou, rode `npm install` de novo (na raiz e/ou
em `backend`).

### Deu erro?

| Mensagem | O que fazer |
|---|---|
| `psql` não é reconhecido | Use o caminho completo do Passo 3. |
| `connection refused` ou `ECONNREFUSED` na porta 5432 | O serviço do PostgreSQL está parado. Ligue em `services.msc`. |
| `password authentication failed` | A senha do `postgres` no comando ou no `.env` está errada. |
| `database "peergo" already exists` | O banco já foi criado. Pule o primeiro comando do Passo 3. |
| `Falta a variável ... no arquivo .env` | O `backend\.env` não existe ou está incompleto (Passo 4). |
| `O JWT_SEGREDO do .env é fraco` | Gere um segredo com o comando do Passo 4 e cole no `.env`. |
| `Não consegui conectar no PostgreSQL` | Confira o `DATABASE_URL` do `.env` e se o serviço está ligado. |
| `SDK location not found` no `npm run android` | Abra o Android Studio uma vez para ele instalar o SDK. Se continuar, confira a variável `ANDROID_HOME` e abra um terminal novo. |
| `A restricted method in java.lang.System has been called` | O Java é novo demais. Instale o JDK 17 e aponte o `JAVA_HOME` para ele (Passo 0). |
| `The contents of the immutable workspace ... have been modified` | Caminhos longos desligados no Windows. Ative-os (Passo 0), reinicie e apague a pasta `%USERPROFILE%\.gradle\caches\<versão>\transforms`. |
| `There is not enough space on the disk` ou o build trava | Libere espaço no disco (pelo menos 15 GB). |
| `No Android connected device found` | Ligue o emulador antes do `npm run android`. |
| App abre, mas fica com tela branca ou erro de módulo | Rode `npm run android` de novo (biblioteca nativa nova). |

### Contas de teste

| E-mail | Senha | Observação |
|---|---|---|
| `aluno@unochapeco.edu.br` | `1234` | contratante de "Ajuda para montar móveis", que tem 2 interessados |
| `mariana@unochapeco.edu.br` | `1234` | |
| `lucas@unochapeco.edu.br` | `1234` | |
| `ana@unochapeco.edu.br` | `1234` | |

O login precisa do back-end ligado (Passo 5).

## Como o app fala com a API

Todas as telas falam com o "mundo de fora" através de três arquivos:

| Arquivo | Funções |
|---|---|
| `src/services/auth.ts` | `login`, `cadastrar`, `obterSessao`, `logout` |
| `src/services/bicos.ts` | listar, criar e ver bicos; interesses; perfis e histórico |
| `src/services/chat.ts` | conversas e mensagens |

Cada função chama a rota correspondente em [`database/API.md`](database/API.md) por
meio do `api()`, de `src/services/api.ts`. As telas não sabem que existe uma API.

O `api()` já envia o token de login e, se a API responder 401 (token vencido), apaga a
sessão e leva o usuário para o login.

No emulador Android, o endereço da API é `http://10.0.2.2:3333` (e não `localhost`). Para
usar outro endereço (por exemplo, o IP do PC para testar num celular de verdade), crie um
arquivo `.env` na raiz com `EXPO_PUBLIC_API_URL=http://SEU_IP:3333` e recarregue o app.

## Estrutura do projeto

```
peergo/
├── src/                     app
│   ├── app/                 telas (cada arquivo é uma rota do Expo Router)
│   │   ├── (auth)/          login e cadastro
│   │   ├── (tabs)/          abas: home, criar, chat e perfil
│   │   ├── bico/[id].tsx    detalhes do bico
│   │   └── usuario/[id].tsx perfil público
│   ├── components/
│   │   ├── atoms/           peças básicas: Button, Input, Label, Fundo...
│   │   └── molecules/       peças compostas: BicoCard, ListaInteressados...
│   ├── services/            chamadas à API e recursos do aparelho
│   ├── constants/           categorias
│   ├── theme/               cores, espaçamentos e fontes
│   ├── types/               tipos compartilhados (Bico, Conversa, PerfilPublico...)
│   └── utils/               formatação de moeda e datas
├── backend/                 API em Node + Fastify (tem README próprio)
├── database/
│   ├── schema.sql           tabelas e regras
│   ├── seed.sql             dados de exemplo
│   └── API.md               contrato entre o app e o back-end
├── assets/                  ícones e imagens
├── app.json                 configuração do Expo (nome, permissões, plugins)
└── AGENTS.md                regras do projeto para assistentes de código
```

## Comandos úteis

| Onde | Comando | Para quê |
|---|---|---|
| raiz | `npx expo start` | inicia o app |
| raiz | `npm run android` | gera e instala o build de desenvolvimento |
| raiz | `npx tsc --noEmit` | confere os tipos do app |
| raiz | `npx expo lint` | confere o estilo do código do app |
| raiz | `npx expo install <pacote>` | instala biblioteca compatível com o SDK (use no lugar de `npm install`) |
| `backend/` | `npm run dev` | roda a API |
| `backend/` | `npm run typecheck` | confere os tipos do back-end |

## Próximos passos

1. Chat em tempo real: hoje as mensagens novas só aparecem ao reabrir a conversa.
2. Categorias vindas do banco (`GET /categorias`) e as categorias finais (as do Figma são
   diferentes das atuais).
3. Uma tela "Meus bicos": hoje um bico aceito sai do mural e é aberto pelo chat (toque no
   título do bico no topo da conversa).
4. Aplicar o fundo em degradê nas telas que faltam (detalhes, perfil público e chat).
5. Antes de publicar na loja: trocar o pacote Android `com.anonymous.peergo`.
