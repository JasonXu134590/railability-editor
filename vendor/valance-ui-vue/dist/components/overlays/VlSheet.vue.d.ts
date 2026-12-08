type __VLS_Props = {
    open: boolean;
    title?: string;
    placement?: 'bottom' | 'left' | 'right';
    maxHeight?: string;
    maxWidth?: string;
    width?: string;
    expandable?: boolean;
    detent?: 'half' | 'full';
    halfRatio?: number;
    fullRatio?: number;
    contained?: boolean;
    closeOnBackdrop?: boolean;
    accentTone?: 'primary' | 'secondary';
};
declare var __VLS_24: {}, __VLS_39: {}, __VLS_41: {};
type __VLS_Slots = {} & {
    'header-extra'?: (props: typeof __VLS_24) => any;
} & {
    default?: (props: typeof __VLS_39) => any;
} & {
    footer?: (props: typeof __VLS_41) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: () => any;
    "update:open": (open: boolean) => any;
    "update:detent": (detent: "half" | "full") => any;
    closed: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: (() => any) | undefined;
    "onUpdate:open"?: ((open: boolean) => any) | undefined;
    "onUpdate:detent"?: ((detent: "half" | "full") => any) | undefined;
    onClosed?: (() => any) | undefined;
}>, {
    width: string;
    title: string;
    maxHeight: string;
    contained: boolean;
    accentTone: "primary" | "secondary";
    detent: "half" | "full";
    halfRatio: number;
    fullRatio: number;
    placement: "bottom" | "left" | "right";
    maxWidth: string;
    expandable: boolean;
    closeOnBackdrop: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
