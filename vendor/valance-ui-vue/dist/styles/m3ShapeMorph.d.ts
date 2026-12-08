import { type M3ShapeName } from './m3Shapes';
export interface MorphPoint {
    x: number;
    y: number;
}
export declare function getSampledM3Loop(shape: M3ShapeName | string): MorphPoint[];
export declare function sampleRawPathToLoop(d: string): MorphPoint[];
export declare function loopToSvgPath(pts: MorphPoint[]): string;
export declare function interpolateLoops(from: MorphPoint[], to: MorphPoint[], t: number): MorphPoint[];
export declare function interpolateM3ShapePath(fromShape: M3ShapeName | string, toShape: M3ShapeName | string, t: number): string;
/** Expressive springy ease helper for M3E shape morphing. */
export declare function expressiveMorphEase(t: number): number;
