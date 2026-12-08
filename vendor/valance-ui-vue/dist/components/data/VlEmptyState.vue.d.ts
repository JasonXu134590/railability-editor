import type { IconName } from '../icons/iconRegistry';
import type { M3ShapeName } from '../../styles/m3Shapes';
type __VLS_Props = {
    title: string;
    description?: string;
    ctaLabel?: string;
    ctaIcon?: IconName;
    compact?: boolean;
    shape?: M3ShapeName;
    morphShapes?: M3ShapeName[];
    icon?: IconName;
    tone?: 'primary' | 'secondary';
};
declare var __VLS_10: {};
type __VLS_Slots = {} & {
    action?: (props: typeof __VLS_10) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    action: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAction?: (() => any) | undefined;
}>, {
    shape: M3ShapeName;
    tone: "primary" | "secondary";
    compact: boolean;
    morphShapes: M3ShapeName[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
