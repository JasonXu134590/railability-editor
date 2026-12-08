import type { IconName } from '../icons/iconRegistry';
type __VLS_Props = {
    modelValue?: string | number;
    type?: string;
    shape?: 'rect' | 'pill';
    label?: string;
    hint?: string;
    error?: string;
    placeholder?: string;
    prefixIcon?: IconName;
    clearable?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    autofocus?: boolean;
    list?: string;
    step?: string | number;
    min?: string | number;
    max?: string | number;
    name?: string;
    autocomplete?: string;
    ariaLabel?: string;
};
declare function focus(): void;
declare var __VLS_1: {}, __VLS_9: {};
type __VLS_Slots = {} & {
    prefix?: (props: typeof __VLS_1) => any;
} & {
    suffix?: (props: typeof __VLS_9) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {
    focus: typeof focus;
    getInput: () => HTMLInputElement | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    change: (event: Event) => any;
    focus: (event: FocusEvent) => any;
    keydown: (event: KeyboardEvent) => any;
    "update:modelValue": (value: string) => any;
    clear: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onChange?: ((event: Event) => any) | undefined;
    onFocus?: ((event: FocusEvent) => any) | undefined;
    onKeydown?: ((event: KeyboardEvent) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
    onClear?: (() => any) | undefined;
}>, {
    type: string;
    shape: "rect" | "pill";
    disabled: boolean;
    modelValue: string | number;
    clearable: boolean;
    readonly: boolean;
    autofocus: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
