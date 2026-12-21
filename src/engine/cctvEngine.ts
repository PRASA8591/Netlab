import { isSameSubnet, isValidIPv4, isValidSubnetMask } from './ipUtils';
import type {
  CctvCableType,
  CctvCameraDiagnostic,
  CctvConnection,
  CctvDevice,
  CctvPort,
  CctvSystemDiagnostics,
  CctvTopologyState,
} from '../types/cctv';

export interface CctvCableValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateCctvConnection(
  sourceDevice: CctvDevice,
  sourcePort: CctvPort,
  targetDevice: CctvDevice,
  targetPort: CctvPort,
  cableType: CctvCableType,
  existingConnections: CctvConnection[]
): CctvCableValidationResult {
  if (sourceDevice.id === targetDevice.id) {
    return { valid: false, reason: 'Cannot connect a device port to itself.' };
  }

  const occupied = existingConnections.some(
    (c) =>
      c.sourcePortId === sourcePort.id ||
      c.targetPortId === sourcePort.id ||
      c.sourcePortId === targetPort.id ||
      c.targetPortId === targetPort.id
  );
  if (occupied) {
    return { valid: false, reason: 'One of the selected ports already has a cable attached.' };
  }

  const pairExists = existingConnections.some(
    (c) =>
      (c.sourceDeviceId === sourceDevice.id && c.targetDeviceId === targetDevice.id) ||
      (c.sourceDeviceId === targetDevice.id && c.targetDeviceId === sourceDevice.id)
  );
  if (pairExists) {
    return { valid: false, reason: 'These two devices are already connected.' };
  }

  const isEth = (p: CctvPort) => p.medium === 'ethernet' || p.medium === 'ethernet-poe';

  if (cableType === 'bnc') {
    if (sourcePort.medium !== 'bnc' || targetPort.medium !== 'bnc') {
      return {
        valid: false,
        reason: 'BNC Coaxial cable can only connect BNC ports (Analog Cameras <-> DVR / Hybrid DVR).',
      };
    }
    return { valid: true };
  }

  if (cableType === 'hdmi-vga') {
    if (sourcePort.medium !== 'hdmi-vga' || targetPort.medium !== 'hdmi-vga') {
      return {
        valid: false,
        reason: 'HDMI / VGA cable can only connect Display HDMI/VGA ports (DVR/NVR <-> CCTV Monitor).',
      };
    }
    return { valid: true };
  }

  if (cableType === 'sata-storage') {
    if (sourcePort.medium !== 'sata' || targetPort.medium !== 'sata') {
      return {
        valid: false,
        reason: 'SATA Storage cable can only connect Surveillance HDDs to DVR / NVR SATA ports.',
      };
    }
    return { valid: true };
  }

  if (cableType === 'ethernet-poe') {
    if (!isEth(sourcePort) || !isEth(targetPort)) {
      return {
        valid: false,
        reason: 'Cat6 Ethernet (PoE) requires RJ45 Ethernet/PoE ports on both devices.',
      };
    }
    return { valid: true };
  }

  // standard ethernet
  if (!isEth(sourcePort) || !isEth(targetPort)) {
    return {
      valid: false,
      reason: 'Cat6 Ethernet (Data) requires RJ45 Ethernet ports on both devices.',
    };
  }
  return { valid: true };
}

export function getSuggestedCctvCable(
  sourcePort: CctvPort,
  targetPort: CctvPort
): CctvCableType | null {
  if (sourcePort.medium === 'bnc' && targetPort.medium === 'bnc') return 'bnc';
  if (sourcePort.medium === 'hdmi-vga' && targetPort.medium === 'hdmi-vga') return 'hdmi-vga';
  if (sourcePort.medium === 'sata' && targetPort.medium === 'sata') return 'sata-storage';
  if (
    (sourcePort.medium === 'ethernet' || sourcePort.medium === 'ethernet-poe') &&
    (targetPort.medium === 'ethernet' || targetPort.medium === 'ethernet-poe')
  ) {
    if (sourcePort.poeCapable || targetPort.poeCapable) return 'ethernet-poe';
    return 'ethernet';
  }
  return null;
}

export function evaluateCctvSystem(topology: CctvTopologyState): CctvSystemDiagnostics {
  const devMap = new Map(topology.devices.map((d) => [d.id, d]));
  const cameraDiagnostics: Record<string, CctvCameraDiagnostic> = {};
  const recorderStorageTb: CctvSystemDiagnostics['recorderStorageTb'] = {};
  const switchPoeUsage: CctvSystemDiagnostics['switchPoeUsage'] = {};
  const monitorSignals: CctvSystemDiagnostics['monitorSignals'] = {};
  const connectionStates: CctvSystemDiagnostics['connectionStates'] = {};

  // 1. Track PoE suppliers (PoE Switches + NVRs with PoE ports) and allocate budgets per port order
  const cameraPoePowered = new Set<string>();
  const poeProviderOverloaded = new Map<string, string>();

  for (const dev of topology.devices) {
    if (dev.type !== 'poe-switch' && dev.type !== 'nvr') continue;
    const budget =
      dev.type === 'poe-switch'
        ? dev.switchConfig?.poeBudgetWatts ?? 120
        : dev.recorderConfig?.poeBudgetWatts ?? 65;
    const globalPoeOn =
      dev.type === 'poe-switch' ? dev.switchConfig?.poeEnabled !== false : true;
    const perPortWatts: Record<string, number> = {};

    if (!dev.powerOn || !globalPoeOn) {
      switchPoeUsage[dev.id] = {
        usedWatts: 0,
        budgetWatts: budget,
        availableWatts: globalPoeOn ? 0 : budget,
        overloaded: false,
        poeEnabled: globalPoeOn,
        perPortWatts,
      };
      continue;
    }

    let used = 0;
    let overloaded = false;

    const attachedPoeConns = topology.connections.filter((c) => {
      if (c.cableType !== 'ethernet-poe') return false;
      const localPort =
        c.sourceDeviceId === dev.id
          ? dev.ports.find((p) => p.id === c.sourcePortId)
          : c.targetDeviceId === dev.id
          ? dev.ports.find((p) => p.id === c.targetPortId)
          : undefined;
      return Boolean(
        localPort &&
          localPort.poeCapable &&
          localPort.adminUp !== false &&
          localPort.poeEnabled !== false
      );
    });

    for (const conn of attachedPoeConns) {
      const isSrc = conn.sourceDeviceId === dev.id;
      const localPortId = isSrc ? conn.sourcePortId : conn.targetPortId;
      const peerId = isSrc ? conn.targetDeviceId : conn.sourceDeviceId;
      const peer = devMap.get(peerId);
      if (!peer || peer.category !== 'cameras' || !peer.cameraConfig || !peer.powerOn) continue;
      if (peer.cameraConfig.signalType !== 'ip') continue;

      const draw = peer.cameraConfig.poeDrawWatts || 9;
      perPortWatts[localPortId] = draw;
      if (used + draw <= budget) {
        used += draw;
        cameraPoePowered.add(peer.id);
      } else {
        used += draw;
        overloaded = true;
        poeProviderOverloaded.set(
          peer.id,
          `PoE budget exceeded on ${dev.name} (${used}W requested / ${budget}W max). Enable 12V local adapter or reduce PTZ/PoE load.`
        );
      }
    }

    switchPoeUsage[dev.id] = {
      usedWatts: used,
      budgetWatts: budget,
      availableWatts: Math.max(0, budget - used),
      overloaded,
      poeEnabled: globalPoeOn,
      perPortWatts,
    };
  }

  // 2. Evaluate connection physical link states
  for (const conn of topology.connections) {
    const src = devMap.get(conn.sourceDeviceId);
    const dst = devMap.get(conn.targetDeviceId);
    if (!src || !dst) {
      connectionStates[conn.id] = { up: false, carryingPoe: false, reason: 'Endpoint missing' };
      continue;
    }
    if (!src.powerOn || !dst.powerOn) {
      connectionStates[conn.id] = {
        up: false,
        carryingPoe: false,
        reason: `${!src.powerOn ? src.name : dst.name} is powered off.`,
      };
      continue;
    }
    const srcPort = src.ports.find((p) => p.id === conn.sourcePortId);
    const dstPort = dst.ports.find((p) => p.id === conn.targetPortId);
    if (srcPort?.adminUp === false || dstPort?.adminUp === false) {
      connectionStates[conn.id] = {
        up: false,
        carryingPoe: false,
        reason: `Port ${srcPort?.adminUp === false ? `${src.name}:${srcPort.name}` : `${dst.name}:${dstPort?.name}`} is administratively disabled.`,
      };
      continue;
    }
    const carryingPoe =
      conn.cableType === 'ethernet-poe' &&
      (cameraPoePowered.has(src.id) || cameraPoePowered.has(dst.id));
    connectionStates[conn.id] = {
      up: true,
      carryingPoe,
      reason: carryingPoe ? 'Link Up (Video + PoE Power)' : 'Link Up',
    };
  }

  // 3. Evaluate Recorder HDD Storage
  for (const rec of topology.devices.filter((d) => d.category === 'recorders')) {
    let totalTb = rec.recorderConfig?.builtInHddTb || 0;
    let formatted = Boolean(rec.recorderConfig?.hddFormatted && totalTb > 0);
    let activeHddCount = totalTb > 0 ? 1 : 0;

    const sataConns = topology.connections.filter(
      (c) =>
        c.cableType === 'sata-storage' &&
        (c.sourceDeviceId === rec.id || c.targetDeviceId === rec.id)
    );

    for (const c of sataConns) {
      const hddId = c.sourceDeviceId === rec.id ? c.targetDeviceId : c.sourceDeviceId;
      const hdd = devMap.get(hddId);
      if (!hdd || hdd.type !== 'hdd-storage' || !hdd.powerOn || !hdd.storageConfig) continue;
      if (hdd.storageConfig.health === 'offline') continue;
      activeHddCount += 1;
      totalTb += hdd.storageConfig.capacityTb;
      if (hdd.storageConfig.formatted) {
        formatted = true;
      }
    }

    recorderStorageTb[rec.id] = { totalTb, formatted, activeHddCount };
  }

  // Helper: find IP devices reachable over Ethernet/PoE links from a camera
  const findReachableRecordersEthernet = (startId: string): CctvDevice[] => {
    const visited = new Set<string>([startId]);
    const queue: string[] = [startId];
    const found: CctvDevice[] = [];

    while (queue.length > 0) {
      const currId = queue.shift()!;
      for (const conn of topology.connections) {
        if (conn.cableType !== 'ethernet' && conn.cableType !== 'ethernet-poe') continue;
        if (connectionStates[conn.id] && !connectionStates[conn.id].up) continue;
        const nextId =
          conn.sourceDeviceId === currId
            ? conn.targetDeviceId
            : conn.targetDeviceId === currId
            ? conn.sourceDeviceId
            : null;
        if (!nextId || visited.has(nextId)) continue;
        const nextDev = devMap.get(nextId);
        if (!nextDev || !nextDev.powerOn) continue;
        visited.add(nextId);

        if (nextDev.type === 'nvr' || nextDev.type === 'hybrid-dvr') {
          found.push(nextDev);
        }
        // Only traverse through L2 switches / routers / NVR switch ports
        if (
          nextDev.type === 'poe-switch' ||
          nextDev.type === 'ethernet-switch' ||
          nextDev.type === 'cctv-router'
        ) {
          queue.push(nextId);
        }
      }
    }
    return found;
  };

  // Helper: detect duplicate IPs among powered IP devices
  const ipOwners = new Map<string, string[]>();
  for (const dev of topology.devices) {
    if (!dev.powerOn) continue;
    const ip =
      dev.cameraConfig?.signalType === 'ip'
        ? dev.cameraConfig.ipAddress
        : dev.recorderConfig?.ipAddress || dev.routerConfig?.lanIp || '';
    if (ip && isValidIPv4(ip)) {
      const list = ipOwners.get(ip) || [];
      list.push(dev.name);
      ipOwners.set(ip, list);
    }
  }

  // 4. Evaluate every camera
  let onlineCount = 0;
  let recordingCount = 0;
  const cameras = topology.devices.filter((d) => d.category === 'cameras');

  for (const cam of cameras) {
    const cfg = cam.cameraConfig!;
    const isAnalog = cfg.signalType === 'analog';

    if (!cam.powerOn) {
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: cfg.signalType,
        online: false,
        powered: false,
        recording: false,
        powerSource: 'Off',
        reason: 'Camera is powered off.',
      };
      continue;
    }

    if (isAnalog) {
      if (!cfg.localPowerAdapter) {
        cameraDiagnostics[cam.id] = {
          cameraId: cam.id,
          cameraName: cam.name,
          signalType: 'analog',
          online: false,
          powered: false,
          recording: false,
          powerSource: 'None',
          reason: 'Analog camera has no 12V DC local power adapter enabled.',
        };
        continue;
      }

      const bncConn = topology.connections.find(
        (c) =>
          c.cableType === 'bnc' &&
          (c.sourceDeviceId === cam.id || c.targetDeviceId === cam.id)
      );
      if (!bncConn) {
        cameraDiagnostics[cam.id] = {
          cameraId: cam.id,
          cameraName: cam.name,
          signalType: 'analog',
          online: false,
          powered: true,
          recording: false,
          powerSource: '12V DC Adapter',
          reason: 'No BNC coaxial cable connected to a DVR or Hybrid DVR.',
        };
        continue;
      }

      const recId =
        bncConn.sourceDeviceId === cam.id ? bncConn.targetDeviceId : bncConn.sourceDeviceId;
      const rec = devMap.get(recId);
      if (!rec || !rec.powerOn || (rec.type !== 'dvr' && rec.type !== 'hybrid-dvr')) {
        cameraDiagnostics[cam.id] = {
          cameraId: cam.id,
          cameraName: cam.name,
          signalType: 'analog',
          online: false,
          powered: true,
          recording: false,
          powerSource: '12V DC Adapter',
          reason: !rec
            ? 'Target recorder missing.'
            : !rec.powerOn
            ? `Recorder ${rec.name} is powered off.`
            : `${rec.name} cannot accept analog BNC input (use DVR or Hybrid DVR).`,
        };
        continue;
      }

      if (!rec.recorderConfig?.registeredCameraIds.includes(cam.id)) {
        cameraDiagnostics[cam.id] = {
          cameraId: cam.id,
          cameraName: cam.name,
          signalType: 'analog',
          online: false,
          powered: true,
          recording: false,
          recorderId: rec.id,
          recorderName: rec.name,
          powerSource: '12V DC Adapter',
          reason: `Camera not enabled/paired on ${rec.name} channels. Open ${rec.name} Properties -> Add Camera.`,
        };
        continue;
      }

      const storage = recorderStorageTb[rec.id];
      const canRecord =
        cfg.recordingEnabled &&
        rec.recorderConfig.recordingSchedule !== 'paused' &&
        Boolean(storage && storage.totalTb > 0 && storage.formatted);

      onlineCount += 1;
      if (canRecord) recordingCount += 1;

      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'analog',
        online: true,
        powered: true,
        recording: canRecord,
        recorderId: rec.id,
        recorderName: rec.name,
        powerSource: '12V DC Adapter',
        reason: canRecord
          ? `Online & Recording to ${rec.name} (${storage.totalTb} TB HDD)`
          : !cfg.recordingEnabled || rec.recorderConfig.recordingSchedule === 'paused'
          ? `Online on ${rec.name} — Recording paused/disabled`
          : !storage || storage.totalTb === 0
          ? `Online on ${rec.name} — Attach a Surveillance HDD (SATA) to record`
          : `Online on ${rec.name} — Format the attached HDD to start recording`,
      };
      continue;
    }

    // IP Camera evaluation
    const hasPoe = cameraPoePowered.has(cam.id);
    const powered = hasPoe || cfg.localPowerAdapter;
    const powerSource = hasPoe
      ? `PoE (${cfg.poeDrawWatts}W)`
      : cfg.localPowerAdapter
      ? '12V DC Adapter'
      : 'None';

    if (!powered) {
      const overloadMsg = poeProviderOverloaded.get(cam.id);
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'ip',
        online: false,
        powered: false,
        recording: false,
        powerSource: 'None',
        reason:
          overloadMsg ||
          'No power: connect via Cat6 Ethernet (PoE) to a PoE Switch/PoE NVR, or enable 12V local adapter.',
      };
      continue;
    }

    if (!isValidIPv4(cfg.ipAddress) || !isValidSubnetMask(cfg.subnetMask)) {
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'ip',
        online: false,
        powered: true,
        recording: false,
        powerSource,
        reason: 'Invalid IPv4 address or subnet mask configured on camera.',
      };
      continue;
    }

    const dupes = ipOwners.get(cfg.ipAddress) || [];
    if (dupes.length > 1) {
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'ip',
        online: false,
        powered: true,
        recording: false,
        powerSource,
        reason: `Duplicate IP conflict: ${cfg.ipAddress} is shared with ${dupes
          .filter((n) => n !== cam.name)
          .join(', ')}.`,
      };
      continue;
    }

    const reachableRecorders = findReachableRecordersEthernet(cam.id);
    if (reachableRecorders.length === 0) {
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'ip',
        online: false,
        powered: true,
        recording: false,
        powerSource,
        reason: 'No powered NVR or Hybrid DVR reachable over Ethernet/PoE links.',
      };
      continue;
    }

    const pairedRecorder = reachableRecorders.find((r) =>
      r.recorderConfig?.registeredCameraIds.includes(cam.id)
    );
    const primaryRec = pairedRecorder || reachableRecorders[0];
    const recCfg = primaryRec.recorderConfig!;

    if (!isValidIPv4(recCfg.ipAddress) || !isValidSubnetMask(recCfg.subnetMask)) {
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'ip',
        online: false,
        powered: true,
        recording: false,
        recorderId: primaryRec.id,
        recorderName: primaryRec.name,
        powerSource,
        reason: `Recorder ${primaryRec.name} does not have a valid IPv4/Subnet Mask.`,
      };
      continue;
    }

    if (!isSameSubnet(cfg.ipAddress, cfg.subnetMask, recCfg.ipAddress)) {
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'ip',
        online: false,
        powered: true,
        recording: false,
        recorderId: primaryRec.id,
        recorderName: primaryRec.name,
        powerSource,
        reason: `Subnet mismatch: Camera (${cfg.ipAddress}) and ${primaryRec.name} (${recCfg.ipAddress}) are on different subnets.`,
      };
      continue;
    }

    if (!pairedRecorder) {
      cameraDiagnostics[cam.id] = {
        cameraId: cam.id,
        cameraName: cam.name,
        signalType: 'ip',
        online: false,
        powered: true,
        recording: false,
        recorderId: primaryRec.id,
        recorderName: primaryRec.name,
        powerSource,
        reason: `Camera reachable, but not added to ${primaryRec.name} channels. Open ${primaryRec.name} -> Add Camera.`,
      };
      continue;
    }

    const storage = recorderStorageTb[primaryRec.id];
    const canRecord =
      cfg.recordingEnabled &&
      recCfg.recordingSchedule !== 'paused' &&
      Boolean(storage && storage.totalTb > 0 && storage.formatted);

    onlineCount += 1;
    if (canRecord) recordingCount += 1;

    cameraDiagnostics[cam.id] = {
      cameraId: cam.id,
      cameraName: cam.name,
      signalType: 'ip',
      online: true,
      powered: true,
      recording: canRecord,
      recorderId: primaryRec.id,
      recorderName: primaryRec.name,
      powerSource,
      reason: canRecord
        ? `Online & Recording to ${primaryRec.name} (${storage.totalTb} TB HDD)`
        : !cfg.recordingEnabled || recCfg.recordingSchedule === 'paused'
        ? `Online on ${primaryRec.name} — Recording disabled/paused`
        : !storage || storage.totalTb === 0
        ? `Online on ${primaryRec.name} — Attach a Surveillance HDD (SATA) to record`
        : `Online on ${primaryRec.name} — Format HDD before recording can start`,
    };
  }

  // 5. Evaluate Monitors (HDMI / VGA links)
  for (const mon of topology.devices.filter((d) => d.type === 'cctv-monitor')) {
    if (!mon.powerOn) {
      monitorSignals[mon.id] = {
        hasSignal: false,
        reason: 'Monitor is powered off.',
      };
      continue;
    }

    const hdmiConn = topology.connections.find(
      (c) =>
        c.cableType === 'hdmi-vga' &&
        (c.sourceDeviceId === mon.id || c.targetDeviceId === mon.id)
    );
    if (!hdmiConn) {
      monitorSignals[mon.id] = {
        hasSignal: false,
        reason: 'No HDMI / VGA cable connected to a DVR, NVR, or Hybrid DVR.',
      };
      continue;
    }

    const recId =
      hdmiConn.sourceDeviceId === mon.id ? hdmiConn.targetDeviceId : hdmiConn.sourceDeviceId;
    const rec = devMap.get(recId);
    if (!rec || rec.category !== 'recorders' || !rec.powerOn) {
      monitorSignals[mon.id] = {
        hasSignal: false,
        reason: !rec
          ? 'Connected recorder not found.'
          : !rec.powerOn
          ? `Recorder ${rec.name} is powered off.`
          : `${rec.name} has no recorder video output.`,
      };
      continue;
    }

    monitorSignals[mon.id] = {
      hasSignal: true,
      recorderId: rec.id,
      recorderName: rec.name,
      reason: `HDMI Video Active from ${rec.name}`,
    };
  }

  return {
    cameraDiagnostics,
    recorderStorageTb,
    switchPoeUsage,
    monitorSignals,
    connectionStates,
    onlineCount,
    recordingCount,
    totalCameras: cameras.length,
  };
}
