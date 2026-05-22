export const Colors = {
  primary: '#004ac6',
  primaryContainer: '#2563eb',
  onPrimary: '#ffffff',
  primaryFixed: '#dbe1ff',
  primaryFixedDim: '#b4c5ff',
  onPrimaryFixed: '#00174b',
  onPrimaryFixedVariant: '#003ea8',
  inversePrimary: '#b4c5ff',
  onPrimaryContainer: '#eeefff',

  secondary: '#006c4a',
  secondaryContainer: '#82f5c1',
  onSecondary: '#ffffff',
  onSecondaryContainer: '#00714e',

  tertiary: '#6a1edb',
  tertiaryContainer: '#8343f4',
  onTertiary: '#ffffff',
  onTertiaryContainer: '#f7edff',

  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onError: '#ffffff',
  onErrorContainer: '#93000a',
  accentError: '#ba1a1a',
  accentWarning: '#D97706',
  accentSuccess: '#10B981',
  success: '#10B981',
  warning: '#D97706',

  background: '#faf8ff',
  surface: '#faf8ff',
  surfaceBright: '#faf8ff',
  surfaceDim: '#d9d9e5',
  surfaceCard: '#ffffff',
  surfaceBackground: '#F8FAFC',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#f3f3fe',
  surfaceContainer: '#ededf9',
  surfaceContainerHigh: '#e7e7f3',
  surfaceContainerHighest: '#e1e2ed',

  onSurface: '#191b23',
  onSurfaceVariant: '#434655',
  inverseSurface: '#2e3039',
  inverseOnSurface: '#f0f0fb',

  outline: '#737686',
  outlineVariant: '#c3c6d7',
  borderSubtle: '#E2E8F0',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  surfaceTint: '#0053db',

  // Radius tokens
  radiusSm: 4,
  radius: 8,
  radiusMd: 12,
  radiusLg: 16,
  radiusXl: 24,
  radiusFull: 9999,

  // Spacing
  spacingBase: 4,
  spacingMarginEdge: 16,
  spacingGutter: 12,
  spacingStackSm: 8,
  spacingStackMd: 16,
  spacingStackLg: 24,
  touchTargetMin: 44,
};

export type ColorKeys = keyof typeof Colors;
