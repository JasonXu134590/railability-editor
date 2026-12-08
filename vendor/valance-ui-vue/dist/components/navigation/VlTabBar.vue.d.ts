import type { IconName } from '../icons/iconRegistry';
export interface TabBarItem {
    id: string;
    title: string;
    subtitle?: string;
    icon?: IconName;
    tone?: 'primary' | 'secondary';
    pinned?: boolean;
}
type __VLS_Props = {
    tabs: TabBarItem[];
    activeId: string;
    emptyText?: string;
    ariaLabel?: string;
};
declare var __VLS_10: {};
type __VLS_Slots = {} & {
    actions?: (props: typeof __VLS_10) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (id: string) => any;
    select: (id: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: ((id: string) => any) | undefined;
    onSelect?: ((id: string) => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
