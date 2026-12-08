type __VLS_Props = {
    leftVisible?: boolean;
    rightVisible?: boolean;
    leftWidth?: number;
    rightWidth?: number;
    minLeftWidth?: number;
    minRightWidth?: number;
    maxLeftWidth?: number;
    maxRightWidth?: number;
    defaultLeftWidth?: number;
    defaultRightWidth?: number;
    minCenterWidth?: number;
    activityBarWidth?: number;
    dualMode?: boolean;
    dualSideRatio?: number;
    minDualSidePx?: number;
    maxDualSideRatio?: number;
    defaultDualSideRatio?: number;
    hasLeft?: boolean;
    hasRight?: boolean;
    leftSashTitle?: string;
    rightSashTitle?: string;
};
declare var __VLS_1: {}, __VLS_3: {}, __VLS_5: {}, __VLS_7: {}, __VLS_9: {};
type __VLS_Slots = {} & {
    activity?: (props: typeof __VLS_1) => any;
} & {
    left?: (props: typeof __VLS_3) => any;
} & {
    center?: (props: typeof __VLS_5) => any;
} & {
    default?: (props: typeof __VLS_7) => any;
} & {
    right?: (props: typeof __VLS_9) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {
    containerRef: import("vue").Ref<HTMLElement | null, HTMLElement | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:leftWidth": (width: number) => any;
    "update:rightWidth": (width: number) => any;
    "update:dualSideRatio": (ratio: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:leftWidth"?: ((width: number) => any) | undefined;
    "onUpdate:rightWidth"?: ((width: number) => any) | undefined;
    "onUpdate:dualSideRatio"?: ((ratio: number) => any) | undefined;
}>, {
    leftVisible: boolean;
    rightVisible: boolean;
    leftWidth: number;
    rightWidth: number;
    minLeftWidth: number;
    minRightWidth: number;
    maxLeftWidth: number;
    maxRightWidth: number;
    defaultLeftWidth: number;
    defaultRightWidth: number;
    minCenterWidth: number;
    activityBarWidth: number;
    dualMode: boolean;
    dualSideRatio: number;
    minDualSidePx: number;
    maxDualSideRatio: number;
    defaultDualSideRatio: number;
    hasLeft: boolean;
    hasRight: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
