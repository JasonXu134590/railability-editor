import type { IconName } from '../icons/iconRegistry';
export interface SelectOption {
    value: string | number;
    label: string;
    description?: string;
    icon?: IconName;
    badge?: string;
    disabled?: boolean;
}
type __VLS_Props = {
    modelValue?: string | number | null;
    options: SelectOption[];
    shape?: 'rect' | 'pill';
    label?: string;
    hint?: string;
    error?: string;
    placeholder?: string;
    disabled?: boolean;
    searchable?: boolean;
    searchPlaceholder?: string;
    emptyText?: string;
    ariaLabel?: string;
    teleport?: boolean;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (option: SelectOption) => any;
    "update:modelValue": (value: any) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((option: SelectOption) => any) | undefined;
    "onUpdate:modelValue"?: ((value: any) => any) | undefined;
}>, {
    shape: "rect" | "pill";
    disabled: boolean;
    modelValue: string | number | null;
    searchable: boolean;
    teleport: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
