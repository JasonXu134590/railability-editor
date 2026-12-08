import type { IconName } from '../icons/iconRegistry';
export interface SegmentOption<V extends string = string> {
    value: V;
    label: string;
    icon?: IconName;
    title?: string;
    ariaLabel?: string;
}
declare const _default: <T extends string = string>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_expose?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: __VLS_PrettifyLocal<Pick<Partial<{}> & Omit<{
        readonly onSelect?: ((value: T, event: MouseEvent) => any) | undefined;
        readonly "onUpdate:modelValue"?: ((value: T) => any) | undefined;
    } & import("vue").VNodeProps & import("vue").AllowedComponentProps & import("vue").ComponentCustomProps, never>, "onSelect" | "onUpdate:modelValue"> & {
        modelValue: T;
        options: SegmentOption<T>[];
        size?: "sm" | "md";
        surface?: "activity" | "surface" | "base";
        fullWidth?: boolean;
        variant?: "sliding" | "morph-grid";
        columns?: number;
        ariaLabel?: string;
    } & Partial<{}>> & import("vue").PublicProps;
    expose(exposed: import("vue").ShallowUnwrapRef<{}>): void;
    attrs: any;
    slots: {};
    emit: {
        (e: "update:modelValue", value: T): void;
        (e: "select", value: T, event: MouseEvent): void;
    };
}>) => import("vue").VNode & {
    __ctx?: Awaited<typeof __VLS_setup>;
};
export default _default;
type __VLS_PrettifyLocal<T> = {
    [K in keyof T]: T[K];
} & {};
