import type { M3ShapeName } from '../../styles/m3Shapes';
type __VLS_Props = {
    value?: number;
    variant?: 'linear' | 'ring' | 'morph';
    shape?: 'pill' | 'rect';
    tone?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
    height?: number;
    ringSize?: number;
    ringStroke?: number;
    indeterminate?: boolean;
    showLabel?: boolean;
    morphShapes?: M3ShapeName[];
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    height: number;
    variant: "linear" | "ring" | "morph";
    shape: "pill" | "rect";
    tone: "primary" | "secondary" | "success" | "warning" | "danger";
    value: number;
    indeterminate: boolean;
    ringSize: number;
    ringStroke: number;
    showLabel: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
