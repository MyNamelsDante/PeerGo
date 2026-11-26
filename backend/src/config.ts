// Lê as configurações do arquivo .env e avisa logo na largada se faltar algo
function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(`Falta a variável ${nome} no arquivo .env (veja o .env.example).`);
  }
  return valor;
}

export const config = {
  databaseUrl: obrigatoria('DATABASE_URL'),
  jwtSegredo: obrigatoria('JWT_SEGREDO'),
  porta: Number(process.env.PORTA ?? 3333),
};
