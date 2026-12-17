import React, {createContext, useContext, useMemo} from 'react';
import {useColorScheme} from 'react-native';
import {ColorScheme, DarkColors, LightColors} from './colors';
import {ThemeMode} from '../types';

export interface AppTheme {
  colors: ColorScheme;
  isDark: boolean;
}

const ThemeContext = createContext<AppTheme>({
  colors: LightColors,
  isDark: false,
});

interface ThemeProviderProps {
  mode: ThemeMode;
  dynamicColors?: Partial<ColorScheme> | null;
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  mode,
  dynamicColors,
  children,
}) => {
  const systemScheme = useColorScheme();
  const isDark =
    mode === 'dark' ? true : mode === 'light' ? false : systemScheme === 'dark';

  const value = useMemo<AppTheme>(() => {
    const base = isDark ? DarkColors : LightColors;
    const colors = dynamicColors ? {...base, ...dynamicColors} : base;
    return {colors, isDark};
  }, [isDark, dynamicColors]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export const useTheme = (): AppTheme => useContext(ThemeContext);
