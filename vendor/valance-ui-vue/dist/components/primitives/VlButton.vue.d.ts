import type { IconName } from '../icons/iconRegistry';
type __VLS_Props = {
    variant?: 'primary' | 'secondary' | 'neutral' | 'outline' | 'ghost' | 'danger';
    shape?: 'morph' | 'rect' | 'pill' | 'circle';
    size?: 'xs' | 'sm' | 'md' | 'lg';
    icon?: IconName;
    iconRight?: IconName;
    loading?: boolean;
    disabled?: boolean;
    block?: boolean;
    active?: boolean;
    type?: 'button' | 'submit' | 'reset';
    title?: string;
};
declare var __VLS_7: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_7) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    type: "button" | "submit" | "reset";
    size: "xs" | "sm" | "md" | "lg";
    variant: "primary" | "secondary" | "neutral" | "outline" | "ghost" | "danger";
    shape: "morph" | "rect" | "pill" | "circle";
    loading: boolean;
    disabled: boolean;
    block: boolean;
    active: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
