import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components/atoms/Button';
import { Fundo } from '../../components/atoms/Fundo';
import { Label } from '../../components/atoms/Label';
import { BicoCard } from '../../components/molecules/BicoCard';
import { listarMeusBicos, type MeusBicos } from '../../services/bicos';
import { cores, espacamentos, raios, tipografia } from '../../theme';
import type { Bico } from '../../types';

type Aba = 'publicados' | 'trabalhos';

type Situacao = { texto: string; cor: string };

const NEUTRO = cores.textoSecundario;

// O que mostrar embaixo de um bico que eu publiquei
function situacaoPublicado(bico: Bico & { interessados: number }): Situacao {
  if (bico.status === 'concluido') return { texto: 'Concluído', cor: cores.sucesso };
  if (bico.status === 'em_andamento') return { texto: 'Em andamento', cor: cores.primaria };
  if (bico.status === 'aberto') {
    if (bico.interessados === 0) return { texto: 'Aberto · ninguém demonstrou interesse ainda', cor: NEUTRO };
    const pessoas = bico.interessados === 1 ? '1 interessado' : `${bico.interessados} interessados`;
    return { texto: `Aberto · ${pessoas}`, cor: cores.primaria };
  }
  return { texto: 'Cancelado', cor: cores.perigo };
}

// O que mostrar embaixo de um bico em que me candidatei
function situacaoTrabalho(bico: MeusBicos['trabalhos'][number]): Situacao {
  if (bico.status === 'concluido') return { texto: 'Concluído', cor: cores.sucesso };
  if (bico.meuInteresse === 'aceito' || bico.status === 'em_andamento') {
    return bico.meuInteresse === 'aceito'
      ? { texto: 'Você foi aceito · em andamento', cor: cores.primaria }
      : { texto: 'Outra pessoa foi escolhida', cor: NEUTRO };
  }
  if (bico.meuInteresse === 'recusado') return { texto: 'Interesse recusado', cor: cores.perigo };
  return { texto: 'Aguardando resposta do contratante', cor: NEUTRO };
}

export default function MeusBicosScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [aba, setAba] = useState<Aba>('publicados');
  const [dados, setDados] = useState<MeusBicos>({ publicados: [], trabalhos: [] });
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      setDados(await listarMeusBicos());
    } catch {
      setErro('Não foi possível carregar seus bicos.');
    }
  }, []);

  // Recarrega sempre que a aba volta a aparecer (ex.: depois de concluir um bico)
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      carregar().finally(() => {
        if (ativo) setCarregando(false);
      });
      return () => {
        ativo = false;
      };
    }, [carregar]),
  );

  async function puxarParaAtualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  function abrirBico(id: string) {
    router.push({ pathname: '/bico/[id]', params: { id } });
  }

  const itens: { bico: Bico; situacao: Situacao }[] =
    aba === 'publicados'
      ? dados.publicados.map(b => ({ bico: b, situacao: situacaoPublicado(b) }))
      : dados.trabalhos.map(b => ({ bico: b, situacao: situacaoTrabalho(b) }));

  return (
    <Fundo style={[styles.container, { paddingTop: insets.top + espacamentos.md }]}>
      <View style={styles.cabecalho}>
        <Label variante="titulo" claro>Meus bicos</Label>
      </View>

      <View style={styles.abas} accessibilityRole="tablist">
        {(
          [
            ['publicados', `Publiquei (${dados.publicados.length})`],
            ['trabalhos', `Vou fazer (${dados.trabalhos.length})`],
          ] as const
        ).map(([chave, titulo]) => {
          const ativa = aba === chave;
          return (
            <Pressable
              key={chave}
              onPress={() => setAba(chave)}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativa }}
              style={[styles.aba, ativa && styles.abaAtiva]}>
              <Text style={[styles.abaTexto, ativa && styles.abaTextoAtiva]}>{titulo}</Text>
            </Pressable>
          );
        })}
      </View>

      {carregando ? (
        <ActivityIndicator color={cores.primaria} style={styles.carregando} />
      ) : erro ? (
        <View style={styles.vazio}>
          <Label variante="legenda" claro>{erro}</Label>
          <Button title="Tentar de novo" variante="secundario" onPress={puxarParaAtualizar} style={styles.botao} />
        </View>
      ) : (
        <FlatList
          data={itens}
          keyExtractor={i => i.bico.id}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <BicoCard bico={item.bico} onPress={() => abrirBico(item.bico.id)} />
              <View style={styles.situacao}>
                <View style={[styles.ponto, { backgroundColor: item.situacao.cor }]} />
                <Text style={styles.situacaoTexto}>{item.situacao.texto}</Text>
              </View>
            </View>
          )}
          contentContainerStyle={styles.lista}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={puxarParaAtualizar}
              colors={[cores.primaria]}
              tintColor={cores.primaria}
            />
          }
          ListEmptyComponent={
            <View style={styles.vazio}>
              <Label variante="subtitulo" claro>
                {aba === 'publicados' ? 'Você ainda não publicou bicos' : 'Nenhum bico por aqui'}
              </Label>
              <Label variante="legenda" claro>
                {aba === 'publicados'
                  ? 'Use a aba Criar para publicar o primeiro.'
                  : 'Toque em "Tenho interesse" num bico do mural.'}
              </Label>
            </View>
          }
        />
      )}
    </Fundo>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  cabecalho: { paddingHorizontal: espacamentos.lg },
  abas: {
    flexDirection: 'row',
    marginHorizontal: espacamentos.lg,
    marginVertical: espacamentos.md,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: raios.md,
    padding: espacamentos.xs,
  },
  aba: { flex: 1, alignItems: 'center', paddingVertical: espacamentos.sm, borderRadius: raios.sm },
  abaAtiva: { backgroundColor: cores.superficie },
  abaTexto: { fontSize: tipografia.legenda, fontWeight: '600', color: '#FFFFFF' },
  abaTextoAtiva: { color: cores.primariaEscura },
  carregando: { marginTop: espacamentos.xl },
  lista: {
    gap: espacamentos.md,
    paddingHorizontal: espacamentos.lg,
    paddingBottom: espacamentos.xl,
    flexGrow: 1,
  },
  item: { gap: espacamentos.xs },
  situacao: { flexDirection: 'row', alignItems: 'center', gap: espacamentos.sm, paddingHorizontal: espacamentos.xs },
  ponto: { width: 8, height: 8, borderRadius: 4 },
  situacaoTexto: { fontSize: tipografia.legenda, fontWeight: '600', color: '#FFFFFF' },
  vazio: { alignItems: 'center', gap: espacamentos.sm, marginTop: espacamentos.xl },
  botao: { marginTop: espacamentos.md },
});
