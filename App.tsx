import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppNavigator } from './src/navigation/AppNavigator';
import { preloadAudio } from './src/audio/sound';
import { useSettings } from './src/audio/settings';

function App(): React.JSX.Element {
  useEffect(() => {
    useSettings.getState().load();
    preloadAudio(); // sin retraso en el primer clic
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <AppNavigator />
    </SafeAreaProvider>
  );
}

export default App;
