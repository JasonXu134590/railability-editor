import type { IconName } from '../icons/iconRegistry';
export interface SideNavItem {
    id: string;
    label: string;
    icon?: IconName;
    badge?: string;
    meta?: string;
    tone?: 'primary' | 'secondary';
    openDot?: boolean;
    disabled?: boolean;
}
export interface SideNavGroup {
    id: string;
    label: string;
    badge?: string;
    meta?: string;
    defaultOpen?: boolean;
    items: SideNavItem[];
}
type __VLS_Props = {
    groups: SideNavGroup[];
    activeId?: string;
    expandedIds?: string[];
    ariaLabel?: string;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: SideNavItem) => any;
    "update:expandedIds": (ids: string[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((item: SideNavItem) => any) | undefined;
    "onUpdate:expandedIds"?: ((ids: string[]) => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
