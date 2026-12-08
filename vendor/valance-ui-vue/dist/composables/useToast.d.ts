export type ToastTone = 'info' | 'success' | 'warning' | 'error';
export interface ToastMessage {
    id: number;
    text: string;
    tone: ToastTone;
}
export declare function useToast(): {
    toast: Readonly<import("vue").Ref<{
        readonly id: number;
        readonly text: string;
        readonly tone: ToastTone;
    } | null, {
        readonly id: number;
        readonly text: string;
        readonly tone: ToastTone;
    } | null>>;
    show: (text: string, tone?: ToastTone, duration?: number) => void;
    info: (text: string, duration?: number) => void;
    success: (text: string, duration?: number) => void;
    warning: (text: string, duration?: number) => void;
    error: (text: string, duration?: number) => void;
    dismiss: () => void;
};
