type __VLS_Props = {
    /** ISO Date string YYYY-MM-DD */
    modelValue?: string;
    min?: string;
    max?: string;
    firstDayOfWeek?: 0 | 1;
    tone?: 'primary' | 'secondary';
    showToday?: boolean;
    embedded?: boolean;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (isoDate: string) => any;
    "update:modelValue": (isoDate: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((isoDate: string) => any) | undefined;
    "onUpdate:modelValue"?: ((isoDate: string) => any) | undefined;
}>, {
    tone: "primary" | "secondary";
    modelValue: string;
    firstDayOfWeek: 0 | 1;
    showToday: boolean;
    embedded: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
