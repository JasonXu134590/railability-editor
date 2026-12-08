type __VLS_Props = {
    open: boolean;
    rightOpen?: boolean;
    drawerWidth?: number;
    rightDrawerWidth?: number;
    contained?: boolean;
    disabled?: boolean;
    ignoreSelector?: string;
    scrimOpacity?: number;
    ariaLabel?: string;
    rightAriaLabel?: string;
};
declare var __VLS_1: {}, __VLS_3: {}, __VLS_5: {}, __VLS_7: {};
type __VLS_Slots = {} & {
    drawer?: (props: typeof __VLS_1) => any;
} & {
    default?: (props: typeof __VLS_3) => any;
} & {
    'right-drawer'?: (props: typeof __VLS_5) => any;
} & {
    overlay?: (props: typeof __VLS_7) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {
    progress: import("vue").Ref<number, number>;
    rightProgress: import("vue").Ref<number, number>;
    isDragging: import("vue").Ref<boolean, boolean>;
    drawerWidth: import("vue").ComputedRef<number>;
    rightDrawerWidth: import("vue").ComputedRef<number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:open": (open: boolean) => any;
    "update:rightOpen": (open: boolean) => any;
    "drag-state": (state: {
        progress: number;
        rightProgress: number;
        isDragging: boolean;
        velocity: number;
    }) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:open"?: ((open: boolean) => any) | undefined;
    "onUpdate:rightOpen"?: ((open: boolean) => any) | undefined;
    "onDrag-state"?: ((state: {
        progress: number;
        rightProgress: number;
        isDragging: boolean;
        velocity: number;
    }) => any) | undefined;
}>, {
    disabled: boolean;
    contained: boolean;
    rightOpen: boolean;
    scrimOpacity: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
