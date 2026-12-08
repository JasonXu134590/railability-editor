type __VLS_Props = {
    title?: string;
    badge?: string;
    badgeTone?: 'primary' | 'secondary' | 'neutral';
    hideHeader?: boolean;
    scrollable?: boolean;
    padded?: boolean;
    headerBorder?: boolean;
};
declare var __VLS_1: {}, __VLS_6: {}, __VLS_11: {}, __VLS_13: {}, __VLS_15: {};
type __VLS_Slots = {} & {
    'header-right'?: (props: typeof __VLS_1) => any;
} & {
    toolbar?: (props: typeof __VLS_6) => any;
} & {
    default?: (props: typeof __VLS_11) => any;
} & {
    default?: (props: typeof __VLS_13) => any;
} & {
    footer?: (props: typeof __VLS_15) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    badgeTone: "primary" | "secondary" | "neutral";
    hideHeader: boolean;
    scrollable: boolean;
    padded: boolean;
    headerBorder: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
