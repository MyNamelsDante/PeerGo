import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '../../components/atoms/Button';
import { Fundo } from '../../components/atoms/Fundo';
import { Input } from '../../components/atoms/Input';
import { Label } from '../../components/atoms/Label';
import { obterEnderecoApi, salvarEnderecoApi } from '../../services/api';
import { login } from '../../services/auth';
import { espacamentos } from '../../theme';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Endereço do servidor (o IP do computador muda de uma rede para outra)
  const [servidor, setServidor] = useState('');
  const [editandoServidor, setEditandoServidor] = useState(false);
  const [textoServidor, setTextoServidor] = useState('');

  useEffect(() => {
    obterEnderecoApi().then(setServidor);
  }, []);

  function abrirServidor() {
    setTextoServidor(servidor.replace(/^https?:\/\//i, ''));
    setEditandoServidor(true);
  }

  async function salvarServidor() {
    if (!textoServidor.trim()) return;
    setServidor(await salvarEnderecoApi(textoServidor));
    setEditandoServidor(false);
  }

  async function entrar() {
    setErro(null);
    setCarregando(true);
    try {
      await login(email, senha);
      router.replace('/(tabs)/home');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível entrar');
    } finally {
      setCarregando(false);
    }
  }

  if (editandoServidor) {
    return (
      <TelaServidor
        texto={textoServidor}
        onChangeText={setTextoServidor}
        onSalvar={salvarServidor}
        onCancelar={() => setEditandoServidor(false)}
      />
    );
  }

  return (
    <Fundo style={styles.container}>
      <Label variante="titulo" claro>PeerGo</Label>
      <Label variante="legenda" claro style={styles.subtitulo}>
        Entre com seu e-mail institucional
      </Label>

      <Input
        placeholder="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        erro={!!erro}
      />
      <Input
        placeholder="Senha"
        value={senha}
        onChangeText={setSenha}
        secureTextEntry
        erro={!!erro}
        style={styles.campo}
      />

      {erro && (
        <Label variante="legenda" style={styles.erro}>
          {erro}
        </Label>
      )}

      <Button title="Entrar" onPress={entrar} carregando={carregando} style={styles.botao} />

      <Pressable
        onPress={() => router.push('/(auth)/cadastro')}
        accessibilityRole="link"
        style={styles.link}
        hitSlop={8}>
        <Label variante="legenda" claro>
          Ainda não tem conta? <Label variante="legenda" style={styles.linkDestaque}>Cadastre-se</Label>
        </Label>
      </Pressable>

      <Pressable
        onPress={abrirServidor}
        accessibilityRole="button"
        style={styles.link}
        hitSlop={8}>
        <Label variante="legenda" claro style={styles.servidorTexto}>
          Servidor: {servidor || '...'} (tocar para trocar)
        </Label>
      </Pressable>
    </Fundo>
  );
}

type TelaServidorProps = {
  texto: string;
  onChangeText: (texto: string) => void;
  onSalvar: () => void;
  onCancelar: () => void;
};

// Fica no topo da tela para o teclado não cobrir o campo
function TelaServidor({ texto, onChangeText, onSalvar, onCancelar }: TelaServidorProps) {
  return (
    <Fundo style={[styles.container, styles.containerTopo]}>
      <Label variante="titulo" claro>Servidor</Label>
      <Label variante="legenda" claro style={styles.subtitulo}>
        IP do computador onde o back-end está rodando (mesma rede Wi-Fi)
      </Label>
      <Input
        placeholder="Ex.: 192.168.0.10"
        value={texto}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        keyboardType="url"
        onSubmitEditing={onSalvar}
      />
      <View style={styles.servidorBotoes}>
        <Button title="Cancelar" variante="secundario" onPress={onCancelar} style={styles.servidorBotao} />
        <Button title="Salvar" onPress={onSalvar} style={styles.servidorBotao} />
      </View>
    </Fundo>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: espacamentos.lg,
    backgroundColor: 'transparent',
  },
  subtitulo: { marginBottom: espacamentos.lg },
  campo: { marginTop: espacamentos.md },
  erro: { color: '#FFB4A8', marginTop: espacamentos.sm },
  botao: { marginTop: espacamentos.lg },
  link: { alignSelf: 'center', marginTop: espacamentos.lg, padding: espacamentos.sm },
  linkDestaque: { color: '#7FE3C4', fontWeight: '600' },
  containerTopo: { justifyContent: 'flex-start', paddingTop: 120 },
  servidorTexto: { opacity: 0.7, fontSize: 12 },
  servidorBotoes: { flexDirection: 'row', gap: espacamentos.md, marginTop: espacamentos.lg },
  servidorBotao: { flex: 1 },
});
