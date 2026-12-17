import { generateId } from '../models/deviceFactory';
import type { NetworkConnection, NetworkDevice } from '../types/network';
import { isValidIPv4, isValidSubnetMask } from './ipUtils';
import { computeAllRoutingTables } from './routingEngine';
import { evaluateConnectionStatus, simulatePing } from './simulationEngine';

export type CliMode = 'user' | 'privileged' | 'config' | 'config-if' | 'config-vlan';

export interface CliSessionState {
  mode: CliMode;
  activeInterfaceId?: string;
  activeVlanId?: number;
}

export interface CliExecutionResult {
  output: string[];
  updatedDevice?: NetworkDevice;
  updatedDevicesFromPing?: NetworkDevice[];
  nextSession: CliSessionState;
}

export function getCliPrompt(deviceName: string, session: CliSessionState): string {
  switch (session.mode) {
    case 'user':
      return `${deviceName}>`;
    case 'privileged':
      return `${deviceName}#`;
    case 'config':
      return `${deviceName}(config)#`;
    case 'config-if':
      return `${deviceName}(config-if)#`;
    case 'config-vlan':
      return `${deviceName}(config-vlan)#`;
  }
}

function findMatchingInterface(device: NetworkDevice, token: string) {
  const norm = token.trim().toLowerCase();
  return device.interfaces.find((i) => {
    const n = i.name.toLowerCase();
    return (
      n === norm ||
      n.startsWith(norm) ||
      n.replace(/\s+/g, '') === norm.replace(/\s+/g, '')
    );
  });
}

/**
 * Executes real Cisco IOS-inspired commands for Routers and Switches,
 * mutating the device configuration directly in workspace state.
 */
export function executeIosCliCommand(
  device: NetworkDevice,
  allDevices: NetworkDevice[],
  connections: NetworkConnection[],
  rawCommand: string,
  session: CliSessionState
): CliExecutionResult {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { output: [], nextSession: session };
  }

  const rawParts = trimmed.split(/\s+/);
  const parts =
    rawParts[0].toLowerCase() === 'do' && rawParts.length > 1
      ? rawParts.slice(1)
      : rawParts;
  const cmd = parts[0].toLowerCase();
  const cloned: NetworkDevice = JSON.parse(JSON.stringify(device));
  let nextSession: CliSessionState = { ...session };

  if (cmd === '?' || cmd === 'help') {
    return {
      output: [
        'IOS CLI Commands:',
        '  enable | disable',
        '  configure terminal (conf t)',
        '  hostname <name>',
        '  interface <name>          (e.g. interface Gig0/0, interface Fa0/1)',
        '  ip address <ip> <mask>    (in config-if)',
        '  no shutdown | shutdown    (in config-if)',
        '  ip route <net> <mask> <next-hop>  (in config)',
        '  vlan <id> / name <label>  (switches)',
        '  switchport mode access|trunk | switchport access vlan <id>',
        '  show ip interface brief | show ip route | show running-config',
        '  show vlan brief | show mac address-table | show interfaces status',
        '  ping <ip> | write memory | exit | end',
      ],
      nextSession,
    };
  }

  if (cmd === 'end') {
    nextSession = { mode: 'privileged' };
    return { output: [], nextSession };
  }

  if (cmd === 'exit') {
    if (session.mode === 'config-if' || session.mode === 'config-vlan') {
      nextSession = { mode: 'config' };
    } else if (session.mode === 'config') {
      nextSession = { mode: 'privileged' };
    } else if (session.mode === 'privileged') {
      nextSession = { mode: 'user' };
    }
    return { output: [], nextSession };
  }

  if (cmd === 'enable' || cmd === 'en') {
    if (session.mode === 'user') {
      nextSession = { mode: 'privileged' };
      return { output: [], nextSession };
    }
  }

  if (cmd === 'disable') {
    nextSession = { mode: 'user' };
    return { output: [], nextSession };
  }

  if (
    (cmd === 'configure' && parts[1]?.toLowerCase().startsWith('t')) ||
    (cmd === 'conf' && parts[1]?.toLowerCase().startsWith('t'))
  ) {
    if (session.mode === 'user') {
      return { output: ['% Enter privileged mode first using "enable".'], nextSession };
    }
    nextSession = { mode: 'config' };
    return { output: ['Enter configuration commands, one per line. End with "end".'], nextSession };
  }

  if (cmd === 'write' || cmd === 'wr' || (cmd === 'copy' && parts[1] === 'running-config')) {
    return {
      output: ['Building configuration...', '[OK] Configuration saved to workspace state.'],
      nextSession,
    };
  }

  if (cmd === 'ping' && parts[1]) {
    const pingRes = simulatePing(cloned.id, parts[1], allDevices, connections);
    return {
      output: pingRes.traceLines,
      updatedDevicesFromPing: pingRes.updatedDevices,
      nextSession,
    };
  }

  // SHOW commands (available in privileged or user mode)
  if (cmd === 'show' || cmd === 'sh') {
    const sub = parts.slice(1).join(' ').toLowerCase();

    if (sub.startsWith('ip int') || sub.startsWith('ip interface brief')) {
      const lines = [
        'Interface              IP-Address      OK? Method Status                Protocol',
      ];
      for (const iface of cloned.interfaces) {
        const status = iface.adminUp ? 'up' : 'administratively down';
        const conn = connections.find(
          (c) =>
            (c.sourceDeviceId === cloned.id && c.sourceInterfaceId === iface.id) ||
            (c.targetDeviceId === cloned.id && c.targetInterfaceId === iface.id)
        );
        const linkUp = conn ? evaluateConnectionStatus(conn, allDevices).isUp : false;
        lines.push(
          `${iface.name.padEnd(23)}${(iface.ipAddress || 'unassigned').padEnd(16)}YES manual ${status.padEnd(22)}${
            iface.adminUp && linkUp ? 'up' : 'down'
          }`
        );
      }
      return { output: lines, nextSession };
    }

    if (sub.startsWith('interfaces status') || sub.startsWith('int status')) {
      const lines = ['Port        Name               Status       Vlan       Mode'];
      for (const iface of cloned.interfaces) {
        const conn = connections.find(
          (c) =>
            (c.sourceDeviceId === cloned.id && c.sourceInterfaceId === iface.id) ||
            (c.targetDeviceId === cloned.id && c.targetInterfaceId === iface.id)
        );
        const linkUp = conn ? evaluateConnectionStatus(conn, allDevices).isUp : false;
        const st = !iface.adminUp ? 'disabled' : linkUp ? 'connected' : 'notconnect';
        const vlan = iface.vlanMode === 'trunk' ? 'trunk' : String(iface.accessVlan || 1);
        lines.push(
          `${iface.name.padEnd(12)}${iface.medium.padEnd(19)}${st.padEnd(13)}${vlan.padEnd(11)}${
            iface.vlanMode || 'routed'
          }`
        );
      }
      return { output: lines, nextSession };
    }

    if (sub.startsWith('interfaces') || sub === 'int') {
      return {
        output: cloned.interfaces.map(
          (i) =>
            `${i.name} is ${i.adminUp ? 'up' : 'administratively down'}, MAC ${i.macAddress}, IP ${
              i.ipAddress || 'unassigned'
            } ${i.subnetMask}`
        ),
        nextSession,
      };
    }

    if (sub.startsWith('ip route')) {
      const tables = computeAllRoutingTables(allDevices, connections);
      const entries = tables.get(cloned.id) || [];
      if (entries.length === 0) return { output: ['Routing table is empty.'], nextSession };
      return {
        output: [
          'Codes: C - connected, S - static, R - RIP, O - OSPF',
          ...entries.map((r) =>
            r.nextHop === '0.0.0.0'
              ? `${r.protocol}    ${r.destination}/${r.cidr} is directly connected, ${r.outboundInterfaceName}`
              : `${r.protocol}    ${r.destination}/${r.cidr} [metric ${r.metric}] via ${r.nextHop}, ${r.outboundInterfaceName}`
          ),
        ],
        nextSession,
      };
    }

    if (sub.startsWith('vlan')) {
      const vlans = cloned.vlans || [{ id: 1, name: 'default' }];
      const lines = ['VLAN Name                             Status    Ports'];
      for (const v of vlans) {
        const ports = cloned.interfaces
          .filter((i) => !i.isL3 && i.vlanMode !== 'trunk' && (i.accessVlan || 1) === v.id)
          .map((i) => i.name)
          .join(', ');
        lines.push(`${String(v.id).padEnd(5)}${v.name.padEnd(33)}active    ${ports}`);
      }
      return { output: lines, nextSession };
    }

    if (sub.startsWith('mac')) {
      if (cloned.macTable.length === 0) {
        return { output: ['Mac Address Table is empty.'], nextSession };
      }
      return {
        output: [
          'Vlan    Mac Address       Type        Ports',
          ...cloned.macTable.map(
            (m) =>
              `${String(m.vlanId || 1).padEnd(8)}${m.macAddress.padEnd(18)}DYNAMIC     ${m.interfaceName}`
          ),
        ],
        nextSession,
      };
    }

    if (sub.startsWith('running-config') || sub.startsWith('run')) {
      const lines = [
        '!',
        `hostname ${cloned.name}`,
        '!',
      ];
      for (const v of cloned.vlans || []) {
        if (v.id !== 1) lines.push(`vlan ${v.id}`, ` name ${v.name}`, '!');
      }
      for (const i of cloned.interfaces) {
        lines.push(`interface ${i.name}`);
        if (i.isL3 && i.ipAddress) {
          lines.push(` ip address ${i.ipAddress} ${i.subnetMask}`);
        }
        if (!i.isL3 && i.vlanMode) {
          lines.push(` switchport mode ${i.vlanMode}`);
          if (i.vlanMode === 'access') {
            lines.push(` switchport access vlan ${i.accessVlan || 1}`);
          }
        }
        lines.push(i.adminUp ? ' no shutdown' : ' shutdown', '!');
      }
      for (const r of cloned.staticRoutes) {
        lines.push(`ip route ${r.destination} ${r.subnetMask} ${r.nextHop}`);
      }
      lines.push('end');
      return { output: lines, nextSession };
    }

    return { output: [`% Invalid show command: "${trimmed}"`], nextSession };
  }

  // Configuration modes
  if (session.mode === 'user' || session.mode === 'privileged') {
    return {
      output: ['% Command requires configuration mode. Run "configure terminal".'],
      nextSession,
    };
  }

  if (cmd === 'hostname' && parts[1]) {
    cloned.name = parts[1];
    return { output: [], updatedDevice: cloned, nextSession };
  }

  if ((cmd === 'interface' || cmd === 'int') && parts[1]) {
    const targetIf = findMatchingInterface(cloned, parts.slice(1).join(''));
    if (!targetIf) {
      return { output: [`% Invalid interface "${parts.slice(1).join(' ')}"`], nextSession };
    }
    nextSession = { mode: 'config-if', activeInterfaceId: targetIf.id };
    return { output: [], nextSession };
  }

  if (cmd === 'vlan' && parts[1]) {
    const vlanId = Number(parts[1]);
    if (!Number.isInteger(vlanId) || vlanId < 1 || vlanId > 4094) {
      return { output: ['% Invalid VLAN ID (1-4094).'], nextSession };
    }
    cloned.vlans = cloned.vlans || [{ id: 1, name: 'default' }];
    if (!cloned.vlans.some((v) => v.id === vlanId)) {
      cloned.vlans.push({ id: vlanId, name: `VLAN${vlanId}` });
    }
    nextSession = { mode: 'config-vlan', activeVlanId: vlanId };
    return { output: [], updatedDevice: cloned, nextSession };
  }

  if (session.mode === 'config-vlan' && cmd === 'name' && parts[1] && session.activeVlanId) {
    cloned.vlans = cloned.vlans || [];
    const targetVlan = cloned.vlans.find((v) => v.id === session.activeVlanId);
    if (targetVlan) {
      targetVlan.name = parts.slice(1).join(' ');
    }
    return { output: [], updatedDevice: cloned, nextSession };
  }

  if (cmd === 'ip' && parts[1]?.toLowerCase() === 'route' && parts.length >= 5) {
    const [, , dest, mask, nextHop] = parts;
    if (!isValidIPv4(dest) || !isValidSubnetMask(mask) || !isValidIPv4(nextHop)) {
      return { output: ['% Invalid IPv4 address or subnet mask in ip route.'], nextSession };
    }
    cloned.staticRoutes.push({
      id: generateId('route'),
      destination: dest,
      subnetMask: mask,
      nextHop,
      protocol: 'static',
    });
    return { output: [], updatedDevice: cloned, nextSession };
  }

  if (session.mode === 'config-if' && session.activeInterfaceId) {
    const iface = cloned.interfaces.find((i) => i.id === session.activeInterfaceId);
    if (!iface) return { output: ['% Active interface not found.'], nextSession };

    if (cmd === 'ip' && parts[1]?.toLowerCase() === 'address' && parts.length >= 4) {
      const ip = parts[2];
      const mask = parts[3];
      if (!isValidIPv4(ip) || !isValidSubnetMask(mask)) {
        return { output: ['% Bad IP address or subnet mask.'], nextSession };
      }
      iface.isL3 = true;
      iface.ipAddress = ip;
      iface.subnetMask = mask;
      return { output: [], updatedDevice: cloned, nextSession };
    }

    if (cmd === 'no' && parts[1]?.toLowerCase().startsWith('shut')) {
      iface.adminUp = true;
      return {
        output: [`%LINK-3-UPDOWN: Interface ${iface.name}, changed state to up`],
        updatedDevice: cloned,
        nextSession,
      };
    }

    if (cmd === 'shutdown' || cmd === 'shut') {
      iface.adminUp = false;
      return {
        output: [`%LINK-5-CHANGED: Interface ${iface.name}, changed state to administratively down`],
        updatedDevice: cloned,
        nextSession,
      };
    }

    if (cmd === 'switchport') {
      if (parts[1] === 'mode' && (parts[2] === 'access' || parts[2] === 'trunk')) {
        iface.vlanMode = parts[2];
        return { output: [], updatedDevice: cloned, nextSession };
      }
      if (parts[1] === 'access' && parts[2] === 'vlan' && parts[3]) {
        const vid = Number(parts[3]);
        if (!Number.isInteger(vid) || vid < 1 || vid > 4094) {
          return { output: ['% Invalid VLAN ID.'], nextSession };
        }
        iface.vlanMode = 'access';
        iface.accessVlan = vid;
        return { output: [], updatedDevice: cloned, nextSession };
      }
    }
  }

  return {
    output: [`% Invalid input detected at "${trimmed}". Type "?" for help.`],
    nextSession,
  };
}
