import { api, ErroApi } from './api';
import { obterToken, obterUsuario, removerToken, salvarToken, salvarUsuario } from './storage';

export type Usuario = {
  id: number;
  nome: string;
  email: string;
  curso?: string;
};

export const DOMINIO_INSTITUCIONAL = '@unochapeco.edu.br';

export function emailInstitucional(email: string): boolean {
  const limpo = email.trim().toLowerCase();
  return limpo.endsWith(DOMINIO_INSTITUCIONAL) && limpo.length > DOMINIO_INSTITUCIONAL.length;
}

// Resposta de POST /auth/login e POST /auth/cadastro (database/API.md)
type RespostaAuth = { token: string; usuario: Usuario };

async function iniciarSessao({ token, usuario }: RespostaAuth): Promise<Usuario> {
  await salvarToken(token); // cofre seguro
  await salvarUsuario(usuario); // AsyncStorage
  return usuario;
}

export async function login(email: string, senha: string): Promise<Usuario> {
  // Confere antes no aparelho para não gastar uma tentativa do limite da API
  if (!emailInstitucional(email)) {
    throw new Error(`Use seu e-mail institucional (${DOMINIO_INSTITUCIONAL}).`);
  }

  const resposta = await api<RespostaAuth>('/auth/login', {
    metodo: 'POST',
    corpo: { email: email.trim().toLowerCase(), senha },
    autenticado: false,
  });
  return iniciarSessao(resposta);
}

type DadosCadastro = {
  nome: string;
  curso: string;
  email: string;
  senha: string;
};

export async function cadastrar({ nome, curso, email, senha }: DadosCadastro): Promise<Usuario> {
  const resposta = await api<RespostaAuth>('/auth/cadastro', {
    metodo: 'POST',
    corpo: { nome: nome.trim(), curso: curso.trim(), email: email.trim().toLowerCase(), senha },
    autenticado: false,
  });
  return iniciarSessao(resposta);
}

// Usado na abertura do app: confere com a API se o token salvo ainda vale
export async function sessaoAtiva(): Promise<boolean> {
  if (!(await obterToken())) return false;

  try {
    const usuario = await api<Usuario>('/auth/eu', { redirecionarSeExpirar: false });
    await salvarUsuario(usuario); // atualiza nome/curso, caso tenham mudado
    return true;
  } catch (e) {
    // 401: token vencido ou inválido (a api já apagou o token)
    if (e instanceof ErroApi && e.status === 401) return false;
    // Sem internet ou servidor fora do ar: deixa entrar com os dados salvos
    return true;
  }
}

export async function obterSessao(): Promise<Usuario | null> {
  if (!(await obterToken())) return null;
  return obterUsuario<Usuario>();
}

export async function logout(): Promise<void> {
  await removerToken();
}
