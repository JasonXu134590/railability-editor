type __VLS_Props = {
    mode?: 'desktop' | 'tablet' | 'mobile';
    brandName?: string;
    brandTag?: string;
    centerText?: string;
    centerActive?: boolean;
    showLeftToggle?: boolean;
    showRightToggle?: boolean;
    leftActive?: boolean;
    rightActive?: boolean;
    leftTitle?: string;
    rightTitle?: string;
};
declare var __VLS_1: {}, __VLS_6: {}, __VLS_8: {};
type __VLS_Slots = {} & {
    left?: (props: typeof __VLS_1) => any;
} & {
    center?: (props: typeof __VLS_6) => any;
} & {
    right?: (props: typeof __VLS_8) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "toggle-left": () => any;
    "toggle-right": () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onToggle-left"?: (() => any) | undefined;
    "onToggle-right"?: (() => any) | undefined;
}>, {
    mode: "desktop" | "tablet" | "mobile";
    brandName: string;
    centerActive: boolean;
    showLeftToggle: boolean;
    showRightToggle: boolean;
    leftActive: boolean;
    rightActive: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
