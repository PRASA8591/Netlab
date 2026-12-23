import React, { useMemo, useState } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import type {
  OfficeBuildingStats,
  OfficeReportConfig,
  OfficeValidationIssue,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import {
  buildHierarchicalCableSchedule,
  getPlacementScopeLabel,
} from '../../../engine/officeBuildingEngine';
import { computeOfficePoeSummary } from '../../../engine/officeEngine';

const REPORT_TYPES: Array<{ id: OfficeReportConfig['type']; label: string }> = [
  { id: 'complete-building', label: 'Complete Building Design' },
  { id: 'floor', label: 'Floor Infrastructure Report' },
  { id: 'department', label: 'Department Infrastructure Report' },
  { id: 'network', label: 'Network Infrastructure Report' },
  { id: 'cctv', label: 'CCTV System & Coverage Report' },
  { id: 'inventory', label: 'Full Equipment Inventory' },
  { id: 'ip-addressing', label: 'IP Addressing Schedule' },
  { id: 'vlan', label: 'VLAN Segmentation Plan' },
  { id: 'cables', label: 'Hierarchical Cable Schedule' },
  { id: 'installation', label: 'Installation Planning Checklist' },
];

interface OfficeReportModalProps {
  open: boolean;
  project: VirtualOfficeProject;
  stats: OfficeBuildingStats;
  issues: OfficeValidationIssue[];
  defaultFloorId: string;
  defaultDepartmentId: string;
  onClose: () => void;
}

export const OfficeReportModal: React.FC<OfficeReportModalProps> = ({
  open,
  project,
  stats,
  issues,
  defaultFloorId,
  defaultDepartmentId,
  onClose,
}) => {
  const [reportType, setReportType] = useState<OfficeReportConfig['type']>('complete-building');
  const [floorId, setFloorId] = useState(defaultFloorId);
  const [departmentId, setDepartmentId] = useState(defaultDepartmentId);

  const floors = project.floors || [];
  const allDepts = useMemo(() => floors.flatMap((f) => f.departments), [floors]);
  const cableRows = useMemo(() => buildHierarchicalCableSchedule(project), [project]);
  const poe = useMemo(() => computeOfficePoeSummary(project), [project]);

  const activeFloor = floors.find((f) => f.id === floorId) || floors[0];
  const activeDept = allDepts.find((d) => d.id === departmentId) || allDepts[0];

  const scopedEquipment = useMemo(() => {
    if (reportType === 'floor' && activeFloor) {
      return project.equipment.filter((e) => e.floorId === activeFloor.id && e.scope !== 'server-room');
    }
    if (reportType === 'department' && activeDept) {
      return project.equipment.filter((e) => e.departmentId === activeDept.id);
    }
    if (reportType === 'network') return project.equipment.filter((e) => e.kind === 'network');
    if (reportType === 'cctv') return project.equipment.filter((e) => e.kind === 'cctv');
    return project.equipment;
  }, [activeDept, activeFloor, project.equipment, reportType]);

  const ipRows = useMemo(() => {
    const rows: Array<{ name: string; scope: string; system: string; iface: string; ip: string; mask: string; gw: string; vlan: string }> = [];
    project.networkTopology.devices.forEach((d) => {
      const eq = project.equipment.find((e) => e.deviceRefId === d.id);
      d.interfaces.forEach((i) => {
        if (i.ipAddress) {
          rows.push({
            name: d.name,
            scope: getPlacementScopeLabel(project, eq),
            system: 'Network',
            iface: i.name,
            ip: i.ipAddress,
            mask: i.subnetMask || '255.255.255.0',
            gw: d.defaultGateway || '—',
            vlan: eq?.vlanId ? `VLAN ${eq.vlanId}` : '—',
          });
        }
      });
    });
    project.cctvTopology.devices.forEach((d) => {
      const eq = project.equipment.find((e) => e.deviceRefId === d.id);
      const ip = d.cameraConfig?.ipAddress || d.recorderConfig?.ipAddress;
      if (ip) {
        rows.push({
          name: d.name,
          scope: getPlacementScopeLabel(project, eq),
          system: 'CCTV (SIM)',
          iface: 'NIC0',
          ip,
          mask: d.cameraConfig?.subnetMask || d.recorderConfig?.subnetMask || '255.255.255.0',
          gw: '192.168.50.1',
          vlan: 'VLAN 50',
        });
      }
    });
    return rows;
  }, [project]);

  if (!open) return null;

  const titleLabel = REPORT_TYPES.find((r) => r.id === reportType)?.label || 'Building Report';

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs overflow-y-auto p-3 sm:p-6">
      <div className="max-w-5xl mx-auto bg-white text-slate-900 rounded-xl shadow-2xl overflow-hidden print:shadow-none print:rounded-none">
        {/* Controls Toolbar (Hidden on Print) */}
        <div className="print:hidden px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <FileText className="w-4 h-4 text-sky-400" />
            <span className="text-sm font-bold">PDF Report Generator</span>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as OfficeReportConfig['type'])}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.id} value={rt.id}>{rt.label}</option>
              ))}
            </select>
            {reportType === 'floor' && (
              <select
                value={activeFloor?.id || ''}
                onChange={(e) => setFloorId(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              >
                {floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            )}
            {reportType === 'department' && (
              <select
                value={activeDept?.id || ''}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              >
                {allDepts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save as PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report preview"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 sm:p-10 space-y-6 text-xs">
          {/* Brand Header */}
          <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-sky-700">
                PrasaTek NetLab • System Solutions
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{titleLabel}</h1>
              <p className="text-slate-600 mt-0.5">
                Building: <strong>{project.name}</strong> • Network Mode: {project.infrastructureMode || 'centralized'} • CCTV: {project.cctvArchitecture || 'centralized'} (SIMULATED)
              </p>
            </div>
            <div className="text-right text-[11px] text-slate-500 font-mono">
              <div>Generated: {new Date().toLocaleDateString()}</div>
              <div>{new Date().toLocaleTimeString()}</div>
              <div>Floors: {stats.totalFloors} • Depts: {stats.totalDepartments}</div>
            </div>
          </div>

          {/* Summary KPI Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {[
              ['Computers', stats.totalComputers],
              ['Switches', stats.totalSwitches],
              ['Routers/FW', stats.totalRouters],
              ['Cameras', stats.totalCameras],
              ['Links Up', `${stats.activeConnections}/${stats.totalConnections}`],
              ['Issues', `${stats.configurationErrors}E / ${stats.configurationWarnings}W`],
            ].map(([label, val]) => (
              <div key={String(label)} className="border border-slate-300 rounded-lg p-2.5 text-center bg-slate-50">
                <div className="text-[9px] uppercase font-bold text-slate-500">{label}</div>
                <div className="text-base font-extrabold font-mono text-slate-900 mt-0.5">{val}</div>
              </div>
            ))}
          </div>

          {/* Building Hierarchy Summary */}
          {(reportType === 'complete-building' || reportType === 'floor') && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">Building Floor &amp; Department Architecture</h2>
              <div className="space-y-2">
                {(reportType === 'floor' && activeFloor ? [activeFloor] : floors).map((fl) => (
                  <div key={fl.id} className="border border-slate-300 rounded-lg p-3">
                    <div className="font-bold text-slate-800">{fl.name} (Floor {fl.floorNumber}) — {fl.idfRoomName || 'IDF Closet'}</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                      {fl.departments.map((d) => (
                        <div key={d.id} className="px-2.5 py-1.5 rounded bg-slate-100 border border-slate-200 text-[11px]">
                          <div className="font-semibold">{d.name}</div>
                          <div className="font-mono text-[10px] text-slate-600">VLAN {d.vlanId} • {d.subnet}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* VLAN Plan */}
          {(reportType === 'complete-building' || reportType === 'vlan' || reportType === 'network') && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">VLAN Segmentation Plan</h2>
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">VLAN ID</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Name</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Subnet</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Gateway</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {project.vlanPlan.map((v) => (
                    <tr key={`${v.id}-${v.name}`}>
                      <td className="border border-slate-300 px-2 py-1 font-mono font-bold">{v.id}</td>
                      <td className="border border-slate-300 px-2 py-1">{v.name}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{v.subnet}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{v.gateway}</td>
                      <td className="border border-slate-300 px-2 py-1 uppercase">{v.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* IP Addressing Table */}
          {(reportType === 'complete-building' || reportType === 'ip-addressing' || reportType === 'network' || reportType === 'department') && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">IP Addressing Schedule ({ipRows.length})</h2>
              <table className="w-full border-collapse border border-slate-300 text-[10px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1 text-left">Device</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Location</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">System</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">IP Address</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Mask</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Gateway</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">VLAN</th>
                  </tr>
                </thead>
                <tbody>
                  {ipRows.map((r, i) => (
                    <tr key={`${r.name}-${r.ip}-${i}`}>
                      <td className="border border-slate-300 px-2 py-1 font-semibold">{r.name}</td>
                      <td className="border border-slate-300 px-2 py-1">{r.scope}</td>
                      <td className="border border-slate-300 px-2 py-1">{r.system}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{r.ip}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{r.mask}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{r.gw}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{r.vlan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Equipment Inventory */}
          {(reportType === 'inventory' || reportType === 'floor' || reportType === 'department' || reportType === 'complete-building') && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">Equipment Inventory ({scopedEquipment.length})</h2>
              <table className="w-full border-collapse border border-slate-300 text-[10px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1 text-left">Label</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Category</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Device Type</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Location</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">VLAN</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedEquipment.map((eq) => (
                    <tr key={eq.id}>
                      <td className="border border-slate-300 px-2 py-1 font-semibold">{eq.label}</td>
                      <td className="border border-slate-300 px-2 py-1 uppercase">{eq.kind}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{String(eq.deviceType)}</td>
                      <td className="border border-slate-300 px-2 py-1">{getPlacementScopeLabel(project, eq)}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{eq.vlanId || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* CCTV PoE Summary */}
          {(reportType === 'cctv' || reportType === 'complete-building') && poe.switches.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">CCTV PoE Power Budget Summary (SIMULATED)</h2>
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1 text-left">PoE Switch</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Used / Budget</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Headroom</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {poe.switches.map((sw) => (
                    <tr key={sw.switchId}>
                      <td className="border border-slate-300 px-2 py-1 font-semibold">{sw.switchName}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{sw.usedWatts}W / {sw.budgetWatts}W</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{sw.headroomPct}%</td>
                      <td className={`border border-slate-300 px-2 py-1 font-bold ${sw.overloaded ? 'text-red-600' : 'text-emerald-700'}`}>
                        {sw.overloaded ? 'OVERLOADED' : 'OK'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Hierarchical Cable Schedule */}
          {(reportType === 'cables' || reportType === 'complete-building' || reportType === 'installation') && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">
                Cable Schedule ({cableRows.length} runs, ~{cableRows.reduce((s, r) => s + r.estimatedLengthMeters, 0)}m total)
              </h2>
              <table className="w-full border-collapse border border-slate-300 text-[10px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-1.5 py-1 text-left">ID</th>
                    <th className="border border-slate-300 px-1.5 py-1 text-left">System</th>
                    <th className="border border-slate-300 px-1.5 py-1 text-left">Source</th>
                    <th className="border border-slate-300 px-1.5 py-1 text-left">Destination</th>
                    <th className="border border-slate-300 px-1.5 py-1 text-left">Cable</th>
                    <th className="border border-slate-300 px-1.5 py-1 text-right">Est. m</th>
                    <th className="border border-slate-300 px-1.5 py-1 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {cableRows.map((row) => (
                    <tr key={row.cableId}>
                      <td className="border border-slate-300 px-1.5 py-1 font-mono">{row.cableId}</td>
                      <td className="border border-slate-300 px-1.5 py-1">{row.system}</td>
                      <td className="border border-slate-300 px-1.5 py-1">{row.sourceName} ({row.sourcePort})</td>
                      <td className="border border-slate-300 px-1.5 py-1">{row.destinationName} ({row.destinationPort})</td>
                      <td className="border border-slate-300 px-1.5 py-1">{row.cableType}</td>
                      <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{row.estimatedLengthMeters}</td>
                      <td className="border border-slate-300 px-1.5 py-1 font-bold">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Installation Checklist */}
          {reportType === 'installation' && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">Site Installation &amp; Commissioning Checklist</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                {[
                  'Install Central Server Room racks, UPS, Core L3, Firewall & Edge Router',
                  'Pull OS2 Fiber / Cat6 backbone risers to each Floor Distribution Closet (IDF)',
                  'Mount department access switches, patch panels, and wall outlets',
                  'Terminate & label Cat6 drops matching Cable Schedule IDs',
                  'Configure VLANs, subnets, DHCP/DNS & inter-VLAN routing per VLAN Plan',
                  'Mount IP cameras, verify FOV coverage & connect to PoE switches',
                  'Format surveillance HDDs in NVR & confirm all cameras show RECORDING',
                  'Verify zero duplicate IP addresses and resolve all validation issues',
                ].map((step) => (
                  <div key={step} className="flex items-start gap-2 border border-slate-200 rounded p-2">
                    <span className="inline-block w-3.5 h-3.5 border border-slate-400 rounded-xs shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Validation Findings */}
          {issues.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold border-b border-slate-300 pb-1">Validation Findings ({issues.length})</h2>
              <ul className="space-y-1 text-[11px]">
                {issues.slice(0, 20).map((issue) => (
                  <li key={issue.id} className="flex gap-2">
                    <span className={`font-bold uppercase ${issue.severity === 'critical' ? 'text-red-600' : 'text-amber-600'}`}>
                      [{issue.severity}]
                    </span>
                    <span><strong>{issue.title}:</strong> {issue.message}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <footer className="pt-4 border-t border-slate-300 text-center text-[10px] text-slate-500">
            Generated by PrasaTek NetLab Virtual IT Office Builder • All CCTV camera feeds &amp; network telemetry are SIMULATED for engineering &amp; learning.
          </footer>
        </div>
      </div>
    </div>
  );
};
