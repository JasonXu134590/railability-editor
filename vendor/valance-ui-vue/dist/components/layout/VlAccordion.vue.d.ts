import type { IconName } from '../icons/iconRegistry';
type __VLS_Props = {
    modelValue?: boolean;
    defaultOpen?: boolean;
    title: string;
    count?: string | number;
    icon?: IconName;
    bordered?: boolean;
    surface?: 'surface' | 'elevated' | 'transparent';
};
declare var __VLS_7: {}, __VLS_9: {};
type __VLS_Slots = {} & {
    'header-right'?: (props: typeof __VLS_7) => any;
} & {
    default?: (props: typeof __VLS_9) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (open: boolean) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((open: boolean) => any) | undefined;
}>, {
    surface: "surface" | "elevated" | "transparent";
    modelValue: boolean;
    bordered: boolean;
    defaultOpen: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
