import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Appearance, ColorSchemeName, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme as NavDarkTheme, DefaultTheme as NavLightTheme, Theme as NavTheme } from '@react-navigation/native';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppThemeColors {
  bg: string;
  card: string;
  cardSoft: string;
  cardElevated: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  inputBg: string;
  inputBorder: string;
  placeholder: string;
  overlay: string;
  successBg: string;
  successText: string;
  warningBg: string;
  warningText: string;
  dangerBg: string;
  dangerText: string;
  headerGradient: [string, string, string];
  drawerGradient: [string, string, string];
  bootGradient: [string, string, string];
  chartLine: string;
  chartFillFrom: string;
  chartFillTo: string;
  chartGrid: string;
  chartLabel: string;
}

export const LIGHT_COLORS: AppThemeColors = {
  bg: '#F1F5F9',
  card: '#FFFFFF',
  cardSoft: '#F8FAFC',
  cardElevated: '#FFFFFF',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#1E3A8A',
  accent: '#2563EB',
  accentSoft: '#EFF6FF',
  accentBorder: '#BFDBFE',
  inputBg: '#F8FAFC',
  inputBorder: '#CBD5E1',
  placeholder: '#94A3B8',
  overlay: 'rgba(15, 23, 42, 0.52)',
  successBg: '#ECFDF5',
  successText: '#059669',
  warningBg: '#FEF3C7',
  warningText: '#B45309',
  dangerBg: '#FEF2F2',
  dangerText: '#DC2626',
  headerGradient: ['#3B82F6', '#1E40AF', '#1E3A8A'],
  drawerGradient: ['#0F2557', '#1E3A8A', '#1D4ED8'],
  bootGradient: ['#0B1F4D', '#1E3A8A', '#2563EB'],
  chartLine: '#2563EB',
  chartFillFrom: '#3B82F6',
  chartFillTo: '#EFF6FF',
  chartGrid: '#E2E8F0',
  chartLabel: '#475569',
};

export const DARK_COLORS: AppThemeColors = {
  bg: '#0B1220',
  card: '#111C2E',
  cardSoft: '#17253B',
  cardElevated: '#1A2942',
  border: '#23334D',
  borderSubtle: '#1B2940',
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  primary: '#60A5FA',
  accent: '#3B82F6',
  accentSoft: 'rgba(59, 130, 246, 0.16)',
  accentBorder: 'rgba(96, 165, 250, 0.32)',
  inputBg: '#17253B',
  inputBorder: '#2D405E',
  placeholder: '#64748B',
  overlay: 'rgba(2, 6, 23, 0.72)',
  successBg: 'rgba(16, 185, 129, 0.16)',
  successText: '#34D399',
  warningBg: 'rgba(245, 158, 11, 0.18)',
  warningText: '#FBBF24',
  dangerBg: 'rgba(239, 68, 68, 0.16)',
  dangerText: '#F87171',
  headerGradient: ['#0F172A', '#172554', '#1E3A8A'],
  drawerGradient: ['#060C18', '#0F172A', '#172554'],
  bootGradient: ['#050A14', '#0F172A', '#172554'],
  chartLine: '#60A5FA',
  chartFillFrom: '#3B82F6',
  chartFillTo: '#111C2E',
  chartGrid: '#23334D',
  chartLabel: '#94A3B8',
};

const STORAGE_KEY = 'app_theme_mode_v1';

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (next: ThemeMode) => void;
  isDark: boolean;
  systemScheme: ColorSchemeName;
  colors: AppThemeColors;
  navTheme: NavTheme;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  setMode: () => {},
  isDark: false,
  systemScheme: 'light',
  colors: LIGHT_COLORS,
  navTheme: NavLightTheme,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const hookScheme = useColorScheme();
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName>(
    hookScheme ?? Appearance.getColorScheme() ?? 'light',
  );
  const [mode, setModeState] = useState<ThemeMode>('system');

  // Đồng bộ theo sự kiện đổi giao diện hệ thống trên iOS / Android
  useEffect(() => {
    if (hookScheme) {
      setSystemScheme(hookScheme);
    }
  }, [hookScheme]);

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      if (colorScheme) setSystemScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  // Khôi phục lựa chọn đã lưu (mặc định 'system' — theo thiết bị)
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'system' || saved === 'light' || saved === 'dark') {
          setModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  // Cập nhật đồng bộ trạng thái global ngay trong pha render để Proxy stylesheet đọc đúng tức thì
  _globalIsDark = isDark;
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const navTheme = useMemo<NavTheme>(() => {
    const base = isDark ? NavDarkTheme : NavLightTheme;
    return {
      ...base,
      dark: isDark,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.bg,
        card: colors.card,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [isDark, colors]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      setMode,
      isDark,
      systemScheme,
      colors,
      navTheme,
    }),
    [mode, setMode, isDark, systemScheme, colors, navTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

let _globalIsDark = false;

// Bảng ánh xạ màu trung tính & pastel sang Dark Mode (chỉ áp dụng khi isDark = true)
const DARK_BG_MAP: Record<string, string> = {
  '#f1f5f9': '#0B1220',
  '#f3f4f6': '#0B1220',
  '#f4f6fa': '#0B1220',
  '#f4f6f9': '#0B1220',
  '#f5f7fa': '#0B1220',
  '#f5f6fa': '#0B1220',
  '#f0f4f8': '#0B1220',
  '#f8fafc': '#17253B',
  '#f9fafb': '#17253B',
  '#fafafa': '#17253B',
  '#f7f9fc': '#17253B',
  '#ffffff': '#111C2E',
  '#fff': '#111C2E',
  white: '#111C2E',
  '#eff6ff': 'rgba(59, 130, 246, 0.16)',
  '#f0f7ff': 'rgba(59, 130, 246, 0.16)',
  '#eef2ff': 'rgba(99, 102, 241, 0.18)',
  '#e0e7ff': 'rgba(99, 102, 241, 0.22)',
  '#dbeafe': 'rgba(59, 130, 246, 0.22)',
  '#e0f2fe': 'rgba(14, 165, 233, 0.18)',
  '#ecfdf5': 'rgba(16, 185, 129, 0.16)',
  '#f0fdf4': 'rgba(34, 197, 94, 0.16)',
  '#dcfce7': 'rgba(34, 197, 94, 0.18)',
  '#d1fae5': 'rgba(16, 185, 129, 0.22)',
  '#fef3c7': 'rgba(245, 158, 11, 0.18)',
  '#fefce8': 'rgba(234, 179, 8, 0.15)',
  '#fffbeb': 'rgba(245, 158, 11, 0.14)',
  '#fff7ed': 'rgba(249, 115, 22, 0.15)',
  '#ffedd5': 'rgba(249, 115, 22, 0.18)',
  '#fef2f2': 'rgba(239, 68, 68, 0.16)',
  '#fee2e2': 'rgba(239, 68, 68, 0.2)',
  '#fdf2f8': 'rgba(236, 72, 153, 0.16)',
  '#f3e8ff': 'rgba(168, 85, 247, 0.18)',
  '#f5f3ff': 'rgba(139, 92, 246, 0.18)',
  '#ede9fe': 'rgba(139, 92, 246, 0.22)',
  '#e2e8f0': '#1E2D45',
  '#e5e7eb': '#1E2D45',
  '#edf2f7': '#1E2D45',
};

const DARK_BORDER_MAP: Record<string, string> = {
  '#e2e8f0': '#23334D',
  '#e5e7eb': '#23334D',
  '#cbd5e1': '#2D405E',
  '#d1d5db': '#2D405E',
  '#f1f5f9': '#1B2940',
  '#f3f4f6': '#1B2940',
  '#bfdbfe': 'rgba(96, 165, 250, 0.32)',
  '#93c5fd': 'rgba(96, 165, 250, 0.42)',
  '#c7d2fe': 'rgba(129, 140, 248, 0.35)',
  '#bbf7d0': 'rgba(52, 211, 153, 0.3)',
  '#a7f3d0': 'rgba(52, 211, 153, 0.32)',
  '#fde68a': 'rgba(251, 191, 36, 0.35)',
  '#fed7aa': 'rgba(251, 146, 60, 0.35)',
  '#fecaca': 'rgba(248, 113, 113, 0.35)',
  '#ddd6fe': 'rgba(167, 139, 250, 0.35)',
  '#ffffff': '#111C2E',
  '#fff': '#111C2E',
};

const DARK_TEXT_MAP: Record<string, string> = {
  '#0f172a': '#F1F5F9',
  '#111827': '#F1F5F9',
  '#111111': '#F1F5F9',
  '#111': '#F1F5F9',
  '#1e293b': '#F1F5F9',
  '#1f2937': '#F1F5F9',
  '#222222': '#F1F5F9',
  '#222': '#F1F5F9',
  '#000000': '#F1F5F9',
  '#000': '#F1F5F9',
  black: '#F1F5F9',
  '#2c3e50': '#E2E8F0',
  '#333333': '#E2E8F0',
  '#333': '#E2E8F0',
  '#334155': '#CBD5E1',
  '#374151': '#CBD5E1',
  '#444444': '#CBD5E1',
  '#444': '#CBD5E1',
  '#475569': '#CBD5E1',
  '#4b5563': '#CBD5E1',
  '#555555': '#CBD5E1',
  '#555': '#CBD5E1',
  '#64748b': '#94A3B8',
  '#6b7280': '#94A3B8',
  '#666666': '#94A3B8',
  '#666': '#94A3B8',
  '#1e3a8a': '#93C5FD',
  '#1e40af': '#60A5FA',
  '#1d4ed8': '#60A5FA',
  '#2563eb': '#60A5FA',
  '#4338ca': '#A5B4FC',
  '#4f46e5': '#818CF8',
  '#15803d': '#4ADE80',
  '#166534': '#4ADE80',
  '#047857': '#34D399',
  '#065f46': '#34D399',
  '#b45309': '#FBBF24',
  '#92400e': '#FCD34D',
  '#c2410c': '#FB923C',
  '#b91c1c': '#F87171',
  '#dc2626': '#F87171',
  '#991b1b': '#FCA5A5',
  '#6d28d9': '#C4B5FD',
  '#7c3aed': '#C4B5FD',
};

const QR_PRESERVE_KEY_RE = /qr/i;

function adaptStyleObject(key: string, style: any): any {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return style;
  const preserveWhiteBg = QR_PRESERVE_KEY_RE.test(key);
  let changed = false;
  const next: Record<string, any> = { ...style };

  if (typeof style.backgroundColor === 'string' && !preserveWhiteBg) {
    const mapped = DARK_BG_MAP[style.backgroundColor.trim().toLowerCase()];
    if (mapped) {
      next.backgroundColor = mapped;
      changed = true;
    }
  }

  for (const prop of [
    'borderColor',
    'borderTopColor',
    'borderBottomColor',
    'borderLeftColor',
    'borderRightColor',
  ] as const) {
    const val = style[prop];
    if (typeof val === 'string') {
      const mapped = DARK_BORDER_MAP[val.trim().toLowerCase()];
      if (mapped) {
        next[prop] = mapped;
        changed = true;
      }
    }
  }

  if (typeof style.color === 'string') {
    const mapped = DARK_TEXT_MAP[style.color.trim().toLowerCase()];
    if (mapped) {
      next.color = mapped;
      changed = true;
    }
  }

  return changed ? next : style;
}

function buildDarkMap<T extends Record<string, any>>(lightStyles: T): T {
  const adapted: Record<string, any> = {};
  for (const key of Object.keys(lightStyles)) {
    adapted[key] = adaptStyleObject(key, lightStyles[key]);
  }
  return adapted as T;
}

/**
 * Tự động chuyển đổi StyleSheet từ Light -> Dark khi thiết bị ở chế độ Tối
 * (giữ nguyên 100% nguyên bản ở Light Mode với 0 chi phí; bảo toàn nền trắng của mã QR).
 */
export function useAdaptiveStyles<T extends Record<string, any>>(lightStyles: T): T {
  const { isDark } = useTheme();
  return useMemo(() => {
    if (!isDark) return lightStyles;
    return buildDarkMap(lightStyles);
  }, [isDark, lightStyles]);
}

/**
 * Bọc StyleSheet.create để tự động đọc màu Dark/Light cho cả màn hình lẫn các sub-component cùng file.
 * Kết hợp gọi `useTheme()` trong component chính để re-render ngay lập tức khi đổi Sáng/Tối.
 */
export function createAdaptiveStyleSheet<T extends Record<string, any>>(lightStyles: T): T {
  let darkCache: T | null = null;
  return new Proxy(lightStyles, {
    get(target, prop, receiver) {
      if (_globalIsDark && typeof prop === 'string' && Object.prototype.hasOwnProperty.call(target, prop)) {
        if (!darkCache) darkCache = buildDarkMap(target);
        return darkCache[prop];
      }
      return Reflect.get(target, prop, receiver);
    },
  });
}
