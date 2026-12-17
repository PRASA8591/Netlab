import type { CourseLevel } from '../../types/academy';
import { buildLesson, makeLabSpec } from './lessonBuilder';

export const LEVEL_2_COURSE: CourseLevel = {
  id: 'level-2',
  level: 2,
  title: {
    en: 'Level 2: Network Models & Transport Protocols',
    si: 'මට්ටම 2: ජාල ආකෘති සහ ප්‍රවාහන ප්‍රොටෝකෝල',
  },
  subtitle: {
    en: 'OSI 7-layer stack, TCP/IP 4-layer suite, encapsulation, ports, and TCP vs UDP',
    si: 'OSI ස්තර 7, TCP/IP ස්තර 4, Encapsulation, Port අංක සහ TCP vs UDP',
  },
  description: {
    en: 'Understand how data moves layer-by-layer from applications down to physical wires, how headers encapsulate and decapsulate, and why HTTP, DNS, SSH, and DHCP use distinct TCP/UDP ports.',
    si: 'මෘදුකාංගයක සිට භෞතික රැහැන් දක්වා දත්ත ස්තර හරහා ගමන් කරන ආකාරය, Encapsulation ක්‍රියාවලිය සහ TCP/UDP Ports භාවිතය ඉගෙන ගන්න.',
  },
  estimatedHours: 4,
  passingScorePercent: 70,
  published: true,
  certificateTitle: {
    en: 'PrasaTek Certified Network Models Specialist',
    si: 'PrasaTek ජාල ආකෘති විශේෂඥ සහතිකය',
  },
  lessons: [
    buildLesson('level-2', 2, {
      id: 'l2-01',
      order: 1,
      titleEn: '2.1 Why Layered Network Models Exist',
      titleSi: '2.1 ස්තරගත ජාල ආකෘති අවශ්‍ය වන්නේ ඇයි?',
      objEn: [
        'Explain vendor interoperability enabled by open layered standards.',
        'Describe how physical media changes do not break upper applications.',
        'Contrast modular protocol stacks against proprietary silos.',
      ],
      objSi: [
        'විවෘත ප්‍රමිතීන් මගින් විවිධ උපාංග එකට වැඩ කරන ආකාරය පැහැදිලි කිරීම.',
        'භෞතික මාධ්‍ය වෙනස් වුවත් ඉහළ මෘදුකාංග නොකැඩී ක්‍රියා කරන ආකාරය තේරුම් ගැනීම.',
        'ස්තරගත ජාල ව්‍යුහයේ වාසි හඳුනා ගැනීම.',
      ],
      introEn:
        'An iPhone on Wi-Fi seamlessly talks to a Linux web server over fiber optics because layered models separate hardware delivery from application protocols.',
      introSi:
        'Wi-Fi හරහා ඇති දුරකථනයකට Fiber හරහා ඇති Linux Server එකකට පහසුවෙන් සම්බන්ධ විය හැක්කේ ස්තරගත ජාල ආකෘති නිසාය.',
      expEn:
        'Layered architectures break complex communication into clear contracts. Applications only speak HTTP or DNS over TCP/IP—independent of whether lower layers use Cat6 Ethernet, Fiber, or Wi-Fi.',
      expSi:
        'ස්තරගත ආකෘති මගින් සන්නිවේදනය කොටස්වලට බෙදයි. Web Browser එක Ethernet මතද Wi-Fi මතද එකම ආකාරයට ක්‍රියා කරන්නේ පහළ ස්තරයේ වෙනස්කම් ඉහළ ස්තරයට බලපෑම් නොකරන බැවිනි.',
      diagram: 'osi-layers',
      diagramCapEn: 'Modular layer separation allows swapping L1/L2 links without touching L7 apps.',
      diagramCapSi: 'පහළ ස්තරයේ මාධ්‍යය වෙනස් වුවත් ඉහළ මෘදුකාංග වෙනස් කිරීමට අවශ්‍ය නොවන ආකාරය.',
      realEn: 'Like shipping a parcel where the seller packs the box without worrying whether it travels by van or plane.',
      realSi: 'භාණ්ඩ ඇසුරුම්කරුට එය ප්‍රවාහනය වන්නේ වෑන් රථයෙන්ද ගුවන් යානයෙන්ද යන්න අදාළ නොවීම වැනිය.',
      techEn: 'Changing NetLab cables from UTP to Wireless preserves DNS and HTTP unchanged.',
      techSi: 'NetLab හි කේබලය Ethernet සිට Wireless වෙත මාරු කළත් IP හා HTTP එලෙසම ක්‍රියා කරයි.',
      demoEn: 'Inspect L1/L2/L3/L7 layer tags in the NetLab Packet Simulation table.',
      demoSi: 'NetLab Packet Simulation වගුවේ L1, L2, L3 සහ L7 ස්තර සලකුණු පරීක්ෂා කරන්න.',
      terms: [{ term: 'Interoperability', defEn: 'Seamless operation across different hardware vendors.', defSi: 'විවිධ නිෂ්පාදකයින්ගේ උපාංග එකිනෙකා සමඟ සම්බන්ධ වීමේ හැකියාව.' }],
      sumEn: 'Layered models standardize interfaces, encourage multi-vendor support, and isolate troubleshooting.',
      sumSi: 'ස්තරගත ආකෘති මගින් විවිධ උපාංග අතර ගැලපීම සහ පහසු දෝෂ නිරාකරණය සලසයි.',
      kc: {
        promptEn: 'What is a primary benefit of layered network models?',
        promptSi: 'ස්තරගත ජාල ආකෘති භාවිතයේ ප්‍රධාන වාසිය කුමක්ද?',
        optionsEn: ['Independent layer upgrades & vendor interoperability', 'Eliminates IP addresses', 'Removes physical cables', 'Disables switches'],
        optionsSi: ['ස්වාධීනව ස්තර වැඩිදියුණු කිරීම සහ විවිධ උපාංග අතර ගැලපීම', 'IP ලිපින ඉවත් කිරීම', 'කේබල් නැති කිරීම', 'Switch අක්‍රීය කිරීම'],
        correctIdx: 0,
        expEn: 'Layer separation lets physical links evolve without rewriting software.',
        expSi: 'ස්තර වෙන් කිරීම නිසා මෘදුකාංග වෙනස් නොකර දෘඪාංග වැඩිදියුණු කළ හැක.',
      },
      quizExtra: [],
    }),
    buildLesson('level-2', 2, {
      id: 'l2-02',
      order: 2,
      titleEn: '2.2 The OSI 7-Layer Model Deep Dive',
      titleSi: '2.2 OSI ස්තර 7 ආකෘතිය ගැඹුරින්',
      objEn: [
        'List OSI Layers 1 through 7 in exact sequence.',
        'Associate Bits, Frames, Packets, and Segments with their layers.',
        'Use OSI as a troubleshooting checklist.',
      ],
      objSi: [
        'Layer 1 සිට 7 දක්වා OSI ස්තර පිළිවෙලින් නම් කිරීම.',
        'Bits, Frames, Packets සහ Segments අදාළ ස්තරවලට ගැලපීම.',
        'දෝෂ නිරාකරණයේදී OSI ආකෘතිය භාවිතා කිරීම.',
      ],
      introEn:
        'Engineers diagnose network failures using OSI layers daily ("Check Layer 1 cable", "Layer 2 VLAN problem", "Layer 3 routing loop").',
      introSi:
        'ජාල ඉංජිනේරුවන් දෝෂ හඳුනා ගැනීමේදී "Layer 1 කේබලය", "Layer 2 VLAN" සහ "Layer 3 Routing" ලෙස OSI ස්තර භාවිතා කරයි.',
      expEn:
        'L1 Physical (Bits, cables, hubs) -> L2 Data Link (Frames, MACs, switches) -> L3 Network (Packets, IP, routers) -> L4 Transport (Segments, TCP/UDP ports) -> L5 Session (dialog control) -> L6 Presentation (TLS encryption, encoding) -> L7 Application (HTTP, DNS, SMTP, FTP).',
      expSi:
        'L1 Physical (Bits, කේබල්) -> L2 Data Link (Frames, MAC, Switch) -> L3 Network (Packets, IP, Router) -> L4 Transport (Segments, TCP/UDP Ports) -> L5 Session -> L6 Presentation (TLS Encryption) -> L7 Application (HTTP, DNS, FTP).',
      diagram: 'osi-layers',
      diagramCapEn: 'All 7 OSI layers from Physical cabling up to user-facing Application services.',
      diagramCapSi: 'Physical ස්තරයේ සිට Application දක්වා OSI ස්තර 7.',
      realEn: 'Verify link light (L1) -> Switch MAC (L2) -> Gateway ping (L3) -> TCP port 443 (L4) -> HTTP 200 OK (L7).',
      realSi: 'Link Light (L1) -> MAC (L2) -> IP Ping (L3) -> Port 443 (L4) -> HTTP (L7) ලෙස පරීක්ෂා කෙරේ.',
      techEn: 'Mnemonic: "Please Do Not Throw Sausage Pizza Away" (Physical -> Application).',
      techSi: 'L1 Physical -> L2 Data Link -> L3 Network -> L4 Transport -> L5 Session -> L6 Presentation -> L7 Application.',
      demoEn: 'Compare L2 Switch logs against L3 Router hops in NetLab Console.',
      demoSi: 'NetLab Console හි L2 Switch සහ L3 Router ක්‍රියාකාරිත්වය සසඳා බලන්න.',
      terms: [
        { term: 'Layer 3 (Network)', defEn: 'Manages IP addressing and path selection.', defSi: 'IP ලිපින සහ ජාල අතර මාර්ග තීරණය කරන ස්තරය.' },
        { term: 'Layer 4 (Transport)', defEn: 'Manages TCP/UDP ports and reliability.', defSi: 'Port අංක සහ විශ්වසනීය දත්ත හුවමාරුව සපයන ස්තරය.' },
      ],
      sumEn: 'OSI defines 7 standardized layers: Physical, Data Link, Network, Transport, Session, Presentation, Application.',
      sumSi: 'OSI ස්තර 7 මගින් භෞතික කේබල් සිට මෘදුකාංග දක්වා සෑම කාර්යයක්ම පැහැදිලිව බෙදා දක්වයි.',
      kc: {
        promptEn: 'At which OSI layer do TCP and UDP port numbers operate?',
        promptSi: 'TCP සහ UDP Port අංක ක්‍රියාත්මක වන්නේ කුමන OSI ස්තරයේද?',
        optionsEn: ['Layer 2 Data Link', 'Layer 3 Network', 'Layer 4 Transport', 'Layer 6 Presentation'],
        optionsSi: ['Layer 2', 'Layer 3', 'Layer 4 Transport', 'Layer 6'],
        correctIdx: 2,
        expEn: 'Layer 4 Transport handles TCP/UDP segments and port numbers.',
        expSi: 'TCP/UDP Ports ක්‍රියාත්මක වන්නේ Layer 4 Transport ස්තරයේය.',
      },
      quizExtra: [
        {
          id: 'l2-02-q2',
          type: 'mcq',
          prompt: { en: 'Which OSI layer handles TLS encryption and format encoding?', si: 'දත්ත ගුප්තකේතනය (Encryption) සිදු කරන ස්තරය කුමක්ද?' },
          options: [{ en: 'Layer 1', si: 'Layer 1' }, { en: 'Layer 3', si: 'Layer 3' }, { en: 'Layer 6 Presentation', si: 'Layer 6 Presentation' }, { en: 'Layer 2', si: 'Layer 2' }],
          correctAnswer: 2,
          explanation: { en: 'Layer 6 Presentation manages syntax and encryption.', si: 'Layer 6 Presentation මගින් Encryption සහ ආකෘතිකරණය සිදු කරයි.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-2', 2, {
      id: 'l2-03',
      order: 3,
      titleEn: '2.3 The TCP/IP 4-Layer Model',
      titleSi: '2.3 TCP/IP ස්තර 4 ආකෘතිය',
      objEn: [
        'Map all 4 TCP/IP layers onto the 7 OSI layers.',
        'Understand why the Internet operates on TCP/IP.',
        'Assign protocols to Network Access, Internet, Transport, and Application.',
      ],
      objSi: [
        'TCP/IP ස්තර 4, OSI ස්තර 7 සමඟ ගැලපීම.',
        'අන්තර්ජාලය TCP/IP මත ක්‍රියාත්මක වන ආකාරය තේරුම් ගැනීම.',
        'එක් එක් TCP/IP ස්තරයේ ප්‍රොටෝකෝල හඳුනා ගැනීම.',
      ],
      introEn:
        'While OSI is the universal reference blueprint, the global Internet implements the practical 4-layer TCP/IP suite.',
      introSi:
        'OSI ඉගැන්වීම සඳහා ස්තර 7ක් භාවිතා කළද, සැබෑ අන්තර්ජාලය ක්‍රියාත්මක වන්නේ ස්තර 4ක TCP/IP ආකෘතිය මතයි.',
      expEn:
        '1) Network Access (OSI L1+L2: Ethernet, Wi-Fi, ARP). 2) Internet (OSI L3: IPv4, IPv6, ICMP). 3) Transport (OSI L4: TCP, UDP). 4) Application (OSI L5+L6+L7: HTTP, DNS, DHCP, SSH, FTP).',
      expSi:
        '1) Network Access (L1+L2: Ethernet, Wi-Fi, ARP). 2) Internet (L3: IPv4, IPv6, ICMP). 3) Transport (L4: TCP, UDP). 4) Application (L5+L6+L7: HTTP, DNS, DHCP, SSH, FTP).',
      diagram: 'tcp-ip-stack',
      diagramCapEn: 'Side-by-side mapping between OSI 7-Layer and TCP/IP 4-Layer models.',
      diagramCapSi: 'OSI ස්තර 7 සහ TCP/IP ස්තර 4 අතර සංසන්දනය.',
      realEn: 'Every modern OS (Windows, Linux, macOS, Android, iOS) ships TCP/IP natively.',
      realSi: 'Windows, Linux, macOS සහ Android සියල්ලේම ක්‍රියාත්මක වන්නේ TCP/IP ආකෘතියයි.',
      techEn: 'Application (DNS/HTTP) -> Transport (TCP/UDP) -> Internet (IPv4) -> Network Access (MAC).',
      techSi: 'Application (DNS/HTTP) -> Transport (TCP/UDP) -> Internet (IPv4) -> Network Access (MAC).',
      demoEn: 'Cross-reference NetLab packet trace hops with the 4 TCP/IP layers.',
      demoSi: 'NetLab Packet Trace පියවර TCP/IP ස්තර 4 සමඟ සසඳා බලන්න.',
      terms: [{ term: 'Internet Layer', defEn: 'TCP/IP layer handling IP packets and routing.', defSi: 'IP පැකට් හා මාර්ගගත කිරීම හසුරුවන TCP/IP ස්තරය.' }],
      sumEn: 'TCP/IP merges OSI into 4 real-world layers: Network Access, Internet, Transport, Application.',
      sumSi: 'TCP/IP මගින් OSI ආකෘතිය ස්තර 4කට සරල කර අන්තර්ජාල සන්නිවේදනය සිදු කරයි.',
      kc: {
        promptEn: 'Which three OSI layers map into the TCP/IP Application Layer?',
        promptSi: 'TCP/IP හි Application ස්තරයට එක්වන OSI ස්තර 3 මොනවාද?',
        optionsEn: ['Physical, Data Link, Network', 'Session, Presentation, Application', 'Network, Transport, Session', 'Data Link, Transport, Application'],
        optionsSi: ['Physical, Data Link, Network', 'Session, Presentation, Application', 'Network, Transport, Session', 'Data Link, Transport, Application'],
        correctIdx: 1,
        expEn: 'OSI Layers 5, 6, and 7 unify inside TCP/IP Application.',
        expSi: 'OSI හි Session (5), Presentation (6) සහ Application (7) ස්තර 3 TCP/IP Application වේ.',
      },
      quizExtra: [],
    }),
    buildLesson('level-2', 2, {
      id: 'l2-04',
      order: 4,
      titleEn: '2.4 Encapsulation & Decapsulation',
      titleSi: '2.4 දත්ත ආවරණය කිරීම (Encapsulation & Decapsulation)',
      objEn: [
        'Trace header addition down the sender stack.',
        'Trace header removal up the receiver stack.',
        'Identify why MAC addresses update per router hop while IPs persist.',
      ],
      objSi: [
        'යවන්නාගේ පැත්තේදී Headers එක්වන ආකාරය (Encapsulation) පැහැදිලි කිරීම.',
        'ලබන්නාගේ පැත්තේදී Headers ඉවත් වන ආකාරය (Decapsulation) තේරුම් ගැනීම.',
        'Router හරහා යන විට MAC ලිපින වෙනස් වන හේතුව හඳුනා ගැනීම.',
      ],
      introEn:
        'Sending network data resembles nesting envelopes: data inside a TCP segment, inside an IP packet, inside an Ethernet MAC frame.',
      introSi:
        'දත්ත යැවීම ලියුම් කවර ඇතුළත තැබීම වැනිය: දත්ත TCP කවරයක, එය IP පෙට්ටියක, එය MAC Frame එකක බහා යැවේ.',
      expEn:
        'Descending stack adds headers (Encapsulation): Data -> TCP Segment -> IP Packet -> Ethernet Frame + FCS -> Bits. Ascending stack strips headers (Decapsulation). IP addresses remain end-to-end (absent NAT), while MAC addresses rewrite at every Router interface.',
      expSi:
        'පහළට යන විට: Data -> TCP Segment -> IP Packet -> Ethernet Frame -> Bits (Encapsulation). ලබන්නා පහළ සිට ඉහළට Headers ගලවා දත්ත ගනී (Decapsulation). IP ලිපින නොවෙනස්ව පවතින අතර සෑම Router එකකදීම MAC ලිපින අලුත් වේ.',
      diagram: 'osi-layers',
      diagramCapEn: 'Encapsulation wraps Payload -> TCP -> IP -> MAC Frame before wire transmission.',
      diagramCapSi: 'දත්ත පහළ ස්තර කරා යන විට Headers එක්වන ආකාරය.',
      realEn: 'Passport stays yours end-to-end (IP), while baggage tags swap at transit airports (MAC).',
      realSi: 'ගමන් බලපත්‍රය නොවෙනස් වන අතර (IP) අතරමැදි ගුවන් තොටුපළේදී බෑග් ලේබලය වෙනස් වීම (MAC) වැනිය.',
      techEn: 'NetLab Multi-Hop Ping shows unchanging SrcIP/DstIP while SrcMac/DstMac update per router hop.',
      techSi: 'NetLab Ping Trace හිදී IP ලිපින නොවෙනස්ව පවතින අතර Router හිදී MAC ලිපින වෙනස් වේ.',
      demoEn: 'Simulate Ping across a Router in Simulation Mode and inspect SrcMac/DstMac per hop.',
      demoSi: 'Simulation Mode හි Router එකක් හරහා Ping කර එක් එක් Hop එකේ MAC ලිපින පරීක්ෂා කරන්න.',
      terms: [
        { term: 'Encapsulation', defEn: 'Wrapping protocol headers descending the stack.', defSi: 'පහළ ස්තර කරා යන විට දත්ත වටා Protocol Headers එක් කිරීම.' },
        { term: 'Decapsulation', defEn: 'Removing headers ascending the receiver stack.', defSi: 'ලබන්නා විසින් Headers ඉවත් කර මුල් දත්තය ලබා ගැනීම.' },
      ],
      sumEn: 'Encapsulation wraps headers down; decapsulation removes them up; MACs change per hop while IPs remain end-to-end.',
      sumSi: 'Encapsulation හිදී Headers එක් වී Decapsulation හිදී ඉවත් වේ; MAC සෑම Router නැවතුමකදීම අලුත් වේ.',
      kc: {
        promptEn: 'Which addresses change every time a packet crosses a Layer 3 Router?',
        promptSi: 'පැකට්ටුවක් Router එකක් හරහා යන සෑම විටම වෙනස් වන ලිපින මොනවාද?',
        optionsEn: ['Layer 2 Source & Destination MAC addresses', 'Source & Destination IP addresses', 'HTTP URL', 'Destination TCP Port'],
        optionsSi: ['Layer 2 Source සහ Destination MAC ලිපින', 'IP ලිපින', 'HTTP URL', 'TCP Port අංකය'],
        correctIdx: 0,
        expEn: 'Routers rewrite Layer 2 MAC headers on each outbound link.',
        expSi: 'Router එක ඊළඟ සබැඳිය සඳහා නව MAC ලිපින සහිත Frame එකක් සාදයි.',
      },
      quizExtra: [],
    }),
    buildLesson('level-2', 2, {
      id: 'l2-05',
      order: 5,
      titleEn: '2.5 Common Application Protocols & Well-Known Ports',
      titleSi: '2.5 ප්‍රධාන ජාල ප්‍රොටෝකෝල සහ Port අංක',
      objEn: [
        'Recall well-known ports: FTP (21), SSH (22), Telnet (23), SMTP (25), DNS (53), DHCP (67/68), HTTP (80), HTTPS (443).',
        'Explain how ports multiplex services on a single IP.',
        'Configure and verify active server ports in NetLab.',
      ],
      objSi: [
        'ප්‍රධාන Port අංක (21 FTP, 22 SSH, 23 Telnet, 25 SMTP, 53 DNS, 67/68 DHCP, 80 HTTP, 443 HTTPS) හඳුනා ගැනීම.',
        'Port අංක මගින් එක් IP එකක සේවා කිහිපයක් වෙන් කරන ආකාරය තේරුම් ගැනීම.',
        'NetLab Server හි සේවා Ports සක්‍රිය කර පරීක්ෂා කිරීම.',
      ],
      introEn:
        'A single server IP can run Web, DNS, and DHCP together. Transport Port numbers (0–65535) direct packets to the exact application.',
      introSi:
        'එක් Server IP එකක් මත Web, DNS සහ DHCP එකවර ධාවනය විය හැක. පැකට් නිවැරදි සේවාවට යොමු කරන්නේ Port අංක මගිනි.',
      expEn:
        'Well-known ports: FTP (20/21), SSH (22 encrypted), Telnet (23 plaintext), SMTP (25), DNS (UDP/TCP 53), DHCP (UDP 67/68), HTTP (80), POP3 (110), NTP (123), IMAP (143), SNMP (161), HTTPS (443).',
      expSi:
        'සම්මත Port අංක: FTP (20/21), SSH (22 ආරක්ෂිත), Telnet (23), SMTP (25), DNS (53), DHCP (67/68), HTTP (80), POP3 (110), NTP (123), IMAP (143), SNMP (161), HTTPS (443).',
      diagram: 'dns-http-flow',
      diagramCapEn: 'Lab 2.5 Target: Enable DHCP (UDP/67) & DNS (UDP/53) on Net-Services-Srv.',
      diagramCapSi: 'Server හි DHCP (UDP/67) සහ DNS (UDP/53) සේවා සක්‍රිය කර Client මගින් පරීක්ෂා කිරීම.',
      realEn: 'Firewalls allow HTTPS TCP/443 while blocking unencrypted Telnet TCP/23.',
      realSi: 'Firewalls මගින් HTTPS (443) සඳහා ඉඩ දෙන අතර අනාරක්ෂිත Telnet (23) අවහිර කරයි.',
      techEn: 'NetLab Server `netstat`: UDP:67 DHCP, UDP:53 DNS, TCP:80 HTTP.',
      techSi: 'Server CLI හි `netstat` මගින් UDP:67, UDP:53 සහ TCP:80 නැරඹිය හැක.',
      demoEn: 'Open Lab 2.5! Enable DHCP on Net-Services-Srv and set Client-PC DNS to 192.168.20.10.',
      demoSi: 'Lab 2.5 අරඹා Server හි DHCP සක්‍රිය කර Client-PC හි DNS ලිපිනය 192.168.20.10 ලෙස සකසන්න.',
      terms: [
        { term: 'Port Number', defEn: '16-bit Transport address (0–65535) targeting a process.', defSi: 'නිශ්චිත මෘදුකාංග සේවාවක් හඳුනාගන්නා බිටු 16ක අංකය.' },
        { term: 'HTTPS (443)', defEn: 'Encrypted HTTP traffic over TLS on TCP 443.', defSi: 'TLS මගින් ආරක්ෂිත කළ වෙබ් සන්නිවේදනය (TCP 443).' },
      ],
      sumEn: 'Well-known ports 0–1023 standardize service access for FTP, SSH, DNS, DHCP, HTTP, and HTTPS.',
      sumSi: 'FTP, SSH, DNS, DHCP, HTTP සහ HTTPS සඳහා සම්මත Port අංක භාවිතා වේ.',
      kc: {
        promptEn: 'Which transport protocol and port does standard DNS lookup use?',
        promptSi: 'සාමාන්‍ය DNS Lookup සඳහා භාවිතා වන ප්‍රොටෝකෝලය සහ Port අංකය කුමක්ද?',
        optionsEn: ['TCP 22', 'UDP 53', 'TCP 80', 'UDP 161'],
        optionsSi: ['TCP 22', 'UDP 53', 'TCP 80', 'UDP 161'],
        correctIdx: 1,
        expEn: 'Standard DNS queries use UDP Port 53.',
        expSi: 'සාමාන්‍ය DNS විමසීම් සඳහා UDP Port 53 භාවිතා වේ.',
      },
      quizExtra: [
        {
          id: 'l2-05-q2',
          type: 'fill-blank',
          prompt: { en: 'TCP port number used by encrypted HTTPS:', si: 'HTTPS සඳහා භාවිතා වන TCP Port අංකය:' },
          correctAnswer: '443',
          acceptedAnswers: ['443', 'tcp 443'],
          explanation: { en: 'HTTPS uses TCP 443.', si: 'HTTPS සඳහා TCP Port 443 භාවිතා වේ.' },
          points: 10,
        },
      ],
      lab: makeLabSpec(
        'lab-l2-server-port',
        'val-l2-services-dns',
        'Lab 2.5: Configure Multi-Service Server Ports (DHCP & DNS)',
        'ප්‍රායෝගික පරීක්ෂණය 2.5: Server හි DHCP & DNS Ports වින්‍යාස කිරීම',
        'Enable DHCP on Net-Services-Srv (192.168.20.10), configure Client-PC DNS Server to 192.168.20.10, and resolve academy.prasatek.local.',
        'Net-Services-Srv (192.168.20.10) හි DHCP සක්‍රිය කර, Client-PC හි DNS ලෙස 192.168.20.10 යොදා academy.prasatek.local නාමය විසඳන්න.',
        [
          { id: 'server-dhcp-dns', en: 'Server DHCP & DNS enabled', si: 'Server හි DHCP සහ DNS සක්‍රිය කිරීම' },
          { id: 'client-dns-ptr', en: 'Client-PC DNS points to 192.168.20.10', si: 'Client-PC හි DNS ලිපිනය නිවැරදිව සැකසීම' },
          { id: 'dns-resolve', en: 'Live DNS resolves academy.prasatek.local', si: 'සජීවී DNS Resolution සාර්ථක වීම' },
        ]
      ),
    }),
    buildLesson('level-2', 2, {
      id: 'l2-06',
      order: 6,
      titleEn: '2.6 TCP vs UDP Transport Behavior',
      titleSi: '2.6 TCP සහ UDP ප්‍රවාහන ප්‍රොටෝකෝල සංසන්දනය',
      objEn: [
        'Trace TCP 3-Way Handshake (SYN, SYN-ACK, ACK).',
        'Compare TCP reliability against low-latency UDP.',
        'Match apps to TCP or UDP properly.',
      ],
      objSi: [
        'TCP Three-Way Handshake (SYN, SYN-ACK, ACK) පියවර පැහැදිලි කිරීම.',
        'විශ්වසනීය TCP සහ අඩු ප්‍රමාද UDP සංසන්දනය කිරීම.',
        'යෙදුම් අනුව TCP හෝ UDP නිවැරදිව තෝරා ගැනීම.',
      ],
      introEn:
        'File transfers cannot drop a single byte, while live voice calls cannot pause to retransmit old packets. Thus we need both TCP and UDP.',
      introSi:
        'ගොනු බාගත කිරීමේදී සියලු දත්ත නිවැරදිව ලැබිය යුතු අතර, සජීවී ඇමතුම්වලදී ප්‍රමාදය අවම විය යුතුය. එම නිසා TCP සහ UDP දෙකම භාවිතා වේ.',
      expEn:
        'TCP is connection-oriented (`SYN` -> `SYN-ACK` -> `ACK`), numbers segments, retransmits losses, and controls flow (HTTP, FTP, SMTP, SSH). UDP is connectionless with an 8-byte header and no handshake/retransmit for VoIP, video, gaming, DNS, DHCP.',
      expSi:
        'TCP යනු SYN -> SYN-ACK -> ACK (3-Way Handshake) මගින් සම්බන්ධතාවය තහවුරු කර නැති වූ දත්ත නැවත යවන විශ්වසනීය ක්‍රමයයි (HTTP, FTP, SSH). UDP Handshake නොමැතිව අවම ප්‍රමාදයකින් දත්ත යවයි (VoIP, Video, Gaming, DNS, DHCP).',
      diagram: 'tcp-ip-stack',
      diagramCapEn: 'TCP Three-Way Handshake vs connectionless UDP delivery.',
      diagramCapSi: 'TCP Three-Way Handshake සහ වේගවත් UDP හුවමාරුව.',
      realEn: 'TCP resembles certified registered mail; UDP resembles a live radio broadcast.',
      realSi: 'TCP යනු අත්සන් කර භාරගන්නා ලියාපදිංචි තැපෑල වැනිය; UDP යනු සජීවී ගුවන් විදුලි විකාශනයක් වැනිය.',
      techEn: 'TCP header = 20+ bytes; UDP header = 8 bytes.',
      techSi: 'TCP Header Bytes 20+ කි; UDP Header Bytes 8කි.',
      demoEn: 'Check TCP (80/21/25) vs UDP (53/67/123) listeners with `netstat` in NetLab.',
      demoSi: 'NetLab හි `netstat` මගින් TCP සහ UDP Ports වෙන්කර නිරීක්ෂණය කරන්න.',
      terms: [
        { term: '3-Way Handshake', defEn: 'SYN, SYN-ACK, ACK sequence starting TCP.', defSi: 'TCP සම්බන්ධතාවයක් අරඹන SYN, SYN-ACK, ACK පියවර තුන.' },
        { term: 'UDP', defEn: 'Connectionless low-latency transport protocol.', defSi: 'Handshake නොමැතිව වේගයෙන් දත්ත යවන ප්‍රොටෝකෝලය.' },
      ],
      sumEn: 'TCP guarantees delivery via 3-way handshake; UDP maximizes real-time speed.',
      sumSi: 'නිවැරදි බව සඳහා TCP ද, අවම ප්‍රමාදය සහ වේගය සඳහා UDP ද යොදා ගැනේ.',
      kc: {
        promptEn: 'What is the exact TCP Three-Way Handshake sequence?',
        promptSi: 'TCP Three-Way Handshake අනුපිළිවෙල කුමක්ද?',
        optionsEn: ['ACK -> SYN -> FIN', 'SYN -> SYN-ACK -> ACK', 'FIN -> SYN -> ACK', 'DORA -> SYN -> ACK'],
        optionsSi: ['ACK -> SYN -> FIN', 'SYN -> SYN-ACK -> ACK', 'FIN -> SYN -> ACK', 'DORA -> SYN -> ACK'],
        correctIdx: 1,
        expEn: 'Client sends SYN, Server responds SYN-ACK, Client sends ACK.',
        expSi: 'Client SYN යවයි, Server SYN-ACK යවයි, Client ACK යවයි.',
      },
      quizExtra: [
        {
          id: 'l2-06-q2',
          type: 'mcq',
          prompt: { en: 'Which app benefits most from UDP rather than TCP?', si: 'UDP වඩාත් සුදුසු වන්නේ කුමන යෙදුමටද?' },
          options: [{ en: 'Live VoIP call', si: 'සජීවී හඬ ඇමතුම් (VoIP)' }, { en: 'Downloading PDF', si: 'PDF බාගත කිරීම' }, { en: 'Email transfer', si: 'ඊමේල් යැවීම' }, { en: 'Banking login', si: 'බැංකු ගනුදෙනු' }],
          correctAnswer: 0,
          explanation: { en: 'Real-time voice prefers low latency via UDP.', si: 'සජීවී හඬ ඇමතුම් සඳහා ප්‍රමාදය අවම UDP වඩාත් සුදුසුය.' },
          points: 10,
        },
      ],
    }),
  ],
};
