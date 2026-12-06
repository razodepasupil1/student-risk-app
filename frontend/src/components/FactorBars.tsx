import type { Factor } from "../types";

export default function FactorBars({ factors }: { factors: Factor[] }) {
  if (!factors.length) return null;
  return (
    <div>
      <h3>Why this prediction?</h3>
      <p className="muted small">Top factors compared with the average student. Red raises the estimated risk, green lowers it.</p>
      <ul className="factors">
        {factors.map((f) => (
          <li key={f.feature}>
            <div className="f-head">
              <span>{f.label}: <strong>{f.value}</strong></span>
              <span className={f.direction === "increases" ? "up" : "down"}>
                {f.direction === "increases" ? "raises risk" : "lowers risk"}
              </span>
            </div>
            <div className="bar-bg">
              <div className={`bar ${f.direction === "increases" ? "bar-up" : "bar-down"}`}
                   style={{ width: `${Math.max(6, f.relative * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
