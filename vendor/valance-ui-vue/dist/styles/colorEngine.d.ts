/**
 * Valance UI — Editorial High-Clarity Color Engine
 *
 * 1. Curated non-clashing secondary pairing (strictly avoids garish red-green / purple-green pairs)
 * 2. Primary leads in clarity; Secondary supports with calmer mineral/warm-neutral chroma
 * 3. High-lightness near-white rice-paper surfaces (L* >= 92, strictly never #FFFFFF)
 * 4. Standard 6 refined palettes + Monet Seed generator + 9 Pride palettes
 */
export type PaletteGroup = 'standard' | 'monet' | 'pride';
export type MonetHarmonyMode = 'counterpoint' | 'botanical' | 'prism';
export interface MonetHarmonyOption {
    id: MonetHarmonyMode;
    label: string;
    hint: string;
}
export declare const MONET_HARMONY_OPTIONS: MonetHarmonyOption[];
export interface AccentRamp {
    base: string;
    hover: string;
    text: string;
    soft: string;
    mid: string;
    ink: string;
}
export interface SurfacePalette {
    base: string;
    editor: string;
    surface: string;
    activity: string;
    titlebar: string;
    elevated: string;
    chip: string;
    hover: string;
    dividerHairline: string;
    dividerStrong: string;
    statusbar: string;
    textStatusbar: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    textProse: string;
}
export interface PaletteThemeMode {
    primary: AccentRamp;
    secondary: AccentRamp;
    chartPalette: string[];
    surfaces: SurfacePalette;
}
export interface PaletteDefinition {
    id: string;
    name: string;
    subtitle: string;
    group: PaletteGroup;
    primaryHex: string;
    secondaryHex: string;
    swatches?: string[];
    hueShift?: number;
    harmonyMode?: MonetHarmonyMode;
    light: PaletteThemeMode;
    dark: PaletteThemeMode;
}
export interface HslColor {
    h: number;
    s: number;
    l: number;
}
export interface RgbColor {
    r: number;
    g: number;
    b: number;
}
export declare function clamp(val: number, min: number, max: number): number;
export declare function normalizeHue(h: number): number;
export declare function normalizeHex(raw: string): string;
export declare function hexToRgb(hex: string): RgbColor;
export declare function rgbToHex({ r, g, b }: RgbColor): string;
export declare function hexToHsl(hex: string): HslColor;
export declare function hslToHex(h: number, s: number, l: number): string;
export declare function relativeLuminance(hex: string): number;
export declare function contrastRatio(hexA: string, hexB: string): number;
export declare function pickInkForBackground(bgHex: string, darkInk?: string, lightInk?: string): string;
export declare function pickHarmoniousSecondaryHue(primaryHue: number, mode?: MonetHarmonyMode): number;
export declare function generateMonetPalette(seedHex: string, harmonyOrShift?: MonetHarmonyMode | number): PaletteDefinition;
/** Six refined, non-clashing editorial palettes (zero red-green / purple-green). */
export declare const STANDARD_PALETTES: PaletteDefinition[];
/** Nine Pride-inspired palettes calibrated for airy luminous readability. */
export declare const PRIDE_PALETTES: PaletteDefinition[];
export declare const ALL_PRESET_PALETTES: PaletteDefinition[];
export declare function getPaletteById(id: string, monetSeed?: string, monetHarmonyOrShift?: MonetHarmonyMode | number): PaletteDefinition;
export declare const MANAGED_CSS_VARS: readonly ["--bg-base", "--bg-editor", "--bg-surface", "--bg-activity", "--bg-titlebar", "--bg-sidebar", "--bg-elevated", "--bg-chip", "--bg-hover", "--bg-statusbar", "--divider-hairline", "--divider-strong", "--text-primary", "--text-secondary", "--text-muted", "--text-prose", "--text-statusbar", "--accent-primary", "--accent-primary-hover", "--accent-primary-text", "--accent-primary-soft", "--accent-primary-mid", "--accent-primary-ink", "--accent-secondary", "--accent-secondary-hover", "--accent-secondary-text", "--accent-secondary-soft", "--accent-secondary-mid", "--accent-secondary-ink", "--chart-series-1", "--chart-series-2", "--chart-series-3", "--chart-series-4", "--chart-series-5", "--chart-series-6"];
export declare function resolvePaletteTokens(paletteId: string, resolvedTheme: 'light' | 'dark', accentScheme: 'default' | 'swapped', monetSeed?: string, monetHarmonyOrShift?: MonetHarmonyMode | number): Record<string, string> | null;
