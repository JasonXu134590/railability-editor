import { type LocalePreference, type ValanceLocale, type VlLocaleMessages } from '../locales/messages';
export type { LocalePreference, ValanceLocale, VlLocaleMessages };
export interface LocaleConfigOptions {
    storageKey?: string;
    defaultPreference?: LocalePreference;
    syncHtmlLang?: boolean;
}
export interface LocaleSelectOption {
    value: LocalePreference;
    label: string;
    nativeLabel: string;
    shortLabel: string;
}
export declare function normalizeValanceLocale(tag: string | null | undefined): ValanceLocale | null;
export declare function detectBrowserLocale(): ValanceLocale;
export declare function configureLocale(options: LocaleConfigOptions): void;
export declare function initLocale(): void;
export declare function getActiveLocale(): ValanceLocale;
export declare function getVlMessages(loc?: ValanceLocale): VlLocaleMessages;
export declare function useLocale(): {
    localePreference: import("vue").Ref<LocalePreference, LocalePreference>;
    resolvedLocale: import("vue").Ref<ValanceLocale, ValanceLocale>;
    locale: import("vue").ComputedRef<ValanceLocale>;
    messages: import("vue").ComputedRef<VlLocaleMessages>;
    localeOptions: import("vue").ComputedRef<LocaleSelectOption[]>;
    setLocale: (pref: LocalePreference) => void;
    cycleLocale: (includeSystem?: boolean) => ValanceLocale;
};
export declare function getLocalizedShapeLabel(shapeId: string, loc?: ValanceLocale): string;
export declare function getLocalizedIconGroupLabel(groupId: string, loc?: ValanceLocale): string;
export declare function getLocalizedPaletteName(paletteId: string, fallbackName?: string, loc?: ValanceLocale): string;
export declare function getLocalizedPaletteSubtitle(paletteId: string, fallbackSubtitle?: string, loc?: ValanceLocale): string;
export declare function createLocaleInitScript(options?: LocaleConfigOptions): string;
