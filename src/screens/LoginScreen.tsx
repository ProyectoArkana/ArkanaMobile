import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/useAuthStore';
import { RootStackParamList } from '../navigation/types';
import { errorMessage } from '../api/errors';
import { ArkButton, ArkInput, ArkPanel, ArkText, Divider } from '../components/ui/Ark';
import { ArkLogo, CardFan } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { playMusic, sfx } from '../audio/sound';
import { colors } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Login'>;

export const LoginScreen = () => {
  const navigation = useNavigation<Nav>();
  const login = useAuthStore((state) => state.login);
  useScreenBackground('menu');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    playMusic('menu');
  }, []);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Campos requeridos', 'Ingresa tu correo y contraseña.');
      return;
    }
    try {
      setSubmitting(true);
      await login(email.trim(), password);
      sfx('special', -4);
      // AppNavigator cambia solo a "Main" cuando isAuthenticated pasa a true
    } catch (error: any) {
      Alert.alert('Error', errorMessage(error, 'No se pudo iniciar sesión.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ArkLogo width={300} />
          <CardFan width={280} style={styles.fan} />

          <ArkPanel kind="violet" padding={20} style={styles.panel}>
            <ArkText size={18} color={colors.gold} outline={4} align="center" style={styles.heading}>
              INICIAR SESIÓN
            </ArkText>
            <Divider width={200} style={styles.divider} />
            <ArkInput label="Correo" placeholder="tu@correo.com" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
            <ArkInput label="Contraseña" placeholder="••••••••" secureTextEntry value={password} onChangeText={setPassword} />
            <ArkButton title="ENTRAR AL DUELO" kind="gold" size="lg" onPress={handleLogin} loading={submitting} pulse style={styles.cta} />
            <ArkButton title="CREAR CUENTA" kind="violet" onPress={() => navigation.navigate('Register')} style={styles.secondary} />
          </ArkPanel>

          <ArkText size={11} color={colors.muted} outline={3} align="center" style={styles.footer}>
            V3 · MULTIJUGADOR · CARTAS NFC
          </ArkText>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  fan: { marginTop: -8, marginBottom: 4 },
  panel: { marginTop: 4 },
  heading: { letterSpacing: 2 },
  divider: { marginVertical: 10 },
  cta: { marginTop: 6 },
  secondary: { marginTop: 10 },
  footer: { marginTop: 16, letterSpacing: 1.5 },
});
