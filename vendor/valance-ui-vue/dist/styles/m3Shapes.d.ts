/**
 * Material 3 Expressive 35 Geometric Shapes (+ Canonical Rect)
 * All paths use a normalized 0 0 100 100 SVG viewBox, zero box-shadow, zero medium CSS border-radius.
 */
export type M3ShapeName = 'circle' | 'square' | 'slanted' | 'arch' | 'semicircle' | 'oval' | 'pill' | 'triangle' | 'arrow' | 'fan' | 'diamond' | 'clamshell' | 'pentagon' | 'gem' | 'very-sunny' | 'sunny' | 'cookie-4' | 'cookie-6' | 'cookie-7' | 'cookie-9' | 'cookie-12' | 'clover-4' | 'clover-8' | 'burst' | 'soft-burst' | 'boom' | 'soft-boom' | 'flower' | 'puffy' | 'puffy-diamond' | 'ghost' | 'pixel-circle' | 'pixel-triangle' | 'bun' | 'heart' | 'rect';
export type M3ShapeCategory = 'basic' | 'polygon' | 'scalloped' | 'organic' | 'expressive';
export interface M3ShapeMeta {
    id: M3ShapeName;
    label: string;
    zhLabel: string;
    category: M3ShapeCategory;
    path: string;
}
export declare const M3_SHAPE_CANONICAL_RECT: M3ShapeMeta;
/** Complete array of the 35 Material 3 Expressive shapes. */
export declare const M3_EXPRESSIVE_SHAPES: M3ShapeMeta[];
/** All 36 available geometric shapes in Valance UI (35 M3 Expressive + canonical rect). */
export declare const ALL_M3_SHAPES: M3ShapeMeta[];
export declare const M3_SHAPE_MAP: Record<M3ShapeName, M3ShapeMeta>;
export declare function getM3ShapePath(shape: M3ShapeName): string;
export { getSampledM3Loop as getM3ShapePoints, interpolateM3ShapePath as morphM3ShapePath } from './m3ShapeMorph';
