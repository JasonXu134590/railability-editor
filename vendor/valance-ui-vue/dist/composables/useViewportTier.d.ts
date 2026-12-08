export type ViewportTier = 'phone' | 'dual' | 'desktop';
export interface ViewportTierOptions {
    phoneMaxWidth?: number;
    dualMaxWidth?: number;
    fallbackWidth?: number;
}
export declare function detectViewportTier(width: number, phoneMaxWidth?: number, dualMaxWidth?: number): ViewportTier;
export declare function useViewportTier(options?: ViewportTierOptions): {
    viewportWidth: import("vue").Ref<number, number>;
    tier: import("vue").ComputedRef<ViewportTier>;
    isPhone: import("vue").ComputedRef<boolean>;
    isMobile: import("vue").ComputedRef<boolean>;
    isDual: import("vue").ComputedRef<boolean>;
    isDesktop: import("vue").ComputedRef<boolean>;
    sync: () => void;
};
