type __VLS_Props = {
    isMobile?: boolean;
    mobileDrawerOpen?: boolean;
    dualMode?: boolean;
    leftVisible?: boolean;
    rightVisible?: boolean;
    leftWidth?: number;
    rightWidth?: number;
    dualSideRatio?: number;
    hasLeft?: boolean;
    hasRight?: boolean;
};
declare var __VLS_8: {}, __VLS_10: {}, __VLS_12: {}, __VLS_14: {}, __VLS_16: {}, __VLS_18: {}, __VLS_29: {}, __VLS_31: {}, __VLS_33: {}, __VLS_35: {}, __VLS_37: {};
type __VLS_Slots = {} & {
    'mobile-drawer'?: (props: typeof __VLS_8) => any;
} & {
    titlebar?: (props: typeof __VLS_10) => any;
} & {
    center?: (props: typeof __VLS_12) => any;
} & {
    'mobile-dock'?: (props: typeof __VLS_14) => any;
} & {
    'mobile-overlay'?: (props: typeof __VLS_16) => any;
} & {
    titlebar?: (props: typeof __VLS_18) => any;
} & {
    activity?: (props: typeof __VLS_29) => any;
} & {
    left?: (props: typeof __VLS_31) => any;
} & {
    center?: (props: typeof __VLS_33) => any;
} & {
    right?: (props: typeof __VLS_35) => any;
} & {
    statusbar?: (props: typeof __VLS_37) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:leftWidth": (w: number) => any;
    "update:rightWidth": (w: number) => any;
    "update:dualSideRatio": (ratio: number) => any;
    "update:mobileDrawerOpen": (open: boolean) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:leftWidth"?: ((w: number) => any) | undefined;
    "onUpdate:rightWidth"?: ((w: number) => any) | undefined;
    "onUpdate:dualSideRatio"?: ((ratio: number) => any) | undefined;
    "onUpdate:mobileDrawerOpen"?: ((open: boolean) => any) | undefined;
}>, {
    leftVisible: boolean;
    rightVisible: boolean;
    leftWidth: number;
    rightWidth: number;
    dualMode: boolean;
    dualSideRatio: number;
    hasLeft: boolean;
    hasRight: boolean;
    isMobile: boolean;
    mobileDrawerOpen: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
