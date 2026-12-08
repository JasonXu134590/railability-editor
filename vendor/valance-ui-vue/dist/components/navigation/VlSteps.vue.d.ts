import type { IconName } from '../icons/iconRegistry';
export interface StepItem {
    id: string | number;
    title: string;
    description?: string;
    icon?: IconName;
    status?: 'wait' | 'process' | 'finish' | 'error';
}
type __VLS_Props = {
    items: StepItem[];
    current?: number;
    direction?: 'horizontal' | 'vertical';
    tone?: 'primary' | 'secondary';
    clickable?: boolean;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (idx: number) => any;
    "update:current": (idx: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((idx: number) => any) | undefined;
    "onUpdate:current"?: ((idx: number) => any) | undefined;
}>, {
    tone: "primary" | "secondary";
    clickable: boolean;
    direction: "horizontal" | "vertical";
    current: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
