import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect, useRef, useState } from "react";
import type { AnalysisReport } from "../utils/data-analysis.ts";
import { askAnalysis, type AnalysisAnswer, type AnalysisProvider } from "../utils/integrations.ts";

export function AnalysisChat({ report, provider = null }: { report: AnalysisReport; provider?: AnalysisProvider | null }) {
  const [consent, setConsent] = useState(false), [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<AnalysisAnswer | null>(null), [error, setError] = useState(false), [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [report]);
  // TODO: human review of specification labels and Latin privacy/provider/error copy.
  return <section className="analysis-chat" data-layout-id={layoutEditingBuild ? "analysis-chat-analysis-chat-8a2672" : undefined}><h3 data-layout-id={layoutEditingBuild ? "analysis-chat-ask-about-my-dat-657be7" : undefined}>Ask about my data</h3>
    <p data-layout-id={layoutEditingBuild ? "analysis-chat-p-209a14" : undefined}>{provider?.name ?? "No AI provider is configured."}</p>
    <p data-layout-id={layoutEditingBuild ? "analysis-chat-your-question-se-96fd58" : undefined}>Your question, selected period, calculated metrics, and findings will be sent to the AI provider. These may include task names. Your full history and credentials are excluded. Local analysis remains available without AI.</p>
    <label data-layout-id={layoutEditingBuild ? "analysis-chat-i-consent-to-sen-157357" : undefined}><input type="checkbox" aria-label="AI data consent" disabled={provider === null} checked={consent} onChange={event => { setConsent(event.currentTarget.checked); request.current?.abort(); setBusy(false); }}  data-layout-id={layoutEditingBuild ? "analysis-chat-ai-data-consent-654386" : undefined}/>I consent to sending this data to the AI provider.</label>
    <form data-layout-id={layoutEditingBuild ? "analysis-chat-form-a827f2" : undefined} onSubmit={event => {
      event.preventDefault(); request.current?.abort();
      const controller = new AbortController(); request.current = controller;
      setBusy(true); setError(false); setAnswer(null);
      void askAnalysis(provider, report, question, consent, controller.signal)
        .then(value => { !controller.signal.aborted && setAnswer(value); })
        .catch(() => { !controller.signal.aborted && setError(true); })
        .finally(() => { !controller.signal.aborted && setBusy(false); });
    }}>
      <textarea aria-label="Question about my data" maxLength={2000} required disabled={!consent || provider === null} value={question} onChange={event => setQuestion(event.currentTarget.value)}  data-layout-id={layoutEditingBuild ? "analysis-chat-question-about-m-746721" : undefined}/>
      <button type="submit" disabled={!consent || provider === null || busy || question.trim().length === 0} data-layout-id={layoutEditingBuild ? "analysis-chat-ask-923e97" : undefined}>Ask</button>
    </form>
    {error && <p role="alert" data-layout-id={layoutEditingBuild ? "analysis-chat-could-not-get-a-29477d" : undefined}>Could not get a response. Try again.</p>}
    {answer && <><p className="analysis-answer" data-layout-id={layoutEditingBuild ? "analysis-chat-analysis-answer-5b2d71" : undefined}>{answer.text}</p><details data-layout-id={layoutEditingBuild ? "analysis-chat-details-ccc1fe" : undefined}><summary data-layout-id={layoutEditingBuild ? "analysis-chat-based-on-cc451e" : undefined}>Based on:</summary>{answer.evidence.map(id => <p key={id} data-layout-id={layoutEditingBuild ? "analysis-chat-p-835440" : undefined}>{report.findings.find(finding => finding.id === id)!.observed}</p>)}</details></>}
  </section>;
}
