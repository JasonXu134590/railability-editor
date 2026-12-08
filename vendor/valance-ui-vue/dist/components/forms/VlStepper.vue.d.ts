type __VLS_Props = {
    modelValue: number;
    min?: number;
    max?: number;
    step?: number;
    precision?: number;
    label?: string;
    hint?: string;
    unit?: string;
    decrementLabel?: string;
    incrementLabel?: string;
    showValue?: boolean;
    disabled?: boolean;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((value: number) => any) | undefined;
}>, {
    disabled: boolean;
    step: number;
    min: number;
    max: number;
    unit: string;
    showValue: boolean;
    precision: number;
    decrementLabel: string;
    incrementLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
