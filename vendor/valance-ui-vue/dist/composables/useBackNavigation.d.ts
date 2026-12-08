import { type Ref } from 'vue';
export interface BackHandlerEntry {
    id: number;
    priority: number;
    order: number;
    handler: () => boolean | void;
}
/**
 * Dispatches a back action to the highest-priority / most-recently-opened active handler.
 * Returns `true` if a handler consumed the back event.
 */
export declare function dispatchBack(): boolean;
/** Clear all registered back handlers (primarily for test teardown or full app reset) */
export declare function clearBackHandlers(): void;
/**
 * Register an imperative Android-style back handler (LIFO + priority).
 * Returns an unregister function.
 */
export declare function registerBackHandler(handler: () => boolean | void, priority?: number): () => void;
/**
 * Reactive composable: automatically registers a back handler while `isActive` is true
 * (ideal for VlDialog, VlSheet, VlDockSheet, VlPushDrawer, VlCommandPalette, and mobile pickers).
 */
export declare function useBackHandler(isActive: Ref<boolean>, onBack: () => boolean | void, priority?: number): void;
export declare function useBackNavigation(): {
    registerBackHandler: typeof registerBackHandler;
    useBackHandler: typeof useBackHandler;
    dispatchBack: typeof dispatchBack;
    getStackSize: () => number;
};
