interface Props {
  points: number[];
  width?: number;
  height?: number;
}

export default function Sparkline({ points, width = 280, height = 64 }: Props) {
  if (points.length === 0) {
    return <div className="flex h-16 items-center justify-center text-xs text-text-muted">Ma'lumot yo'q</div>;
  }
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = max - min || 1;
  const step = width / Math.max(points.length - 1, 1);

  const path = points
    .map((p, i) => {
      const x = i * step;
      const y = height - ((p - min) / range) * height;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const areaPath = `${path} L${width},${height} L0,${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="w-full">
      <path d={areaPath} fill="rgba(16,185,129,0.12)" stroke="none" />
      <path d={path} fill="none" stroke="#10B981" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
