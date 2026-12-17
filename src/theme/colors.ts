export interface ColorScheme {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  // Harmonized custom call colors
  callGreen: string;
  onCallGreen: string;
  callGreenContainer: string;
  onCallGreenContainer: string;
  callRed: string;
  onCallRed: string;
  missedRed: string;
  incomingPurple: string;
}

export const LightColors: ColorScheme = {
  primary: '#3A5BA9',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D9E2FF',
  onPrimaryContainer: '#001944',
  secondary: '#575E71',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#DBE2F9',
  onSecondaryContainer: '#141B2C',
  tertiary: '#715573',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#FBD7FC',
  onTertiaryContainer: '#29132D',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#410002',
  background: '#F9F9FF',
  onBackground: '#1A1B20',
  surface: '#F9F9FF',
  onSurface: '#1A1B20',
  surfaceVariant: '#E1E2EC',
  onSurfaceVariant: '#44474F',
  outline: '#757780',
  outlineVariant: '#C5C6D0',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F3F3FA',
  surfaceContainer: '#EDEDF4',
  surfaceContainerHigh: '#E8E7EF',
  surfaceContainerHighest: '#E2E2E9',
  callGreen: '#1E8E3E',
  onCallGreen: '#FFFFFF',
  callGreenContainer: '#C4EED0',
  onCallGreenContainer: '#072711',
  callRed: '#D93025',
  onCallRed: '#FFFFFF',
  missedRed: '#B3261E',
  incomingPurple: '#68548E',
};

export const DarkColors: ColorScheme = {
  primary: '#B0C6FF',
  onPrimary: '#002D6E',
  primaryContainer: '#1E438F',
  onPrimaryContainer: '#D9E2FF',
  secondary: '#BFC6DC',
  onSecondary: '#293041',
  secondaryContainer: '#3F4759',
  onSecondaryContainer: '#DBE2F9',
  tertiary: '#DEBCDF',
  onTertiary: '#402843',
  tertiaryContainer: '#583E5B',
  onTertiaryContainer: '#FBD7FC',
  error: '#FFB4AB',
  onError: '#690005',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',
  background: '#111318',
  onBackground: '#E2E2E9',
  surface: '#111318',
  onSurface: '#E2E2E9',
  surfaceVariant: '#44474F',
  onSurfaceVariant: '#C5C6D0',
  outline: '#8F9099',
  outlineVariant: '#44474F',
  surfaceContainerLowest: '#0C0E13',
  surfaceContainerLow: '#1A1B20',
  surfaceContainer: '#1E1F25',
  surfaceContainerHigh: '#282A2F',
  surfaceContainerHighest: '#33353A',
  callGreen: '#6DD58C',
  onCallGreen: '#003915',
  callGreenContainer: '#0F5223',
  onCallGreenContainer: '#C4EED0',
  callRed: '#F2B8B5',
  onCallRed: '#601410',
  missedRed: '#F2B8B5',
  incomingPurple: '#D3BCFD',
};

export interface AvatarPaletteEntry {
  bg: string;
  fg: string;
}

export const LightAvatarPalette: AvatarPaletteEntry[] = [
  {bg: '#D9E2FF', fg: '#001944'}, // soft blue
  {bg: '#FBD7FC', fg: '#29132D'}, // soft pink/lavender
  {bg: '#DBE2F9', fg: '#141B2C'}, // slate blue
  {bg: '#C4EED0', fg: '#072711'}, // mint
  {bg: '#FFE0B2', fg: '#3E2723'}, // warm peach
  {bg: '#E8DEF8', fg: '#1D192B'}, // lilac
];

export const DarkAvatarPalette: AvatarPaletteEntry[] = [
  {bg: '#1E438F', fg: '#D9E2FF'},
  {bg: '#583E5B', fg: '#FBD7FC'},
  {bg: '#3F4759', fg: '#DBE2F9'},
  {bg: '#1E522B', fg: '#C4EED0'},
  {bg: '#663D00', fg: '#FFE0B2'},
  {bg: '#4A4458', fg: '#E8DEF8'},
];

export function getAvatarColors(seed: string, isDark: boolean): AvatarPaletteEntry {
  const palette = isDark ? DarkAvatarPalette : LightAvatarPalette;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}
