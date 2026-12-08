type __VLS_Props = {
    orientation?: 'vertical' | 'horizontal';
    wheelHorizontal?: boolean;
};
declare function syncMetrics(): void;
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {
    getViewport: () => HTMLElement | null;
    syncMetrics: typeof syncMetrics;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    scroll: (el: HTMLElement) => any;
    "metrics-change": (el: HTMLElement) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onScroll?: ((el: HTMLElement) => any) | undefined;
    "onMetrics-change"?: ((el: HTMLElement) => any) | undefined;
}>, {
    orientation: "vertical" | "horizontal";
    wheelHorizontal: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
