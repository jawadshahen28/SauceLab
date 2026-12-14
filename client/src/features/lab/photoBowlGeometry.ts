// All coordinates in half-resolution photo space, not CSS pixels.
export const STAGE = { x: 0, y: -90, width: 768, height: 570 } as const;
export const INTERIOR = "M 176,181 C 176,142 269,111 384,111 C 499,111 592,142 592,181 C 590,216 503,246 384,246 C 265,246 178,216 176,181 Z";
export const FLOOR = { x: 384, y: 234 } as const;
// Top-of-cap anchors in the unchanged 143 × 250 object-contain bottle stage.
// Calibrated from the approved image alpha, including each image's letterboxing.
export const PHOTO_OUTLETS: Readonly<Record<string, { x: number; y: number }>> = {
 amba: {x:0,y:38.25}, barbecue: {x:.48,y:33.64}, 'hot-chili': {x:1.91,y:40.95},
 'hot-ketchup': {x:3.02,y:38.09}, ketchup: {x:.48,y:33}, mayonnaise: {x:3.18,y:30.46},
 mexicano: {x:.48,y:37.13}, mustard: {x:1.11,y:34.27}, 'sweet-chili': {x:-.48,y:32.05},
 'thousand-island': {x:1.43,y:30.94},
};
const keys = [[0,234,0,0],[25,234,43,7],[100,230,91,14],[200,220,135,23],[400,205,181,38],[1000,188,199,50]] as const;
export function visualFill(grams: number) {
 const g = Math.max(0, Math.min(1000, Number.isFinite(grams) ? grams : 0));
 const j = keys.findIndex(k => k[0] >= g); const b = keys[Math.max(0,j)]!, a = keys[Math.max(0,j-1)]!;
 const t = b[0] === a[0] ? 0 : (g-a[0])/(b[0]-a[0]);
 const lerp = (i:1|2|3) => a[i]+(b[i]-a[i])*t;
 return { cx:384, cy:lerp(1), rx:lerp(2), ry:lerp(3) };
}
export function clientToScene(svg: SVGSVGElement, x:number,y:number) {
 const matrix=svg.getScreenCTM(); if(!matrix) return null;
 return new DOMPoint(x,y).matrixTransform(matrix.inverse());
}
// Use the actual bottle neck after its rotation; do not derive from card position.
export function streamPath(from:{x:number;y:number}, to:{x:number;y:number}) {
 return `M ${from.x} ${from.y} C ${from.x} ${from.y+55}, ${to.x} ${to.y-45}, ${to.x} ${to.y}`;
}
