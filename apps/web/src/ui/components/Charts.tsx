/** Graficos SVG propios (sin librerias). */
export const PALETTE = ['#5670cc', '#f68685', '#2fb67c', '#f0a92e', '#3ea6d8', '#9b6bd6', '#e46aa7', '#6c7a91'];

export function Donut({ data, center }: { data: { label: string; value: number }[]; center?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 70;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div>
      <svg viewBox="0 0 200 200" style={{ width: '100%', maxWidth: 240, display: 'block', margin: '0 auto' }}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="26" />
        {total > 0 &&
          data.map((d, i) => {
            const len = (d.value / total) * c;
            const el = (
              <circle key={i} cx="100" cy="100" r={r} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="26"
                strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} transform="rotate(-90 100 100)">
                <title>{`${d.label}: ${d.value}`}</title>
              </circle>
            );
            acc += len;
            return el;
          })}
        <text x="100" y="95" textAnchor="middle" fontSize="12" fill="var(--text-muted)">Total</text>
        <text x="100" y="116" textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--text)">{center ?? total}</text>
      </svg>
      <Legend labels={data.map((d) => d.label)} />
    </div>
  );
}

export function Bars({ labels, series, format = String }: { labels: string[]; series: { name: string; values: number[] }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const W = 600;
  const H = 240;
  const pad = 40;
  const gw = (W - pad) / Math.max(1, labels.length);
  const bw = Math.min(22, (gw - 8) / Math.max(1, series.length));
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 24}`} style={{ width: '100%' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={pad} x2={W} y1={H - t * (H - 10)} y2={H - t * (H - 10)} stroke="var(--border)" />
            <text x={pad - 6} y={H - t * (H - 10) + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">{format(Math.round(max * t))}</text>
          </g>
        ))}
        {labels.map((l, i) => (
          <g key={i}>
            {series.map((s, j) => {
              const v = s.values[i] ?? 0;
              const h = (v / max) * (H - 10);
              return (
                <rect key={j} x={pad + i * gw + (gw - bw * series.length) / 2 + j * bw} y={H - h} width={bw - 2} height={h} rx="3" fill={PALETTE[j % PALETTE.length]}>
                  <title>{`${s.name} · ${l}: ${format(v)}`}</title>
                </rect>
              );
            })}
            <text x={pad + i * gw + gw / 2} y={H + 16} textAnchor="middle" fontSize="11" fill="var(--text-muted)">{l}</text>
          </g>
        ))}
      </svg>
      {series.length > 1 && <Legend labels={series.map((s) => s.name)} />}
    </div>
  );
}

const Legend = ({ labels }: { labels: string[] }) => (
  <div className="legend">
    {labels.map((l, i) => <span key={i}><i style={{ background: PALETTE[i % PALETTE.length] }} />{l}</span>)}
  </div>
);
