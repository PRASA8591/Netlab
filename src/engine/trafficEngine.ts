import {
  simulateDhcpRequest,
  simulateDnsLookup,
  simulateHttpRequest,
  simulatePing,
  simulateTraceroute,
} from './simulationEngine';
import type { TopologyState } from '../types/network';
import type { TrafficPacketEvent } from '../types/itWorld';

/**
 * Generates real protocol packet events by invoking the existing simulationEngine.
 * Never fabricates connectivity when devices are disconnected or misconfigured.
 */
export function captureSimulatedTraffic(
  protocol: 'ICMP' | 'DNS' | 'HTTP' | 'DHCP' | 'TCP' | 'UDP',
  sourceDeviceId: string,
  destinationDeviceId: string,
  topology: TopologyState,
  packetLossPct = 0,
  extraLatencyMs = 0
): TrafficPacketEvent | null {
  const src = topology.devices.find((d) => d.id === sourceDeviceId);
  const dst = topology.devices.find((d) => d.id === destinationDeviceId);
  if (!src) return null;

  const target = dst || topology.devices.find((d) => d.id !== src.id) || src;
  const srcIp = src.interfaces[0]?.ipAddress || '0.0.0.0';
  const dstIp = target.interfaces[0]?.ipAddress || '0.0.0.0';
  const lossDrop = packetLossPct > 0 && Math.random() * 100 < packetLossPct;
  const baseLatency = Math.max(1, Math.round(extraLatencyMs + 1));

  if (protocol === 'DHCP') {
    const res = simulateDhcpRequest(
      src.id,
      src.interfaces[0]?.id || '',
      topology.devices,
      topology.connections
    );
    return {
      id: `pkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      protocol: 'DHCP',
      sourceDeviceId: src.id,
      sourceDeviceName: src.name,
      sourceIp: srcIp || '0.0.0.0',
      destinationDeviceId: target.id,
      destinationDeviceName: res.success ? 'DHCP Server' : 'Broadcast',
      destinationIp: '255.255.255.255',
      status: res.success && !lossDrop ? 'delivered' : 'dropped',
      latencyMs: baseLatency + 3,
      packetLossSimulated: lossDrop,
      summary: lossDrop ? 'DHCP DISCOVER dropped (simulated loss)' : res.message,
      hops: res.hops.map((h) => ({
        stepNumber: h.stepNumber,
        fromDeviceName: h.fromDeviceName,
        toDeviceName: h.toDeviceName,
        layer: h.layer,
        action: h.action,
        reason: h.reason,
        ttl: h.ttl,
      })),
    };
  }

  if (protocol === 'DNS') {
    const dnsHost =
      target.serverServices?.dns?.records?.[0]?.domain || 'portal.prasatek.lk';
    const res = simulateDnsLookup(src.id, dnsHost, topology.devices, topology.connections);
    return {
      id: `pkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      protocol: 'DNS',
      sourceDeviceId: src.id,
      sourceDeviceName: src.name,
      sourceIp: srcIp,
      destinationDeviceId: target.id,
      destinationDeviceName: src.dnsServer ? `DNS (${src.dnsServer})` : target.name,
      destinationIp: src.dnsServer || dstIp,
      status: res.success && !lossDrop ? 'replied' : 'dropped',
      latencyMs: baseLatency + 4,
      packetLossSimulated: lossDrop,
      summary: lossDrop
        ? `DNS query for ${dnsHost} lost (simulated loss)`
        : res.success
        ? `Resolved ${dnsHost} → ${res.resolvedIp}`
        : res.traceLines[res.traceLines.length - 1] || 'DNS resolution failed',
      hops: res.hops.map((h) => ({
        stepNumber: h.stepNumber,
        fromDeviceName: h.fromDeviceName,
        toDeviceName: h.toDeviceName,
        layer: h.layer,
        action: h.action,
        reason: h.reason,
        ttl: h.ttl,
      })),
    };
  }

  if (protocol === 'HTTP') {
    const res = simulateHttpRequest(src.id, dstIp, topology.devices, topology.connections, 'http');
    return {
      id: `pkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      protocol: 'HTTP',
      sourceDeviceId: src.id,
      sourceDeviceName: src.name,
      sourceIp: srcIp,
      destinationDeviceId: target.id,
      destinationDeviceName: target.name,
      destinationIp: dstIp,
      status: res.success && !lossDrop ? 'replied' : 'dropped',
      latencyMs: baseLatency + 6,
      packetLossSimulated: lossDrop,
      summary: lossDrop
        ? 'HTTP GET timed out (simulated packet loss)'
        : res.success
        ? `HTTP ${res.statusCode} OK from ${target.name}`
        : res.error || 'HTTP connection refused',
      hops: res.hops.map((h) => ({
        stepNumber: h.stepNumber,
        fromDeviceName: h.fromDeviceName,
        toDeviceName: h.toDeviceName,
        layer: h.layer,
        action: h.action,
        reason: h.reason,
        ttl: h.ttl,
      })),
    };
  }

  // TCP / UDP / ICMP all probe real topology reachability via simulatePing / simulateTraceroute
  if (protocol === 'TCP' || protocol === 'UDP') {
    const tr = simulateTraceroute(src.id, dstIp, topology.devices, topology.connections);
    return {
      id: `pkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      protocol,
      sourceDeviceId: src.id,
      sourceDeviceName: src.name,
      sourceIp: srcIp,
      destinationDeviceId: target.id,
      destinationDeviceName: target.name,
      destinationIp: dstIp,
      status: tr.success && !lossDrop ? 'delivered' : 'dropped',
      latencyMs: baseLatency + (tr.hops.length || 1) * 2,
      packetLossSimulated: lossDrop,
      summary: lossDrop
        ? `${protocol} segment dropped (simulated loss)`
        : tr.success
        ? `${protocol} path reached ${target.name} across ${tr.hops.length} hop(s)`
        : tr.errorReason || `${protocol} unreachable`,
      hops: tr.packetHops.map((h) => ({
        stepNumber: h.stepNumber,
        fromDeviceName: h.fromDeviceName,
        toDeviceName: h.toDeviceName,
        layer: h.layer,
        action: h.action,
        reason: h.reason,
        ttl: h.ttl,
      })),
    };
  }

  const ping = simulatePing(src.id, dstIp, topology.devices, topology.connections);
  return {
    id: `pkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    timestamp: Date.now(),
    protocol: 'ICMP',
    sourceDeviceId: src.id,
    sourceDeviceName: src.name,
    sourceIp: srcIp,
    destinationDeviceId: target.id,
    destinationDeviceName: target.name,
    destinationIp: dstIp,
    status: ping.success && !lossDrop ? 'replied' : 'dropped',
    latencyMs: (ping.rttMs || 1) + extraLatencyMs,
    packetLossSimulated: lossDrop,
    summary: lossDrop
      ? `ICMP Echo Request to ${dstIp} timed out (simulated loss)`
      : ping.success
      ? `ICMP Echo Reply from ${dstIp} (${(ping.rttMs || 1) + extraLatencyMs} ms)`
      : ping.errorReason || `Destination ${dstIp} unreachable`,
    hops: ping.hops.map((h) => ({
      stepNumber: h.stepNumber,
      fromDeviceName: h.fromDeviceName,
      toDeviceName: h.toDeviceName,
      layer: h.layer,
      action: h.action,
      reason: h.reason,
      ttl: h.ttl,
    })),
  };
}
