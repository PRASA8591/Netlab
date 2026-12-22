import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Info,
  RefreshCw,
  Send,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  buildDeterministicEngineerReply,
  inspectLiveSimulatorState,
} from '../../engine/aiEngineerEngine';
import type { LanguageCode } from '../../types/academy';
import type { CctvTopologyState } from '../../types/cctv';
import type { TopologyState } from '../../types/network';
import type { AiEngineerMessage } from '../../types/itWorld';

interface AiNetworkEngineerViewProps {
  lang: LanguageCode;
  networkTopology: TopologyState | null;
  cctvTopology: CctvTopologyState | null;
  sourceLabel: string;
}

export const AiNetworkEngineerView: React.FC<AiNetworkEngineerViewProps> = ({
  lang,
  networkTopology,
  cctvTopology,
  sourceLabel,
}) => {
  const [scanRev, setScanRev] = useState(0);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  const snapshot = useMemo(
    () => inspectLiveSimulatorState(networkTopology, cctvTopology, lang),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [networkTopology, cctvTopology, lang, scanRev]
  );

  const [messages, setMessages] = useState<AiEngineerMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      timestamp: Date.now(),
      source: 'live-engine',
      content:
        lang === 'si'
          ? 'ආයුබෝවන්! මම PrasaTek AI Network Engineer. මම ඔබගේ සක්‍රිය Network Simulator, CCTV Lab, හෝ Virtual IT Office ව්‍යාපෘතියේ සැබෑ දත්ත පරීක්ෂා කර දෝෂ සහ නිර්දේශ ලබා දෙමි.'
          : 'Welcome! I am the PrasaTek AI Network Engineer. I inspect your actual Network Simulator, CCTV Lab, or Virtual IT Office state directly and separate Detected Problems, Possible Causes, and Recommendations.',
      findings: snapshot.findings.slice(0, 5),
    },
  ]);

  const serializeSnapshotForPrompt = () => {
    const netDevs = (networkTopology?.devices || [])
      .map(
        (d) =>
          `${d.name} (${d.type}, power=${d.powerOn ? 'ON' : 'OFF'}, ip=${d.interfaces[0]?.ipAddress || 'none'}, mask=${d.interfaces[0]?.subnetMask || 'none'}, gw=${d.defaultGateway || 'none'}, dns=${d.dnsServer || 'none'}, vlan=${d.interfaces[0]?.accessVlan || 1})`
      )
      .join('\n');
    const cctvDevs = (cctvTopology?.devices || [])
      .filter((d) => d.category === 'cameras' || d.category === 'recorders' || d.type === 'poe-switch')
      .map(
        (d) =>
          `${d.name} (${d.type}, power=${d.powerOn ? 'ON' : 'OFF'}, ip=${d.cameraConfig?.ipAddress || d.recorderConfig?.ipAddress || 'n/a'}, poe=${d.cameraConfig?.poeDrawWatts || d.switchConfig?.poeBudgetWatts || 0}W)`
      )
      .join('\n');
    const found = snapshot.findings
      .map((f) => `[${f.severity}/${f.system}] ${f.detectedProblem} | Cause: ${f.possibleCauses[0]} | Fix: ${f.recommendations[0]}`)
      .join('\n');
    return `Summary: ${snapshot.summaryText}\n\nNetwork Devices:\n${netDevs || 'none'}\n\nCCTV Devices:\n${cctvDevs || 'none'}\n\nLive Diagnostic Findings:\n${found || 'none'}`;
  };

  const handleSend = async (promptOverride?: string) => {
    const q = (promptOverride ?? input).trim();
    if (!q || busy) return;
    if (!promptOverride) setInput('');

    const userMsg: AiEngineerMessage = {
      id: `u_${Date.now().toString(36)}`,
      role: 'user',
      content: q,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const fresh = inspectLiveSimulatorState(networkTopology, cctvTopology, lang);
      let finalReply = '';
      let source: 'live-engine' | 'gemini-api' = 'live-engine';

      try {
        const resp = await fetch('/api/ai/engineer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: q,
            lang,
            snapshotSummary: serializeSnapshotForPrompt(),
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { ok?: boolean; mode?: string; reply?: string | null };
          if (data.ok && data.mode === 'gemini-api' && data.reply) {
            finalReply = data.reply;
            source = 'gemini-api';
          }
        }
      } catch {
        // Fall through cleanly to live deterministic state analysis
      }

      if (!finalReply) {
        finalReply = buildDeterministicEngineerReply(q, fresh, networkTopology, cctvTopology, lang);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now().toString(36)}`,
          role: 'assistant',
          content: finalReply,
          timestamp: Date.now(),
          source,
          findings: fresh.findings.slice(0, 6),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const quickPrompts =
    lang === 'si'
      ? [
          'දැනට ඇති සියලුම ජාල සහ CCTV දෝෂ පරීක්ෂා කරන්න',
          'IP ලිපින සහ Gateway සැකසුම් පැහැදිලි කරන්න',
          'VLAN වෙන් කිරීමේ නිර්දේශ ලබා දෙන්න',
          'Office Network + CCTV සැලසුමක් නිර්දේශ කරන්න',
        ]
      : [
          'Audit all live network and CCTV mistakes right now',
          'Explain current IP addresses and gateway configuration',
          'Check VLAN separation and recommend improvements',
          'Recommend an integrated office network and CCTV design',
        ];

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Live Simulator Telemetry Sidebar */}
        <aside className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-sky-500" />
                <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
                  {lang === 'si' ? 'සක්‍රිය Simulator දත්ත' : 'Live Simulator State'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setScanRev((r) => r + 1)}
                className="p-1.5 rounded-lg border border-[var(--nl-border)] hover:border-sky-500 text-[var(--nl-text-muted)] hover:text-sky-500"
                title="Re-scan live state"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[11px] font-mono text-sky-500">{sourceLabel}</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                <div className="text-[var(--nl-text-muted)]">Net Devices</div>
                <div className="text-lg font-bold font-mono text-[var(--nl-text-primary)]">
                  {snapshot.networkDevicesCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                <div className="text-[var(--nl-text-muted)]">Net Links</div>
                <div className="text-lg font-bold font-mono text-[var(--nl-text-primary)]">
                  {snapshot.networkLinksCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                <div className="text-[var(--nl-text-muted)]">CCTV Online</div>
                <div className="text-lg font-bold font-mono text-emerald-500">
                  {snapshot.cctvOnlineCount}/{snapshot.cctvTotalCameras}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                <div className="text-[var(--nl-text-muted)]">Recording</div>
                <div className="text-lg font-bold font-mono text-cyan-500">
                  {snapshot.cctvRecordingCount}/{snapshot.cctvTotalCameras}
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
              {lang === 'si' ? 'හඳුනාගත් ගැටළු' : 'Detected Findings'} ({snapshot.findings.length})
            </h3>
            {snapshot.findings.length === 0 ? (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-500 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {snapshot.networkDevicesCount + snapshot.cctvDevicesCount === 0
                    ? 'Open a Network, CCTV, or Office project to inspect live issues.'
                    : 'Zero critical faults detected in active state.'}
                </span>
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {snapshot.findings.map((f) => (
                  <div
                    key={f.id}
                    className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                      f.severity === 'critical'
                        ? 'bg-red-500/5 border-red-500/30'
                        : f.severity === 'warning'
                        ? 'bg-amber-500/5 border-amber-500/30'
                        : 'bg-sky-500/5 border-sky-500/30'
                    }`}
                  >
                    <div className="font-semibold text-[var(--nl-text-primary)] flex items-center gap-1.5">
                      {f.severity === 'critical' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                      ) : f.severity === 'warning' ? (
                        <Wrench className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      ) : (
                        <Info className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      )}
                      <span>{f.detectedProblem}</span>
                    </div>
                    <div className="text-[11px] text-[var(--nl-text-muted)]">
                      <strong>Fix:</strong> {f.recommendations[0]}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Right Interactive Engineer Chat */}
        <section className="lg:col-span-2 flex flex-col rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden min-h-[600px] max-h-[82vh]">
          <header className="p-4 border-b border-[var(--nl-border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-sky-600/15 border border-sky-500/30 flex items-center justify-center">
                <Bot className="w-5 h-5 text-sky-500" />
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-bold text-[var(--nl-text-primary)]">
                  AI Network Engineer
                </h1>
                <p className="text-[11px] text-[var(--nl-text-muted)]">
                  {lang === 'si'
                    ? 'සැබෑ Simulator දත්ත මත පදනම්ව ඉංග්‍රීසි/සිංහල පිළිතුරු'
                    : 'Grounded strictly in live simulator state · English & Sinhala'}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
              <Sparkles className="w-3 h-3" />
              Live Scan
            </span>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-sky-600 text-white'
                      : 'bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]'
                  }`}
                >
                  {m.content}
                  {m.role === 'assistant' && m.source && (
                    <div className="mt-2 pt-2 border-t border-[var(--nl-border)]/60 text-[10px] font-mono text-[var(--nl-text-muted)]">
                      Source: {m.source === 'gemini-api' ? 'Gemini API + Live Simulator State' : 'Live Simulator Diagnostic Engine'}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Prompts */}
          <div className="px-4 py-2 border-t border-[var(--nl-border)] flex flex-wrap gap-1.5 bg-[var(--nl-bg-surface-2)]/40">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={busy}
                onClick={() => handleSend(p)}
                className="text-[11px] px-2.5 py-1 rounded-md border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] hover:border-sky-500 hover:text-sky-500 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 border-t border-[var(--nl-border)] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'si'
                  ? 'IP, VLAN, Ping, CCTV හෝ Office සැලසුම් ගැන අසන්න...'
                  : 'Ask about your live IP config, VLANs, ping failures, routing, or CCTV...'
              }
              className="flex-1 px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-sm text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              {busy ? 'Analyzing...' : 'Ask'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
