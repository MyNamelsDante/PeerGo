// Lê as configurações do arquivo .env e avisa logo na largada se faltar algo
function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(`Falta a variável ${nome} no arquivo .env (veja o .env.example).`);
  }
  return valor;
}

// Com um segredo fraco (ou o do exemplo, que está no GitHub), qualquer pessoa
// consegue fabricar um token de login de qualquer usuário. Por isso a API nem sobe.
const SEGREDO_DO_EXEMPLO = 'troque-por-um-texto-longo-e-aleatorio';
const TAMANHO_MINIMO_SEGREDO = 32;

function segredoForte(nome: string): string {
  const valor = obrigatoria(nome);
  if (valor === SEGREDO_DO_EXEMPLO || valor.length < TAMANHO_MINIMO_SEGREDO) {
    throw new Error(
      `O ${nome} do .env é fraco: use pelo menos ${TAMANHO_MINIMO_SEGREDO} caracteres aleatórios.\n` +
        'Gere um com: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
    );
  }
  return valor;
}

export const config = {
  databaseUrl: obrigatoria('DATABASE_URL'),
  jwtSegredo: segredoForte('JWT_SEGREDO'),
  porta: Number(process.env.PORTA ?? 3333),
};
