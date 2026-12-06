export interface Schema {
  numeric: Record<string, { min: number; max: number; integer?: boolean; required: boolean }>;
  categorical: Record<string, string[]>;
}
export interface Factor {
  feature: string; label: string; value: string; impact: number;
  direction: "increases" | "decreases"; relative: number;
}
export interface PredictionResult {
  prediction_id: number | null; saved: boolean; label: 0 | 1; label_text: string;
  probability: number; risk_level: "Low" | "Moderate" | "High"; message: string;
  factors: Factor[]; disclaimer: string;
}
export interface ModelInfo {
  model_name: string; model_params: Record<string, unknown>; dataset: string;
  n_rows: number; n_train: number; n_test: number; class_balance_at_risk: number; cv_f1_at_risk: number;
  test_metrics: Record<string, number>; confusion_matrix: number[][];
  model_comparison_test: Array<Record<string, number | string>>;
  permutation_importance: Record<string, number>; disclaimer: string; history_enabled: boolean;
}
export interface HistoryItem {
  id: number; created_at: string; inputs: Record<string, string | number | null>;
  probability: number; label: number; risk_level: string;
}
