type __VLS_Props = {
    /** ISO local datetime: YYYY-MM-DDTHH:mm */
    modelValue?: string;
    label?: string;
    hint?: string;
    placeholder?: string;
    tone?: 'primary' | 'secondary';
    format?: '24h' | '12h';
    disabled?: boolean;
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
    teleport: boolean;
    mobileMode: "dialog" | "popover";
    format: "24h" | "12h";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
