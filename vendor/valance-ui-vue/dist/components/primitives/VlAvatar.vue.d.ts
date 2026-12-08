import { type M3ShapeName } from '../../styles/m3Shapes';
type __VLS_Props = {
    src?: string;
    name?: string;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    shape?: 'circle' | 'rect';
    m3Shape?: M3ShapeName;
    tone?: 'primary' | 'secondary' | 'neutral';
    status?: 'online' | 'busy' | 'offline' | null;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    status: "online" | "busy" | "offline" | null;
    name: string;
    size: "sm" | "md" | "lg" | "xl";
    shape: "circle" | "rect";
    tone: "primary" | "secondary" | "neutral";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
