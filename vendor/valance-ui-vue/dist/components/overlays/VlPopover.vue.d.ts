type __VLS_Props = {
    title?: string;
    placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
    trigger?: 'click' | 'hover';
    width?: string;
    closable?: boolean;
};
declare var __VLS_1: {
    open: boolean;
}, __VLS_10: {
    close: () => boolean;
};
type __VLS_Slots = {} & {
    trigger?: (props: typeof __VLS_1) => any;
} & {
    default?: (props: typeof __VLS_10) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    width: string;
    closable: boolean;
    placement: "bottom-start" | "bottom-end" | "top-start" | "top-end";
    trigger: "click" | "hover";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
