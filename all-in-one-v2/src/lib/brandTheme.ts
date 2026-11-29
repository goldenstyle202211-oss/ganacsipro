import { DEFAULT_BRAND_THEME } from '@/src/data/seed';
import { BrandSurfaceStyle, BrandThemeConfig } from '@/src/types/store';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface ReadableContrast {
  hex: '#FFFFFF' | '#0F172A';
  hsl: '0 0% 100%' | '222 47% 11%';
  isLightText: boolean;
  ratio: number;
}

export interface BrandThemePreset {
  id: string;
  name: string;
  subtitle: string;
  theme: BrandThemeConfig;
}

export const BRAND_THEME_PRESETS: BrandThemePreset[] = [
  {
    id: 'ganacsipro-orange',
    name: 'GanacsiPro Orange',
    subtitle: 'Original platform default',
    theme: { ...DEFAULT_BRAND_THEME },
  },
  {
    id: 'executive-emerald',
    name: 'Executive Emerald',
    subtitle: 'Clean retail & pharmacy green',
    theme: {
      primaryColor: '#059669',
      secondaryColor: '#0284C7',
      surfaceAccent: '#ECFDF5',
      surfaceStyle: 'default',
    },
  },
  {
    id: 'royal-cobalt',
    name: 'Royal Cobalt',
    subtitle: 'Enterprise navy & cobalt blue',
    theme: {
      primaryColor: '#2563EB',
      secondaryColor: '#0D9488',
      surfaceAccent: '#EFF6FF',
      surfaceStyle: 'navy',
    },
  },
  {
    id: 'sunburst-gold',
    name: 'Sunburst Gold',
    subtitle: 'Warm gold with high-contrast dark labels',
    theme: {
      primaryColor: '#EAB308',
      secondaryColor: '#EA580C',
      surfaceAccent: '#FEFCE8',
      surfaceStyle: 'default',
    },
  },
  {
    id: 'crimson-commerce',
    name: 'Crimson Commerce',
    subtitle: 'Bold wholesale & distribution red',
    theme: {
      primaryColor: '#E11D48',
      secondaryColor: '#4F46E5',
      surfaceAccent: '#FFF1F2',
      surfaceStyle: 'glass',
    },
  },
  {
    id: 'obsidian-slate',
    name: 'Obsidian Slate',
    subtitle: 'Minimal dark chrome & teal accent',
    theme: {
      primaryColor: '#1E293B',
      secondaryColor: '#0EA5E9',
      surfaceAccent: '#F1F5F9',
      surfaceStyle: 'dark',
    },
  },
];

export const BRAND_SURFACE_OPTIONS: {
  id: BrandSurfaceStyle;
  label: string;
  description: string;
}[] = [
  { id: 'default', label: 'Clean Surface', description: 'Crisp card sidebar tinted with surface accent' },
  { id: 'navy', label: 'Executive Navy', description: 'Deep slate-navy sidebar with glowing active states' },
  { id: 'glass', label: 'Glassmorphism', description: 'Translucent frosted sidebar & blurred header' },
  { id: 'dark', label: 'Midnight Chrome', description: 'Rich charcoal sidebar with sharp contrast' },
];

export function isValidHex(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export function normalizeHex(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  let cleaned = value.trim().toUpperCase();
  if (!cleaned.startsWith('#')) cleaned = `#${cleaned}`;
  if (/^#[0-9A-F]{3}$/.test(cleaned)) {
    const [, r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^#[0-9A-F]{6}$/.test(cleaned)) {
    return cleaned;
  }
  return fallback;
}

export function resolveBrandTheme(input?: Partial<BrandThemeConfig> | null): BrandThemeConfig {
  const surfaceStyle: BrandSurfaceStyle =
    input?.surfaceStyle === 'navy' ||
    input?.surfaceStyle === 'glass' ||
    input?.surfaceStyle === 'dark' ||
    input?.surfaceStyle === 'default'
      ? input.surfaceStyle
      : DEFAULT_BRAND_THEME.surfaceStyle;
  return {
    primaryColor: normalizeHex(input?.primaryColor, DEFAULT_BRAND_THEME.primaryColor),
    secondaryColor: normalizeHex(input?.secondaryColor, DEFAULT_BRAND_THEME.secondaryColor),
    surfaceAccent: normalizeHex(input?.surfaceAccent, DEFAULT_BRAND_THEME.surfaceAccent),
    surfaceStyle,
  };
}

export function hexToRgb(hex: string): RgbColor {
  const clean = normalizeHex(hex, '#FF5A00').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex({
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  });
}

export function lightenHex(hex: string, amount = 0.14): string {
  return mixHex(hex, '#FFFFFF', amount);
}

export function darkenHex(hex: string, amount = 0.16): string {
  return mixHex(hex, '#0F172A', amount);
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const { r: r255, g: g255, b: b255 } = hexToRgb(hex);
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hexToHslTriplet(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  return `${h} ${s}% ${l}%`;
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const srgb = c / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks white (#FFFFFF) or deep slate (#0F172A) text automatically for maximum WCAG contrast.
 * Slightly favors crisp white down to ~3.1:1 (so classic GanacsiPro Orange #FF5A00 keeps white text)
 * while switching bright yellows, limes, mints, and cyans automatically to dark slate text.
 */
export function getReadableForeground(bgHex: string): ReadableContrast {
  const whiteRatio = getContrastRatio(bgHex, '#FFFFFF');
  const darkRatio = getContrastRatio(bgHex, '#0F172A');

  const preferWhite = whiteRatio >= 3.1 && whiteRatio >= darkRatio * 0.48;
  if (preferWhite || whiteRatio >= darkRatio) {
    return {
      hex: '#FFFFFF',
      hsl: '0 0% 100%',
      isLightText: true,
      ratio: +whiteRatio.toFixed(2),
    };
  }
  return {
    hex: '#0F172A',
    hsl: '222 47% 11%',
    isLightText: false,
    ratio: +darkRatio.toFixed(2),
  };
}

export function hexAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function computeBrandCssVars(
  themeInput: Partial<BrandThemeConfig> | null | undefined,
  options?: { darkMode?: boolean }
): Record<string, string> {
  const darkMode = Boolean(options?.darkMode);
  const theme = resolveBrandTheme(themeInput);

  const primary = theme.primaryColor;
  const secondary = theme.secondaryColor;
  const surfaceAccent = theme.surfaceAccent;

  const primaryFg = getReadableForeground(primary);
  const secondaryFg = getReadableForeground(secondary);

  const primaryLight = lightenHex(primary, 0.16);
  const primaryHover = darkenHex(primary, 0.1);
  const primaryDeep = darkenHex(primary, 0.34);
  const primaryHeroBg = darkenHex(primary, 0.56);
  const primarySoft = mixHex(primary, surfaceAccent, 0.86);

  // Readable accent foreground for tinted badges/chips (e.g. bg-accent text-accent-foreground)
  const accentBgHex = darkMode ? mixHex('#0F172A', primary, 0.24) : surfaceAccent;
  const accentLum = getRelativeLuminance(accentBgHex);
  const accentFgHex =
    accentLum > 0.45
      ? getContrastRatio(accentBgHex, primary) >= 4.5
        ? primary
        : darkenHex(primary, 0.42)
      : lightenHex(primary, 0.45);

  const isDarkSurface = theme.surfaceStyle === 'navy' || theme.surfaceStyle === 'dark' || darkMode;
  const sidebarBg =
    theme.surfaceStyle === 'navy'
      ? '#0F172A'
      : theme.surfaceStyle === 'dark'
        ? '#111827'
        : theme.surfaceStyle === 'glass'
          ? darkMode
            ? 'rgba(15, 23, 42, 0.78)'
            : mixHex('#FFFFFF', surfaceAccent, 0.32)
          : darkMode
            ? '#131A26'
            : mixHex('#FFFFFF', surfaceAccent, 0.38);

  const sidebarFg = isDarkSurface ? '#F8FAFC' : '#0F172A';
  const sidebarMutedFg = isDarkSurface ? '#94A3B8' : '#64748B';
  const sidebarBorder = isDarkSurface
    ? 'rgba(148, 163, 184, 0.18)'
    : mixHex('#E2E8F0', primary, 0.12);
  const sidebarActiveBg = isDarkSurface
    ? hexAlpha(primary, 0.22)
    : hexAlpha(primary, 0.12);
  const sidebarActiveFg = isDarkSurface ? lightenHex(primary, 0.48) : accentFgHex;
  const sidebarHoverBg = isDarkSurface ? 'rgba(255, 255, 255, 0.06)' : hexAlpha(primary, 0.06);

  return {
    '--primary': hexToHslTriplet(primary),
    '--primary-foreground': primaryFg.hsl,
    '--accent': hexToHslTriplet(accentBgHex),
    '--accent-foreground': hexToHslTriplet(accentFgHex),
    '--ring': hexToHslTriplet(primary),
    '--info': hexToHslTriplet(secondary),
    '--info-foreground': secondaryFg.hsl,
    '--chart-1': hexToHslTriplet(primary),
    '--chart-2': hexToHslTriplet(secondary),
    '--shadow-float': `0 18px 50px -18px ${hexAlpha(primary, 0.38)}`,
    '--brand-primary': primary,
    '--brand-primary-fg': primaryFg.hex,
    '--brand-primary-hover': primaryHover,
    '--brand-primary-light': primaryLight,
    '--brand-primary-deep': primaryDeep,
    '--brand-primary-hero': primaryHeroBg,
    '--brand-primary-soft': primarySoft,
    '--brand-primary-tint': hexAlpha(primary, 0.12),
    '--brand-primary-hsl': hexToHslTriplet(primary),
    '--brand-secondary': secondary,
    '--brand-secondary-fg': secondaryFg.hex,
    '--brand-secondary-tint': hexAlpha(secondary, 0.12),
    '--brand-surface-accent': surfaceAccent,
    '--brand-accent-fg': accentFgHex,
    '--brand-surface-style': theme.surfaceStyle,
    '--brand-sidebar-bg': sidebarBg,
    '--brand-sidebar-fg': sidebarFg,
    '--brand-sidebar-muted': sidebarMutedFg,
    '--brand-sidebar-border': sidebarBorder,
    '--brand-sidebar-active-bg': sidebarActiveBg,
    '--brand-sidebar-active-fg': sidebarActiveFg,
    '--brand-sidebar-hover-bg': sidebarHoverBg,
  };
}

export function applyBrandThemeToDocument(
  themeInput: Partial<BrandThemeConfig> | null | undefined,
  options: { authenticated: boolean; darkMode: boolean }
): BrandThemeConfig {
  const effectiveTheme = options.authenticated
    ? resolveBrandTheme(themeInput)
    : resolveBrandTheme(DEFAULT_BRAND_THEME);

  if (typeof document !== 'undefined') {
    const vars = computeBrandCssVars(effectiveTheme, { darkMode: options.darkMode });
    const root = document.documentElement;
    Object.entries(vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });
    root.dataset.brandSurface = effectiveTheme.surfaceStyle;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', effectiveTheme.primaryColor);
    }
  }

  return effectiveTheme;
}
