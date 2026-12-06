"""Custom transformers shared by the notebook and the FastAPI backend.
The API must import this module so the saved pipeline can be unpickled."""
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin


class FeatureEngineer(BaseEstimator, TransformerMixin):
    """Adds two engineered features (stateless)."""

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        X = X.copy()
        # overall academic strength: prior (SHS GWA) + current (quiz) performance
        X["academic_index"] = (X["shs_gwa"] + X["avg_quiz_score"]) / 2
        # engagement: how often present x how often active on the LMS
        X["engagement_score"] = X["attendance_rate"] * X["lms_logins_per_week"] / 100
        return X


class IQRClipper(BaseEstimator, TransformerMixin):
    """Winsorises each column to [Q1 - k*IQR, Q3 + k*IQR] learned on training data only."""

    def __init__(self, k=1.5):
        self.k = k

    def fit(self, X, y=None):
        X = np.asarray(X, dtype=float)
        q1, q3 = np.nanpercentile(X, 25, axis=0), np.nanpercentile(X, 75, axis=0)
        iqr = q3 - q1
        self.lower_, self.upper_ = q1 - self.k * iqr, q3 + self.k * iqr
        self.n_features_in_ = X.shape[1]
        return self

    def transform(self, X):
        return np.clip(np.asarray(X, dtype=float), self.lower_, self.upper_)

    def get_feature_names_out(self, input_features=None):
        return np.asarray(input_features, dtype=object)
