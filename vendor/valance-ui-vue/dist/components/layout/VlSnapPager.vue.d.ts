type SlideDirection = 'next' | 'prev';
type PagerTransition = 'slide' | 'fade';
/**
 * Interruptible GPU pager supporting horizontal slide and subtle-scale crossfade transitions.
 *
 * - Keeps visited / declared pages persistently mounted inside `.is-parked` layers
 *   so tab switches never trigger Frame-0 subtree mounts or heavy repaints.
 * - Alternates ping-pong GPU `@keyframes` synchronously and reads live transform
 *   position on interruption with zero frame gap.
 */
type __VLS_Props = {
    modelValue: string;
    /** Ordered page IDs used both for direction inference and background pre-warming */
    pages?: string[];
    /** Optional explicit direction override ('next' | 'prev') */
    direction?: SlideDirection;
    /** Transition style: horizontal slide ('slide') or subtle-scale crossfade ('fade') */
    transition?: PagerTransition;
    /** Pre-mount declared pages quietly after initial mount to avoid Frame-0 hitching */
    preload?: boolean;
    ariaLabel?: string;
};
declare var __VLS_1: {
    pageId: string;
    active: boolean;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    transition: PagerTransition;
    pages: string[];
    preload: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
