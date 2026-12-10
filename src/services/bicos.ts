// Serviço de bicos, interesses e perfis. As telas só conversam com estas funções,
// que chamam as rotas descritas em database/API.md.
import type { Bico, CategoriaId, NovoBico, PerfilPublico } from '../types';
import { api, ErroApi } from './api';

type FiltroBicos = {
  categoria?: CategoriaId | null;
};

// GET /bicos/:id devolve o bico com estes campos a mais
type DetalheBico = Bico & {
  interessados: number;
  meuInteresse: StatusInteresse | null;
  minhaAvaliacao: number | null; // nota que quem está logado já deu neste bico
};

// 404 vira "não existe" (null); os outros erros seguem para a tela mostrar
async function ouNulo<T>(promessa: Promise<T>): Promise<T | null> {
  try {
    return await promessa;
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) return null;
    throw e;
  }
}

// Lista os bicos abertos, do mais recente para o mais antigo
export async function listarBicos({ categoria }: FiltroBicos = {}): Promise<Bico[]> {
  const filtro = categoria ? `?categoria=${encodeURIComponent(categoria)}` : '';
  return api<Bico[]>(`/bicos${filtro}`);
}

export type MeusBicos = {
  publicados: (Bico & { interessados: number })[]; // bicos que eu criei
  trabalhos: (Bico & { meuInteresse: StatusInteresse | null })[]; // bicos em que me candidatei
};

// Bicos de quem está logado, em todos os status (tela "Meus bicos")
export async function listarMeusBicos(): Promise<MeusBicos> {
  return api<MeusBicos>('/bicos/meus');
}

// Serviços concluídos por um prestador, do mais recente para o mais antigo
export async function listarHistorico(prestadorId: number): Promise<Bico[]> {
  return api<Bico[]>(`/usuarios/${prestadorId}/historico`);
}

async function obterDetalhe(id: string): Promise<DetalheBico | null> {
  return ouNulo(api<DetalheBico>(`/bicos/${encodeURIComponent(id)}`));
}

export async function obterBico(id: string): Promise<Bico | null> {
  return obterDetalhe(id);
}

// O contratante é quem está logado: a API tira o id do token
export async function criarBico(dados: NovoBico, _contratanteId?: number): Promise<Bico> {
  return api<Bico>('/bicos', { metodo: 'POST', corpo: dados });
}

// ---- Interesses ("Tenho Interesse") ----

export type StatusInteresse = 'pendente' | 'aceito' | 'recusado';

export type Interesse = {
  bicoId: string;
  usuarioId: number;
  criadoEm: string;
  status?: StatusInteresse;
};

// Situação do interesse de quem está logado neste bico (null = não se candidatou).
// O usuário vem do token.
export async function obterMeuInteresse(bicoId: string): Promise<StatusInteresse | null> {
  const detalhe = await obterDetalhe(bicoId);
  return detalhe?.meuInteresse ?? null;
}

export async function jaTemInteresse(bicoId: string, _usuarioId?: number): Promise<boolean> {
  return (await obterMeuInteresse(bicoId)) !== null;
}

export async function manifestarInteresse(bicoId: string, _usuarioId?: number): Promise<void> {
  await api(`/bicos/${encodeURIComponent(bicoId)}/interesses`, { metodo: 'POST' });
}

// Quem demonstrou interesse num bico, do primeiro para o último (só o contratante vê)
export async function listarInteressados(bicoId: string): Promise<Interesse[]> {
  return api<Interesse[]>(`/bicos/${encodeURIComponent(bicoId)}/interessados`);
}

// O contratante aceita um interessado: o bico vai para "em andamento",
// os outros interessados são recusados e a conversa é criada.
// Devolve o id da conversa (para abrir o chat).
export async function aceitarInteresse(
  bicoId: string,
  usuarioId: number,
  _contratanteId?: number,
): Promise<{ id: string }> {
  const { conversaId } = await api<{ conversaId: string }>(
    `/bicos/${encodeURIComponent(bicoId)}/aceitar`,
    { metodo: 'POST', corpo: { usuarioId } },
  );
  return { id: conversaId };
}

export async function contarInteressados(bicoId: string): Promise<number> {
  const detalhe = await obterDetalhe(bicoId);
  return detalhe?.interessados ?? 0;
}

// ---- Concluir e avaliar ----

// O contratante marca o bico em andamento como concluído
export async function concluirBico(bicoId: string): Promise<Bico> {
  return api<Bico>(`/bicos/${encodeURIComponent(bicoId)}/concluir`, { metodo: 'POST' });
}

// Contratante e prestador avaliam um ao outro (1 a 5 estrelas), uma vez cada
export async function avaliarBico(bicoId: string, nota: number, comentario?: string): Promise<void> {
  await api(`/bicos/${encodeURIComponent(bicoId)}/avaliacoes`, {
    metodo: 'POST',
    corpo: { nota, ...(comentario?.trim() ? { comentario: comentario.trim() } : {}) },
  });
}

// Nota que quem está logado já deu neste bico (null = ainda não avaliou)
export async function obterMinhaAvaliacao(bicoId: string): Promise<number | null> {
  const detalhe = await obterDetalhe(bicoId);
  return detalhe?.minhaAvaliacao ?? null;
}

// ---- Perfis ----

export async function obterPerfil(id: number): Promise<PerfilPublico | null> {
  return ouNulo(api<PerfilPublico>(`/usuarios/${id}`));
}

export type Contato = { email: string; telefone: string | null };

// LGPD: o contato só vem depois que o interesse foi aceito. Antes disso, null.
export async function obterContato(usuarioId: number): Promise<Contato | null> {
  try {
    return await api<Contato>(`/usuarios/${usuarioId}/contato`);
  } catch (e) {
    if (e instanceof ErroApi && (e.status === 403 || e.status === 404)) return null;
    throw e;
  }
}
