type __VLS_Props = {
    modelValue: string[];
    label?: string;
    hint?: string;
    placeholder?: string;
    maxTags?: number;
    tone?: 'primary' | 'secondary' | 'neutral';
    shape?: 'pill' | 'rect';
    disabled?: boolean;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (tags: string[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((tags: string[]) => any) | undefined;
}>, {
    shape: "pill" | "rect";
    disabled: boolean;
    tone: "primary" | "secondary" | "neutral";
    maxTags: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
