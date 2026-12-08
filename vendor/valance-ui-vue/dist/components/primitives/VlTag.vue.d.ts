import type { IconName } from '../icons/iconRegistry';
type __VLS_Props = {
    shape?: 'pill' | 'rect';
    tone?: 'primary' | 'secondary' | 'neutral';
    active?: boolean;
    clickable?: boolean;
    closable?: boolean;
    icon?: IconName;
    size?: 'sm' | 'md';
};
declare var __VLS_4: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_4) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: () => any;
    click: (event: MouseEvent) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: (() => any) | undefined;
    onClick?: ((event: MouseEvent) => any) | undefined;
}>, {
    size: "sm" | "md";
    shape: "pill" | "rect";
    active: boolean;
    tone: "primary" | "secondary" | "neutral";
    clickable: boolean;
    closable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
