import type { IconName } from '../icons/iconRegistry';
type __VLS_Props = {
    icon?: IconName;
    size?: 'xs' | 'sm' | 'md' | 'lg';
    tone?: 'primary' | 'secondary' | 'danger' | 'neutral';
    active?: boolean;
    morphOnHover?: boolean;
    surface?: 'chip' | 'transparent';
    disabled?: boolean;
    title?: string;
    ariaLabel?: string;
    type?: 'button' | 'submit' | 'reset';
};
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    type: "button" | "submit" | "reset";
    size: "xs" | "sm" | "md" | "lg";
    disabled: boolean;
    active: boolean;
    tone: "primary" | "secondary" | "danger" | "neutral";
    morphOnHover: boolean;
    surface: "chip" | "transparent";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
