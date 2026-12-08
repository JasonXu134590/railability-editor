import { type Ref } from 'vue';
export interface PushDrawerGestureOptions {
    isOpen: Ref<boolean>;
    setOpen: (open: boolean) => void;
    drawerWidth: Ref<number>;
    hasLeft?: Ref<boolean>;
    isRightOpen?: Ref<boolean>;
    setRightOpen?: (open: boolean) => void;
    rightDrawerWidth?: Ref<number>;
    hasRight?: Ref<boolean>;
    enabled?: Ref<boolean>;
    ignoreSelector?: string;
    /** Edge activation zone in px when closed (default unrestricted swipe anywhere) */
    edgeZone?: number;
    openVelocity?: number;
    snapThreshold?: number;
    animMs?: number;
}
/** Analytic approximation of gentle deceleration cubic-bezier(0.2, 0.6, 0.3, 1) via 5 Newton iterations */
export declare function easeNonlinear(t: number): number;
export declare function usePushDrawerGesture(options: PushDrawerGestureOptions): {
    progress: Ref<number, number>;
    rightProgress: Ref<number, number>;
    isDragging: Ref<boolean, boolean>;
    velocity: Ref<number, number>;
    animateTo: (target: number) => void;
    onPointerDown: (e: PointerEvent) => void;
    onClickCapture: (e: MouseEvent) => void;
};
