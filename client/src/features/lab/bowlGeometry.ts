export const BOWL_SCENE = {
  width: 640,
  height: 384,
  imageHeight: 426.6667,
  viewBox: '0 0 640 384',
} as const;

export const BOWL_INTERIOR_CLIP_PATH =
  'M144 145 C177 107 244 87 320 87 C397 87 464 107 496 145 C464 168 397 184 320 185 C243 184 176 168 144 145Z';

export const BOWL_FOREGROUND_RIM_CLIP_PATH =
  'M137 145 C174 176 241 192 320 195 C401 192 467 176 503 145 C497 188 478 231 450 257 C420 282 374 294 320 295 C266 294 220 282 190 257 C162 231 143 188 137 145Z';

export const BOWL_SURFACE = {
  centerX: 320,
  floorY: 185,
  halfWidth: 180,
  depth: 40,
  maxDepositOffset: 48,
} as const;

export const BOWL_STIR_AREA = {
  centerX: BOWL_SURFACE.centerX,
  centerY: 162,
  radiusX: 108,
  radiusY: 20,
} as const;

export function bowlFloorY(x: number) {
  const fraction = Math.min(1, Math.abs(x - BOWL_SURFACE.centerX) / BOWL_SURFACE.halfWidth);
  return BOWL_SURFACE.floorY - BOWL_SURFACE.depth * fraction * fraction;
}

export function bowlSurfaceRadii(scale: number, dry = false) {
  return {
    rx: 3 + scale * (dry ? 98 : 160),
    ry: 2 + scale * (dry ? 18 : 26),
  };
}
