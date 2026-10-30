import type { AnalysisReport } from "./data-analysis.ts";
import { assertLocal } from "./local-records.ts";

export interface GoogleIdentity { subject: string; email: string; name: string; photoUrl?:string }
// Implementations live in a native/host boundary. No credential crosses these interfaces.
export interface GoogleProvider {
  identity(): Promise<GoogleIdentity | null>;
  connect(): Promise<GoogleIdentity>;
  disconnect(): Promise<void>;
}
export type PropertyType = "title" | "date" | "select" | "status" | "checkbox" | "number" | "text" | "url" | "relation";
export interface NotionSchema { databaseId: string; properties: Array<{ id: string; name: string; type: PropertyType; options?:string[] }> }
export interface NotionItem { archived?:boolean; pageId: string; editedAt: string; values: Record<string, string | number | boolean | null> }
export interface NotionProvider {
  schema(): Promise<NotionSchema>;
  read(since?:string): Promise<NotionItem[]>;
  disconnect(): Promise<void>;
}
export interface AnalysisSnapshot {
  version: 1; generatedAt: number; range: AnalysisReport["range"];
  period: AnalysisReport["period"]; comparable: boolean;
  metrics: AnalysisReport["metrics"]; previousMetrics: AnalysisReport["previousMetrics"];
  findings: AnalysisReport["findings"]; unavailable: string[];
}
export interface AnalysisAnswer { text: string; evidence: string[] }
export interface AnalysisProvider {
  name: string;
  explain(snapshot: AnalysisSnapshot, question: string, signal: AbortSignal): Promise<AnalysisAnswer>;
}
export interface IntegrationProviders { google: GoogleProvider | null; notion: NotionProvider | null; analysis: AnalysisProvider | null }
export const unconfiguredProviders: IntegrationProviders = Object.freeze({ google: null, notion: null, analysis: null });

export function googleIdentity(value: GoogleIdentity): GoogleIdentity {
  assertLocal(typeof value.subject === "string" && value.subject.length > 0 && typeof value.email === "string" && value.email.length <= 320 && value.email.includes("@") && typeof value.name === "string");
  const photo=typeof value.photoUrl==="string"&&/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(value.photoUrl)&&value.photoUrl.length<=350000?value.photoUrl:undefined;
  return { subject: value.subject, email: value.email, name: value.name,...(photo===undefined?{}:{photoUrl:photo}) };
}
export const analysisSnapshot = (report: AnalysisReport): AnalysisSnapshot => structuredClone({
  version: 1, generatedAt: report.generatedAt, range: report.range, period: report.period, comparable: report.comparable,
  metrics: report.metrics, previousMetrics: report.comparable ? report.previousMetrics : null,
  findings: report.findings, unavailable: report.unavailable,
});
export async function askAnalysis(provider: AnalysisProvider | null, report: AnalysisReport, question: string, consent: boolean, signal: AbortSignal): Promise<AnalysisAnswer> {
  assertLocal(provider !== null && consent && question.trim().length > 0 && question.length <= 2000);
  const snapshot = analysisSnapshot(report);
  const answer = await provider.explain(snapshot, question, signal);
  assertLocal(typeof answer.text === "string" && answer.text.length > 0 && Array.isArray(answer.evidence) && answer.evidence.length > 0);
  assertLocal(answer.evidence.every(id => snapshot.findings.some(finding => finding.id === id)));
  return { text: answer.text, evidence: [...new Set(answer.evidence)] };
}
