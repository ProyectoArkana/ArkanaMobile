import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { DarkTheme, NavigationContainer, Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuthStore } from '../store/useAuthStore';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { NfcScanScreen } from '../screens/NfcScanScreen';
import { GalleryScreen } from '../screens/GalleryScreen';
import { ArenaScreen } from '../screens/ArenaScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MatchmakingScreen } from '../screens/MatchmakingScreen';
import { MatchScreen } from '../screens/MatchScreen';
import { BackgroundProvider } from '../components/ui/CosmicBackground';
import { GameTabBar } from '../components/ui/GameTabBar';
import { ArkLogo, PulseRings } from '../components/ui/Decor';
import { colors } from '../theme';
import { RootStackParamList, MainTabParamList } from './types';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// Fondo transparente en toda la navegación: el fondo cósmico vive detrás, montado una sola vez
const theme: Theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', primary: colors.gold, text: colors.text, border: 'transparent' },
};

const renderTabBar = (props: BottomTabBarProps) => <GameTabBar {...props} />;

// Pestañas: Colección (izq) | Arena (centro) | Perfil (der)
function MainTabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="Arena"
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}
    >
      <Tab.Screen name="Gallery" component={GalleryScreen} />
      <Tab.Screen name="Arena" component={ArenaScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export const AppNavigator = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const checkAuth = useAuthStore((state) => state.checkAuth);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <BackgroundProvider>
      {isLoading ? (
        <View style={styles.loading}>
          <ArkLogo width={280} />
          <View style={styles.rings}>
            <PulseRings size={140} />
          </View>
        </View>
      ) : (
        <NavigationContainer theme={theme}>
          <Stack.Navigator
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}
          >
            {!isAuthenticated ? (
              <>
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="Register" component={RegisterScreen} options={{ animation: 'slide_from_right' }} />
              </>
            ) : (
              <>
                <Stack.Screen name="Main" component={MainTabNavigator} />
                <Stack.Screen name="NfcScan" component={NfcScanScreen} options={{ animation: 'slide_from_bottom' }} />
                <Stack.Screen name="Matchmaking" component={MatchmakingScreen} />
                <Stack.Screen name="MatchScreen" component={MatchScreen} options={{ gestureEnabled: false }} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      )}
    </BackgroundProvider>
  );
};

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  rings: { marginTop: 24 },
});
