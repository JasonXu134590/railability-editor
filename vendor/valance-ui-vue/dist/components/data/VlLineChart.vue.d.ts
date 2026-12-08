export interface ChartPoint {
    x: number;
    y: number;
    ciLow?: number;
    ciHigh?: number;
}
export interface ChartMarkerPoint {
    x: number;
    y: number;
    label?: string;
}
export interface ChartSeriesInput {
    key: string;
    name: string;
    unit?: string;
    color?: string;
    points: ChartPoint[];
    baselinePoints?: ChartPoint[];
    markers?: ChartMarkerPoint[];
    areaFill?: boolean;
    hidden?: boolean;
}
export interface ChartReferenceLine {
    x?: number;
    y?: number;
    label?: string;
    tone?: 'primary' | 'secondary' | 'neutral';
}
type __VLS_Props = {
    series: ChartSeriesInput[];
    title?: string;
    height?: number;
    showScrubber?: boolean;
    showLegend?: boolean;
    xFormatter?: (x: number) => string;
    yFormatter?: (y: number) => string;
    referenceLines?: ChartReferenceLine[];
    emptyText?: string;
};
declare const _default: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    hover: (payload: {
        x: number | null;
    }) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onHover?: ((payload: {
        x: number | null;
    }) => any) | undefined;
}>, {
    height: number;
    showScrubber: boolean;
    showLegend: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
export default _default;
