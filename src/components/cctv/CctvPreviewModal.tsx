import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Grid2x2,
  Grid3x3,
  LayoutGrid,
  Maximize2,
  Moon,
  VideoOff,
  X,
} from 'lucide-react';
import type { CctvCameraDiagnostic, CctvDevice } from '../../types/cctv';

interface SimulatedFeedTileProps {
  camera: CctvDevice;
  diag?: CctvCameraDiagnostic;
  nightVisionPreview: boolean;
  showDiagnostics: boolean;
  onSelectCamera: (id: string) => void;
}

const SimulatedFeedTile: React.FC<SimulatedFeedTileProps> = ({
  camera,
  diag,
  nightVisionPreview,
  showDiagnostics,
  onSelectCamera,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = camera.cameraConfig!;
  const isOnline = Boolean(diag?.online);
  const isRecording = Boolean(diag?.recording);
  const irMode = Boolean(cfg.nightVision && nightVisionPreview);

  useEffect(() => {
    if (!isOnline) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;

    const render = () => {
      tick += 1;
      const w = canvas.width;
      const h = canvas.height;
      const panOffset = ((cfg.ptzPanDeg || 0) / 170) * 32;
      const zoomFactor = cfg.ptzZoom || 1;

      ctx.save();
      // Background gradient per scene
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      if (irMode) {
        grad.addColorStop(0, '#07140d');
        grad.addColorStop(1, '#102418');
      } else if (cfg.scenePreset === 'parking' || cfg.scenePreset === 'perimeter') {
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.45, '#1e293b');
        grad.addColorStop(1, '#111827');
      } else {
        grad.addColorStop(0, '#172033');
        grad.addColorStop(1, '#0c1322');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Apply PTZ zoom + pan
      ctx.translate(w / 2 + panOffset, h / 2);
      ctx.scale(zoomFactor, zoomFactor);
      ctx.translate(-w / 2, -h / 2);

      // Floor perspective grid
      ctx.strokeStyle = irMode ? 'rgba(52, 211, 153, 0.2)' : 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 6; i++) {
        const y = h * 0.45 + (i * h * 0.55) / 6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 22, h * 0.45);
        ctx.lineTo(w / 2 + i * 75, h);
        ctx.stroke();
      }

      // Architecture silhouette depending on scene preset
      ctx.fillStyle = irMode ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.16)';
      if (cfg.scenePreset === 'entrance' || cfg.scenePreset === 'lobby') {
        ctx.fillRect(w * 0.3, h * 0.18, w * 0.4, h * 0.34);
        ctx.strokeStyle = irMode ? '#34d399' : '#38bdf8';
        ctx.strokeRect(w * 0.3, h * 0.18, w * 0.4, h * 0.34);
      } else if (cfg.scenePreset === 'parking') {
        ctx.fillRect(w * 0.14, h * 0.48, 62, 28);
        ctx.fillRect(w * 0.62, h * 0.52, 68, 30);
      } else if (cfg.scenePreset === 'warehouse') {
        ctx.fillRect(w * 0.08, h * 0.2, 46, h * 0.5);
        ctx.fillRect(w * 0.78, h * 0.2, 46, h * 0.5);
      }

      // Animated simulated moving subject + optional Motion Detection box
      const speed = (cfg.fps || 25) * 0.0012;
      const sx = ((Math.sin(tick * speed) + 1) / 2) * (w * 0.62) + w * 0.15;
      const sy = h * 0.64 + Math.cos(tick * speed * 1.4) * 10;

      ctx.fillStyle = irMode ? '#6ee7b7' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(sx, sy - 14, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 6, sy - 8, 12, 18);

      if (cfg.motionDetection) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - 12, sy - 23, 24, 38);
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 8px monospace';
        ctx.fillText('MD', sx - 12, sy - 26);
      }

      ctx.restore();

      // Subtle scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let y = 0; y < h; y += 4) {
        ctx.fillRect(0, y, w, 1);
      }

      // OSD Timestamp
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(6, h - 20, w - 12, 15);
      ctx.fillStyle = irMode ? '#6ee7b7' : '#cbd5e1';
      ctx.font = '10px monospace';
      const now = new Date().toLocaleTimeString();
      ctx.fillText(
        `${now}  |  ${cfg.resolution} @ ${cfg.fps}fps  |  ${cfg.scenePreset.toUpperCase()}`,
        10,
        h - 9
      );

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [isOnline, irMode, cfg.fps, cfg.motionDetection, cfg.ptzPanDeg, cfg.ptzZoom, cfg.resolution, cfg.scenePreset]);

  return (
    <div className="relative rounded-lg border border-slate-700 bg-slate-950 overflow-hidden aspect-video flex flex-col">
      {/* Top OSD Bar */}
      <div className="absolute top-0 inset-x-0 z-10 px-2.5 py-1.5 bg-gradient-to-b from-black/80 to-transparent flex items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-semibold text-white truncate">{camera.name}</span>
          <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/30 text-sky-300 font-mono text-[9px] shrink-0">
            Simulated CCTV Feed
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 font-mono">
          {isRecording ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600/90 text-white font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              REC
            </span>
          ) : isOnline ? (
            <span className="px-1.5 py-0.5 rounded bg-emerald-600/80 text-white font-bold">
              LIVE
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-amber-600/80 text-white font-bold">
              OFFLINE
            </span>
          )}
        </div>
      </div>

      {showDiagnostics && (
        <div className="absolute bottom-5 left-2 right-2 z-10 px-2 py-1 rounded bg-black/80 border border-slate-600/80 text-[10px] font-mono text-slate-200 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 pointer-events-none">
          <span>
            {cfg.signalType === 'ip' ? `IP: ${cfg.ipAddress || 'unset'}` : 'BNC Analog'}
          </span>
          <span>PWR: {diag?.powerSource || 'None'}</span>
          <span>REC: {diag?.recorderName || 'Unpaired'}</span>
        </div>
      )}

      {isOnline ? (
        <canvas ref={canvasRef} width={360} height={202} className="w-full h-full object-cover" />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center bg-slate-950 text-slate-300 space-y-2">
          <VideoOff className="w-7 h-7 text-amber-400" />
          <div className="text-xs font-semibold text-amber-300">NO VIDEO SIGNAL — OFFLINE</div>
          <p className="text-[11px] text-slate-400 max-w-xs leading-snug">
            {diag?.reason || 'Camera not reachable from any DVR / NVR.'}
          </p>
          <button
            type="button"
            onClick={() => onSelectCamera(camera.id)}
            className="px-2.5 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded text-sky-300"
          >
            Inspect &amp; Fix Camera
          </button>
        </div>
      )}
    </div>
  );
};

interface CctvPreviewModalProps {
  isOpen: boolean;
  cameras: CctvDevice[];
  diagnostics: Record<string, CctvCameraDiagnostic>;
  initialLayout?: 1 | 4 | 9 | 16;
  onClose: () => void;
  onSelectCamera: (cameraId: string) => void;
}

export const CctvPreviewModal: React.FC<CctvPreviewModalProps> = ({
  isOpen,
  cameras,
  diagnostics,
  initialLayout = 4,
  onClose,
  onSelectCamera,
}) => {
  const [layout, setLayout] = useState<1 | 4 | 9 | 16>(initialLayout);
  const [nightVisionPreview, setNightVisionPreview] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setLayout(initialLayout);
  }, [initialLayout, isOpen]);

  if (!isOpen) return null;

  const gridClass =
    layout === 1
      ? 'grid-cols-1'
      : layout === 4
      ? 'grid-cols-1 sm:grid-cols-2'
      : layout === 9
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-4';

  const slots = Array.from({ length: layout }, (_, idx) => cameras[idx] || null);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/80 ${
        isFullscreen ? 'p-0' : 'p-3 sm:p-6'
      }`}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] shadow-2xl flex flex-col overflow-hidden ${
          isFullscreen ? 'h-[100dvh] rounded-none' : 'max-w-6xl max-h-[92vh] rounded-xl'
        }`}
      >
        <div className="px-4 py-3 border-b border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--nl-bg-surface-2)]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[var(--nl-text-primary)]">
              CCTV Live Monitor Preview Wall
            </h3>
            <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-500/15 border border-sky-300 dark:border-sky-500/35 text-sky-900 dark:text-sky-400 text-[11px] font-medium">
              Simulated CCTV Feed · Not Real Camera Video
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowDiagnostics((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                showDiagnostics
                  ? 'bg-sky-100 dark:bg-sky-500/20 border-sky-400 dark:border-sky-500/50 text-sky-900 dark:text-sky-300'
                  : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] text-[var(--nl-text-muted)]'
              }`}
            >
              Diag Overlay
            </button>
            <button
              type="button"
              onClick={() => setNightVisionPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                nightVisionPreview
                  ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-400 dark:border-emerald-500/50 text-emerald-900 dark:text-emerald-300'
                  : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] text-[var(--nl-text-muted)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>IR Night</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] text-xs font-medium"
              title="Toggle Fullscreen Preview"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
            </button>

            <div className="inline-flex items-center rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 text-xs">
              {([1, 4, 9, 16] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setLayout(n)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded font-mono ${
                    layout === n
                      ? 'bg-sky-600 text-white'
                      : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
                  }`}
                >
                  {n === 1 ? (
                    <Maximize2 className="w-3 h-3" />
                  ) : n === 4 ? (
                    <Grid2x2 className="w-3 h-3" />
                  ) : n === 9 ? (
                    <Grid3x3 className="w-3 h-3" />
                  ) : (
                    <LayoutGrid className="w-3 h-3" />
                  )}
                  <span>{n}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 bg-black/50">
          {cameras.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-slate-400">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">
                No CCTV cameras placed in this topology yet.
              </p>
              <p className="text-xs">Add Analog or IP cameras from the left palette first.</p>
            </div>
          ) : (
            <div className={`grid ${gridClass} gap-3`}>
              {slots.map((cam, idx) =>
                cam ? (
                  <SimulatedFeedTile
                    key={cam.id}
                    camera={cam}
                    diag={diagnostics[cam.id]}
                    nightVisionPreview={nightVisionPreview}
                    showDiagnostics={showDiagnostics}
                    onSelectCamera={(id) => {
                      onSelectCamera(id);
                      onClose();
                    }}
                  />
                ) : (
                  <div
                    key={`empty_${idx}`}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 aspect-video flex items-center justify-center text-[11px] font-mono text-slate-600"
                  >
                    CH {idx + 1} — UNASSIGNED
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
