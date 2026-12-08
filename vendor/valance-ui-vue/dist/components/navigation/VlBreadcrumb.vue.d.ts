export interface BreadcrumbItem {
    label: string;
    to?: string;
    active?: boolean;
}
type __VLS_Props = {
    items: BreadcrumbItem[];
    separator?: string;
};
declare var __VLS_1: {}, __VLS_3: {};
type __VLS_Slots = {} & {
    badge?: (props: typeof __VLS_1) => any;
} & {
    trailing?: (props: typeof __VLS_3) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    navigate: (item: BreadcrumbItem, index: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onNavigate?: ((item: BreadcrumbItem, index: number) => any) | undefined;
}>, {
    separator: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
