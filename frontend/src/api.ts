import type { HistoryItem, ModelInfo, PredictionResult, Schema } from "./types";

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  fieldErrors: Record<string, string>;
  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.fieldErrors = fieldErrors;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError("Cannot reach the server. Please check your connection and try again.");
  }
  if (!res.ok) {
    let body: { error?: string; details?: Array<{ field: string; message: string }> } = {};
    try { body = await res.json(); } catch { /* non-JSON error */ }
    const fieldErrors: Record<string, string> = {};
    body.details?.forEach((d) => { fieldErrors[d.field] = d.message; });
    throw new ApiError(body.error ?? "Unexpected error. Please try again.", fieldErrors);
  }
  return res.json() as Promise<T>;
}

export const getSchema = () => request<Schema>("/api/schema");
export const getModelInfo = () => request<ModelInfo>("/api/model-info");
export const getHistory = () => request<{ items: HistoryItem[] }>("/api/history?limit=25");
export const predict = (payload: Record<string, unknown>) =>
  request<PredictionResult>("/api/predict", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
