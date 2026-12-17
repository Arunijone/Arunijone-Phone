import React, {useEffect, useState} from 'react';
import {StatusBar, useColorScheme} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AppProvider, useApp} from './src/context/AppContext';
import {ColorScheme, ThemeProvider, useTheme} from './src/theme';
import {DialerBridge} from './src/services/NativeBridges';
import {AppNavigator} from './src/navigation/AppNavigator';

const ThemedRoot: React.FC = () => {
  const {settings} = useApp();
  const systemScheme = useColorScheme();
  const isDark =
    settings.theme === 'dark'
      ? true
      : settings.theme === 'light'
      ? false
      : systemScheme === 'dark';

  const [dynamicColors, setDynamicColors] =
    useState<Partial<ColorScheme> | null>(null);

  useEffect(() => {
    if (!settings.dynamicColor) {
      setDynamicColors(null);
      return;
    }
    DialerBridge.getDynamicColors(isDark).then(res => {
      setDynamicColors(res as Partial<ColorScheme> | null);
    });
  }, [settings.dynamicColor, isDark]);

  return (
    <ThemeProvider mode={settings.theme} dynamicColors={dynamicColors}>
      <StatusBarWrapper />
      <AppNavigator />
    </ThemeProvider>
  );
};

const StatusBarWrapper: React.FC = () => {
  const {isDark} = useTheme();
  return (
    <StatusBar
      barStyle={isDark ? 'light-content' : 'dark-content'}
    />
  );
};

export default function App() {
  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <SafeAreaProvider>
        <AppProvider>
          <ThemedRoot />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
