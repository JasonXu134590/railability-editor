export interface WidthTransitionOptions {
    getScroller: () => HTMLElement | null;
    getWidthPx: () => number;
    getNextWidthPx: () => number;
    paragraphSelector?: string;
}
export declare function useWidthTransition(): {
    isWidthMorphing: import("vue").Ref<boolean, boolean>;
    runWidthTransition: (commit: () => void, options: WidthTransitionOptions) => void;
};
