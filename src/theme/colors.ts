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
  primary: '#2A56C6',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D8E2FF',
  onPrimaryContainer: '#001A41',
  secondary: '#575E71',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#D3E3FD',
  onSecondaryContainer: '#041E49',
  tertiary: '#715573',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#FBD7FC',
  onTertiaryContainer: '#29132D',
  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
  background: '#F2F4F9',
  onBackground: '#1A1C1E',
  surface: '#F2F4F9',
  onSurface: '#1A1C1E',
  surfaceVariant: '#E1E3E8',
  onSurfaceVariant: '#44474E',
  outline: '#74777F',
  outlineVariant: '#C4C6D0',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F8F9FC',
  surfaceContainer: '#FFFFFF',
  surfaceContainerHigh: '#E9ECF3',
  surfaceContainerHighest: '#DFE3EC',
  callGreen: '#148836',
  onCallGreen: '#FFFFFF',
  callGreenContainer: '#C4EED0',
  onCallGreenContainer: '#072711',
  callRed: '#E22B2B',
  onCallRed: '#FFFFFF',
  missedRed: '#B3261E',
  incomingPurple: '#68548E',
};

export const DarkColors: ColorScheme = {
  primary: '#A8C7FA',
  onPrimary: '#062E6F',
  primaryContainer: '#283E61',
  onPrimaryContainer: '#D3E3FD',
  secondary: '#BEC6DC',
  onSecondary: '#283141',
  secondaryContainer: '#353D4D',
  onSecondaryContainer: '#D3E3FD',
  tertiary: '#DEBCDF',
  onTertiary: '#402843',
  tertiaryContainer: '#583E5B',
  onTertiaryContainer: '#FBD7FC',
  error: '#F2B8B5',
  onError: '#601410',
  errorContainer: '#8C1D18',
  onErrorContainer: '#F9DEDC',
  background: '#12151C',
  onBackground: '#E3E3E8',
  surface: '#12151C',
  onSurface: '#E3E3E8',
  surfaceVariant: '#44474E',
  onSurfaceVariant: '#C4C6D0',
  outline: '#8E9199',
  outlineVariant: '#44474E',
  surfaceContainerLowest: '#0D0F14',
  surfaceContainerLow: '#191D26',
  surfaceContainer: '#1E222B',
  surfaceContainerHigh: '#252A34',
  surfaceContainerHighest: '#303540',
  callGreen: '#6DD58C',
  onCallGreen: '#003915',
  callGreenContainer: '#0F5223',
  onCallGreenContainer: '#C4EED0',
  callRed: '#E25B53',
  onCallRed: '#1F0807',
  missedRed: '#F2B8B5',
  incomingPurple: '#D3BCFD',
};

export interface AvatarPaletteEntry {
  bg: string;
  fg: string;
}

export const LightAvatarPalette: AvatarPaletteEntry[] = [
  {bg: '#C5221F', fg: '#FFFFFF'}, // vivid crimson
  {bg: '#1967D2', fg: '#FFFFFF'}, // vivid blue
  {bg: '#188038', fg: '#FFFFFF'}, // vivid green
  {bg: '#9334E6', fg: '#FFFFFF'}, // vivid purple
  {bg: '#B06000', fg: '#FFFFFF'}, // warm amber
  {bg: '#C2185B', fg: '#FFFFFF'}, // vivid magenta
];

export const DarkAvatarPalette: AvatarPaletteEntry[] = [
  {bg: '#8C1D18', fg: '#FFFFFF'}, // rich crimson (A, F, K)
  {bg: '#7A4100', fg: '#FFF2DF'}, // warm amber-brown (C, B)
  {bg: '#7D004C', fg: '#FFFFFF'}, // deep magenta (C)
  {bg: '#4E2A84', fg: '#FFFFFF'}, // deep purple
  {bg: '#0D652D', fg: '#FFFFFF'}, // rich forest green
  {bg: '#1A4B8C', fg: '#FFFFFF'}, // rich cobalt blue
];

export function getAvatarColors(seed: string, isDark: boolean): AvatarPaletteEntry {
  const palette = isDark ? DarkAvatarPalette : LightAvatarPalette;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}
