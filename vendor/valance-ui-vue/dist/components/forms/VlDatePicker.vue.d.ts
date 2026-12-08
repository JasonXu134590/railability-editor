type __VLS_Props = {
    modelValue?: string;
    label?: string;
    hint?: string;
    placeholder?: string;
    min?: string;
    max?: string;
    tone?: 'primary' | 'secondary';
    disabled?: boolean;
    clearable?: boolean;
    teleport?: boolean;
    /** On mobile viewports (<= 640px), defaults to opening a centered modal dialog */
    mobileMode?: 'dialog' | 'popover';
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
}>, {
    disabled: boolean;
    tone: "primary" | "secondary";
    modelValue: string;
    clearable: boolean;
    teleport: boolean;
    mobileMode: "dialog" | "popover";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
