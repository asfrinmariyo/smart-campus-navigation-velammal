// Walkway graph and A* search
const key = (p) => p.join(",");
export function buildGraph(places) {
  const graph = new Map();
  const link = (a, b) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      if (!graph.has(key(p))) graph.set(key(p), { p, next: [] });
      graph.get(key(p)).next.push(key(q));
    }
  };
  const rows = [40, 0, -40];
  for (const z of rows) {
    const xs = [...new Set([-88, 0, 88, ...places.filter((p) => p.door[1] === z).map((p) => p.door[0])])].sort((a, b) => a - b);
    xs.slice(1).forEach((x, i) => link([xs[i], z], [x, z]));
  }
  for (const x of [-88, 0, 88]) rows.slice(1).forEach((z, i) => link([x, rows[i]], [x, z]));
  link([0, 80], [0, 40]);
  return graph;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function aStar(graph, from, to) {
  const start = key(from), goal = key(to);
  const open = new Set([start]), cost = { [start]: 0 }, came = {};
  const estimate = (k) => cost[k] + dist(graph.get(k).p, to);
  while (open.size) {
    let current = [...open].reduce((a, b) => (estimate(a) <= estimate(b) ? a : b));
    if (current === goal) {
      const path = [graph.get(current).p];
      while (came[current]) { current = came[current]; path.unshift(graph.get(current).p); }
      return path;
    }
    open.delete(current);
    for (const n of graph.get(current).next) {
      const c = cost[current] + dist(graph.get(current).p, graph.get(n).p);
      if (c < (cost[n] ?? Infinity)) { cost[n] = c; came[n] = current; open.add(n); }
    }
  }
  return [];
}
export const length = (path) => path.slice(1).reduce((s, p, i) => s + dist(path[i], p), 0);
export function directions(path, name) {
  const steps = [];
  let walked = 0;
  for (let i = 1; i < path.length; i++) {
    walked += dist(path[i - 1], path[i]);
    const a = path[i - 1], b = path[i], c = path[i + 1];
    const cross = c ? Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) : 0;
    if (!c) steps.push(`Walk ${Math.round(walked)} m. ${name} is here.`);
    else if (cross) { steps.push(`Walk ${Math.round(walked)} m, then turn ${cross > 0 ? "right" : "left"}.`); walked = 0; }
  }
  return steps;
}
