import { useEffect, useState } from "react";
import { ApiError, getModelInfo } from "../api";
import type { ModelInfo } from "../types";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const nice = (s: string) => s.replace(/_/g, " ");

export default function About() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { getModelInfo().then(setInfo).catch((e: ApiError) => setError(e.message)); }, []);

  if (error) return <p className="alert" role="alert">{error}</p>;
  if (!info) return <p>Loading…</p>;

  const m = info.test_metrics;
  const [[tn, fp], [fn, tp]] = info.confusion_matrix;
  const imp = Object.entries(info.permutation_importance).filter(([, v]) => v > 0).slice(0, 8);
  const maxImp = Math.max(...imp.map(([, v]) => v), 0.0001);
  const cols = ["model", "recall", "precision", "f1", "roc_auc", "accuracy"];

  return (
    <>
      <section className="card">
        <h1>About the model</h1>
        <p>
          This app uses a <strong>{info.model_name}</strong> classifier ({Object.entries(info.model_params).map(([k, v]) => `${k}=${String(v)}`).join(", ")}) to
          estimate whether a student is at risk academically. It was selected from four tuned algorithms because it had the
          highest cross-validated F1 for the at-risk class (CV F1 = {info.cv_f1_at_risk.toFixed(3)}), and the final result was
          measured once on a held-out test set.
        </p>
        <dl className="facts">
          <div><dt>Dataset</dt><dd>{info.dataset}</dd></div>
          <div><dt>Rows</dt><dd>{info.n_rows} total · {info.n_train} train · {info.n_test} test</dd></div>
          <div><dt>At-risk share</dt><dd>{pct(info.class_balance_at_risk)}</dd></div>
        </dl>
      </section>

      <section className="card">
        <h2>Test performance</h2>
        <div className="metrics">
          {[["Recall (at risk)", m.recall], ["Precision (at risk)", m.precision], ["F1 (at risk)", m.f1],
            ["Macro F1", m.f1_macro], ["ROC-AUC", m.roc_auc], ["Accuracy", m.accuracy]].map(([k, v]) => (
            <div className="metric" key={String(k)}><div className="big">{(v as number).toFixed(3)}</div><div className="muted small">{k}</div></div>
          ))}
        </div>
        <p className="muted small">Recall matters most: missing a struggling student is worse than a false alarm.</p>
        <h3>Confusion matrix (test set)</h3>
        <table className="cm">
          <thead><tr><th></th><th>Predicted: not at risk</th><th>Predicted: at risk</th></tr></thead>
          <tbody>
            <tr><th>Actually not at risk</th><td>{tn}</td><td>{fp}</td></tr>
            <tr><th>Actually at risk</th><td>{fn}</td><td>{tp}</td></tr>
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Models compared (test set)</h2>
        <div className="table-wrap">
          <table>
            <thead><tr>{cols.map((c) => <th key={c}>{nice(c)}</th>)}</tr></thead>
            <tbody>
              {info.model_comparison_test.map((r) => (
                <tr key={String(r.model)} className={r.model === info.model_name ? "sel" : ""}>
                  {cols.map((c) => <td key={c}>{typeof r[c] === "number" ? (r[c] as number).toFixed(3) : String(r[c])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>What matters most</h2>
        <p className="muted small">Permutation importance: how much the F1 score drops when a feature is shuffled.</p>
        <ul className="factors">
          {imp.map(([k, v]) => (
            <li key={k}><div className="f-head"><span>{nice(k)}</span><span className="muted">{v.toFixed(3)}</span></div>
              <div className="bar-bg"><div className="bar bar-info" style={{ width: `${(v / maxImp) * 100}%` }} /></div></li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Limits, fairness and privacy</h2>
        <ul className="plain">
          <li>The data is synthetic, so results are not real-world facts.</li>
          <li>Family income and internet access are sensitive attributes; using them could disadvantage some students. The tool should support an adviser's judgement, never replace it or be used for punishment.</li>
          <li>The model misses some at-risk students and raises false alarms, as the confusion matrix shows.</li>
          <li>The app collects no names or student IDs and stores only the form inputs and the prediction, in line with the Data Privacy Act of 2012 (RA 10173).</li>
        </ul>
        <p className="muted small">{info.disclaimer}</p>
      </section>
    </>
  );
}
