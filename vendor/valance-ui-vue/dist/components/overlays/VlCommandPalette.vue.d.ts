import type { IconName } from '../icons/iconRegistry';
export interface CommandPaletteItem {
    id: string;
    label: string;
    subtitle?: string;
    excerpt?: string;
    group?: string;
    icon?: IconName;
    shortcut?: string;
    badge?: string;
    keywords?: string[];
}
type __VLS_Props = {
    open: boolean;
    items: CommandPaletteItem[];
    placeholder?: string;
    allowRegex?: boolean;
    enableHotkey?: boolean;
    teleport?: boolean;
    contained?: boolean;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: CommandPaletteItem) => any;
    "update:open": (val: boolean) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((item: CommandPaletteItem) => any) | undefined;
    "onUpdate:open"?: ((val: boolean) => any) | undefined;
}>, {
    teleport: boolean;
    contained: boolean;
    allowRegex: boolean;
    enableHotkey: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
