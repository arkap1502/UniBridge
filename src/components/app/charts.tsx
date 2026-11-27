/**
 * Charts drawn as inline SVG so they stay sharp and need no chart dependency.
 * One line trend, one bar chart, one ring and one mini bar strip.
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
  label = "Score trend, last 7 days",
}: {
  data: ReadonlyArray<{ label: string; value: number }>;
  label?: string;
}) {
  const min = 50;
  const max = 100;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (index: number) => PAD.left + (index * plotW) / Math.max(data.length - 1, 1);
  const y = (value: number) => PAD.top + ((max - value) / (max - min)) * plotH;
  const line = data.map((point, index) => `${x(index)},${y(point.value)}`).join(" ");
  const area = `${PAD.left},${y(min)} ${line} ${x(data.length - 1)},${y(min)}`;
  const last = data[data.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label={label}>
      <defs>
        <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={BRAND} stopOpacity="0.22" />
          <stop offset="100%" stopColor={BRAND} stopOpacity="0" />
        </linearGradient>
      </defs>

      {ticks(min, max, 10).map((tick) => (
        <g key={tick}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke={GRID}
            strokeWidth="1"
          />
          <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="11" fill={AXIS}>
            {tick}
          </text>
        </g>
      ))}

      <polygon points={area} fill="url(#trend-fill)" />
      <polyline
        points={line}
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
          r={index === data.length - 1 ? 5.5 : 4}
          fill={BRAND}
          stroke="#FFFFFF"
          strokeWidth="1.8"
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

      {last ? (
        <g>
          <rect
            x={x(data.length - 1) - 22}
            y={y(last.value) - 30}
            width="44"
            height="20"
            rx="6"
            fill="#12203A"
          />
          <text
            x={x(data.length - 1)}
            y={y(last.value) - 16}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#FFFFFF"
          >
            {last.value}%
          </text>
        </g>
      ) : null}
    </svg>
  );
}

export function DepartmentScoreChart({
  data,
  label = "Average score by department",
}: {
  data: ReadonlyArray<{ label: string; value: number }>;
  label?: string;
}) {
  const min = 0;
  const max = 100;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(data.length, 1);
  const barW = Math.min(slot * 0.48, 46);
  const y = (value: number) => PAD.top + ((max - value) / (max - min)) * plotH;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label={label}>
      <defs>
        <linearGradient id="bar-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0B7A75" />
        </linearGradient>
      </defs>

      {ticks(0, 100, 25).map((tick) => (
        <g key={tick}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke={GRID}
            strokeWidth="1"
          />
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
            <rect
              x={cx - barW / 2}
              y={top}
              width={barW}
              height={Math.max(y(min) - top, 1)}
              rx="6"
              fill="url(#bar-fill)"
            />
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

export function ProgressRing({
  value,
  size = 128,
  stroke = 11,
  caption,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  caption?: string;
  label?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.min(Math.max(value, 0), 100) / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={label ?? `${value}% complete`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={GRID}
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={BRAND}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
          />
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-[22px] leading-none font-bold text-ink">{value}%</span>
          {caption ? <span className="mt-1 text-[10.5px] text-slate-ink">{caption}</span> : null}
        </span>
      </div>
    </div>
  );
}

/** Compact horizontal bars, e.g. weekly practice volume or skill demand. */
export function MiniBars({
  data,
  max,
  tone = "teal",
}: {
  data: ReadonlyArray<{ label: string; value: number }>;
  /** Scale ceiling. Omit to scale to the tallest bar in `data`. */
  max?: number;
  tone?: "teal" | "amber" | "ink";
}) {
  const fill = { teal: "bg-teal", amber: "bg-amber", ink: "bg-ink" }[tone];
  const peak = Math.max(max ?? Math.max(...data.map((row) => row.value)), 1);

  return (
    <div className="flex h-[104px] items-end gap-2">
      {data.map((row) => (
        <div key={row.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className="tabular text-[10px] font-semibold text-slate-ink">{row.value}</span>
          <div
            className={`w-full rounded-t-[5px] ${row.value === peak ? "bg-teal" : `${fill} opacity-45`}`}
            style={{ height: `${Math.max((row.value / peak) * 68, 4)}px` }}
          />
          <span className="text-[10px] text-muted">{row.label}</span>
        </div>
      ))}
    </div>
  );
}
