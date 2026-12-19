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
  primary: '#38558F',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D9E2F9',
  onPrimaryContainer: '#1C2A4A',
  secondary: '#575E71',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#D9E2F9',
  onSecondaryContainer: '#1C2A4A',
  tertiary: '#6E5676',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#F4DCF9',
  onTertiaryContainer: '#29132D',
  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
  background: '#ECEBF2',
  onBackground: '#30313A',
  surface: '#ECEBF2',
  onSurface: '#30313A',
  surfaceVariant: '#E8E7EF',
  onSurfaceVariant: '#5A5C66',
  outline: '#8B8D98',
  outlineVariant: '#D6D5E0',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F5F4FB',
  surfaceContainer: '#FFFFFF',
  surfaceContainerHigh: '#E8E7EF',
  surfaceContainerHighest: '#DFDEE8',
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
  onPrimary: '#0D254D',
  primaryContainer: '#384060',
  onPrimaryContainer: '#E2E6F0',
  secondary: '#BEC6DC',
  onSecondary: '#283141',
  secondaryContainer: '#384060',
  onSecondaryContainer: '#E2E6F0',
  tertiary: '#D5C0DE',
  onTertiary: '#3B2943',
  tertiaryContainer: '#4E3B57',
  onTertiaryContainer: '#F4DCF9',
  error: '#F2B8B5',
  onError: '#601410',
  errorContainer: '#8C1D18',
  onErrorContainer: '#F9DEDC',
  background: '#191F28',
  onBackground: '#E2E6F0',
  surface: '#191F28',
  onSurface: '#E2E6F0',
  surfaceVariant: '#2D3644',
  onSurfaceVariant: '#A8B0BE',
  outline: '#6F7785',
  outlineVariant: '#333C4A',
  surfaceContainerLowest: '#151A22',
  surfaceContainerLow: '#1A212F',
  surfaceContainer: '#222A33',
  surfaceContainerHigh: '#262F3B',
  surfaceContainerHighest: '#2F3947',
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
