type __VLS_Props = {
    /** HH:mm string (24-hour canonical format, e.g. '14:35') */
    modelValue?: string;
    label?: string;
    hint?: string;
    placeholder?: string;
    format?: '24h' | '12h';
    tone?: 'primary' | 'secondary';
    inline?: boolean;
    embedded?: boolean;
    disabled?: boolean;
    teleport?: boolean;
    /** On mobile viewports (<= 640px), defaults to opening a centered modal dialog */
    mobileMode?: 'dialog' | 'popover';
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (hhmm: string) => any;
    confirm: (hhmm: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((hhmm: string) => any) | undefined;
    onConfirm?: ((hhmm: string) => any) | undefined;
}>, {
    disabled: boolean;
    tone: "primary" | "secondary";
    modelValue: string;
    inline: boolean;
    teleport: boolean;
    embedded: boolean;
    mobileMode: "dialog" | "popover";
    format: "24h" | "12h";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
