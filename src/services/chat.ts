// Serviço de conversas. As telas só conversam com estas funções, que chamam as
// rotas de database/API.md. A conversa é criada pela API quando o contratante
// aceita um interessado (aceitarInteresse, em bicos.ts).
import type { Conversa, Mensagem } from '../types';
import { api, ErroApi } from './api';

const TAMANHO_MAXIMO_MENSAGEM = 500;

export function outroParticipante(conversa: Conversa, usuarioId: number): number {
  return conversa.participantes.find(p => p !== usuarioId) ?? usuarioId;
}

// Conversas de quem está logado, com as mais recentes primeiro.
// Cada uma vem só com a última mensagem (para a prévia da lista).
// O usuário vem do token; o parâmetro fica para as telas não precisarem mudar.
export async function listarConversas(_usuarioId?: number): Promise<Conversa[]> {
  return api<Conversa[]>('/conversas');
}

// Conversa com todas as mensagens. null se não existe ou não é sua.
export async function obterConversa(id: string): Promise<Conversa | null> {
  try {
    return await api<Conversa>(`/conversas/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) return null;
    throw e;
  }
}

export async function enviarMensagem(conversaId: string, _autorId: number, texto: string): Promise<Mensagem> {
  // Confere antes no aparelho para dar a resposta na hora
  const limpo = texto.trim();
  if (!limpo) throw new Error('Escreva uma mensagem.');
  if (limpo.length > TAMANHO_MAXIMO_MENSAGEM) {
    throw new Error(`A mensagem pode ter no máximo ${TAMANHO_MAXIMO_MENSAGEM} caracteres.`);
  }

  return api<Mensagem>(`/conversas/${encodeURIComponent(conversaId)}/mensagens`, {
    metodo: 'POST',
    corpo: { texto: limpo },
  });
}
