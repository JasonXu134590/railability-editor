export interface SplitResizeOptions {
    side: 'left' | 'right';
    getWidth: () => number;
    setWidth: (next: number) => void;
    minWidth: number;
    maxWidth: number;
    defaultWidth: number;
    getMaxAllowed?: () => number;
}
export declare function useSplitResize(options: SplitResizeOptions): {
    isDragging: import("vue").Ref<boolean, boolean>;
    startDrag: (e: PointerEvent) => void;
    resetWidth: () => void;
};
