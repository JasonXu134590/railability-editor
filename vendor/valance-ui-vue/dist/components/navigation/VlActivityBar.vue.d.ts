import type { IconName } from '../icons/iconRegistry';
export interface ActivityBarItem {
    id: string;
    icon: IconName;
    label: string;
    title?: string;
    tone?: 'primary' | 'secondary';
    active?: boolean;
    badge?: string | number;
}
export type ActivityBarGroupAlign = 'start' | 'center' | 'end' | 'custom';
export interface ActivityBarGroup {
    id: string;
    align?: ActivityBarGroupAlign;
    /** Custom CSS margin-top offset when align === 'custom' (e.g. '24px') */
    offset?: string;
    items: ActivityBarItem[];
}
type __VLS_Props = {
    items?: ActivityBarItem[];
    centerItems?: ActivityBarItem[];
    bottomItems?: ActivityBarItem[];
    /** Optional explicit alignment groups (start / center / end / custom). Overrides items/centerItems/bottomItems when provided. */
    groups?: ActivityBarGroup[];
    modelValue?: string;
    activeVisible?: boolean;
    mobile?: boolean;
    expanded?: boolean;
    ariaLabel?: string;
};
declare var __VLS_1: {}, __VLS_6: {};
type __VLS_Slots = {} & {
    bottom?: (props: typeof __VLS_1) => any;
} & {
    bottom?: (props: typeof __VLS_6) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: ActivityBarItem) => any;
    "update:modelValue": (id: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((item: ActivityBarItem) => any) | undefined;
    "onUpdate:modelValue"?: ((id: string) => any) | undefined;
}>, {
    mobile: boolean;
    items: ActivityBarItem[];
    centerItems: ActivityBarItem[];
    bottomItems: ActivityBarItem[];
    activeVisible: boolean;
    expanded: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
