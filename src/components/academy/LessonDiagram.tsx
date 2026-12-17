import type { LabDiagramKind, LanguageCode } from '../../types/academy';

interface LessonDiagramProps {
  kind: LabDiagramKind;
  lang: LanguageCode;
}

export function LessonDiagram({ kind, lang }: LessonDiagramProps) {
  const si = lang === 'si';

  return (
    <div className="w-full overflow-x-auto bg-[var(--nl-bg-canvas)] border border-[var(--nl-border)] rounded-lg p-4">
      <svg
        viewBox="0 0 760 220"
        className="w-full max-w-[760px] mx-auto h-auto select-none"
        role="img"
        aria-label={kind}
      >
        <defs>
          <marker
            id="arrowBlue"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8" />
          </marker>
          <marker
            id="arrowGreen"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#34d399" />
          </marker>
          <marker
            id="arrowAmber"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#fbbf24" />
          </marker>
        </defs>

        {kind === 'fundamentals-lan' && (
          <g>
            <rect x="40" y="70" width="120" height="72" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="100" y="102" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="600">PC-1</text>
            <text x="100" y="122" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace">192.168.10.10</text>

            <rect x="315" y="65" width="130" height="80" rx="8" fill="#1e293b" stroke="#22d3ee" strokeWidth="2" />
            <text x="380" y="98" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="600">Switch L2</text>
            <text x="380" y="118" textAnchor="middle" fill="#94a3b8" fontSize="11">{si ? 'MAC වගු යොමු කිරීම' : 'MAC Forwarding'}</text>

            <rect x="600" y="70" width="120" height="72" rx="8" fill="#0f172a" stroke="#34d399" strokeWidth="1.5" />
            <text x="660" y="102" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="600">PC-2</text>
            <text x="660" y="122" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="monospace">192.168.10.20</text>

            <line x1="160" y1="106" x2="313" y2="106" stroke="#38bdf8" strokeWidth="2.5" markerEnd="url(#arrowBlue)" />
            <line x1="445" y1="106" x2="598" y2="106" stroke="#34d399" strokeWidth="2.5" markerEnd="url(#arrowGreen)" />
            <text x="237" y="94" textAnchor="middle" fill="#cbd5e1" fontSize="11">Cat6 · Fa0/1</text>
            <text x="522" y="94" textAnchor="middle" fill="#cbd5e1" fontSize="11">Cat6 · Fa0/2</text>
            <text x="380" y="185" textAnchor="middle" fill="#94a3b8" fontSize="12">
              {si ? 'LAN Ethernet Frame ප්‍රවාහය (1000 Mbps Full-Duplex)' : 'Ethernet LAN Frame Flow (1000 Mbps Full-Duplex)'}
            </text>
          </g>
        )}

        {kind === 'topology-types' && (
          <g>
            {/* Star */}
            <text x="125" y="28" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="600">{si ? 'Star සැලැස්ම' : 'Star Topology'}</text>
            <circle cx="125" cy="112" r="22" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
            <text x="125" y="116" textAnchor="middle" fill="#f8fafc" fontSize="11">SW</text>
            <line x1="125" y1="90" x2="125" y2="56" stroke="#64748b" strokeWidth="1.5" />
            <line x1="107" y1="125" x2="65" y2="160" stroke="#64748b" strokeWidth="1.5" />
            <line x1="143" y1="125" x2="185" y2="160" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="125" cy="52" r="10" fill="#1e293b" stroke="#94a3b8" />
            <circle cx="60" cy="166" r="10" fill="#1e293b" stroke="#94a3b8" />
            <circle cx="190" cy="166" r="10" fill="#1e293b" stroke="#94a3b8" />

            {/* Mesh */}
            <text x="380" y="28" textAnchor="middle" fill="#34d399" fontSize="12" fontWeight="600">{si ? 'Full Mesh (අමතර මාර්ග)' : 'Full Mesh Redundancy'}</text>
            <line x1="380" y1="58" x2="320" y2="155" stroke="#34d399" strokeWidth="1.5" />
            <line x1="380" y1="58" x2="440" y2="155" stroke="#34d399" strokeWidth="1.5" />
            <line x1="320" y1="155" x2="440" y2="155" stroke="#34d399" strokeWidth="1.5" />
            <circle cx="380" cy="58" r="14" fill="#0f172a" stroke="#34d399" />
            <circle cx="320" cy="155" r="14" fill="#0f172a" stroke="#34d399" />
            <circle cx="440" cy="155" r="14" fill="#0f172a" stroke="#34d399" />

            {/* Bus/Tree */}
            <text x="635" y="28" textAnchor="middle" fill="#fbbf24" fontSize="12" fontWeight="600">{si ? 'Hybrid / Spine' : 'Hierarchical Hybrid'}</text>
            <rect x="595" y="50" width="80" height="28" rx="6" fill="#0f172a" stroke="#fbbf24" />
            <text x="635" y="68" textAnchor="middle" fill="#f8fafc" fontSize="11">Core L3</text>
            <line x1="615" y1="78" x2="575" y2="122" stroke="#fbbf24" strokeWidth="1.5" />
            <line x1="655" y1="78" x2="695" y2="122" stroke="#fbbf24" strokeWidth="1.5" />
            <rect x="545" y="122" width="60" height="24" rx="4" fill="#1e293b" stroke="#94a3b8" />
            <rect x="665" y="122" width="60" height="24" rx="4" fill="#1e293b" stroke="#94a3b8" />
          </g>
        )}

        {(kind === 'osi-layers' || kind === 'tcp-ip-stack') && (
          <g>
            {[
              { l: 'L7 Application', pdu: 'Data', col: '#38bdf8' },
              { l: 'L6 Presentation', pdu: 'Data', col: '#38bdf8' },
              { l: 'L5 Session', pdu: 'Data', col: '#38bdf8' },
              { l: 'L4 Transport', pdu: 'Segment (TCP/UDP)', col: '#818cf8' },
              { l: 'L3 Network', pdu: 'Packet (IP)', col: '#34d399' },
              { l: 'L2 Data Link', pdu: 'Frame (MAC)', col: '#fbbf24' },
              { l: 'L1 Physical', pdu: 'Bits / Signals', col: '#f87171' },
            ].map((row, idx) => {
              const y = 16 + idx * 27;
              return (
                <g key={row.l}>
                  <rect x="70" y={y} width="260" height="22" rx="4" fill="#0f172a" stroke={row.col} strokeWidth="1.2" />
                  <text x="84" y={y + 15} fill="#f8fafc" fontSize="11" fontWeight="600">{row.l}</text>
                  <rect x="355" y={y} width="335" height="22" rx="4" fill="#1e293b" stroke="#334155" />
                  <text x="370" y={y + 15} fill={row.col} fontSize="11" fontFamily="monospace">{row.pdu}</text>
                </g>
              );
            })}
          </g>
        )}

        {kind === 'ipv4-binary' && (
          <g>
            <text x="380" y="34" textAnchor="middle" fill="#f8fafc" fontSize="14" fontWeight="600" fontFamily="monospace">
              192 . 168 . 10 . 25 (32-Bit IPv4 Address)
            </text>
            {[
              { dec: '192', bin: '11000000', x: 55, net: true },
              { dec: '168', bin: '10101000', x: 225, net: true },
              { dec: '10', bin: '00001010', x: 395, net: true },
              { dec: '25', bin: '00011001', x: 565, net: false },
            ].map((oct) => (
              <g key={oct.dec}>
                <rect
                  x={oct.x}
                  y="60"
                  width="140"
                  height="86"
                  rx="8"
                  fill="#0f172a"
                  stroke={oct.net ? '#38bdf8' : '#34d399'}
                  strokeWidth="1.8"
                />
                <text x={oct.x + 70} y="92" textAnchor="middle" fill="#f8fafc" fontSize="20" fontWeight="700" fontFamily="monospace">
                  {oct.dec}
                </text>
                <text x={oct.x + 70} y="118" textAnchor="middle" fill={oct.net ? '#38bdf8' : '#34d399'} fontSize="13" fontFamily="monospace">
                  {oct.bin}
                </text>
                <text x={oct.x + 70} y="138" textAnchor="middle" fill="#94a3b8" fontSize="10">
                  {oct.net ? (si ? 'Network කොටස' : 'Network Bits') : (si ? 'Host කොටස' : 'Host Bits')}
                </text>
              </g>
            ))}
            <text x="380" y="184" textAnchor="middle" fill="#94a3b8" fontSize="12">
              Bit Weights: 128 · 64 · 32 · 16 · 8 · 4 · 2 · 1 (/24 = 24 Network Bits + 8 Host Bits)
            </text>
          </g>
        )}

        {(kind === 'subnet-cidr' || kind === 'vlsm-tree') && (
          <g>
            <rect x="220" y="20" width="320" height="38" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
            <text x="380" y="44" textAnchor="middle" fill="#f8fafc" fontSize="13" fontFamily="monospace">192.168.50.0 /24 (254 Hosts)</text>
            <line x1="310" y1="58" x2="180" y2="92" stroke="#38bdf8" strokeWidth="1.5" />
            <line x1="450" y1="58" x2="580" y2="92" stroke="#34d399" strokeWidth="1.5" />

            <rect x="45" y="92" width="270" height="44" rx="6" fill="#1e293b" stroke="#38bdf8" />
            <text x="180" y="112" textAnchor="middle" fill="#38bdf8" fontSize="12" fontFamily="monospace">192.168.50.0 /26</text>
            <text x="180" y="128" textAnchor="middle" fill="#cbd5e1" fontSize="11">Usable: .1 – .62 (62 Hosts)</text>

            <rect x="445" y="92" width="270" height="44" rx="6" fill="#1e293b" stroke="#34d399" />
            <text x="580" y="112" textAnchor="middle" fill="#34d399" fontSize="12" fontFamily="monospace">192.168.50.64 /26</text>
            <text x="580" y="128" textAnchor="middle" fill="#cbd5e1" fontSize="11">Usable: .65 – .126 (62 Hosts)</text>

            <rect x="195" y="160" width="370" height="36" rx="6" fill="#0f172a" stroke="#fbbf24" />
            <text x="380" y="182" textAnchor="middle" fill="#fbbf24" fontSize="12" fontFamily="monospace">
              WAN P2P Subnets: 192.168.50.128/30 (.129 & .130)
            </text>
          </g>
        )}

        {(kind === 'switch-mac-vlan' || kind === 'stp-loop-guard') && (
          <g>
            <rect x="275" y="25" width="210" height="62" rx="8" fill="#0f172a" stroke="#22d3ee" strokeWidth="2" />
            <text x="380" y="52" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="600">SW-Core-VLAN</text>
            <text x="380" y="72" textAnchor="middle" fill="#22d3ee" fontSize="11" fontFamily="monospace">
              {kind === 'stp-loop-guard' ? 'STP Root Bridge · BPDU Guard' : '802.1Q Trunks & Access Ports'}
            </text>

            <rect x="70" y="135" width="160" height="58" rx="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="150" y="160" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">VLAN 10 · Eng</text>
            <text x="150" y="178" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace">172.16.10.0/24</text>

            <rect x="530" y="135" width="160" height="58" rx="6" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.5" />
            <text x="610" y="160" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">VLAN 20 · Sales</text>
            <text x="610" y="178" textAnchor="middle" fill="#fbbf24" fontSize="11" fontFamily="monospace">172.16.20.0/24</text>

            <line x1="320" y1="87" x2="175" y2="135" stroke="#38bdf8" strokeWidth="2" />
            <line x1="440" y1="87" x2="585" y2="135" stroke="#fbbf24" strokeWidth="2" />
          </g>
        )}

        {kind === 'router-static-ospf' && (
          <g>
            <rect x="45" y="120" width="120" height="56" rx="6" fill="#1e293b" stroke="#38bdf8" />
            <text x="105" y="146" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">HQ-LAN</text>
            <text x="105" y="164" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace">192.168.1.0/24</text>

            <circle cx="270" cy="100" r="32" fill="#0f172a" stroke="#22d3ee" strokeWidth="2" />
            <text x="270" y="98" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="700">R1</text>
            <text x="270" y="114" textAnchor="middle" fill="#22d3ee" fontSize="10" fontFamily="monospace">10.0.0.1</text>

            <circle cx="490" cy="100" r="32" fill="#0f172a" stroke="#34d399" strokeWidth="2" />
            <text x="490" y="98" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="700">R2</text>
            <text x="490" y="114" textAnchor="middle" fill="#34d399" fontSize="10" fontFamily="monospace">10.0.0.2</text>

            <rect x="595" y="120" width="120" height="56" rx="6" fill="#1e293b" stroke="#34d399" />
            <text x="655" y="146" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">Branch-LAN</text>
            <text x="655" y="164" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="monospace">192.168.2.0/24</text>

            <line x1="165" y1="138" x2="240" y2="112" stroke="#38bdf8" strokeWidth="2" />
            <line x1="302" y1="100" x2="456" y2="100" stroke="#fbbf24" strokeWidth="2.5" markerEnd="url(#arrowAmber)" />
            <line x1="520" y1="112" x2="595" y2="138" stroke="#34d399" strokeWidth="2" />
            <text x="380" y="84" textAnchor="middle" fill="#fbbf24" fontSize="11" fontFamily="monospace">10.0.0.0/30 · Static/OSPF Next-Hop</text>
            <text x="380" y="198" textAnchor="middle" fill="#94a3b8" fontSize="11">
              {si ? 'Shortest Prefix Match -> Lower AD (0 Connected < 1 Static < 110 OSPF)' : 'Longest Prefix Match -> Lower AD (0 Connected < 1 Static < 110 OSPF)'}
            </text>
          </g>
        )}

        {(kind === 'dhcp-dora' || kind === 'dns-http-flow') && (
          <g>
            <rect x="70" y="55" width="130" height="110" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="135" y="106" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="600">Client PC</text>
            <text x="135" y="126" textAnchor="middle" fill="#94a3b8" fontSize="11">UDP 68 / Browser</text>

            <rect x="560" y="55" width="135" height="110" rx="8" fill="#0f172a" stroke="#34d399" strokeWidth="1.5" />
            <text x="627" y="106" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="600">Net-Services-Srv</text>
            <text x="627" y="126" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="monospace">
              {kind === 'dhcp-dora' ? 'DHCP UDP/67' : 'DNS/53 · HTTPS/443'}
            </text>

            <line x1="202" y1="74" x2="555" y2="74" stroke="#38bdf8" strokeWidth="2" markerEnd="url(#arrowBlue)" />
            <text x="380" y="68" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace">
              {kind === 'dhcp-dora' ? '1. DHCP Discover (Broadcast)' : '1. DNS Query (UDP/53)'}
            </text>

            <line x1="558" y1="102" x2="205" y2="102" stroke="#34d399" strokeWidth="2" markerEnd="url(#arrowGreen)" />
            <text x="380" y="96" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="monospace">
              {kind === 'dhcp-dora' ? '2. DHCP Offer (IP Lease)' : '2. DNS A Record Response'}
            </text>

            <line x1="202" y1="130" x2="555" y2="130" stroke="#38bdf8" strokeWidth="2" markerEnd="url(#arrowBlue)" />
            <text x="380" y="124" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace">
              {kind === 'dhcp-dora' ? '3. DHCP Request' : '3. HTTPS TLS Handshake + GET /'}
            </text>

            <line x1="558" y1="156" x2="205" y2="156" stroke="#fbbf24" strokeWidth="2" markerEnd="url(#arrowAmber)" />
            <text x="380" y="150" textAnchor="middle" fill="#fbbf24" fontSize="11" fontFamily="monospace">
              {kind === 'dhcp-dora' ? '4. DHCP Acknowledge (ACK)' : '4. 200 OK Encrypted Response'}
            </text>
          </g>
        )}

        {kind === 'wireless-ap-wpa2' && (
          <g>
            <rect x="65" y="95" width="135" height="62" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="132" y="122" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">Student-Laptop</text>
            <text x="132" y="140" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="monospace">WPA2-AES · Ch 6</text>

            <path d="M 232 108 Q 252 126 232 144" fill="none" stroke="#34d399" strokeWidth="2" />
            <path d="M 248 98 Q 274 126 248 154" fill="none" stroke="#34d399" strokeWidth="2" />

            <rect x="305" y="85" width="150" height="78" rx="8" fill="#1e293b" stroke="#34d399" strokeWidth="2" />
            <text x="380" y="114" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="600">Corp-AP1 (802.11)</text>
            <text x="380" y="134" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="monospace">PoE L2 Bridge</text>

            <rect x="555" y="95" width="140" height="62" rx="8" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
            <text x="625" y="122" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">SW-WLAN & Server</text>
            <text x="625" y="140" textAnchor="middle" fill="#fbbf24" fontSize="10" fontFamily="monospace">192.168.30.5</text>

            <line x1="455" y1="126" x2="553" y2="126" stroke="#fbbf24" strokeWidth="2.5" />
            <text x="380" y="192" textAnchor="middle" fill="#94a3b8" fontSize="11">
              {si ? '2.4 GHz Non-Overlapping Channels: 1, 6, 11 · WPA2/WPA3 SAE' : '2.4 GHz Non-Overlapping Channels: 1, 6, 11 · WPA2/WPA3 SAE'}
            </text>
          </g>
        )}

        {kind === 'firewall-acl-nat' && (
          <g>
            <rect x="45" y="88" width="145" height="64" rx="8" fill="#1e293b" stroke="#f87171" strokeWidth="1.8" />
            <text x="117" y="116" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">Outside (Untrusted)</text>
            <text x="117" y="135" textAnchor="middle" fill="#f87171" fontSize="11" fontFamily="monospace">203.0.113.50</text>

            <rect x="305" y="65" width="150" height="108" rx="8" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />
            <text x="380" y="96" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="700">Perimeter-FW</text>
            <text x="380" y="116" textAnchor="middle" fill="#fbbf24" fontSize="11" fontFamily="monospace">Stateful + ACL Rules</text>
            <text x="380" y="136" textAnchor="middle" fill="#f87171" fontSize="10" fontFamily="monospace">DENY ICMP Outside-&gt;In</text>
            <text x="380" y="152" textAnchor="middle" fill="#34d399" fontSize="10" fontFamily="monospace">PERMIT Inside-&gt;Out</text>

            <rect x="570" y="88" width="145" height="64" rx="8" fill="#1e293b" stroke="#34d399" strokeWidth="1.8" />
            <text x="642" y="116" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600">Inside Finance-DB</text>
            <text x="642" y="135" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="monospace">192.168.100.20</text>

            <line x1="190" y1="120" x2="303" y2="120" stroke="#f87171" strokeWidth="2.5" strokeDasharray="5,4" />
            <line x1="455" y1="120" x2="570" y2="120" stroke="#34d399" strokeWidth="2.5" />
          </g>
        )}

        {kind === 'enterprise-campus' && (
          <g>
            <rect x="305" y="18" width="150" height="44" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
            <text x="380" y="40" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="700">Core-R1 (OSPF / L3)</text>
            <text x="380" y="54" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="monospace">10.10.1.1 ↔ 10.20.1.1</text>

            <line x1="335" y1="62" x2="185" y2="96" stroke="#38bdf8" strokeWidth="2" />
            <line x1="425" y1="62" x2="575" y2="96" stroke="#34d399" strokeWidth="2" />

            <rect x="95" y="96" width="170" height="40" rx="6" fill="#1e293b" stroke="#22d3ee" />
            <text x="180" y="120" textAnchor="middle" fill="#f8fafc" fontSize="12">Access-SW1 (Users)</text>

            <rect x="495" y="96" width="170" height="40" rx="6" fill="#1e293b" stroke="#34d399" />
            <text x="580" y="120" textAnchor="middle" fill="#f8fafc" fontSize="12">DataCenter-SW2</text>

            <line x1="180" y1="136" x2="180" y2="162" stroke="#94a3b8" strokeWidth="1.8" />
            <line x1="580" y1="136" x2="580" y2="162" stroke="#94a3b8" strokeWidth="1.8" />

            <rect x="95" y="162" width="170" height="40" rx="6" fill="#0f172a" stroke="#38bdf8" />
            <text x="180" y="186" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace">Staff-WS1 · 10.10.1.10</text>

            <rect x="495" y="162" width="170" height="40" rx="6" fill="#0f172a" stroke="#34d399" />
            <text x="580" y="186" textAnchor="middle" fill="#34d399" fontSize="11" fontFamily="monospace">Campus-DC1 · 10.20.1.10</text>
          </g>
        )}
      </svg>
    </div>
  );
}
