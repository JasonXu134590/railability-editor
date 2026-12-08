import { type MonetHarmonyMode, type PaletteDefinition } from '../styles/colorEngine';
export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type AccentScheme = 'default' | 'swapped';
export interface ThemeModeOptions {
    themeStorageKey?: string;
    accentStorageKey?: string;
    paletteStorageKey?: string;
    monetSeedStorageKey?: string;
    monetHarmonyStorageKey?: string;
    monetHueShiftStorageKey?: string;
    defaultTheme?: ThemePreference;
    defaultAccent?: AccentScheme;
    defaultPalette?: string;
    defaultMonetHarmony?: MonetHarmonyMode;
    syncMetaThemeColor?: boolean;
}
export declare function configureThemeMode(options: ThemeModeOptions): void;
export declare function useThemeMode(options?: ThemeModeOptions): {
    themePreference: import("vue").Ref<ThemePreference, ThemePreference>;
    resolvedTheme: import("vue").Ref<ResolvedTheme, ResolvedTheme>;
    accentScheme: import("vue").Ref<AccentScheme, AccentScheme>;
    paletteId: import("vue").Ref<string, string>;
    monetSeed: import("vue").Ref<string, string>;
    monetHarmony: import("vue").Ref<MonetHarmonyMode, MonetHarmonyMode>;
    monetHueShift: import("vue").Ref<number, number>;
    activePalette: import("vue").ComputedRef<PaletteDefinition>;
    activeLightBgHex: import("vue").ComputedRef<string>;
    activeDarkBgHex: import("vue").ComputedRef<string>;
    setThemePreference: (pref: ThemePreference, event?: MouseEvent) => void;
    setAccentScheme: (scheme: AccentScheme, event?: MouseEvent) => void;
    setPalette: (id: string, event?: MouseEvent) => void;
    setMonetSeed: (seedHex: string, harmonyOrShift?: MonetHarmonyMode | number, event?: MouseEvent) => void;
    setMonetHarmony: (harmony: MonetHarmonyMode, event?: MouseEvent) => void;
    setMonetHueShift: (hueShift: number, event?: MouseEvent) => void;
    toggleTheme: (event?: MouseEvent) => void;
    toggleAccent: (event?: MouseEvent) => void;
};
export declare function createThemeInitScript(options?: ThemeModeOptions): string;
