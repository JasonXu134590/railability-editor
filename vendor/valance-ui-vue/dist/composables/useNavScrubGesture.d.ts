export interface NavScrubItemMetric {
    index: number;
    start: number;
    size: number;
    center: number;
    disabled: boolean;
}
export interface NavContainerFollowConfig {
    /** Maximum container shift along primary drag axis in px (default 6) */
    maxPrimary?: number;
    /** Maximum container shift along perpendicular axis in px (default 3) */
    maxCross?: number;
}
export interface NavScrubGestureOptions {
    axis: 'x' | 'y';
    getContainer: () => HTMLElement | null;
    getItems: () => (HTMLElement | null)[];
    isDisabled?: (index: number) => boolean;
    getActiveIndex?: () => number;
    /** Optional group-scoping predicate: return allowed item indices for the group containing startIndex */
    getGroupIndices?: (startIndex: number) => number[] | null;
    /** Require touch hold or active-item grab inside vertically scrollable lists */
    scrollSafeTouch?: boolean;
    /** Optional Liquid-Glass-style subtle container positional follow (floating bars only) */
    containerFollow?: NavContainerFollowConfig | false;
    /** Optional bounded rubber-band overshoot in px past the first/last item (never infinite, default 0) */
    maxOvershoot?: number;
    onHoverChange?: (index: number | null) => void;
    onCommit: (index: number, event: PointerEvent) => void;
}
/**
 * Unified pointer scrub/drag gesture composable for horizontal & vertical nav bars.
 * - Strict hard-clamped bounds within the active group (zero out-of-bounds overflow).
 * - Geometric overlap detection (>= 45% coverage) so inverted text ink never lingers after the indicator moves away.
 * - Optional strictly capped Liquid-Glass-style container micro-displacement (pure position, zero scale/glass).
 */
export declare function useNavScrubGesture(options: NavScrubGestureOptions): {
    pressed: import("vue").Ref<boolean, boolean>;
    dragging: import("vue").Ref<boolean, boolean>;
    hoverIndex: import("vue").Ref<number | null, number | null>;
    coveredIndex: import("vue").Ref<number | null, number | null>;
    dragStartPos: import("vue").Ref<number | null, number | null>;
    dragSize: import("vue").Ref<number | null, number | null>;
    pressTargetPos: import("vue").Ref<number | null, number | null>;
    pressTargetSize: import("vue").Ref<number | null, number | null>;
    followX: import("vue").Ref<number, number>;
    followY: import("vue").Ref<number, number>;
    onPointerDown: (e: PointerEvent, itemIndex?: number) => void;
    consumeSuppressedClick: () => boolean;
};
