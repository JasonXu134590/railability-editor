export interface IconNode {
    tag: 'path' | 'circle' | 'rect' | 'line' | 'polygon';
    attrs: Record<string, string | number>;
}
export type BuiltinIconName = 'files' | 'search' | 'folder' | 'folder-open' | 'doc' | 'book' | 'tree' | 'tiles' | 'chevron-right' | 'chevron-left' | 'chevron-down' | 'chevron-up' | 'close' | 'panel-left' | 'panel-right' | 'sun' | 'moon' | 'comment' | 'settings' | 'expand' | 'collapse' | 'arrow-left' | 'arrow-right' | 'arrow-up' | 'arrow-down' | 'reset' | 'refresh' | 'curve' | 'clock' | 'flask' | 'calendar' | 'biotech' | 'sliders' | 'plus' | 'minus' | 'pill' | 'edit' | 'trash' | 'play' | 'check' | 'download' | 'upload' | 'bell' | 'home' | 'menu' | 'external-link' | 'link' | 'compass' | 'copy' | 'share' | 'filter' | 'sort' | 'more-horizontal' | 'more-vertical' | 'eye' | 'eye-off' | 'lock' | 'unlock' | 'pin' | 'bookmark' | 'heart' | 'star' | 'send' | 'info' | 'warning' | 'alert-circle' | 'check-circle' | 'help-circle' | 'sparkles' | 'code' | 'terminal' | 'tag' | 'hash' | 'layers' | 'palette' | 'type' | 'layout' | 'smartphone' | 'tablet' | 'monitor' | 'grid' | 'list' | 'user' | 'archive' | 'rss' | 'github' | 'mail' | 'globe' | 'gesture';
export type IconName = BuiltinIconName | (string & {});
export declare const ICON_REGISTRY: Record<string, IconNode[]>;
export interface IconCategory {
    id: string;
    label: string;
    icons: BuiltinIconName[];
}
export declare const ICON_CATEGORIES: IconCategory[];
export declare function registerIcons(custom: Record<string, IconNode[]>): void;
export declare function getAllIconNames(): string[];
