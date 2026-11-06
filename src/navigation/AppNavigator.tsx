import React, { useEffect } from 'react';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuthStore } from '../store/useAuthStore';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { NfcScanScreen } from '../screens/NfcScanScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { GalleryScreen } from '../screens/GalleryScreen';
import { ArenaScreen } from '../screens/ArenaScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MatchmakingScreen } from '../screens/MatchmakingScreen';
import { MatchScreen } from '../screens/MatchScreen';
import { CardSearchScreen } from '../screens/CardSearchScreen';
import { DeckScreen } from '../screens/DeckScreen';
import { UsersListScreen } from '../screens/admin/UsersListScreen';
import { UserDetailScreen } from '../screens/admin/UserDetailScreen';
import { UserFormScreen } from '../screens/admin/UserFormScreen';
import { RootStackParamList, MainTabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// Cabecera común de las pantallas de administración
const adminHeader = {
  headerShown: true,
  headerStyle: { backgroundColor: '#1a1a2e' },
  headerTintColor: '#fff',
};

const tabIcon = (emoji: string) => () => <Text style={styles.tabIcon}>{emoji}</Text>;

// Pestañas inferiores: Inicio | Galería | Buscar | Arena | Perfil
function MainTabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerStyle: { backgroundColor: '#1a1a2e' },
        headerTintColor: '#fff',
        tabBarStyle: { backgroundColor: '#16213e', borderTopColor: '#0f3460' },
        tabBarActiveTintColor: '#e94560',
        tabBarInactiveTintColor: '#8d99ae',
      }}
    >
      <Tab.Screen
        name="Home"
        component={DashboardScreen}
        options={{ title: 'Inicio', tabBarLabel: 'Inicio', tabBarIcon: tabIcon('🏠') }}
      />
      <Tab.Screen
        name="Gallery"
        component={GalleryScreen}
        options={{ title: 'Mi Galería', tabBarLabel: 'Galería', tabBarIcon: tabIcon('🃏') }}
      />
      <Tab.Screen
        name="Search"
        component={CardSearchScreen}
        options={{ title: 'Buscar cartas', tabBarLabel: 'Buscar', tabBarIcon: tabIcon('🔍') }}
      />
      <Tab.Screen
        name="Arena"
        component={ArenaScreen}
        options={{ title: 'Arena', tabBarLabel: 'Arena', tabBarIcon: tabIcon('⚔️') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Mi Perfil', tabBarLabel: 'Perfil', tabBarIcon: tabIcon('👤') }}
      />
    </Tab.Navigator>
  );
}

export const AppNavigator = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN');
  const checkAuth = useAuthStore((state) => state.checkAuth);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : (
          <>
            {/* El Tab Navigator principal */}
            <Stack.Screen name="Main" component={MainTabNavigator} />

            {/* Pantallas superpuestas (no muestran la barra inferior) */}
            <Stack.Screen
              name="NfcScan"
              component={NfcScanScreen}
              options={{
                headerShown: true,
                title: 'Escanear carta',
                headerStyle: { backgroundColor: '#1a1a2e' },
                headerTintColor: '#fff',
              }}
            />

            {/* Búsqueda de oponente */}
            <Stack.Screen
              name="Matchmaking"
              component={MatchmakingScreen}
              options={{
                headerShown: false, // Sin header para que se vea inmersiva
                animation: 'fade', // Transición suave al entrar
              }}
            />

            {/* Tablero de la partida (se abre al encontrar oponente) */}
            <Stack.Screen
              name="MatchScreen"
              component={MatchScreen}
              options={{
                headerShown: false,
                gestureEnabled: false, // Evita salir de la partida con el gesto atrás
              }}
            />

            {/* ARK-020: seleccionar y validar el mazo activo */}
            <Stack.Screen
              name="Deck"
              component={DeckScreen}
              options={{
                headerShown: true,
                title: 'Mi mazo',
                headerStyle: { backgroundColor: '#1a1a2e' },
                headerTintColor: '#fff',
              }}
            />

            {/* ARK-011: administración de usuarios y roles (el backend también exige rol ADMIN) */}
            {isAdmin && (
              <>
                <Stack.Screen
                  name="AdminUsers"
                  component={UsersListScreen}
                  options={{ ...adminHeader, title: 'Usuarios' }}
                />
                <Stack.Screen
                  name="AdminUserDetail"
                  component={UserDetailScreen}
                  options={{ ...adminHeader, title: 'Detalle de usuario' }}
                />
                <Stack.Screen
                  name="AdminUserCreate"
                  component={UserFormScreen}
                  options={{ ...adminHeader, title: 'Crear usuario' }}
                />
              </>
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
  },
  tabIcon: { fontSize: 20 },
});