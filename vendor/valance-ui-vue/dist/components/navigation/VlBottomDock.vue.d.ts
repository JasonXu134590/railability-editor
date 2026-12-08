import type { IconName } from '../icons/iconRegistry';
export interface BottomDockItem {
    id: string;
    label: string;
    icon: IconName;
    badge?: string | number;
}
type __VLS_Props = {
    modelValue: string;
    items: BottomDockItem[];
    variant?: 'capsule' | 'bar';
    contained?: boolean;
    embedded?: boolean;
    width?: string;
    ariaLabel?: string;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (id: string) => any;
    "press-change": (pressed: boolean) => any;
    "drag-follow": (offset: {
        x: number;
        y: number;
        dragging: boolean;
    }) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((id: string) => any) | undefined;
    "onPress-change"?: ((pressed: boolean) => any) | undefined;
    "onDrag-follow"?: ((offset: {
        x: number;
        y: number;
        dragging: boolean;
    }) => any) | undefined;
}>, {
    width: string;
    variant: "capsule" | "bar";
    embedded: boolean;
    contained: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
