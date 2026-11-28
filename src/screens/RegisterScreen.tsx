import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '../api/errors';
import { useAuthStore } from '../store/useAuthStore';
import { RootStackParamList } from '../navigation/types';
import { ArkButton, ArkInput, ArkPanel, ArkText, Divider } from '../components/ui/Ark';
import { ArkLogo, TopBar } from '../components/ui/Decor';
import { useScreenBackground } from '../components/ui/CosmicBackground';
import { sfx } from '../audio/sound';
import { colors } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Register'>;

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const RegisterScreen = () => {
  const navigation = useNavigation<Nav>();
  const register = useAuthStore((state) => state.register);
  useScreenBackground('menu');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = (): string | null => {
    if (!USERNAME_REGEX.test(username.trim())) return 'El usuario debe tener de 3 a 30 caracteres (letras, números o guion bajo).';
    if (!EMAIL_REGEX.test(email.trim())) return 'Ingresa un correo válido.';
    if (password.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
    if (password !== confirmPassword) return 'Las contraseñas no coinciden.';
    return null;
  };

  const handleRegister = async () => {
    const validationError = validate();
    if (validationError) {
      Alert.alert('Revisa tus datos', validationError);
      return;
    }
    try {
      setSubmitting(true);
      // El backend devuelve el token al registrar: queda con la sesión iniciada
      await register(username.trim(), email.trim(), password);
      sfx('victory', -6); // como register.gd
    } catch (error: any) {
      Alert.alert('Error', errorMessage(error, 'No se pudo crear la cuenta.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.flex}>
      <TopBar title="NUEVO INVOCADOR" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ArkLogo width={220} />
          <ArkPanel kind="gold" padding={20}>
            <ArkText size={13} color={colors.muted} align="center">
              Crea tu cuenta para guardar tu colección y tus victorias.
            </ArkText>
            <Divider width={200} style={styles.divider} />
            <ArkInput label="Usuario" placeholder="invocador_123" autoCapitalize="none" value={username} onChangeText={setUsername} />
            <ArkInput label="Correo" placeholder="tu@correo.com" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
            <ArkInput label="Contraseña" placeholder="mínimo 6 caracteres" secureTextEntry value={password} onChangeText={setPassword} />
            <ArkInput label="Confirmar contraseña" placeholder="repítela" secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} />
            <ArkButton title="CREAR CUENTA" kind="gold" size="lg" onPress={handleRegister} loading={submitting} pulse style={styles.cta} />
            <ArkButton title="YA TENGO CUENTA" kind="violet" size="sm" onPress={() => navigation.navigate('Login')} style={styles.secondary} />
          </ArkPanel>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 18, paddingTop: 0 },
  divider: { marginVertical: 12 },
  cta: { marginTop: 6 },
  secondary: { marginTop: 10, alignSelf: 'center', width: '70%' },
});
