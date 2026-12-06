import { useEffect, useState } from "react";
import { ApiError, getSchema, predict } from "../api";
import FactorBars from "../components/FactorBars";
import type { PredictionResult, Schema } from "../types";

type Values = Record<string, string>;
type Field = { key: string; label: string; hint?: string; required: boolean; step?: string };

const NUMERIC: Field[] = [
  { key: "shs_gwa", label: "SHS general weighted average", hint: "60 – 100", required: true, step: "0.1" },
  { key: "attendance_rate", label: "Attendance rate (%)", hint: "0 – 100", required: true, step: "0.1" },
  { key: "avg_quiz_score", label: "Average quiz score", hint: "0 – 100", required: true, step: "0.1" },
  { key: "lms_logins_per_week", label: "LMS logins per week", hint: "0 – 60", required: true, step: "1" },
  { key: "weekly_study_hours", label: "Weekly study hours (optional)", hint: "0 – 80", required: false, step: "0.1" },
  { key: "commute_minutes", label: "Commute time, minutes (optional)", hint: "0 – 300", required: false, step: "1" },
];
const YESNO = ["", "Yes", "No"];
const EMPTY: Values = {
  program: "", year_level: "", shs_strand: "", shs_gwa: "", attendance_rate: "", weekly_study_hours: "",
  works_part_time: "", commute_minutes: "", internet_access: "", monthly_family_income: "",
  lms_logins_per_week: "", avg_quiz_score: "", scholarship: "",
};
const SAMPLES: Record<string, Values> = {
  "Sample: struggling student": { program: "BSCS", year_level: "2", shs_strand: "TVL", shs_gwa: "84", attendance_rate: "65",
    weekly_study_hours: "3", works_part_time: "Yes", commute_minutes: "90", internet_access: "Mobile Data",
    monthly_family_income: "Below 10k", lms_logins_per_week: "6", avg_quiz_score: "58", scholarship: "No" },
  "Sample: doing well": { program: "BSIT", year_level: "3", shs_strand: "STEM", shs_gwa: "94", attendance_rate: "96",
    weekly_study_hours: "12", works_part_time: "No", commute_minutes: "20", internet_access: "Home WiFi",
    monthly_family_income: "40k-80k", lms_logins_per_week: "18", avg_quiz_score: "90", scholarship: "Yes" },
};

export default function Predict() {
  const [schema, setSchema] = useState<Schema | null>(null);
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [apiError, setApiError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { getSchema().then(setSchema).catch((e: ApiError) => setApiError(e.message)); }, []);

  const set = (k: string, v: string) => { setValues((p) => ({ ...p, [k]: v })); setErrors((p) => ({ ...p, [k]: "" })); };

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    for (const f of NUMERIC) {
      const raw = values[f.key].trim();
      const rule = schema?.numeric[f.key];
      if (!raw) { if (f.required) e[f.key] = "This field is required."; continue; }
      const n = Number(raw);
      if (Number.isNaN(n)) { e[f.key] = "Enter a number."; continue; }
      if (rule && (n < rule.min || n > rule.max)) e[f.key] = `Enter a value between ${rule.min} and ${rule.max}.`;
    }
    for (const k of ["program", "year_level", "shs_strand", "monthly_family_income", "works_part_time", "scholarship"])
      if (!values[k]) e[k] = "Please choose an option.";
    return e;
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setApiError(""); setResult(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    const num = (k: string) => (values[k].trim() === "" ? null : Number(values[k]));
    const payload = {
      program: values.program, year_level: Number(values.year_level), shs_strand: values.shs_strand,
      shs_gwa: num("shs_gwa"), attendance_rate: num("attendance_rate"), weekly_study_hours: num("weekly_study_hours"),
      works_part_time: values.works_part_time === "Yes" ? 1 : 0, commute_minutes: num("commute_minutes"),
      internet_access: values.internet_access || null, monthly_family_income: values.monthly_family_income,
      lms_logins_per_week: num("lms_logins_per_week"), avg_quiz_score: num("avg_quiz_score"),
      scholarship: values.scholarship === "Yes" ? 1 : 0,
    };
    setBusy(true);
    try {
      setResult(await predict(payload));
      setTimeout(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (err) {
      const ae = err as ApiError;
      setApiError(ae.message);
      if (ae.fieldErrors) setErrors((p) => ({ ...p, ...ae.fieldErrors }));
    } finally { setBusy(false); }
  }

  const select = (key: string, label: string, options: string[], required = true) => (
    <label className="field" key={key}>
      <span>{label}</span>
      <select value={values[key]} onChange={(e) => set(key, e.target.value)} aria-invalid={!!errors[key]}>
        <option value="">{required ? "Select…" : "Not provided"}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      {errors[key] && <em className="err">{errors[key]}</em>}
    </label>
  );

  return (
    <>
      <section className="card">
        <h1>Check a student's academic risk</h1>
        <p className="muted">Fill in the details below. No names or student IDs are needed.</p>
        <div className="samples">
          {Object.entries(SAMPLES).map(([name, v]) => (
            <button type="button" className="ghost" key={name} onClick={() => { setValues(v); setErrors({}); setResult(null); }}>{name}</button>
          ))}
          <button type="button" className="ghost" onClick={() => { setValues(EMPTY); setErrors({}); setResult(null); setApiError(""); }}>Clear</button>
        </div>
        <form onSubmit={onSubmit} noValidate>
          <div className="grid">
            {select("program", "Program", schema?.categorical.program ?? [])}
            {select("year_level", "Year level", ["1", "2", "3", "4"])}
            {select("shs_strand", "SHS strand", schema?.categorical.shs_strand ?? [])}
            {select("monthly_family_income", "Monthly family income", schema?.categorical.monthly_family_income ?? [])}
            {select("internet_access", "Internet access (optional)", schema?.categorical.internet_access ?? [], false)}
            {select("works_part_time", "Works part-time?", YESNO.slice(1))}
            {select("scholarship", "Scholarship?", YESNO.slice(1))}
            {NUMERIC.map((f) => (
              <label className="field" key={f.key}>
                <span>{f.label} <small className="muted">{f.hint}</small></span>
                <input type="number" inputMode="decimal" step={f.step} value={values[f.key]}
                       onChange={(e) => set(f.key, e.target.value)} aria-invalid={!!errors[f.key]} />
                {errors[f.key] && <em className="err">{errors[f.key]}</em>}
              </label>
            ))}
          </div>
          {apiError && <p className="alert" role="alert">{apiError}</p>}
          <button type="submit" disabled={busy || !schema}>{busy ? "Predicting…" : "Predict risk"}</button>
        </form>
      </section>

      {result && (
        <section className="card" id="result" aria-live="polite">
          <div className={`verdict ${result.label ? "v-high" : "v-low"}`}>
            <div>
              <div className="muted small">Prediction</div>
              <div className="big">{result.label_text}</div>
            </div>
            <div className="prob">
              <div className="big">{Math.round(result.probability * 100)}%</div>
              <div className="muted small">probability at risk · {result.risk_level} risk</div>
            </div>
          </div>
          <div className="bar-bg tall"><div className={`bar ${result.label ? "bar-up" : "bar-down"}`} style={{ width: `${result.probability * 100}%` }} /></div>
          <p>{result.message}</p>
          <FactorBars factors={result.factors} />
          <p className="muted small">
            {result.saved ? "This prediction was saved to the history (inputs only, no personal identifiers)." : "History is unavailable right now, so this prediction was not saved."}
          </p>
          <p className="muted small">{result.disclaimer}</p>
        </section>
      )}
    </>
  );
}
