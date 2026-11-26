// Erro com status HTTP e mensagem que pode ser mostrada ao usuário no app
export class ErroApi extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}
