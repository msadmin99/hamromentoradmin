import { compileExpression } from "./safeMathEval";

const WIDTH = 280;
const HEIGHT = 160;
const PAD = 24;

/** Produces a small, self-contained <svg> string plotting either an
 * explicit `data` array or a compiled `equation` over [x_min, x_max]
 * (defaulting to -10..10) -- ported verbatim from
 * mobile/src/lib/graphPlot.ts (2026-12-08) so the Explanation
 * Builder's graph preview matches the student-facing renderer exactly.
 * Returns null if neither a usable equation nor data is present, so
 * the caller can show an honest "couldn't plot this" message instead
 * of a blank box. */
export function buildGraphSvg(content) {
  let points = [];

  if (content.data && content.data.length > 1) {
    points = content.data;
  } else if (content.equation) {
    const fn = compileExpression(content.equation);
    if (!fn) return null;
    const xMin = content.x_min ?? -10;
    const xMax = content.x_max ?? 10;
    const steps = 60;
    for (let i = 0; i <= steps; i += 1) {
      const x = xMin + ((xMax - xMin) * i) / steps;
      const y = fn(x);
      if (Number.isFinite(y)) points.push({ x, y });
    }
  }

  if (points.length < 2) return null;

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;

  const toSvgX = (x) => PAD + ((x - xMin) / xRange) * (WIDTH - 2 * PAD);
  const toSvgY = (y) => HEIGHT - PAD - ((y - yMin) / yRange) * (HEIGHT - 2 * PAD);

  const polyline = points.map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`).join(" ");
  const zeroY = yMin <= 0 && yMax >= 0 ? toSvgY(0) : null;
  const zeroX = xMin <= 0 && xMax >= 0 ? toSvgX(0) : null;

  return `<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" fill="none"/>
  ${zeroY !== null ? `<line x1="${PAD}" y1="${zeroY.toFixed(1)}" x2="${WIDTH - PAD}" y2="${zeroY.toFixed(1)}" stroke="#d1d5db" stroke-width="1"/>` : ""}
  ${zeroX !== null ? `<line x1="${zeroX.toFixed(1)}" y1="${PAD}" x2="${zeroX.toFixed(1)}" y2="${HEIGHT - PAD}" stroke="#d1d5db" stroke-width="1"/>` : ""}
  <polyline points="${polyline}" fill="none" stroke="#0b3fa0" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`;
}
