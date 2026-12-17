import type { CourseLevel } from '../../types/academy';
import { buildLesson, makeLabSpec } from './lessonBuilder';

export const LEVEL_1_COURSE: CourseLevel = {
  id: 'level-1',
  level: 1,
  title: {
    en: 'Level 1: Networking Fundamentals',
    si: 'මට්ටම 1: ජාලකරණයේ මූලික සංකල්ප',
  },
  subtitle: {
    en: 'Core concepts, hardware devices, cabling media, MAC/ARP, and diagnostics',
    si: 'මූලික ජාල සංකල්ප, උපාංග, රැහැන් මාධ්‍ය, MAC/ARP සහ දෝෂ නිරාකරණය',
  },
  description: {
    en: 'Start from absolute zero. Learn how devices connect, communicate over copper/fiber/wireless media, resolve hardware addresses with ARP, and verify links with Ping and Traceroute.',
    si: 'ශුන්‍යයේ සිට ආරම්භ කරන්න. පරිගණක සහ උපාංග ජාලගත වන ආකාරය, කේබල් සහ රැහැන් රහිත මාධ්‍ය, ARP මගින් MAC ලිපින සොයා ගැනීම සහ Ping/Traceroute භාවිතය ඉගෙන ගන්න.',
  },
  estimatedHours: 6,
  passingScorePercent: 70,
  published: true,
  certificateTitle: {
    en: 'PrasaTek Certified Networking Fundamentals Graduate',
    si: 'PrasaTek ජාලකරණ මූලික පාඨමාලා සම්පූර්ණ කිරීමේ සහතිකය',
  },
  lessons: [
    buildLesson('level-1', 1, {
      id: 'l1-01',
      order: 1,
      titleEn: '1.1 What Is a Computer Network?',
      titleSi: '1.1 පරිගණක ජාලයක් යනු කුමක්ද?',
      objEn: [
        'Define what a computer network is and identify its core components.',
        'Understand resource sharing (files, printers, internet access, applications).',
        'Distinguish between standalone systems and networked nodes.',
      ],
      objSi: [
        'පරිගණක ජාලයක් (Computer Network) යනු කුමක්ද සහ එහි ප්‍රධාන කොටස් හඳුනා ගැනීම.',
        'සම්පත් හුවමාරු කිරීම (ගොනු, මුද්‍රණ යන්ත්‍ර, අන්තර්ජාලය) තේරුම් ගැනීම.',
        'හුදකලා පරිගණක සහ ජාලගත උපාංග (Nodes) අතර වෙනස හඳුනා ගැනීම.',
      ],
      introEn:
        'Imagine two computers sitting on neighboring desks. Without a connection, moving a document requires copying it to a USB flash drive. A computer network links devices together so data, printers, and internet connections flow automatically.',
      introSi:
        'එක ළඟ මේස දෙකක තබා ඇති පරිගණක දෙකක් ගැන සිතන්න. ඒවා සම්බන්ධ කර නැත්නම් ගොනුවක් මාරු කිරීමට USB Drive එකක් භාවිතා කිරීමට සිදුවේ. පරිගණක ජාලයක් මගින් උපාංග සම්බන්ධ කර දත්ත සහ සම්පත් ස්වයංක්‍රීයව හුවමාරු කරයි.',
      expEn:
        'A computer network consists of two or more autonomous devices (nodes) connected via wired cables or wireless radio waves to share data and resources. Every network relies on four pillars: End Devices (PCs, servers, phones), Intermediary Devices (switches, routers), Transmission Media (Ethernet copper, fiber optics, Wi-Fi), and Communication Protocols (rules like TCP/IP).',
      expSi:
        'පරිගණක ජාලයක් යනු දත්ත හුවමාරු කිරීමට සහ සම්පත් බෙදා ගැනීමට රැහැන් හෝ රැහැන් රහිත තරංග මගින් සම්බන්ධ කරන ලද උපාංග සමූහයකි. සෑම ජාලයකටම කුළුණු 4ක් ඇත: අවසන් උපාංග (PC, Server), අතරමැදි උපාංග (Switch, Router), සම්ප්‍රේෂණ මාධ්‍ය (Ethernet, Fiber, Wi-Fi), සහ සන්නිවේදන නීති (Protocols).',
      diagram: 'fundamentals-lan',
      diagramCapEn: 'End devices sharing a central switch, gateway router, and shared server resources.',
      diagramCapSi: 'මධ්‍යම Switch සහ Router එකක් හරහා දත්ත හා සම්පත් බෙදාගන්නා පරිගණක ජාලයක ආකෘතිය.',
      realEn:
        'In a Colombo bank branch, tellers print receipts to one shared network printer and query the central account server—all enabled by the branch network.',
      realSi:
        'බැංකු ශාඛාවක සියලුම කවුන්ටරවල පරිගණක එක් මුද්‍රණ යන්ත්‍රයක් හවුලේ භාවිතා කරමින් ප්‍රධාන ගිණුම් Server එක වෙත සම්බන්ධ වන්නේ ජාලයක් මගිනි.',
      techEn:
        'Host A (192.168.1.10) encapsulates data into Ethernet frames over Cat6 cable to Switch Fa0/1 -> Server eth0 (192.168.1.50).',
      techSi:
        'Host A (192.168.1.10) විසින් ඉල්ලීම Ethernet Frame ලෙස සකසා Cat6 කේබලය හරහා Switch Fa0/1 වෙතත් Server eth0 (192.168.1.50) වෙතත් යවයි.',
      demoEn:
        'Open NetLab Simulator, connect two PCs through a Layer 2 Switch, assign 192.168.1.10 and 192.168.1.11 (/24), and run Ping.',
      demoSi:
        'NetLab Simulator හි PC දෙකක් Switch එකකට සම්බන්ධ කර 192.168.1.10 සහ 192.168.1.11 (/24) යොදා Ping කර බලන්න.',
      terms: [
        { term: 'Node', defEn: 'Any addressable device connected to a network.', defSi: 'ජාලයකට සම්බන්ධ ඕනෑම උපාංගයක්.' },
        { term: 'Protocol', defEn: 'Standardized rules governing data format and transmission.', defSi: 'දත්ත හුවමාරුව පාලනය කරන සම්මත නීති මාලාව.' },
      ],
      sumEn: 'Networks link end devices through intermediary hardware and media using standard protocols to share data and services.',
      sumSi: 'ජාලයක් මගින් සම්මත නීති සහ උපාංග හරහා දත්ත හා සේවා කාර්යක්ෂමව හුවමාරු කරයි.',
      kc: {
        promptEn: 'Which component defines the standardized rules devices follow when communicating over a network?',
        promptSi: 'ජාලයක් හරහා සන්නිවේදනය කිරීමේදී උපාංග අනුගමනය කරන සම්මත නීති මාලාව කුමක්ද?',
        optionsEn: ['Network Protocol', 'Twisted Pair Cable', 'Power Supply', 'Cooling Fan'],
        optionsSi: ['ජාල ප්‍රොටෝකෝලය (Protocol)', 'රැහැන් කේබලය', 'බල සැපයුම', 'සිසිලන පංකාව'],
        correctIdx: 0,
        expEn: 'Protocols such as TCP/IP and Ethernet define packet formatting, addressing, and error handling rules.',
        expSi: 'TCP/IP සහ Ethernet වැනි Protocols දත්ත ආකෘති සහ සන්නිවේදන නීති තීරණය කරයි.',
      },
      quizExtra: [
        {
          id: 'l1-01-q2',
          type: 'true-false',
          prompt: { en: 'True or False: A standalone PC with zero wired or wireless links forms a computer network.', si: 'සත්‍ය හෝ අසත්‍ය: කිසිදු සම්බන්ධතාවයක් නොමැති තනි පරිගණකයක් පරිගණක ජාලයක් ලෙස හැඳින්වේ.' },
          options: [{ en: 'True', si: 'සත්‍යයි' }, { en: 'False', si: 'අසත්‍යයි' }],
          correctAnswer: 1,
          explanation: { en: 'False. A network requires at least two interconnected devices.', si: 'අසත්‍යයි. ජාලයක් සඳහා අවම වශයෙන් උපාංග දෙකක්වත් සම්බන්ධ විය යුතුය.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-02',
      order: 2,
      titleEn: '1.2 Types of Networks: PAN, LAN, MAN & WAN',
      titleSi: '1.2 ජාල වර්ග: PAN, LAN, MAN සහ WAN',
      objEn: [
        'Classify networks by geographical scope (PAN, LAN, MAN, WAN).',
        'Compare speed, ownership, and latency across each network type.',
        'Identify real examples of each network scale.',
      ],
      objSi: [
        'භූගෝලීය පරාසය අනුව ජාල වර්ග (PAN, LAN, MAN, WAN) වර්ගීකරණය කිරීම.',
        'එක් එක් ජාල වර්ගයේ වේගය, අයිතිය සහ ප්‍රමාදය (Latency) සංසන්දනය කිරීම.',
        'සෑම ජාල වර්ගයකටම සැබෑ ලෝකයේ උදාහරණ හඳුනා ගැනීම.',
      ],
      introEn:
        'A Bluetooth link between your watch and phone spans meters, while the internet connects continents. Engineers classify networks by geographic scale.',
      introSi:
        'ඔබගේ ස්මාර්ට් ඔරලෝසුව සහ දුරකථනය අතර Bluetooth සම්බන්ධතාවය මීටර කිහිපයකට සීමා වන අතර අන්තර්ජාලය මහාද්වීප යා කරයි.',
      expEn:
        'PAN (Personal Area Network) covers ~10 meters (Bluetooth). LAN (Local Area Network) serves a single home, office, or campus at Gbps speeds under private ownership. MAN (Metropolitan Area Network) spans a city via metro fiber. WAN (Wide Area Network) links cities and countries using telecom providers (fiber, MPLS, satellite); the Internet is the global WAN.',
      expSi:
        'PAN (මීටර 10ක් පමණ - Bluetooth). LAN (ගොඩනැගිල්ලක් හෝ කාර්යාලයක් තුළ අධිවේගී පෞද්ගලික ජාලය). MAN (නගරයක් පුරා ශාඛා සම්බන්ධ කරන ජාලය). WAN (රටවල් හා මහාද්වීප යා කරන විශාල ජාලය; අන්තර්ජාලය ලොව විශාලතම WAN ජාලය වේ).',
      diagram: 'enterprise-campus',
      diagramCapEn: 'Scale progression from local access switches (LAN) across WAN routers and cloud carrier links.',
      diagramCapSi: 'දේශීය LAN ජාලයේ සිට WAN රවුටර හරහා දුරස්ථ ශාඛා සම්බන්ධ වන ආකාරය.',
      realEn:
        'A university computer lab is a LAN; connecting Kandy campus to Colombo main campus over fiber forms a WAN.',
      realSi:
        'විශ්වවිද්‍යාල පරිගණක විද්‍යාගාරය LAN එකක් වන අතර, කොළඹ සහ මහනුවර ශාඛා Fiber මගින් සම්බන්ධ කිරීම WAN ජාලයකි.',
      techEn:
        'LAN: IEEE 802.3 Ethernet / 802.11 Wi-Fi (<1ms RTT). WAN: ISP MPLS / Leased Fiber (~25–180ms RTT).',
      techSi:
        'LAN: Ethernet / Wi-Fi (වේගය 1–10 Gbps, RTT < 1ms). WAN: MPLS / Fiber (RTT 25–180ms).',
      demoEn:
        'Place an Internet Cloud between two Router-based branch LANs in NetLab to visualize WAN transit.',
      demoSi:
        'NetLab හි Router දෙකක් අතර Internet Cloud උපාංගයක් තබා LAN දෙකක් WAN හරහා සම්බන්ධ කර බලන්න.',
      terms: [
        { term: 'LAN', defEn: 'High-speed local network inside a home, office, or campus.', defSi: 'නිවසක් හෝ ගොඩනැගිල්ලක් තුළ ඇති දේශීය අධිවේගී ජාලය.' },
        { term: 'WAN', defEn: 'Long-distance network spanning cities or countries via telecom providers.', defSi: 'නගර හා රටවල් යා කරන පුළුල් පරාස ජාලය.' },
      ],
      sumEn: 'PAN serves personal reach, LAN serves buildings, MAN spans cities, and WAN connects distant sites.',
      sumSi: 'PAN පෞද්ගලික උපාංග සඳහාද, LAN ගොඩනැගිලි සඳහාද, MAN නගර සඳහාද, WAN රටවල් සඳහාද භාවිතා වේ.',
      kc: {
        promptEn: 'Which network type connects branch offices across different cities or countries?',
        promptSi: 'විවිධ නගර හෝ රටවල් පුරා විහිදුණු ශාඛා සම්බන්ධ කරන ජාල වර්ගය කුමක්ද?',
        optionsEn: ['PAN', 'LAN', 'WAN', 'Loopback'],
        optionsSi: ['PAN', 'LAN', 'WAN', 'Loopback'],
        correctIdx: 2,
        expEn: 'WAN (Wide Area Network) interconnects distant cities and countries over service-provider links.',
        expSi: 'දුරස්ථ නගර සහ රටවල් සම්බන්ධ කිරීමට WAN භාවිතා කරයි.',
      },
      quizExtra: [
        {
          id: 'l1-02-q2',
          type: 'fill-blank',
          prompt: { en: 'Write the 3-letter acronym for a network inside one office building:', si: 'එක් කාර්යාල ගොඩනැගිල්ලක් තුළ ක්‍රියාත්මක වන ජාලයේ අකුරු 3 කෙටි නාමය ලියන්න:' },
          correctAnswer: 'LAN',
          acceptedAnswers: ['lan', 'LAN'],
          explanation: { en: 'LAN stands for Local Area Network.', si: 'LAN යනු Local Area Network යන්නයි.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-03',
      order: 3,
      titleEn: '1.3 Network Topologies: Star, Bus, Ring, Mesh & Hybrid',
      titleSi: '1.3 ජාල සැලසුම් (Topologies): Star, Bus, Ring, Mesh සහ Hybrid',
      objEn: [
        'Differentiate physical cabling layout from logical traffic flow.',
        'Compare Star, Bus, Ring, Mesh, and Hybrid topologies.',
        'Evaluate single points of failure and link count scaling.',
      ],
      objSi: [
        'භෞතික ජාල සැලසුම සහ තාර්කික දත්ත ගමන් මාර්ගය වෙන්කර හඳුනා ගැනීම.',
        'Star, Bus, Ring, Mesh සහ Hybrid සැලසුම් සංසන්දනය කිරීම.',
        'Single Point of Failure සහ කේබල් සංඛ්‍යාව ගණනය කිරීම.',
      ],
      introEn:
        'Network topology defines how nodes interconnect and how resilient your network remains if one cable fails.',
      introSi:
        'Network Topology මගින් උපාංග සම්බන්ධ වී ඇති ආකාරය සහ කේබලයක් කැඩුණු විට ජාලයේ පැවැත්ම තීරණය වේ.',
      expEn:
        'Star connects all hosts to a central switch (one broken drop affects only one PC). Legacy Bus uses a shared backbone (one break kills the segment). Ring passes frames in a loop. Mesh adds redundant links: Full Mesh requires n(n-1)/2 links for maximum uptime. Hybrid combines Star access wings with a Mesh core.',
      expSi:
        'Star සැලසුමේදී සියලු උපාංග මධ්‍යම Switch එකකට සම්බන්ධ වේ. Bus සැලසුමේදී තනි ප්‍රධාන කේබලයක් ඇත. Mesh සැලසුමේදී විකල්ප මාර්ග (Redundancy) ඇත; Full Mesh සඳහා n(n-1)/2 සබැඳි අවශ්‍ය වේ. Hybrid යනු Star සහ Mesh සංයෝජනයකි.',
      diagram: 'topology-types',
      diagramCapEn: 'Comparison of Star (central switch), Mesh (redundant paths), and Bus (shared backbone).',
      diagramCapSi: 'Star, Mesh සහ Bus ජාල සැලසුම්වල ව්‍යුහාත්මක වෙනස.',
      realEn:
        'Modern office desks connect in Star to floor switches, while data center cores connect in Partial/Full Mesh.',
      realSi:
        'කාර්යාල පරිගණක Switch එකට Star ආකාරයටත් Data Center ප්‍රධාන Switch Mesh ආකාරයටත් සම්බන්ධ කෙරේ.',
      techEn: 'Full Mesh links for 5 routers = 5 × (5 - 1) / 2 = 10.',
      techSi: 'රවුටර 5ක් ඇති Full Mesh ජාලයක සබැඳි ගණන = 5 × (5 - 1) / 2 = 10.',
      demoEn: 'Build a 4-router Star vs Mesh in NetLab and delete one link to test fault tolerance.',
      demoSi: 'NetLab හි Star සහ Mesh සැලසුම් සාදා එක් කේබලයක් මකා විකල්ප මාර්ග පරීක්ෂා කරන්න.',
      terms: [
        { term: 'Star Topology', defEn: 'All end devices cable directly to a central switch.', defSi: 'සියලුම උපාංග මධ්‍යම Switch එකකට සම්බන්ධ වන සැලසුම.' },
        { term: 'Redundancy', defEn: 'Backup paths ensuring uptime when one link fails.', defSi: 'ප්‍රධාන සබැඳියක් බිඳ වැටුණු විට භාවිතා කළ හැකි විකල්ප මාර්ග.' },
      ],
      sumEn: 'Star leads local access for manageability; Mesh delivers core redundancy.',
      sumSi: 'ප්‍රායෝගික LAN සඳහා Star ද, ඉහළ විශ්වසනීයත්වයක් සඳහා Mesh ද යොදා ගැනේ.',
      kc: {
        promptEn: 'How many point-to-point links are required for a Full Mesh of 4 routers?',
        promptSi: 'රවුටර 4ක Full Mesh ජාලයකට අවශ්‍ය සබැඳි ගණන කීයද?',
        optionsEn: ['4', '6', '8', '12'],
        optionsSi: ['4', '6', '8', '12'],
        correctIdx: 1,
        expEn: 'Using n(n-1)/2: 4 × 3 / 2 = 6 links.',
        expSi: 'n(n-1)/2 සූත්‍රය අනුව 4 × 3 / 2 = සබැඳි 6කි.',
      },
      quizExtra: [
        {
          id: 'l1-03-q2',
          type: 'true-false',
          prompt: { en: 'True or False: Unplugging one PC in a Star topology disconnects all other PCs on the switch.', si: 'සත්‍ය හෝ අසත්‍ය: Star සැලසුමක එක් පරිගණකයක කේබලය ගැලවූ විට අනෙක් සියලු පරිගණක විසන්ධි වේ.' },
          options: [{ en: 'True', si: 'සත්‍යයි' }, { en: 'False', si: 'අසත්‍යයි' }],
          correctAnswer: 1,
          explanation: { en: 'False. Each host has an independent drop to the switch.', si: 'අසත්‍යයි. සෑම පරිගණකයකටම වෙනම කේබලයක් ඇත.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-04',
      order: 4,
      titleEn: '1.4 Core Network Devices: Hub, Switch, Router, AP & Firewall',
      titleSi: '1.4 ප්‍රධාන ජාල උපාංග: Hub, Switch, Router, AP සහ Firewall',
      objEn: [
        'Explain forwarding behavior of Hubs, Switches, Routers, APs, and Firewalls.',
        'Match each device to its primary OSI layer.',
        'Select hardware appropriately for LAN vs WAN/security.',
      ],
      objSi: [
        'Hub, Switch, Router, Access Point සහ Firewall වල කාර්යභාරය පැහැදිලි කිරීම.',
        'සෑම උපාංගයකටම අදාළ OSI ස්තරය හඳුනා ගැනීම.',
        'LAN සහ ආරක්ෂාව සඳහා නිවැරදි උපාංග තෝරා ගැනීම.',
      ],
      introEn:
        'Each device in NetLab serves a distinct role. Placing a Switch where you need a Router prevents subnets from communicating.',
      introSi:
        'NetLab හි සෑම උපාංගයකටම විශේෂිත කාර්යයක් ඇත. Router එකක් අවශ්‍ය තැනට Switch එකක් යෙදීමෙන් ජාල අතර සන්නිවේදනය අසාර්ථක වේ.',
      expEn:
        'A Hub (Layer 1) repeats bits to every port blindly. A Switch (Layer 2) forwards frames selectively by MAC table. A Router (Layer 3) routes IP packets across different subnets. An Access Point bridges Wi-Fi clients to wired LANs. A Firewall filters traffic by ACLs and stateful inspection.',
      expSi:
        'Hub (Layer 1) සංඥා සියලුම Port වලට Repeat කරයි. Switch (Layer 2) MAC ලිපින මගින් අදාළ Port එකට පමණක් දත්ත යවයි. Router (Layer 3) IP ලිපින අනුව විවිධ ජාල අතර දත්ත මෙහෙයවයි. Access Point Wi-Fi සපයයි. Firewall ආරක්ෂක නීති අනුව ගමනාගමනය පෙරහන් කරයි.',
      diagram: 'fundamentals-lan',
      diagramCapEn: 'Division of labor across Layer 2 Switch, Layer 3 Router, and Firewall.',
      diagramCapSi: 'Switch, Router සහ Firewall උපාංගවල කාර්යභාරය දැක්වෙන සටහන.',
      realEn:
        'Home fiber boxes bundle Modem, Router, Switch, Firewall, and AP together, whereas offices deploy separate enterprise hardware.',
      realSi:
        'නිවසේ Wi-Fi Router එකේ සියල්ල එකට තිබුණද, ආයතනවල Switch, Router සහ Firewall වෙන වෙනම ස්ථාපනය කෙරේ.',
      techEn: 'Hub = L1 Repeater | Switch = L2 MAC Table | Router = L3 Routing Table | Firewall = ACL/Stateful.',
      techSi: 'Hub = L1 | Switch = L2 (MAC) | Router = L3 (IP Routing) | Firewall = ආරක්ෂක ACL.',
      demoEn: 'Inspect interfaces of a Hub, L2 Switch, Router, and Firewall inside NetLab.',
      demoSi: 'NetLab තුළ Hub, Switch, Router සහ Firewall උපාංගවල Interfaces පරීක්ෂා කරන්න.',
      terms: [
        { term: 'Switch', defEn: 'Layer 2 device forwarding frames using MAC tables.', defSi: 'MAC ලිපින වගු මගින් දත්ත නිවැරදි Port එකට යවන Layer 2 උපාංගය.' },
        { term: 'Router', defEn: 'Layer 3 device forwarding IP packets between subnets.', defSi: 'විවිධ ජාල අතර IP පැකට් හුවමාරු කරන Layer 3 උපාංගය.' },
      ],
      sumEn: 'Hubs repeat signals, Switches forward MAC frames, Routers route IP packets, APs bridge Wi-Fi, and Firewalls enforce ACLs.',
      sumSi: 'Hub සංඥා Repeat කරයි, Switch MAC මගින් දත්ත බෙදයි, Router ජාල යා කරයි, Firewall ආරක්ෂාව සපයයි.',
      kc: {
        promptEn: 'Which device routes packets across different IP subnets using a routing table?',
        promptSi: 'Routing Table භාවිතයෙන් විවිධ IP Subnet අතර පැකට් මෙහෙයවන උපාංගය කුමක්ද?',
        optionsEn: ['Passive Hub', 'Repeater', 'Router', 'Patch Panel'],
        optionsSi: ['Hub', 'Repeater', 'Router', 'Patch Panel'],
        correctIdx: 2,
        expEn: 'Routers operate at Layer 3 using IP routing tables.',
        expSi: 'Router උපාංග Layer 3 හි IP Routing Table මගින් ජාල අතර පැකට් මෙහෙයවයි.',
      },
      quizExtra: [
        {
          id: 'l1-04-q2',
          type: 'true-false',
          prompt: { en: 'True or False: A Layer 1 Hub learns MAC addresses to avoid flooding ports.', si: 'සත්‍ය හෝ අසත්‍ය: Hub එකක් MAC ලිපින ඉගෙන ගෙන දත්ත Flood වීම වළක්වයි.' },
          options: [{ en: 'True', si: 'සත්‍යයි' }, { en: 'False', si: 'අසත්‍යයි' }],
          correctAnswer: 1,
          explanation: { en: 'False. Hubs do not inspect MAC addresses and flood every signal.', si: 'අසත්‍යයි. Hub MAC ලිපින හඳුනා නොගන්නා අතර සෑම සංඥාවක්ම Flood කරයි.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-05',
      order: 5,
      titleEn: '1.5 Cables & Media: UTP, Straight, Crossover, Fiber & Wireless',
      titleSi: '1.5 ජාල කේබල් සහ මාධ්‍ය: UTP, Straight, Crossover, Fiber සහ Wireless',
      objEn: [
        'Differentiate Straight-Through and Crossover UTP pinouts.',
        'Identify when Fiber Optic outperforms copper twisted pair.',
        'Select proper media in NetLab cabling.',
      ],
      objSi: [
        'Straight-Through සහ Crossover UTP කේබල් අතර වෙනස හඳුනා ගැනීම.',
        'තඹ රැහැන් වලට වඩා Fiber Optic සුදුසු අවස්ථා හඳුනා ගැනීම.',
        'NetLab තුළ නිවැරදි කේබල් වර්ගය තෝරා ගැනීම.',
      ],
      introEn:
        'Using incompatible media leaves links down. Knowing when to pick Straight-Through, Crossover, Fiber, or Wireless avoids physical layer headaches.',
      introSi:
        'වැරදි කේබලයක් යෙදීමෙන් සම්බන්ධතාවය අසාර්ථක වේ. Straight-Through, Crossover, Fiber සහ Wireless මාධ්‍ය පිළිබඳ නිවැරදි දැනුම අත්‍යවශ්‍ය වේ.',
      expEn:
        'Copper UTP (Cat5e/Cat6) runs up to 100m. Straight-Through links unlike devices (PC-to-Switch, Switch-to-Router). Crossover swaps TX/RX pairs for like devices (PC-to-PC, Router-to-Router) when Auto-MDIX is off. Fiber Optic carries light pulses immune to EMI over long distances. Wireless uses 2.4/5/6 GHz RF.',
      expSi:
        'Cat5e/Cat6 තඹ කේබල් මීටර් 100ක් දක්වා ක්‍රියා කරයි. Straight-Through වෙනස් උපාංග සඳහාද (PC-Switch), Crossover සමාන උපාංග සඳහාද (Router-Router) භාවිතා වේ. Fiber Optic විද්‍යුත් බාධාවලින් තොරව කිලෝමීටර ගණනාවක් ආලෝක ස්පන්ද මගින් දත්ත ගෙන යයි.',
      diagram: 'fundamentals-lan',
      diagramCapEn: 'Media rules: UTP copper (100m max), Fiber uplinks (km), and Wi-Fi RF.',
      diagramCapSi: 'උපාංග අතර නිවැරදි කේබල් සහ මාධ්‍ය ගැලපීමේ නීති.',
      realEn:
        'Factories with high-voltage machinery deploy fiber backbones because electrical interference disrupts copper UTP.',
      realSi:
        'විදුලි මෝටර ඇති කර්මාන්තශාලාවක විද්‍යුත් බාධාවලින් මිදීමට Fiber Optic කේබල් යොදා ගැනේ.',
      techEn: 'Cat6 max length = 100m; Single-Mode Fiber (10GBASE-LR) reaches 10km+.',
      techSi: 'Cat6 උපරිම දුර මීටර් 100කි; Single-Mode Fiber කිලෝමීටර් 10+ දුර ගමන් කරයි.',
      demoEn: 'Pick Straight-Through, Crossover, and Fiber in the NetLab cable selector to link ports.',
      demoSi: 'NetLab Cable Dropdown මගින් Straight-Through, Crossover සහ Fiber තෝරා උපාංග සම්බන්ධ කර බලන්න.',
      terms: [
        { term: 'Straight-Through', defEn: 'UTP cable connecting unlike devices (PC to Switch).', defSi: 'PC සිට Switch වෙත වැනි වෙනස් උපාංග සම්බන්ධ කරන කේබලය.' },
        { term: 'Fiber Optic', defEn: 'Glass strand carrying light pulses immune to electromagnetic noise.', defSi: 'විද්‍යුත් බාධාවලින් තොරව ආලෝක ස්පන්ද මගින් දත්ත ගෙන යන මාධ්‍යය.' },
      ],
      sumEn: 'Straight-Through serves unlike pairs, Crossover serves like pairs, and Fiber spans long EMI-free uplinks.',
      sumSi: 'වෙනස් උපාංග සඳහා Straight-Through, සමාන උපාංග සඳහා Crossover සහ දිගු දුර සඳහා Fiber යොදා ගැනේ.',
      kc: {
        promptEn: 'Which cable type connects two Routers directly over Ethernet without Auto-MDIX?',
        promptSi: 'Auto-MDIX නොමැති විට Router දෙකක් Ethernet හරහා සෘජුව සම්බන්ධ කරන කේබලය කුමක්ද?',
        optionsEn: ['Crossover Cable', 'Console Rollover', 'Coaxial TV Cable', 'USB Cable'],
        optionsSi: ['Crossover කේබලය', 'Console කේබලය', 'Coaxial කේබලය', 'USB කේබලය'],
        correctIdx: 0,
        expEn: 'Like devices (Router-to-Router, PC-to-PC) use Crossover pinning.',
        expSi: 'සමාන උපාංග (Router-Router හෝ PC-PC) සඳහා Crossover කේබලයක් අවශ්‍ය වේ.',
      },
      quizExtra: [
        {
          id: 'l1-05-q2',
          type: 'fill-blank',
          prompt: { en: 'Maximum standard cable length (in meters) for Cat6 Ethernet copper:', si: 'Cat6 තඹ Ethernet කේබලයක සම්මත උපරිම දුර මීටර කීයද?' },
          correctAnswer: '100',
          acceptedAnswers: ['100', '100m'],
          explanation: { en: 'Cat6 twisted pair is rated up to 100 meters.', si: 'Cat6 UTP කේබල් සඳහා උපරිම සම්මත දුර මීටර් 100කි.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-06',
      order: 6,
      titleEn: '1.6 Data Transmission: Bits, Frames, Packets, Bandwidth & Latency',
      titleSi: '1.6 දත්ත සම්ප්‍රේෂණය: Bits, Frames, Packets, Bandwidth සහ Latency',
      objEn: [
        'Distinguish bits, bytes, Layer 2 frames, and Layer 3 packets.',
        'Differentiate Bandwidth, Throughput, and Latency.',
        'Compute transfer time from file size and throughput.',
      ],
      objSi: [
        'Bits, Bytes, Layer 2 Frames සහ Layer 3 Packets වෙන්කර හඳුනා ගැනීම.',
        'Bandwidth, Throughput සහ Latency අතර වෙනස තේරුම් ගැනීම.',
        'ගොනු ප්‍රමාණය සහ වේගය අනුව හුවමාරු කාලය ගණනය කිරීම.',
      ],
      introEn:
        'Why does a 100 Mbps connection need ~8+ seconds to send a 100 MB file? Bits vs Bytes (8:1) plus protocol overhead and latency explain real performance.',
      introSi:
        '100 Mbps සබැඳියකින් 100 MB ගොනුවක් යැවීමට තත්පර 8කට වඩා ගතවන්නේ Bits සහ Bytes අතර 8 ගුණයේ වෙනස හා Latency නිසාය.',
      expEn:
        '8 Bits = 1 Byte. Link speeds use bits/sec (Mbps), while storage uses Bytes (MB). Layer 2 sends Frames; Layer 3 sends Packets. Bandwidth is max theoretical rate; Throughput is actual rate; Latency (RTT in ms) is delay.',
      expSi:
        'Bit 8ක් = Byte 1කි. වේගය Mbps වලින්ද ගොනු MB වලින්ද මනී. Layer 2 හි Frame ද Layer 3 හි Packet ද භාවිතා වේ. Bandwidth යනු උපරිම ධාරිතාව වන අතර Throughput යනු සැබෑ වේගයයි. Latency (ms) යනු ප්‍රමාදයයි.',
      diagram: 'osi-layers',
      diagramCapEn: 'PDUs across layers: Segments (L4) -> Packets (L3) -> Frames (L2) -> Bits (L1).',
      diagramCapSi: 'ස්තර අනුව දත්ත ඒකක වෙනස් වන ආකාරය: Packet, Frame සහ Bits.',
      realEn:
        'Online gaming lag is caused by high Latency (>150ms), not insufficient download bandwidth.',
      realSi:
        'Online Games වල Delay එකක් ඇති වන්නේ Bandwidth මදි නිසා නොව Latency (ms) ඉහළ යාම නිසාය.',
      techEn: '50 MB × 8 = 400 Megabits. At 40 Mbps throughput -> 400 / 40 = 10 seconds.',
      techSi: '50 MB × 8 = 400 Megabits. 40 Mbps වේගයකින් ගතවන කාලය = 400 / 40 = තත්පර 10.',
      demoEn: 'Run `ping` in NetLab CLI and observe RTT ms latency across router hops.',
      demoSi: 'NetLab CLI හි `ping` ධාවනය කර rttMs ප්‍රමාදය නිරීක්ෂණය කරන්න.',
      terms: [
        { term: 'Bandwidth', defEn: 'Maximum theoretical bit rate of a link.', defSi: 'සබැඳියක උපරිම සෛද්ධාන්තික දත්ත ධාරිතාව.' },
        { term: 'Latency', defEn: 'Round-trip travel delay measured in milliseconds.', defSi: 'දත්ත ගමන් කිරීමට ගතවන ප්‍රමාද කාලය (ms).' },
      ],
      sumEn: 'Speeds use bits/s while files use Bytes; Frames live at L2, Packets at L3, and Latency measures delay.',
      sumSi: 'ජාල වේගය bits වලින්ද ගොනු Bytes වලින්ද මනින අතර Frame, Packet සහ Latency ප්‍රධාන වේ.',
      kc: {
        promptEn: 'How many seconds to transfer a 50 MB file at an effective throughput of 40 Mbps?',
        promptSi: '40 Mbps සැබෑ වේගයකින් 50 MB ගොනුවක් මාරු කිරීමට ගතවන කාලය තත්පර කීයද?',
        optionsEn: ['1.25s', '5s', '10s', '40s'],
        optionsSi: ['තත්පර 1.25', 'තත්පර 5', 'තත්පර 10', 'තත්පර 40'],
        correctIdx: 2,
        expEn: '50 MB × 8 = 400 Mb; 400 Mb / 40 Mbps = 10 seconds.',
        expSi: '50 MB × 8 = 400 Megabits; 400 / 40 = තත්පර 10කි.',
      },
      quizExtra: [
        {
          id: 'l1-06-q2',
          type: 'mcq',
          prompt: { en: 'What is the Layer 2 Data Link PDU called?', si: 'Layer 2 (Data Link) ස්තරයේ දත්ත ඒකකය කුමක්ද?' },
          options: [{ en: 'Frame', si: 'Frame' }, { en: 'Packet', si: 'Packet' }, { en: 'Segment', si: 'Segment' }, { en: 'Datagram', si: 'Datagram' }],
          correctAnswer: 0,
          explanation: { en: 'Layer 2 encapsulates packets into Frames.', si: 'Layer 2 හි දත්ත ඒකකය Frame ලෙස හැඳින්වේ.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-07',
      order: 7,
      titleEn: '1.7 Client vs Server Architecture',
      titleSi: '1.7 Client සහ Server ජාල ආකෘතිය',
      objEn: [
        'Explain request-response flows between Clients and Servers.',
        'Compare Client-Server and Peer-to-Peer (P2P) networks.',
        'Identify common server daemons (Web, DNS, DHCP, File, Email).',
      ],
      objSi: [
        'Client සහ Server අතර ඉල්ලීම් සහ ප්‍රතිචාර ක්‍රියාවලිය පැහැදිලි කිරීම.',
        'Client-Server සහ Peer-to-Peer (P2P) ආකෘති සංසන්දනය කිරීම.',
        'ප්‍රධාන Server සේවාවන් (Web, DNS, DHCP, File, Email) හඳුනා ගැනීම.',
      ],
      introEn:
        'Your browser acts as a Client asking for data, while dedicated machines listening on service ports respond as Servers.',
      introSi:
        'වෙබ් බ්‍රව්සරය Client ලෙස දත්ත ඉල්ලන අතර නියමිත Ports මත සවන් දෙන යන්ත්‍රය Server ලෙස ප්‍රතිචාර දක්වයි.',
      expEn:
        'Client-Server centralizes data, authentication, and backups on dedicated Servers listening on well-known ports (80 HTTP, 53 DNS, 67 DHCP). P2P lacks a central server—every node is equal, which works for ad-hoc home sharing but does not scale securely in enterprises.',
      expSi:
        'Client-Server ආකෘතියේදී Server උපාංග මධ්‍යගත සේවා, ආරක්ෂාව සහ දත්ත ගබඩා සපයයි (HTTP:80, DNS:53, DHCP:67). P2P ක්‍රමයේදී මධ්‍යම Server එකක් නොමැති අතර එය කුඩා ජාල සඳහා පමණක් සුදුසු වේ.',
      diagram: 'dns-http-flow',
      diagramCapEn: 'Client sending service requests to a Server listening on TCP/UDP ports.',
      diagramCapSi: 'Client උපාංගය Server එකේ සේවා Ports වෙත ඉල්ලීම් යොමු කරන ආකාරය.',
      realEn:
        'Company staff authenticate against one central server so permissions and shared folders work uniformly.',
      realSi:
        'ආයතනයක සේවකයින් කුමන පරිගණකයෙන් පිවිසියත් ඔවුන්ගේ ගොනු මධ්‍යම File Server එක හරහා ලැබේ.',
      techEn: 'Run `netstat` on a NetLab Server CLI to view listening TCP/UDP service ports.',
      techSi: 'NetLab Server CLI හි `netstat` මගින් සක්‍රිය HTTP, DNS හා DHCP Ports නැරඹිය හැක.',
      demoEn: 'Enable HTTP/DNS on a NetLab Server and test from a PC.',
      demoSi: 'NetLab Server හි HTTP/DNS සක්‍රිය කර PC එකකින් සම්බන්ධ වන්න.',
      terms: [
        { term: 'Server', defEn: 'Dedicated host providing shared services over listening ports.', defSi: 'ජාල Ports හරහා අනෙක් උපාංගවලට සේවා සපයන පරිගණකය.' },
        { term: 'P2P', defEn: 'Decentralized model where peers act as both client and server.', defSi: 'මධ්‍යම Server එකක් නොමැතිව සියලු උපාංග සමානව සම්බන්ධ වන ක්‍රමය.' },
      ],
      sumEn: 'Client-Server provides centralized security and management, unlike informal P2P sharing.',
      sumSi: 'Client-Server මගින් ආරක්ෂාව හා පාලනය මධ්‍යගත කරයි; P2P කුඩා ජාල සඳහා පමණි.',
      kc: {
        promptEn: 'Why do enterprises prefer Client-Server over P2P for 200+ users?',
        promptSi: 'පරිශීලකයින් 200+ සිටින ආයතන P2P වෙනුවට Client-Server තෝරා ගන්නේ ඇයි?',
        optionsEn: ['Centralized security, authentication, and backups', 'Zero cables needed', 'No IP addresses needed', 'Disables firewalls'],
        optionsSi: ['මධ්‍යගත ආරක්ෂාව, පාලනය සහ Backups', 'කේබල් අවශ්‍ය නොවීම', 'IP ලිපින අවශ්‍ය නොවීම', 'Firewalls ඉවත් කිරීම'],
        correctIdx: 0,
        expEn: 'Dedicated servers simplify centralized access control and backups.',
        expSi: 'මධ්‍යම Servers මගින් පාලනය සහ දත්ත ආරක්ෂාව පහසු වේ.',
      },
      quizExtra: [
        {
          id: 'l1-07-q2',
          type: 'true-false',
          prompt: { en: 'True or False: One server can host DNS, HTTP, and DHCP simultaneously using different ports.', si: 'සත්‍ය හෝ අසත්‍ය: එක් Server එකක විවිධ Port අංක මගින් DNS, HTTP සහ DHCP එකවර ධාවනය කළ හැක.' },
          options: [{ en: 'True', si: 'සත්‍යයි' }, { en: 'False', si: 'අසත්‍යයි' }],
          correctAnswer: 0,
          explanation: { en: 'True. Different ports multiplex services on one host IP.', si: 'සත්‍යයි. Port අංක මගින් සේවා වෙන් කර හඳුනා ගනී.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-08',
      order: 8,
      titleEn: '1.8 MAC Addresses & Physical Hardware Addressing',
      titleSi: '1.8 MAC ලිපින සහ භෞතික දෘඪාංග ලිපිනකරණය',
      objEn: [
        'Read the 48-bit hex format of a MAC address (OUI + NIC ID).',
        'Explain why MAC remains local while IP routes across networks.',
        'Inspect MAC tables on switches.',
      ],
      objSi: [
        'බිටු 48ක Hexadecimal MAC ලිපිනයක ව්‍යුහය කියවීම.',
        'IP ලිපිනයට අමතරව MAC ලිපිනයක් අවශ්‍ය වන්නේ ඇයිදැයි තේරුම් ගැනීම.',
        'Switch එකක MAC Address Table පරීක්ෂා කිරීම.',
      ],
      introEn:
        'An IP address is like your mailing address, while a MAC address is like a hardware fingerprint burned onto every network interface card.',
      introSi:
        'IP ලිපිනය තාවකාලික ලිපිනයක් වන අතර MAC ලිපිනය ජාල කාඩ්පතට ස්ථිරව ලබා දෙන අනන්‍ය හඳුනාගැනීමකි.',
      expEn:
        'A MAC address is 48 bits (12 hex chars, e.g., `00:1A:2B:4F:8C:10`). The first 24 bits identify the manufacturer (OUI); the last 24 bits are the unique NIC ID. Broadcast MAC = `FF:FF:FF:FF:FF:FF`.',
      expSi:
        'MAC ලිපිනය බිටු 48කි (Hex අංක 12කි, උදා: `00:1A:2B:4F:8C:10`). මුල් බිටු 24 නිෂ්පාදකයා (OUI) වන අතර අවසන් බිටු 24 උපාංග අංකයයි. Broadcast MAC = `FF:FF:FF:FF:FF:FF`.',
      diagram: 'switch-mac-vlan',
      diagramCapEn: 'Switch recording learned source MAC addresses in its CAM table.',
      diagramCapSi: 'Switch එක විසින් එක් එක් Port එකට අදාළ MAC ලිපින සටහන් කරගන්නා ආකාරය.',
      realEn: 'IT teams check OUI prefixes to spot whether a device on Wi-Fi is an Apple, Cisco, or Dell endpoint.',
      realSi: 'NetLab MAC Lookup මගින් MAC ලිපිනයක මුල් කොටස් 3 පරීක්ෂා කර නිෂ්පාදකයා හඳුනාගත හැක.',
      techEn: 'Run `show mac address-table` on any NetLab Switch CLI.',
      techSi: 'Switch CLI හි `show mac address-table` විධානය භාවිතා කරන්න.',
      demoEn: 'Use NetLab Tools -> MAC Lookup with `00:1A:2B:4F:8C:10`.',
      demoSi: 'NetLab Tools -> MAC Lookup විවෘත කර MAC ලිපිනයක් පරීක්ෂා කරන්න.',
      terms: [
        { term: 'MAC Address', defEn: '48-bit Layer 2 hardware address burned onto a NIC.', defSi: 'ජාල කාඩ්පතට ස්ථිරව ලබා දෙන බිටු 48ක භෞතික ලිපිනය.' },
        { term: 'OUI', defEn: 'First 24 bits identifying the hardware vendor.', defSi: 'MAC ලිපිනයේ නිෂ්පාදකයා හඳුනාගන්නා මුල් බිටු 24.' },
      ],
      sumEn: 'MAC addresses are 48-bit hex identifiers divided into 24-bit OUI + 24-bit serial.',
      sumSi: 'MAC ලිපින බිටු 48ක Hex අගයන් වන අතර OUI සහ උපාංග අංකය ලෙස බෙදේ.',
      kc: {
        promptEn: 'How many bits long is a standard Ethernet MAC address?',
        promptSi: 'සම්මත Ethernet MAC ලිපිනයක දිග බිටු කීයද?',
        optionsEn: ['32 bits', '48 bits', '64 bits', '128 bits'],
        optionsSi: ['බිටු 32', 'බිටු 48', 'බිටු 64', 'බිටු 128'],
        correctIdx: 1,
        expEn: 'MAC addresses are 48 bits long.',
        expSi: 'MAC ලිපිනයක් බිටු 48කින් සමන්විත වේ.',
      },
      quizExtra: [
        {
          id: 'l1-08-q2',
          type: 'fill-blank',
          prompt: { en: 'Enter the Layer 2 Broadcast MAC address:', si: 'Layer 2 Broadcast MAC ලිපිනය ලියන්න:' },
          correctAnswer: 'FF:FF:FF:FF:FF:FF',
          acceptedAnswers: ['ff:ff:ff:ff:ff:ff', 'FF:FF:FF:FF:FF:FF', 'ffff.ffff.ffff'],
          explanation: { en: 'All 48 bits 1 = FF:FF:FF:FF:FF:FF.', si: 'සියලුම බිටු 1 වන විට FF:FF:FF:FF:FF:FF වේ.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-09',
      order: 9,
      titleEn: '1.9 Address Resolution Protocol (ARP)',
      titleSi: '1.9 ARP (ලිපින විසඳීමේ ප්‍රොටෝකෝලය)',
      objEn: [
        'Explain why ARP is needed on Ethernet networks.',
        'Trace Broadcast ARP Request vs Unicast ARP Reply.',
        'Inspect host ARP caches via `arp -a`.',
      ],
      objSi: [
        'Ethernet ජාලවලදී ARP අවශ්‍ය වන්නේ ඇයිදැයි පැහැදිලි කිරීම.',
        'ARP Request (Broadcast) සහ ARP Reply (Unicast) ක්‍රියාවලිය අනුගමනය කිරීම.',
        '`arp -a` මගින් ARP Cache පරීක්ෂා කිරීම.',
      ],
      introEn:
        'PC-1 knows PC-2’s IP address, yet switches forward Ethernet frames by MAC address. ARP discovers the missing MAC.',
      introSi:
        'PC-1 දන්නේ IP ලිපිනය පමණි; Switch දත්ත යවන්නේ MAC ලිපිනයටය. එම MAC ලිපිනය සොයා දෙන්නේ ARP මගිනි.',
      expEn:
        'Host A checks its ARP cache. If missing, it broadcasts an ARP Request (`FF:FF:FF:FF:FF:FF`) asking "Who has target IP?". The matching host replies directly via Unicast ARP Reply with its MAC, and both store it in ARP cache.',
      expSi:
        'ARP Cache හි නොමැති නම් Host A විසින් Broadcast ARP Request යවයි. අදාළ IP හිමි උපාංගය Unicast ARP Reply මගින් තම MAC ලිපිනය එවයි.',
      diagram: 'switch-mac-vlan',
      diagramCapEn: 'ARP Request floods across VLAN; ARP Reply returns unicast.',
      diagramCapSi: 'ARP Request Broadcast වී Unicast ARP Reply ලැබෙන ආකාරය.',
      realEn: 'Shouting "Who owns ticket #42?" in a hall (Broadcast), and only #42 answering back directly (Unicast).',
      realSi: 'පන්ති කාමරයක "අංක 42 කවුද?" යැයි ඇසූ විට එම ශිෂ්‍යයා පමණක් පිළිතුරු දීම වැනිය.',
      techEn: 'In NetLab Simulation Mode, Ping sends ARP Flood -> ARP Reply -> ICMP Echo.',
      techSi: 'NetLab Simulation හිදී පළමු Ping සමඟ ARP Flood සහ ARP Reply සිදු වේ.',
      demoEn: 'Ping a neighbor PC, then run `arp -a` in CLI.',
      demoSi: 'PC එකකට Ping කර CLI හි `arp -a` ධාවනය කර බලන්න.',
      terms: [
        { term: 'ARP Request', defEn: 'Broadcast query asking for the MAC owning a given IPv4.', defSi: 'IP ලිපිනයකට අදාළ MAC ලිපිනය විමසන Broadcast පණිවිඩය.' },
        { term: 'ARP Cache', defEn: 'Table holding resolved IP-to-MAC mappings.', defSi: 'සොයාගත් IP සහ MAC යුගල ගබඩා කරන වගුව.' },
      ],
      sumEn: 'ARP resolves IPv4 to MAC using Broadcast Requests and Unicast Replies cached in memory.',
      sumSi: 'ARP මගින් Broadcast ඉල්ලීමක් හා Unicast පිළිතුරක් හරහා IP හා MAC සම්බන්ධ කරයි.',
      kc: {
        promptEn: 'How are ARP Requests and ARP Replies transmitted respectively?',
        promptSi: 'ARP Request සහ ARP Reply සම්ප්‍රේෂණය වන්නේ පිළිවෙලින් කෙසේද?',
        optionsEn: ['Broadcast Request, Unicast Reply', 'Unicast Request, Broadcast Reply', 'Multicast only', 'Unicast only'],
        optionsSi: ['Broadcast ඉල්ලීමක් සහ Unicast පිළිතුරක්', 'Unicast ඉල්ලීමක් සහ Broadcast පිළිතුරක්', 'Multicast පමණි', 'Unicast පමණි'],
        correctIdx: 0,
        expEn: 'Requests broadcast because target MAC is unknown; Replies unicast directly back.',
        expSi: 'Request Broadcast වන අතර Reply Unicast වේ.',
      },
      quizExtra: [
        {
          id: 'l1-09-q2',
          type: 'fill-blank',
          prompt: { en: 'CLI command to view the ARP cache:', si: 'ARP cache පෙන්වන CLI විධානය:' },
          correctAnswer: 'arp -a',
          acceptedAnswers: ['arp -a', 'arp'],
          explanation: { en: 'Run `arp -a`.', si: '`arp -a` විධානය භාවිතා වේ.' },
          points: 10,
        },
      ],
    }),
    buildLesson('level-1', 1, {
      id: 'l1-10',
      order: 10,
      titleEn: '1.10 Basic Network Diagnostics & First Interactive LAN Lab',
      titleSi: '1.10 මූලික ජාල දෝෂ නිරාකරණය සහ පළමු ප්‍රායෝගික LAN Lab',
      objEn: [
        'Use `ipconfig`, `ping`, and `tracert` systematically.',
        'Diagnose missing IPs, unplugged cables, or powered-off nodes.',
        'Complete and validate your first live NetLab topology.',
      ],
      objSi: [
        '`ipconfig`, `ping` සහ `tracert` ක්‍රමානුකූලව භාවිතා කිරීම.',
        'IP දෝෂ, කේබල් දෝෂ හා උපාංග Off වීම හඳුනා ගැනීම.',
        'පළමු සජීවී NetLab සැලැස්ම සම්පූර්ණ කර සත්‍යාපනය කිරීම.',
      ],
      introEn:
        'Engineers diagnose layer by layer instead of guessing: `ipconfig`, `ping`, and `tracert`. Ready for your first live lab!',
      introSi:
        'අනුමාන නොකර `ipconfig`, `ping` සහ `tracert` මගින් ක්‍රමානුකූලව දෝෂ සෙවිය යුතුය. දැන් පළමු ප්‍රායෝගික Lab එක අරඹමු!',
      expEn:
        'Check: 1) Physical cable & power. 2) `ipconfig` for IPv4 & mask. 3) Local `ping`. 4) Gateway `ping`. 5) `tracert` hop-by-hop across routers.',
      expSi:
        '1) කේබල් හා Power පරීක්ෂාව. 2) `ipconfig` මගින් IP/Mask පරීක්ෂාව. 3) අසල්වැසි උපාංගයට Ping කිරීම. 4) Gateway Ping කිරීම. 5) `tracert` පරීක්ෂාව.',
      diagram: 'fundamentals-lan',
      diagramCapEn: 'Two-host Switched LAN lab target: PC-1 (192.168.10.10) <-> SW-Academy <-> PC-2.',
      diagramCapSi: 'PC-1 සහ PC-2 අතර SW-Academy හරහා Ping පරීක්ෂාව සිදුකරන සැලැස්ම.',
      realEn: 'Running `ipconfig` immediately exposes missing IP leases instead of wasting time.',
      realSi: '`ipconfig` පරීක්ෂා කිරීමෙන් IP දෝෂයක්ද කේබල් දෝෂයක්ද යන්න ක්ෂණිකව සොයාගත හැක.',
      techEn: 'Configure PC-2 IP `192.168.10.20 / 255.255.255.0`, link eth0 -> SW-Academy Fa0/2, ping `192.168.10.10`.',
      techSi: 'PC-2 සඳහා 192.168.10.20 (Mask: 255.255.255.0) යොදා SW-Academy Fa0/2 වෙත සම්බන්ධ කරන්න.',
      demoEn: 'Click "Open Interactive Simulator Lab", wire PC-2, set IP, and click "Verify Lab Topology".',
      demoSi: 'පහත Lab බොත්තම ඔබා PC-2 සම්බන්ධ කර IP යොදා "Lab සැලැස්ම පරීක්ෂා කරන්න" ක්ලික් කරන්න.',
      terms: [
        { term: 'Ping (ICMP)', defEn: 'Tests IP reachability and RTT latency.', defSi: 'ICMP Echo මගින් සම්බන්ධතාවය මැන බලන මෙවලම.' },
        { term: 'Traceroute', defEn: 'Lists every Layer 3 hop along a route.', defSi: 'මාර්ගයේ හමුවන සෑම Router ස්ථානයක්ම පෙන්වන විධානය.' },
      ],
      sumEn: 'ipconfig, ping, and tracert verify Layer 1–3 connectivity step by step.',
      sumSi: 'ipconfig, ping සහ tracert මගින් ජාල දෝෂ නිවැරදිව හඳුනාගත හැක.',
      kc: {
        promptEn: 'Which command displays a host’s configured IPv4 address and subnet mask?',
        promptSi: 'උපාංගයක IP ලිපිනය සහ Subnet Mask පෙන්වන විධානය කුමක්ද?',
        optionsEn: ['ipconfig', 'arp -d', 'hostname', 'shutdown'],
        optionsSi: ['ipconfig', 'arp -d', 'hostname', 'shutdown'],
        correctIdx: 0,
        expEn: '`ipconfig` prints interface IPv4, mask, gateway, and MAC.',
        expSi: '`ipconfig` මගින් IP, Subnet Mask සහ MAC විස්තර පෙන්වයි.',
      },
      quizExtra: [
        {
          id: 'l1-10-q2',
          type: 'practical',
          prompt: { en: 'Assign a valid IPv4 host address for PC-2 on PC-1’s subnet `192.168.10.10/24`:', si: 'PC-1 (192.168.10.10/24) සමඟ එකම Subnet එකේ PC-2 සඳහා වලංගු IP ලිපිනයක් ලියන්න:' },
          correctAnswer: '192.168.10.20',
          acceptedAnswers: ['192.168.10.20', '192.168.10.11', '192.168.10.2', '192.168.10.15'],
          explanation: { en: 'Any unused IP between 192.168.10.1 and 192.168.10.254 works.', si: '192.168.10.10 නොවන 192.168.10.1–254 අතර ඕනෑම IP ලිපිනයක් වලංගු වේ.' },
          points: 15,
        },
      ],
      lab: makeLabSpec(
        'lab-l1-lan-ping',
        'val-l1-lan-ping',
        'Lab 1.1: Build & Ping a Switched LAN',
        'ප්‍රායෝගික පරීක්ෂණය 1.1: Switched LAN නිර්මාණය සහ Ping',
        'Connect PC-2 to SW-Academy with a Straight-Through cable, configure PC-2 IP in 192.168.10.0/24 (e.g., 192.168.10.20), and verify connectivity.',
        'PC-2 Ethernet කේබලයකින් Switch එකට සම්බන්ධ කර 192.168.10.0/24 ජාලයේ IP ලිපිනයක් (උදා: 192.168.10.20) යොදා පරීක්ෂා කරන්න.',
        [
          { id: 'switch-present', en: 'Switch present in topology', si: 'Switch උපාංගය පැවතීම' },
          { id: 'two-ips', en: 'Both PCs have valid IPv4 addresses', si: 'PC දෙකටම වලංගු IP ලිපින යොදා තිබීම' },
          { id: 'icmp-ping', en: 'Live Ping between PC-1 and PC-2 succeeds', si: 'PC-1 සහ PC-2 අතර සාර්ථක Ping සම්බන්ධතාවය' },
        ]
      ),
    }),
  ],
};
