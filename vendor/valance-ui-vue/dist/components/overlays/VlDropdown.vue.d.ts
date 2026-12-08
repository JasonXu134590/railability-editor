import type { IconName } from '../icons/iconRegistry';
export interface DropdownItem {
    id: string;
    label: string;
    icon?: IconName;
    shortcut?: string;
    danger?: boolean;
    divider?: boolean;
    disabled?: boolean;
}
type __VLS_Props = {
    items: DropdownItem[];
    align?: 'left' | 'right';
};
declare var __VLS_1: {
    open: boolean;
};
type __VLS_Slots = {} & {
    trigger?: (props: typeof __VLS_1) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: DropdownItem) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((item: DropdownItem) => any) | undefined;
}>, {
    align: "left" | "right";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
