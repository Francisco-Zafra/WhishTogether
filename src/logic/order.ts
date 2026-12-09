// Orden manual (= prioridad) con índices fraccionarios numéricos.
// Menor `order` = más arriba. Al mover un elemento solo se actualiza su `order`.

export const ORDER_STEP = 1024;
const MIN_GAP = 1e-6;

export function orderAtEnd(orders: number[]): number {
  return orders.length ? Math.max(...orders) + ORDER_STEP : ORDER_STEP;
}

export function orderAtStart(orders: number[]): number {
  return orders.length ? Math.min(...orders) - ORDER_STEP : ORDER_STEP;
}

/** Valor entre dos vecinos (cualquiera puede faltar). */
export function orderBetween(prev: number | undefined, next: number | undefined): number {
  if (prev === undefined && next === undefined) return ORDER_STEP;
  if (prev === undefined) return (next as number) - ORDER_STEP;
  if (next === undefined) return prev + ORDER_STEP;
  return (prev + next) / 2;
}

/**
 * Calcula el nuevo `order` del elemento que se mueve de `from` a `to` dentro de `orders`
 * (ya ordenados). Devuelve también si hace falta renormalizar porque se agotó la precisión.
 */
export function orderForMove(orders: number[], from: number, to: number): { order: number; rebalance: boolean } {
  const rest = orders.slice();
  rest.splice(from, 1);
  const prev = to > 0 ? rest[to - 1] : undefined;
  const next = to < rest.length ? rest[to] : undefined;
  const order = orderBetween(prev, next);
  const rebalance =
    (prev !== undefined && Math.abs(order - prev) < MIN_GAP) || (next !== undefined && Math.abs(next - order) < MIN_GAP);
  return { order, rebalance };
}

/** Reparte de nuevo los valores con paso fijo (para cuando se agota la precisión). */
export function rebalance(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * ORDER_STEP);
}

export function moveInArray<T>(arr: T[], from: number, to: number): T[] {
  const copy = arr.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}
