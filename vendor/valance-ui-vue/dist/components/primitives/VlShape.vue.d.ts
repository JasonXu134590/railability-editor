import { type M3ShapeName } from '../../styles/m3Shapes';
type __VLS_Props = {
    shape?: M3ShapeName;
    hoverShape?: M3ShapeName;
    activeShape?: M3ShapeName;
    morphTo?: M3ShapeName;
    morphProgress?: number;
    autoMorph?: M3ShapeName[];
    cycleInterval?: number;
    morphDuration?: number;
    spinDeg?: number;
    size?: number | string;
    tone?: 'primary' | 'secondary' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';
    variant?: 'solid' | 'soft' | 'outline';
    interactive?: boolean;
    active?: boolean;
};
declare var __VLS_12: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_12) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    size: number | string;
    variant: "solid" | "soft" | "outline";
    shape: M3ShapeName;
    active: boolean;
    tone: "primary" | "secondary" | "neutral" | "success" | "warning" | "danger" | "info";
    morphProgress: number;
    cycleInterval: number;
    morphDuration: number;
    spinDeg: number;
    interactive: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
