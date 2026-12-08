import type { IconName } from '../icons/iconRegistry';
import type { M3ShapeName } from '../../styles/m3Shapes';
type __VLS_Props = {
    title: string;
    value: string | number;
    subtitle?: string;
    badge?: string;
    tone?: 'primary' | 'secondary' | 'neutral';
    badgeTone?: 'primary' | 'secondary' | 'neutral' | 'success';
    m3Shape?: M3ShapeName;
    icon?: IconName;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    tone: "primary" | "secondary" | "neutral";
    badgeTone: "primary" | "secondary" | "neutral" | "success";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
