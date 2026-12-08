import type { M3ShapeName } from '../../styles/m3Shapes';
type __VLS_Props = {
    shape?: 'rect' | 'circle' | 'pill' | 'm3';
    m3Shape?: M3ShapeName;
    morphShapes?: M3ShapeName[];
    width?: string;
    height?: string;
    lines?: number;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    width: string;
    height: string;
    shape: "rect" | "circle" | "pill" | "m3";
    m3Shape: M3ShapeName;
    lines: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
