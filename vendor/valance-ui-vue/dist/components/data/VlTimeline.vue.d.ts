import type { IconName } from '../icons/iconRegistry';
export interface TimelineItem {
    id: string | number;
    time: string;
    title: string;
    subtitle?: string;
    badge?: string;
    tone?: 'primary' | 'secondary' | 'neutral' | 'success' | 'warning' | 'danger';
    icon?: IconName;
    group?: string;
}
export interface TimelineGroup {
    key: string;
    label: string;
    count?: number | string;
    items: TimelineItem[];
}
type __VLS_Props = {
    items?: TimelineItem[];
    groups?: TimelineGroup[];
    activeId?: string | number | null;
    clickable?: boolean;
    tone?: 'primary' | 'secondary';
    emptyText?: string;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: TimelineItem) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((item: TimelineItem) => any) | undefined;
}>, {
    tone: "primary" | "secondary";
    clickable: boolean;
    items: TimelineItem[];
    groups: TimelineGroup[];
    activeId: string | number | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
