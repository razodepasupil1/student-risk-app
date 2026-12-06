import { useEffect, useState } from "react";
import { ApiError, getHistory } from "../api";
import type { HistoryItem } from "../types";

export default function History() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState("");

  const load = () => {
    setError("");
    getHistory().then((r) => setItems(r.items)).catch((e: ApiError) => setError(e.message));
  };
  useEffect(load, []);

  return (
    <section className="card">
      <div className="row">
        <h1>Prediction history</h1>
        <button className="ghost" onClick={load}>Refresh</button>
      </div>
      <p className="muted">The 25 most recent predictions made with this app (inputs only, no names or IDs).</p>
      {error && <p className="alert" role="alert">{error}</p>}
      {!error && items === null && <p>Loading…</p>}
      {items && items.length === 0 && <p>No predictions yet. Make one on the Predict page.</p>}
      {items && items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th>Program</th><th>Year</th><th>Attendance</th><th>Quiz</th><th>Result</th><th>Probability</th></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>{new Date(i.created_at).toLocaleString()}</td>
                  <td>{String(i.inputs.program)}</td>
                  <td>{String(i.inputs.year_level)}</td>
                  <td>{String(i.inputs.attendance_rate)}%</td>
                  <td>{String(i.inputs.avg_quiz_score)}</td>
                  <td><span className={`pill ${i.label ? "p-high" : "p-low"}`}>{i.label ? "At risk" : "Not at risk"}</span></td>
                  <td>{Math.round(i.probability * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
