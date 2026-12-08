type __VLS_Props = {
    title?: string;
    subtitle?: string;
    surface?: 'surface' | 'elevated' | 'base' | 'activity';
    accentSide?: 'none' | 'left' | 'top';
    accentTone?: 'primary' | 'secondary' | 'danger' | 'success' | 'neutral';
    bordered?: boolean;
    interactive?: boolean;
    padding?: 'none' | 'sm' | 'md' | 'lg';
};
declare var __VLS_1: {}, __VLS_3: {}, __VLS_5: {}, __VLS_7: {};
type __VLS_Slots = {} & {
    header?: (props: typeof __VLS_1) => any;
} & {
    extra?: (props: typeof __VLS_3) => any;
} & {
    default?: (props: typeof __VLS_5) => any;
} & {
    footer?: (props: typeof __VLS_7) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    surface: "surface" | "elevated" | "base" | "activity";
    interactive: boolean;
    bordered: boolean;
    accentSide: "none" | "left" | "top";
    accentTone: "primary" | "secondary" | "danger" | "success" | "neutral";
    padding: "none" | "sm" | "md" | "lg";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
