import React from 'react';
import { Award, Download, ShieldCheck, X } from 'lucide-react';
import { UI_TRANSLATIONS } from '../../i18n/translations';
import type { CertificateRecord, LanguageCode } from '../../types/academy';

interface CertificateModalProps {
  certificate: CertificateRecord | null;
  lang: LanguageCode;
  onClose: () => void;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  certificate,
  lang,
  onClose,
}) => {
  if (!certificate) return null;
  const t = UI_TRANSLATIONS[lang].academy;
  const issuedDate = new Date(certificate.issuedAt).toLocaleDateString(
    lang === 'si' ? 'si-LK' : 'en-US',
    { year: 'numeric', month: 'long', day: 'numeric' }
  );

  const handleDownloadSvg = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="820" viewBox="0 0 1200 820">
      <rect width="1200" height="820" fill="#090d16"/>
      <rect x="28" y="28" width="1144" height="764" rx="14" fill="#111827" stroke="#38bdf8" stroke-width="3"/>
      <rect x="44" y="44" width="1112" height="732" rx="10" fill="none" stroke="#1e293b" stroke-width="1.5"/>
      <text x="600" y="118" text-anchor="middle" fill="#38bdf8" font-family="sans-serif" font-size="22" font-weight="700" letter-spacing="4">PRASATEK NETLAB ACADEMY</text>
      <text x="600" y="156" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="16">PrasaTek System Solutions · Official Course Completion Certificate</text>
      <text x="600" y="255" text-anchor="middle" fill="#cbd5e1" font-family="sans-serif" font-size="22">This certifies that</text>
      <text x="600" y="332" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="46" font-weight="700">${escapeXml(certificate.studentName || 'NetLab Student')}</text>
      <line x1="280" y1="360" x2="920" y2="360" stroke="#334155" stroke-width="2"/>
      <text x="600" y="418" text-anchor="middle" fill="#cbd5e1" font-family="sans-serif" font-size="21">has successfully completed all required lessons, simulator labs, and assessments for</text>
      <text x="600" y="484" text-anchor="middle" fill="#34d399" font-family="sans-serif" font-size="32" font-weight="700">${escapeXml(certificate.courseTitle)}</text>
      <text x="200" y="610" fill="#94a3b8" font-family="monospace" font-size="16">Date Issued: ${escapeXml(issuedDate)}</text>
      <text x="200" y="642" fill="#94a3b8" font-family="monospace" font-size="16">Certificate ID: ${escapeXml(certificate.certId)}</text>
      <text x="680" y="610" fill="#38bdf8" font-family="monospace" font-size="16">Verification Code: ${escapeXml(certificate.verificationCode)}</text>
      <text x="680" y="642" fill="#94a3b8" font-family="sans-serif" font-size="15">Issued by PrasaTek NetLab Academy</text>
      <text x="600" y="736" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="13">${escapeXml(t.certificateDisclaimer)}</text>
    </svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${certificate.verificationCode}_PrasaTek_Certificate.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-semibold text-[var(--nl-text-primary)]">
              {t.certificateModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="p-8 rounded-xl border-2 border-sky-500/40 bg-slate-950 text-slate-100 text-center space-y-5 relative">
            <div className="flex items-center justify-center gap-3">
              <img src="/assets/aistudio/logo_fafb7d08.png" alt="PrasaTek NetLab" className="w-9 h-9 object-contain" />
              <div className="text-left">
                <div className="text-sm font-bold tracking-wider uppercase text-sky-400">
                  PrasaTek NetLab Academy
                </div>
                <div className="text-[11px] text-slate-400">PrasaTek System Solutions</div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <p className="text-xs uppercase tracking-widest text-slate-400">
                {lang === 'si' ? 'පාඨමාලා සම්පූර්ණ කිරීමේ සහතිකපත්‍රය' : 'Certificate of Completion'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                {certificate.studentName || 'PrasaTek Student'}
              </h2>
              <div className="w-48 h-px bg-slate-700 mx-auto" />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-300">
                {lang === 'si'
                  ? 'අවශ්‍ය සියලු පාඩම්, ප්‍රායෝගික Simulator Labs සහ ඇගයීම් සාර්ථකව නිම කළ බවට සහතික කෙරේ:'
                  : 'has successfully completed all lessons, verified simulator labs, and assessments for'}
              </p>
              <p className="text-lg font-bold text-emerald-400">{certificate.courseTitle}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-800 text-left text-[11px] font-mono">
              <div>
                <div className="text-slate-500">{lang === 'si' ? 'නිකුත් කළ දිනය' : 'Date Issued'}</div>
                <div className="text-slate-200">{issuedDate}</div>
              </div>
              <div>
                <div className="text-slate-500">{lang === 'si' ? 'සහතික අංකය' : 'Certificate ID'}</div>
                <div className="text-slate-200 truncate">{certificate.certId}</div>
              </div>
              <div>
                <div className="text-slate-500">{lang === 'si' ? 'සත්‍යාපන කේතය' : 'Verification Code'}</div>
                <div className="text-sky-400 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  {certificate.verificationCode}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 pt-2 leading-relaxed">
              {t.certificateDisclaimer}
            </p>
          </div>
        </div>

        <div className="px-6 pb-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
          >
            {lang === 'si' ? 'වසන්න' : 'Close'}
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg"
          >
            <Download className="w-4 h-4" />
            {lang === 'si' ? 'සහතිකය බාගත කරන්න (SVG)' : 'Download Certificate (SVG)'}
          </button>
        </div>
      </div>
    </div>
  );
};
