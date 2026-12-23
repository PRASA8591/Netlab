import React, { useMemo } from 'react';
import {
  formatDeptArea,
  formatDeptMeasure,
  getDepartmentBoundaryPx,
} from '../../../engine/officeBuildingEngine';
import type { OfficeSimulatorContext } from '../../../types/itWorld';

interface DepartmentFloorPlanLayerProps {
  context: OfficeSimulatorContext;
  showRulers?: boolean;
}

/**
 * Shared read-only SVG floor-plan background rendered inside the integrated Network Simulator
 * and CCTV Lab coordinate space (origin 0,0 = department top-left, 40px = 1m, 20px snap = 0.5m).
 *
 * Uses pointer-events-none everywhere so dragging, selecting, connecting, and zooming devices
 * continue to work natively inside TopologyCanvas and CctvCanvas.
 */
export const DepartmentFloorPlanLayer: React.FC<DepartmentFloorPlanLayerProps> = ({
  context,
  showRulers = true,
}) => {
  const { department, pixelsPerMeter: ppm, workspaceType } = context;
  const accent = workspaceType === 'cctv' ? '#14b8a6' : '#38bdf8';
  const accentSoft =
    workspaceType === 'cctv' ? 'rgba(20, 184, 166, 0.08)' : 'rgba(56, 189, 248, 0.07)';
  const gridMajorId = `office-fp-major-${workspaceType}`;
  const gridMinorId = `office-fp-minor-${workspaceType}`;

  const boundary = useMemo(
    () => getDepartmentBoundaryPx(department, ppm),
    [department, ppm]
  );

  const rooms = department.rooms || [];
  const walls = department.walls || [];

  const tickStepM = boundary.widthMeters > 36 ? 5 : boundary.widthMeters > 18 ? 2 : 1;
  const tickStepYM = boundary.heightMeters > 36 ? 5 : boundary.heightMeters > 18 ? 2 : 1;

  const xTicks = useMemo(() => {
    const arr: number[] = [];
    for (let m = 0; m <= Math.floor(boundary.widthMeters); m += tickStepM) {
      arr.push(m);
    }
    return arr;
  }, [boundary.widthMeters, tickStepM]);

  const yTicks = useMemo(() => {
    const arr: number[] = [];
    for (let m = 0; m <= Math.floor(boundary.heightMeters); m += tickStepYM) {
      arr.push(m);
    }
    return arr;
  }, [boundary.heightMeters, tickStepYM]);

  const pad = 64;
  const svgX = -pad;
  const svgY = -pad;
  const svgW = boundary.widthPx + pad * 2;
  const svgH = boundary.heightPx + pad * 2;

  return (
    <svg
      data-office-floorplan="true"
      data-department-id={context.departmentId}
      width={svgW}
      height={svgH}
      viewBox={`${svgX} ${svgY} ${svgW} ${svgH}`}
      style={{
        position: 'absolute',
        left: svgX,
        top: svgY,
        width: svgW,
        height: svgH,
        overflow: 'visible',
      }}
      className="pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <pattern id={gridMinorId} width="20" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="rgba(148,163,184,0.12)"
            strokeWidth="0.6"
          />
        </pattern>
        <pattern id={gridMajorId} width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill={`url(#${gridMinorId})`} />
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke="rgba(148,163,184,0.22)"
            strokeWidth="0.9"
          />
        </pattern>
      </defs>

      {/* Outer subtle drop-shadow frame */}
      <rect
        x={0}
        y={0}
        width={boundary.widthPx}
        height={boundary.heightPx}
        fill="rgba(15, 23, 42, 0.34)"
        rx={2}
      />
      <rect
        x={0}
        y={0}
        width={boundary.widthPx}
        height={boundary.heightPx}
        fill={`url(#${gridMajorId})`}
      />

      {/* Measurement Rulers & Dimension Arrows */}
      {showRulers && (
        <g>
          {/* Top width dimension arrow */}
          <line x1={0} y1={-24} x2={boundary.widthPx} y2={-24} stroke={accent} strokeWidth={1.3} />
          <polygon points="0,-24 8,-27 8,-21" fill={accent} />
          <polygon
            points={`${boundary.widthPx},-24 ${boundary.widthPx - 8},-27 ${boundary.widthPx - 8},-21`}
            fill={accent}
          />
          <rect
            x={boundary.widthPx / 2 - 58}
            y={-34}
            width={116}
            height={19}
            rx={4}
            fill="#0f172a"
            stroke={accent}
            strokeWidth={1.1}
          />
          <text
            x={boundary.widthPx / 2}
            y={-24}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="10.5"
            fontWeight="700"
            fill={accent}
            fontFamily="monospace"
          >
            {formatDeptMeasure(boundary.widthMeters, boundary.unit)}
          </text>
          {xTicks.map((m) => (
            <g key={`fpxt-${m}`} transform={`translate(${m * ppm}, 0)`}>
              <line y1={-6} y2={0} stroke="rgba(148,163,184,0.75)" strokeWidth={1} />
              <text
                y={-9}
                textAnchor="middle"
                fontSize="8.5"
                fill="rgba(203,213,225,0.85)"
                fontFamily="monospace"
              >
                {boundary.unit === 'ft' ? `${Math.round(m * 3.28084)}'` : `${m}m`}
              </text>
            </g>
          ))}

          {/* Left height dimension arrow */}
          <line x1={-28} y1={0} x2={-28} y2={boundary.heightPx} stroke={accent} strokeWidth={1.3} />
          <polygon points="-28,0 -31,8 -25,8" fill={accent} />
          <polygon
            points={`-28,${boundary.heightPx} -31,${boundary.heightPx - 8} -25,${boundary.heightPx - 8}`}
            fill={accent}
          />
          <g transform={`translate(-39, ${boundary.heightPx / 2}) rotate(-90)`}>
            <rect
              x={-48}
              y={-9.5}
              width={96}
              height={19}
              rx={4}
              fill="#0f172a"
              stroke={accent}
              strokeWidth={1.1}
            />
            <text
              x={0}
              y={0}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="10.5"
              fontWeight="700"
              fill={accent}
              fontFamily="monospace"
            >
              {formatDeptMeasure(boundary.heightMeters, boundary.unit)}
            </text>
          </g>
          {yTicks.map((m) => (
            <g key={`fpyt-${m}`} transform={`translate(0, ${m * ppm})`}>
              <line x1={-6} x2={0} stroke="rgba(148,163,184,0.75)" strokeWidth={1} />
              <text
                x={-9}
                y={2.5}
                textAnchor="end"
                fontSize="8.5"
                fill="rgba(203,213,225,0.85)"
                fontFamily="monospace"
              >
                {boundary.unit === 'ft' ? `${Math.round(m * 3.28084)}'` : `${m}m`}
              </text>
            </g>
          ))}
        </g>
      )}

      {/* Interior Rooms Layer */}
      {rooms.map((rm) => (
        <g key={rm.id}>
          <rect
            x={rm.x}
            y={rm.y}
            width={rm.width}
            height={rm.height}
            rx={4}
            fill={`${rm.color || accent}18`}
            stroke={rm.color || accent}
            strokeWidth={1.8}
            strokeOpacity={0.85}
          />
          {/* Room Doors & Windows */}
          {(rm.openings || []).map((op) => {
            const isHoriz = op.wall === 'top' || op.wall === 'bottom';
            const ox =
              op.wall === 'left'
                ? rm.x
                : op.wall === 'right'
                ? rm.x + rm.width
                : rm.x + rm.width * op.offsetRatio;
            const oy =
              op.wall === 'top'
                ? rm.y
                : op.wall === 'bottom'
                ? rm.y + rm.height
                : rm.y + rm.height * op.offsetRatio;
            return (
              <g key={op.id}>
                <rect
                  x={isHoriz ? ox - op.widthPx / 2 : ox - 3.5}
                  y={isHoriz ? oy - 3.5 : oy - op.widthPx / 2}
                  width={isHoriz ? op.widthPx : 7}
                  height={isHoriz ? 7 : op.widthPx}
                  fill={op.kind === 'door' ? '#f59e0b' : '#38bdf8'}
                  rx={2}
                />
                {op.kind === 'door' && (
                  <path
                    d={
                      op.wall === 'bottom'
                        ? `M ${ox - op.widthPx / 2} ${oy} A ${op.widthPx * 0.72} ${op.widthPx * 0.72} 0 0 1 ${ox + op.widthPx / 2} ${oy - op.widthPx * 0.4}`
                        : op.wall === 'top'
                        ? `M ${ox - op.widthPx / 2} ${oy} A ${op.widthPx * 0.72} ${op.widthPx * 0.72} 0 0 0 ${ox + op.widthPx / 2} ${oy + op.widthPx * 0.4}`
                        : op.wall === 'left'
                        ? `M ${ox} ${oy - op.widthPx / 2} A ${op.widthPx * 0.72} ${op.widthPx * 0.72} 0 0 1 ${ox + op.widthPx * 0.4} ${oy + op.widthPx / 2}`
                        : `M ${ox} ${oy - op.widthPx / 2} A ${op.widthPx * 0.72} ${op.widthPx * 0.72} 0 0 0 ${ox - op.widthPx * 0.4} ${oy + op.widthPx / 2}`
                    }
                    fill="none"
                    stroke="rgba(245, 158, 11, 0.55)"
                    strokeWidth={1}
                    strokeDasharray="3 2"
                  />
                )}
              </g>
            );
          })}
          <text
            x={rm.x + 10}
            y={rm.y + 18}
            fontSize="11.5"
            fontWeight="700"
            fill={rm.color || accent}
          >
            {rm.name}
          </text>
          <text
            x={rm.x + 10}
            y={rm.y + 31}
            fontSize="9"
            fontFamily="monospace"
            fill="rgba(203,213,225,0.82)"
          >
            {formatDeptMeasure(rm.width / ppm, boundary.unit)} ×{' '}
            {formatDeptMeasure(rm.height / ppm, boundary.unit)}
          </text>
        </g>
      ))}

      {/* Interior Partition, Exterior & Glass Walls Layer */}
      {walls.map((w) => {
        const lenPx = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        const strokeColor =
          w.kind === 'glass' ? '#38bdf8' : w.kind === 'exterior' ? '#e2e8f0' : '#94a3b8';
        const strokeW = Math.max(4, Math.round((w.thicknessMeters || 0.15) * ppm));
        const midX = (w.x1 + w.x2) / 2;
        const midY = (w.y1 + w.y2) / 2;
        const ux = lenPx > 0 ? (w.x2 - w.x1) / lenPx : 1;
        const uy = lenPx > 0 ? (w.y2 - w.y1) / lenPx : 0;
        return (
          <g key={w.id}>
            <line
              x1={w.x1}
              y1={w.y1}
              x2={w.x2}
              y2={w.y2}
              stroke={strokeColor}
              strokeWidth={strokeW}
              strokeLinecap="square"
              strokeDasharray={w.kind === 'glass' ? '8 4' : undefined}
              strokeOpacity={0.9}
            />
            {(w.openings || []).map((op) => {
              const ox = w.x1 + (w.x2 - w.x1) * op.offsetRatio;
              const oy = w.y1 + (w.y2 - w.y1) * op.offsetRatio;
              const half = (op.widthMeters * ppm) / 2;
              return (
                <line
                  key={op.id}
                  x1={ox - ux * half}
                  y1={oy - uy * half}
                  x2={ox + ux * half}
                  y2={oy + uy * half}
                  stroke={op.kind === 'door' ? '#f59e0b' : '#38bdf8'}
                  strokeWidth={strokeW + 2.5}
                />
              );
            })}
            {lenPx >= 48 && (
              <text
                x={midX}
                y={midY - 9}
                textAnchor="middle"
                fontSize="8.5"
                fontFamily="monospace"
                fill="rgba(226,232,240,0.88)"
              >
                {w.label ? `${w.label} · ` : ''}
                {formatDeptMeasure(lenPx / ppm, boundary.unit)}
              </text>
            )}
          </g>
        );
      })}

      {/* Outer Department Structural Boundary Wall */}
      <rect
        x={0}
        y={0}
        width={boundary.widthPx}
        height={boundary.heightPx}
        fill={accentSoft}
        stroke={accent}
        strokeWidth={2.5}
        rx={2}
      />

      {/* Department Name & Physical Size Badge inside Bottom Edge */}
      <g transform={`translate(10, ${boundary.heightPx + 8})`}>
        <rect
          x={0}
          y={0}
          width={Math.min(boundary.widthPx - 10, 390)}
          height={22}
          rx={5}
          fill="#0f172a"
          stroke={accent}
          strokeOpacity={0.6}
          strokeWidth={1}
        />
        <text
          x={9}
          y={11}
          dominantBaseline="central"
          fontSize="10"
          fontWeight="600"
          fontFamily="monospace"
          fill="#e2e8f0"
        >
          {context.departmentName} · {formatDeptMeasure(boundary.widthMeters, boundary.unit)} ×{' '}
          {formatDeptMeasure(boundary.heightMeters, boundary.unit)} (
          {formatDeptArea(boundary.widthMeters, boundary.heightMeters, boundary.unit)}) · VLAN{' '}
          {context.vlanId}
        </text>
      </g>

      {/* Top-Right Scale Key */}
      <g transform={`translate(${Math.max(10, boundary.widthPx - 134)}, ${boundary.heightPx + 10})`}>
        <line x1={0} y1={10} x2={ppm} y2={10} stroke="rgba(203,213,225,0.75)" strokeWidth={1.5} />
        <line x1={0} y1={6} x2={0} y2={14} stroke="rgba(203,213,225,0.75)" strokeWidth={1.5} />
        <line x1={ppm} y1={6} x2={ppm} y2={14} stroke="rgba(203,213,225,0.75)" strokeWidth={1.5} />
        <text
          x={ppm + 8}
          y={10}
          dominantBaseline="central"
          fontSize="9"
          fontFamily="monospace"
          fill="rgba(203,213,225,0.75)"
        >
          {boundary.unit === 'ft' ? '3.3 ft (1m)' : '1 m (40 px)'}
        </text>
      </g>
    </svg>
  );
};
