// MISSION: SHAPE SHIFT

type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'rect'; width: number; height: number }
  | { kind: 'triangle'; base: number; height: number };

/** area(shape) → circle: Math.PI * r², rect: width * height, triangle: base * height / 2 */
function area(shape: Shape): number {
  return 0;
}

/** totalArea(shapes) → the sum of all areas (0 for an empty list) */
function totalArea(shapes: Shape[]): number {
  return 0;
}
