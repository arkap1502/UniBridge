/**
 * The two charts from the design deck, drawn as inline SVG so they stay sharp
 * and need no chart dependency: a teal line trend (axis 50–100) and teal bars.
 */

const AXIS = "#64748B";
const GRID = "#E2E8F0";
const BRAND = "#0EA5A4";

const W = 525;
const H = 326;
const PAD = { top: 14, right: 10, bottom: 28, left: 38 };

function ticks(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  for (let value = min; value <= max; value += step) out.push(value);
  return out;
}

export function ScoreTrendChart({
  data,
}: {
  data: ReadonlyArray<{ label: string; value: number }>;
}) {
  const min = 50;
  const max = 100;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (index: number) => PAD.left + (index * plotW) / Math.max(data.length - 1, 1);
  const y = (value: number) => PAD.top + ((max - value) / (max - min)) * plotH;
  const points = data.map((point, index) => `${x(index)},${y(point.value)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Score trend, last 7 days">
      {ticks(min, max, 10).map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke={GRID} strokeWidth="1" />
          <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="11" fill={AXIS}>
            {tick}
          </text>
        </g>
      ))}
      <polyline
        points={points}
        fill="none"
        stroke={BRAND}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {data.map((point, index) => (
        <circle
          key={point.label}
          cx={x(index)}
          cy={y(point.value)}
          r="4.5"
          fill={BRAND}
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
      ))}
      {data.map((point, index) => (
        <text
          key={`label-${point.label}`}
          x={x(index)}
          y={H - 8}
          textAnchor="middle"
          fontSize="11"
          fill={AXIS}
        >
          {point.label}
        </text>
      ))}
    </svg>
  );
}

export function DepartmentScoreChart({
  data,
}: {
  data: ReadonlyArray<{ label: string; value: number }>;
}) {
  const min = 0;
  const max = 100;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(data.length, 1);
  const barW = slot * 0.5;
  const y = (value: number) => PAD.top + ((max - value) / (max - min)) * plotH;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-full w-full"
      role="img"
      aria-label="Average score by department"
    >
      {ticks(0, 100, 25).map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke={GRID} strokeWidth="1" />
          <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="11" fill={AXIS}>
            {tick}
          </text>
        </g>
      ))}
      {data.map((item, index) => {
        const cx = PAD.left + slot * index + slot / 2;
        const top = y(item.value);
        return (
          <g key={item.label}>
            <rect x={cx - barW / 2} y={top} width={barW} height={y(min) - top} fill={BRAND} />
            <text x={cx} y={top - 8} textAnchor="middle" fontSize="12" fill="#12203A">
              {item.value}
            </text>
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill={AXIS}>
              {item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
