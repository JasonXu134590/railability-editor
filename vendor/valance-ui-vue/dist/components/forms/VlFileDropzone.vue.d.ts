export interface DroppedFileItem {
    name: string;
    size: number;
    type: string;
    raw: File;
}
type __VLS_Props = {
    accept?: string;
    multiple?: boolean;
    disabled?: boolean;
    title?: string;
    subtitle?: string;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (files: DroppedFileItem[]) => any;
    remove: (index: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((files: DroppedFileItem[]) => any) | undefined;
    onRemove?: ((index: number) => any) | undefined;
}>, {
    disabled: boolean;
    multiple: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
