type __VLS_Props = {
    modelValue?: string;
    label?: string;
    hint?: string;
    error?: string;
    placeholder?: string;
    rows?: number;
    maxlength?: number;
    showCount?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    resize?: 'none' | 'vertical';
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
}>, {
    disabled: boolean;
    resize: "none" | "vertical";
    modelValue: string;
    readonly: boolean;
    rows: number;
    showCount: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
