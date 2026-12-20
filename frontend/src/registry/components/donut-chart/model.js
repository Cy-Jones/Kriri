export const DONUT_SIZE = 200;
const CENTER = DONUT_SIZE / 2;

const point = (radius, degrees) => {
  const radians = (degrees * Math.PI) / 180;
  return [CENTER + radius * Math.sin(radians), CENTER - radius * Math.cos(radians)];
};

/**
 * Lays segments clockwise from 12 o'clock as round-capped arcs (beui.dev/charts/donut-chart).
 */
export function buildDonut(segments, { radius, thickness, gap }) {
  const valid = (segments || []).filter(
    (segment) => Number.isFinite(segment.value) && segment.value > 0,
  );
  const total = valid.reduce((sum, segment) => sum + segment.value, 0);
  const capDegrees = (thickness / 2 / radius) * (180 / Math.PI);
  const single = valid.length === 1;
  let cursor = 0;

  const placed = valid.map((segment) => {
    const share = total ? segment.value / total : 0;
    const sweep = share * 360;
    const inset = single ? 0 : gap / 2 + capDegrees;
    const start = cursor + inset;
    const end = Math.max(start + 0.01, cursor + sweep - inset);
    cursor += sweep;
    let path;
    if (single) {
      const [x1, y1] = point(radius, 0);
      const [x2, y2] = point(radius, 180);
      path = `M ${x1} ${y1} A ${radius} ${radius} 0 1 1 ${x2} ${y2} A ${radius} ${radius} 0 1 1 ${x1} ${y1}`;
    } else {
      const [x1, y1] = point(radius, start);
      const [x2, y2] = point(radius, end);
      path = `M ${x1} ${y1} A ${radius} ${radius} 0 ${end - start > 180 ? 1 : 0} 1 ${x2} ${y2}`;
    }
    return { ...segment, share, path };
  });

  return { placed, total };
}
