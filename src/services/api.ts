import { router } from 'expo-router';
import { Platform } from 'react-native';

import { obterLocal, obterToken, removerToken, salvarLocal } from './storage';

// Endereço da API. Pode ser trocado criando um arquivo .env na raiz com
// EXPO_PUBLIC_API_URL=http://SEU_IP:3333 (ex.: para testar num celular de verdade).
// No emulador Android, 10.0.2.2 é o "localhost" do computador.
// Na tela de login também dá para trocar o endereço sem gerar o app de novo
// (útil para apresentar em outra rede, onde o IP do computador muda).
const ENDERECO_PADRAO =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://10.0.2.2:3333' : 'http://localhost:3333');
const CHAVE_SERVIDOR = 'api_servidor';
const PORTA_PADRAO = 3333;

let enderecoAtual: string | null = null;

export async function obterEnderecoApi(): Promise<string> {
  if (enderecoAtual === null) {
    enderecoAtual = (await obterLocal<string>(CHAVE_SERVIDOR)) ?? ENDERECO_PADRAO;
  }
  return enderecoAtual;
}

// Aceita "192.168.0.10", "192.168.0.10:3333" ou "http://192.168.0.10:3333"
export function normalizarEndereco(texto: string): string {
  let endereco = texto.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(endereco)) endereco = `http://${endereco}`;
  const semProtocolo = endereco.replace(/^https?:\/\//i, '');
  if (!/:\d+$/.test(semProtocolo)) endereco = `${endereco}:${PORTA_PADRAO}`;
  return endereco;
}

export async function salvarEnderecoApi(texto: string): Promise<string> {
  const endereco = normalizarEndereco(texto);
  await salvarLocal(CHAVE_SERVIDOR, endereco);
  enderecoAtual = endereco;
  return endereco;
}

const TEMPO_LIMITE_MS = 10000;

// Erro com o status HTTP e a mensagem que a API mandou (formato { erro: "..." })
export class ErroApi extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

type Opcoes = {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  // Manda o token de login no cabeçalho (padrão: sim)
  autenticado?: boolean;
  // Se o token venceu (401), leva o usuário para o login (padrão: sim)
  redirecionarSeExpirar?: boolean;
};

export async function api<T>(caminho: string, opcoes: Opcoes = {}): Promise<T> {
  const { metodo = 'GET', corpo, autenticado = true, redirecionarSeExpirar = true } = opcoes;

  const cabecalhos: Record<string, string> = { Accept: 'application/json' };
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
  if (autenticado) {
    const token = await obterToken();
    if (token) cabecalhos.Authorization = `Bearer ${token}`;
  }

  // Sem resposta em 10 segundos, desiste (servidor desligado ou rede ruim)
  const controle = new AbortController();
  const cronometro = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  const enderecoApi = await obterEnderecoApi();
  let resposta: Response;
  try {
    resposta = await fetch(`${enderecoApi}${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controle.signal,
    });
  } catch {
    throw new ErroApi(0, 'Não foi possível falar com o servidor. Verifique sua conexão e tente de novo.');
  } finally {
    clearTimeout(cronometro);
  }

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    // Token vencido ou inválido numa rota que exige login: encerra a sessão
    if (resposta.status === 401 && autenticado) {
      await removerToken();
      if (redirecionarSeExpirar) router.replace('/(auth)/login');
    }
    const mensagem =
      dados && typeof dados.erro === 'string' ? dados.erro : 'Algo deu errado. Tente novamente.';
    throw new ErroApi(resposta.status, mensagem);
  }

  return dados as T;
}
