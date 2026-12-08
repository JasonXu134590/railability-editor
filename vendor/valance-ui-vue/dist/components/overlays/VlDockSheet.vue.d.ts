import type { IconName } from '../icons/iconRegistry';
import { type BottomDockItem } from '../navigation/VlBottomDock.vue';
export type DockSheetDetent = 'docked' | 'half' | 'full';
export interface DockSheetMorphState {
    detent: DockSheetDetent;
    height: number;
    expandRatio: number;
    morphFactor: number;
    inset: number;
    radius: number;
    isDragging: boolean;
}
type __VLS_Props = {
    detent?: DockSheetDetent;
    dockHeight?: number;
    peekHeight?: number;
    navHeight?: number;
    dockMargin?: number;
    halfRatio?: number;
    fullRatio?: number;
    floating?: boolean;
    contained?: boolean;
    title?: string;
    badge?: string;
    icon?: IconName;
    ariaLabel?: string;
    navItems?: BottomDockItem[];
    activeNav?: string;
};
declare var __VLS_1: {}, __VLS_6: {}, __VLS_21: {};
type __VLS_Slots = {} & {
    'dock-left'?: (props: typeof __VLS_1) => any;
} & {
    'dock-right'?: (props: typeof __VLS_6) => any;
} & {
    default?: (props: typeof __VLS_21) => any;
};
declare const __VLS_component: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:detent": (detent: DockSheetDetent) => any;
    "update:activeNav": (id: string) => any;
    "nav-select": (id: string) => any;
    "morph-state": (state: DockSheetMorphState) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:detent"?: ((detent: DockSheetDetent) => any) | undefined;
    "onUpdate:activeNav"?: ((id: string) => any) | undefined;
    "onNav-select"?: ((id: string) => any) | undefined;
    "onMorph-state"?: ((state: DockSheetMorphState) => any) | undefined;
}>, {
    icon: IconName;
    contained: boolean;
    detent: DockSheetDetent;
    dockHeight: number;
    peekHeight: number;
    dockMargin: number;
    halfRatio: number;
    fullRatio: number;
    floating: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithSlots<typeof __VLS_component, __VLS_Slots>;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
