"""Per-student explanation: which inputs pushed the prediction toward / away from 'at risk'."""
import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline

LABELS = {
    "shs_gwa": ("SHS general average", "%"), "attendance_rate": ("Attendance rate", "%"),
    "avg_quiz_score": ("Average quiz score", ""), "lms_logins_per_week": ("LMS logins per week", ""),
    "weekly_study_hours": ("Weekly study hours", " h"), "commute_minutes": ("Commute time", " min"),
    "year_level": ("Year level", ""), "works_part_time": ("Works part-time", ""),
    "scholarship": ("Scholarship", ""), "program": ("Program", ""), "shs_strand": ("SHS strand", ""),
    "internet_access": ("Internet access", ""), "monthly_family_income": ("Family income", ""),
    "academic_index": ("Academic index (SHS + quiz)", ""), "engagement_score": ("Engagement (attendance x LMS)", ""),
}
NOMINAL = ["program", "shs_strand", "internet_access"]


def _dense(a):
    return a.toarray() if hasattr(a, "toarray") else np.asarray(a)


class Explainer:
    def __init__(self, model, background: pd.DataFrame):
        self.fe = model.named_steps["fe"]
        self.prep = model.named_steps["prep"]
        self.clf = model.named_steps["clf"]
        self.supported = hasattr(self.clf, "coef_")
        names = [n.split("__", 1)[-1] for n in self.prep.get_feature_names_out()]
        self.owner = [next((f for f in NOMINAL if n.startswith(f + "_")), n) for n in names]
        self.mean = _dense(self.prep.transform(self.fe.transform(background))).mean(axis=0)
        if self.supported:
            self.coef = self.clf.coef_.ravel()

    def explain(self, row: pd.DataFrame, top_k: int = 5):
        if not self.supported:
            return []
        fe_row = self.fe.transform(row)
        x = _dense(self.prep.transform(fe_row))[0]
        contrib = self.coef * (x - self.mean)  # linear SHAP, in log-odds
        agg: dict[str, float] = {}
        for owner, c in zip(self.owner, contrib):
            agg[owner] = agg.get(owner, 0.0) + float(c)
        top = sorted(agg.items(), key=lambda kv: abs(kv[1]), reverse=True)[:top_k]
        biggest = max((abs(v) for _, v in top), default=1.0) or 1.0
        out = []
        for feat, impact in top:
            label, unit = LABELS.get(feat, (feat, ""))
            val = fe_row.iloc[0][feat]
            if isinstance(val, (int, float, np.floating, np.integer)) and not pd.isna(val):
                disp = f"{val:.1f}".rstrip("0").rstrip(".") + unit
                if feat in ("works_part_time", "scholarship"):
                    disp = "Yes" if val else "No"
            else:
                disp = "Not provided" if pd.isna(val) else str(val)
            out.append({"feature": feat, "label": label, "value": disp, "impact": round(impact, 3),
                        "direction": "increases" if impact > 0 else "decreases",
                        "relative": round(abs(impact) / biggest, 3)})
        return out
