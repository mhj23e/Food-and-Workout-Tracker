export default function Ring({ pct, color, size = 44, width = 6 }: { pct: number; color: string; size?: number; width?: number }) {
  const r = (size - width) / 2;
  const C = 2 * Math.PI * r;
  const h = size / 2;
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={h} cy={h} r={r} fill="none" stroke={color} strokeOpacity=".2" strokeWidth={width} />
      {pct > 0 && (
        <circle
          cx={h}
          cy={h}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={`${(C * Math.min(1, pct)).toFixed(2)} ${C.toFixed(2)}`}
          transform={`rotate(-90 ${h} ${h})`}
          style={{ transition: "stroke-dasharray .4s ease" }}
        />
      )}
    </svg>
  );
}
