import type { AppGuideSection } from './appUserGuidePart1';

export const APP_GUIDE_PART_2: AppGuideSection[] = [
  // ─── 1.5 ACADEMY (22–24) ───────────────────────────────────────────────────────
  {
    id: 'acad-courses',
    module: 'academy',
    number: 22,
    title: {
      en: 'Academy Navigation, 15 Courses & Beginner Learning Path',
      si: 'Academy සංචාලනය, පාඨමාලා 15 සහ ආධුනිකයෙකුට ඉගෙනුම් මාර්ගය',
    },
    whatItDoes: {
      en: 'Houses 15 structured bilingual courses totaling 139 complete lessons (EN & සිංහල): 10 core Networking Levels (90 lessons) plus 3 expanded Networking courses (Levels 11–13) and 2 dedicated CCTV courses (CCTV 1 & CCTV 2). Includes course category filters, progress bars, and search across both English and Sinhala.',
      si: 'පාඩම් 139ක් සහිත ද්විභාෂා පාඨමාලා 15ක් මෙහි ඇත: මූලික Networking මට්ටම් 10 (පාඩම් 90), අතිරේක Networking පාඨමාලා 3 (Levels 11–13) සහ CCTV පාඨමාලා 2 (CCTV 1 & CCTV 2). Search, category filters සහ progress bars සහිතයි.',
    },
    whyUseful: {
      en: 'Takes someone with zero prior networking or CCTV experience all the way to enterprise campus design and troubleshooting.',
      si: 'කිසිදු පෙර දැනුමක් නොමැති ආධුනිකයෙකුගේ සිට ආයතනික ජාල සහ CCTV නිර්මාණය දක්වා පිළිවෙලට ඉගෙන ගත හැක.',
    },
    whereToFind: {
      en: 'Top Navbar → "Academy" (URL: /academy).',
      si: 'ඉහළ Navbar → "Academy" (URL: /academy).',
    },
    steps: {
      en: [
        'Open Academy and start at Level 1 ("Absolute Beginner & Networking Foundations") or filter to CCTV courses.',
        'Use the search bar to find any topic in English (e.g., "OSPF") or Sinhala (e.g., "ජාල").',
        'Click any course card to view its lessons, completion status, and prerequisites.',
      ],
      si: [
        'Academy විවෘත කර Level 1 ("Absolute Beginner & Networking Foundations") හෝ CCTV පාඨමාලා වෙතින් ආරම්භ කරන්න.',
        'Search කොටුවේ ඉංග්‍රීසියෙන් (උදා: "OSPF") හෝ සිංහලෙන් (උදා: "ජාල") මාතෘකා සොයන්න.',
        'පාඩම්, සම්පූර්ණ වීමේ තත්ත්වය සහ පූර්ව අවශ්‍යතා බැලීමට ඕනෑම පාඨමාලාවක් ක්ලික් කරන්න.',
      ],
    },
    example: {
      en: 'Complete Level 1 → Level 2 → Level 3 → Level 4 before attempting VLANs (Level 5) and Routing (Level 6).',
      si: 'VLANs (Level 5) සහ Routing (Level 6) ආරම්භ කිරීමට පෙර Level 1 → Level 4 අවසන් කරන්න.',
    },
    tips: {
      en: [
        'You can switch English/Sinhala mid-lesson without losing your place or quiz progress.',
      ],
      si: [
        'පාඩමක් අතරතුරදී ප්‍රගතිය නැති නොකර ඉංග්‍රීසි/සිංහල භාෂාව මාරු කළ හැක.',
      ],
    },
  },
  {
    id: 'acad-lessons-labs',
    module: 'academy',
    number: 23,
    title: {
      en: 'Lesson Content, Diagrams, Bookmarks, Notes & Interactive Labs',
      si: 'පාඩම් අන්තර්ගතය, රූපසටහන්, Bookmarks, සටහන් සහ ප්‍රායෝගික Labs',
    },
    whatItDoes: {
      en: 'Each lesson includes learning objectives, bilingual explanations, SVG diagrams, key terms, real-world scenarios, practical exercises, common mistakes, troubleshooting tips, personal bookmarks, study notes (cloud-synced when signed in), and direct Launch Lab buttons opening pre-wired topologies validated by labValidator.',
      si: 'සෑම පාඩමකම ඉගෙනුම් අරමුණු, ද්විභාෂා පැහැදිලි කිරීම්, SVG රූපසටහන්, මූලික පද, ප්‍රායෝගික උදාහරණ, බහුලව සිදුවන වැරදි, bookmarks, පෞද්ගලික සටහන් සහ labValidator මගින් පරීක්ෂා කෙරෙන Launch Lab බොත්තම් ඇත.',
    },
    whyUseful: {
      en: 'Instead of passive reading, every core concept links directly to a real interactive simulator lab you fix yourself.',
      si: 'කියවීමට පමණක් සීමා නොවී, සෑම සංකල්පයක්ම ඔබම නිවැරදි කරන සැබෑ simulator lab එකකට සම්බන්ධ වේ.',
    },
    whereToFind: {
      en: 'Academy → Click any Course → Click any Lesson.',
      si: 'Academy → ඕනෑම පාඨමාලාවක් → ඕනෑම පාඩමක් ක්ලික් කරන්න.',
    },
    steps: {
      en: [
        'Read the bilingual explanation and study the interactive SVG diagram.',
        'Save important lessons with Bookmark and jot down revision points in Personal Notes.',
        'Click "Launch Lab" (when available) to open the pre-wired simulator lab.',
        'Fix the required configuration and click "Validate Lab" to verify completion honestly.',
      ],
      si: [
        'ද්විභාෂා පැහැදිලි කිරීම කියවා SVG රූපසටහන අධ්‍යයනය කරන්න.',
        'වැදගත් පාඩම් Bookmark කර Personal Notes හි ඔබේ සටහන් ලියා තබන්න.',
        'ප්‍රායෝගික lab එක විවෘත කිරීමට "Launch Lab" ක්ලික් කරන්න.',
        'අවශ්‍ය සැකසුම සිදු කර "Validate Lab" ක්ලික් කර නිවැරදි බව තහවුරු කරන්න.',
      ],
    },
    example: {
      en: 'In Level 5 (VLAN 10 lab), move Fa0/2 into VLAN 10 and click Validate Lab—it switches from Fail to Pass once Ping works.',
      si: 'Level 5 (VLAN 10 lab) හි Fa0/2 පෝර්ට් එක VLAN 10 වෙත මාරු කර Validate Lab ක්ලික් කරන්න.',
    },
    tips: {
      en: [
        'Use Previous / Next Lesson buttons at the bottom to move through the curriculum sequentially.',
      ],
      si: [
        'පාඩම් අනුපිළිවෙලට යාමට පහළින් ඇති Previous / Next Lesson බොත්තම් භාවිතා කරන්න.',
      ],
    },
  },
  {
    id: 'acad-quizzes-progress',
    module: 'academy',
    number: 24,
    title: {
      en: 'Quizzes (6 Question Types), Scores, Progress & Certificates',
      si: 'ප්‍රශ්නාවලි (වර්ග 6), ලකුණු, ප්‍රගතිය සහ සහතික',
    },
    whatItDoes: {
      en: 'QuizRunner supports 6 question types: MCQ, True/False, Fill-in-the-Blank, IP Addressing, Subnetting, and Practical scenarios, with instant bilingual explanations. Admin-managed custom quizzes are graded server-side via POST /api/quiz/grade so answer keys stay hidden in /quizKeys. Tracks completed lessons, streaks, XP, and certificates.',
      si: 'QuizRunner ප්‍රශ්න වර්ග 6ක් සඳහා සහය දක්වයි: MCQ, True/False, Fill-in-the-Blank, IP Addressing, Subnetting සහ Practical. Admin විසින් සකසන ලද quizzes POST /api/quiz/grade හරහා සේවාදායකයෙන් පරීක්ෂා කෙරේ. පාඩම් ප්‍රගතිය, streaks, XP සහ සහතික සටහන් කරයි.',
    },
    whyUseful: {
      en: 'Gives honest, tamper-resistant scoring and immediate explanations so mistakes turn into clear understanding.',
      si: 'නිවැරදි ලකුණු ලබාදෙමින් වැරදි පිළිතුරු සඳහා ක්ෂණික පැහැදිලි කිරීම් ලබා දෙයි.',
    },
    whereToFind: {
      en: 'Inside every Academy Lesson → Quiz tab, plus Course Completion & Leaderboard & Badges.',
      si: 'සෑම Academy පාඩමක් තුළම Quiz ටැබය, සහ Leaderboard & Badges.',
    },
    steps: {
      en: [
        'Answer each question carefully in the Quiz tab.',
        'Click Submit to view your score and bilingual explanation for every question.',
        'Review your overall course progress bar on Academy Home.',
        'Once all required lessons and labs are complete, claim your PrasaTek NetLab Academy certificate.',
      ],
      si: [
        'Quiz ටැබයේ සෑම ප්‍රශ්නයකටම සැලකිල්ලෙන් පිළිතුරු දෙන්න.',
        'ලකුණු සහ ද්විභාෂා පැහැදිලි කිරීම් බැලීමට Submit ක්ලික් කරන්න.',
        'Academy Home හි ඔබේ පාඨමාලා ප්‍රගති තීරුව පරීක්ෂා කරන්න.',
        'සියලුම පාඩම් සහ labs අවසන් වූ පසු PrasaTek NetLab Academy සහතිකය ලබාගන්න.',
      ],
    },
    example: {
      en: 'Practice subnetting questions in Level 4—enter CIDR values like /26 or network addresses like 192.168.10.0 to get instant feedback.',
      si: 'Level 4 හි subnetting ප්‍රශ්න පුහුණු වී /26 හෝ 192.168.10.0 වැනි පිළිතුරු ලබා දී ක්ෂණික ප්‍රතිචාර ලබාගන්න.',
    },
    tips: {
      en: [
        'Sign in so your quiz attempts and certificates persist permanently across devices in Firestore.',
      ],
      si: [
        'ඔබගේ quiz ලකුණු සහ සහතික Firestore හි ස්ථිරව සුරැකීමට Sign In වී සිටින්න.',
      ],
    },
  },

  // ─── 1.6 TOOLS CENTER & NETWORK TOOLBOX (25–28) ───────────────────────────────
  {
    id: 'tools-network-calcs',
    module: 'tools',
    number: 25,
    title: {
      en: 'IT Tools Center — Network Calculators (Subnet, VLSM, IPv6, MAC, BW, Ports)',
      si: 'IT Tools Center — Network ගණක යන්ත්‍ර (Subnet, VLSM, IPv6, MAC, BW, Ports)',
    },
    whatItDoes: {
      en: 'The Network Tools tab inside IT Tools Center (/tools and Virtual IT Office → IT Tools) provides 6 live utilities: IPv4 Subnet & CIDR Calculator, VLSM Planner, IPv6 Validator & Expander, MAC Address / OUI Lookup, Bandwidth / Transfer Time Calculator, and searchable TCP/UDP Port Reference (FTP 20/21, SSH 22, SMTP 25, DNS 53, DHCP 67, HTTP 80, NTP 123, SNMP 161, HTTPS 443, SMB 445, RTSP 554, RDP 3389, RAW Print 9100).',
      si: 'IT Tools Center (/tools සහ Virtual IT Office → IT Tools) හි Network Tools ටැබයේ උපයෝගිතා 6ක් ඇත: IPv4 Subnet & CIDR Calculator, VLSM Planner, IPv6 Validator & Expander, MAC Address / OUI Lookup, Bandwidth / Transfer Time Calculator සහ සෙවිය හැකි TCP/UDP Port Reference.',
    },
    whyUseful: {
      en: 'Saves engineers and students time when planning department subnets, validating compressed IPv6 addresses, or checking firewall ports.',
      si: 'දෙපාර්තමේන්තු subnets සැලසුම් කිරීමේදී, IPv6 පරීක්ෂා කිරීමේදී සහ firewall ports බැලීමේදී විශාල කාලයක් ඉතිරි කරයි.',
    },
    whereToFind: {
      en: 'Top Navbar → "Tools" (/tools) → "Network Tools" tab, OR Virtual IT Office → "IT Tools".',
      si: 'ඉහළ Navbar → "Tools" (/tools) → "Network Tools" ටැබය, හෝ Virtual IT Office → "IT Tools".',
    },
    steps: {
      en: [
        'For Subnet/CIDR: Enter an IPv4 address (e.g., 192.168.10.25) and mask/CIDR (e.g., /26 or 255.255.255.192). Results calculate immediately.',
        'For VLSM: Enter Base Network + Mask, add/edit required host counts per LAN, and read each allocated subnet automatically.',
        'For IPv6: Enter a compressed address (e.g., 2001:db8::1) to expand all 8 hextets and see address type (Global, Link-Local, Unique Local, Loopback, Multicast).',
        'For MAC/OUI, Bandwidth, or Ports: Type the value and inspect instant results.',
      ],
      si: [
        'Subnet/CIDR සඳහා: IPv4 ලිපිනයක් (උදා: 192.168.10.25) සහ mask/CIDR (උදා: /26) ඇතුළත් කරන්න. ප්‍රතිඵල වහාම ගණනය වේ.',
        'VLSM සඳහා: Base Network + Mask ඇතුළත් කර එක් එක් LAN එකට අවශ්‍ය host ගණන එක් කරන්න.',
        'IPv6 සඳහා: කෙටි ලිපිනයක් (උදා: 2001:db8::1) දී සම්පූර්ණ hextets 8 සහ වර්ගය බලන්න.',
        'MAC/OUI, Bandwidth හෝ Ports සඳහා අගය ඇතුළත් කර ක්ෂණික ප්‍රතිඵල බලන්න.',
      ],
    },
    example: {
      en: 'Enter VLSM base 192.168.50.0/24 with Staff (50 hosts), CCTV (20 hosts), and Mgmt (10 hosts) to receive optimal non-overlapping /26, /27, and /28 subnets.',
      si: 'VLSM base 192.168.50.0/24 සමඟ Staff (50), CCTV (20), Mgmt (10) දී /26, /27, /28 subnets ලබාගන්න.',
    },
    tips: {
      en: [
        'Every calculation updates live as you type—no manual "Calculate" click needed.',
      ],
      si: [
        'ඔබ ටයිප් කරන විටම සියලුම ගණනය කිරීම් ස්වයංක්‍රීයව යාවත්කාලීන වේ.',
      ],
    },
  },
  {
    id: 'tools-cctv-calcs',
    module: 'tools',
    number: 26,
    title: {
      en: 'IT Tools Center — CCTV Storage, PoE & Camera Coverage Calculators',
      si: 'IT Tools Center — CCTV Storage, PoE සහ Camera Coverage ගණක යන්ත්‍ර',
    },
    whatItDoes: {
      en: 'The CCTV Tools tab provides 3 practical surveillance calculators: CCTV Storage / Duration / HDD Planner (camera count, 720p/1080p/4MP/4K, 15/25/30 FPS, H.264/H.265, retention days, motion %, Single/RAID 1/RAID 5), PoE Power Budget Calculator (watts per camera vs switch budget & headroom), and Camera Coverage Estimator (FOV angle + range → horizontal width in meters).',
      si: 'CCTV Tools ටැබයේ ගණක යන්ත්‍ර 3ක් ඇත: CCTV Storage/HDD Planner (කැමරා ගණන, 720p/1080p/4MP/4K, FPS, H.264/H.265, දින, motion %, RAID), PoE Power Budget Calculator සහ Camera Coverage Estimator.',
    },
    whyUseful: {
      en: 'Prevents under-sizing surveillance hard drives, overloading PoE switches, or leaving blind spots across wide entrances.',
      si: 'HDD ධාරිතාව මදි වීම, PoE overload වීම සහ blind spots ඇතිවීම වළක්වයි.',
    },
    whereToFind: {
      en: 'Top Navbar → "Tools" (/tools) → "CCTV Tools" tab.',
      si: 'ඉහළ Navbar → "Tools" (/tools) → "CCTV Tools" ටැබය.',
    },
    steps: {
      en: [
        'In Storage Planner, set camera count, resolution, FPS, codec (H.265 saves ~40–50% vs H.264), retention days, motion %, and RAID mode.',
        'Read total bandwidth (Mbps), daily storage, total TB required, and recommended drive size.',
        'In PoE Calculator, enter camera count, watts per camera, and switch budget to verify remaining headroom.',
        'In Coverage Estimator, enter FOV angle and distance in meters to inspect horizontal coverage width.',
      ],
      si: [
        'Storage Planner හි කැමරා ගණන, resolution, FPS, codec (H.265 මගින් ඉඩ ඉතිරි වේ), දින ගණන, motion % සහ RAID සකසන්න.',
        'මුළු bandwidth (Mbps), දෛනික storage සහ අවශ්‍ය TB ධාරිතාව කියවන්න.',
        'PoE Calculator හි කැමරාවක watts සහ switch budget ඇතුළත් කර headroom පරීක්ෂා කරන්න.',
        'Coverage Estimator හි FOV කෝණය සහ දුර මීටර වලින් ඇතුළත් කර පළල බලන්න.',
      ],
    },
    example: {
      en: 'Compare 8× 4MP cameras using H.264 vs H.265 over 30 days to see how much TB and bandwidth H.265 saves.',
      si: '4MP කැමරා 8ක් දින 30ක් සඳහා H.264 සහ H.265 අතර TB සහ bandwidth වෙනස සසඳන්න.',
    },
    tips: {
      en: [
        'Always treat storage and attenuation outputs as approximate planning estimates.',
      ],
      si: [
        'Storage සහ attenuation ප්‍රතිඵල ආසන්න සැලසුම් අගයන් ලෙස සලකන්න.',
      ],
    },
  },
  {
    id: 'tools-infra',
    module: 'tools',
    number: 27,
    title: {
      en: 'IT Tools Center — Cable Estimator, 19" Rack, IPAM & BOM Report',
      si: 'IT Tools Center — Cable Estimator, 19" Rack, IPAM සහ BOM වාර්තාව',
    },
    whatItDoes: {
      en: 'The Infrastructure Tools tab reads your active Network and CCTV topologies live to display: Cable Length & Drum Estimator (Cat5e/Cat6/Cat6A/OM3/OS2/RG59/RG6 + 20% slack + attenuation check), 19" Rack Layout Elevation (used U height), Live IPAM Table, Equipment Inventory & Cost Estimate (BOM), and a Printable Infrastructure & Cable Report with Cable Labels.',
      si: 'Infrastructure Tools ටැබය ඔබගේ සක්‍රිය Network සහ CCTV topologies කියවා Cable Length & Drum Estimator (20% slack සමඟ), 19" Rack Layout Elevation, Live IPAM Table, Equipment Inventory & Cost Estimate (BOM) සහ මුද්‍රණය කළ හැකි Cable Labels වාර්තාව පෙන්වයි.',
    },
    whyUseful: {
      en: 'Turns your virtual lab or office design directly into realistic cabling, rack elevation, IPAM, and printable documentation.',
      si: 'ඔබගේ virtual lab හෝ කාර්යාල සැලසුම කෙලින්ම කේබල්, rack, IPAM සහ මුද්‍රිත ලේඛන බවට පත් කරයි.',
    },
    whereToFind: {
      en: 'Top Navbar → "Tools" (/tools) → "Infrastructure Tools" tab, OR Virtual IT Office → "IT Tools".',
      si: 'ඉහළ Navbar → "Tools" (/tools) → "Infrastructure Tools" ටැබය, හෝ Virtual IT Office → "IT Tools".',
    },
    steps: {
      en: [
        'Pick cable media (e.g., Cat6), run length in meters, and drop count to calculate total meters including 20% service slack.',
        'Inspect the 19" Rack Elevation U-slot allocation generated from your active devices.',
        'Check the Live IPAM table for all assigned IPv4 addresses across Network and CCTV.',
        'Review the BOM estimate and click Print Report to save a PDF via browser print dialog.',
      ],
      si: [
        'කේබල් වර්ගය (උදා: Cat6), දුර (මීටර්) සහ drop ගණන තෝරා 20% slack සමඟ මුළු දුර ගණනය කරන්න.',
        'ඔබගේ උපකරණ අනුව සැදුණු 19" Rack Elevation U-slots බලන්න.',
        'Network සහ CCTV හි සියලුම IP ලිපින සඳහා Live IPAM වගුව පරීක්ෂා කරන්න.',
        'BOM ඇස්තමේන්තුව බලා Print Report ක්ලික් කර PDF ලෙස සුරකින්න.',
      ],
    },
    example: {
      en: 'Enter 12 Cat6 drops averaging 65m to calculate 936m total cable (including 20% slack) — 4 standard 305m drums.',
      si: 'සාමාන්‍ය දුර 65m වන Cat6 drops 12ක් සඳහා 20% slack සමඟ මීටර් 936ක් (305m drums 4ක්) ගණනය කරන්න.',
    },
    tips: {
      en: [
        'When opened inside Virtual IT Office, IPAM, Rack, and BOM read directly from the active building project.',
      ],
      si: [
        'Virtual IT Office තුළින් විවෘත කළ විට IPAM, Rack සහ BOM සෘජුවම එම ගොඩනැගිල්ලේ දත්ත කියවයි.',
      ],
    },
  },
  {
    id: 'tools-modal-10in1',
    module: 'tools',
    number: 28,
    title: {
      en: '10-in-1 Network Engineering Toolbox Modal (Simulator)',
      si: '10-in-1 Network Engineering Toolbox (Simulator තුළ)',
    },
    whatItDoes: {
      en: 'Accessible inside the Network Simulator (`NetworkToolsModal`), combining 10 quick engineering tabs: Subnet Calculator, VLSM Planner, DHCP Pool Calculator, Binary/Decimal/Hex Converter, IP Address Planner (VLAN blocks), Protocol Reference, Bilingual Glossary Search, MAC Lookup, Topology Analyzer & Connectivity Matrix, and Platform Docs.',
      si: 'Network Simulator තුළ විවෘත කළ හැකි මෙවලම් 10ක්: Subnet, VLSM, DHCP Pool, Binary/Decimal/Hex Converter, IP Address Planner, Protocol Reference, Bilingual Glossary, MAC Lookup, Topology Analyzer & Connectivity Matrix සහ Platform Docs.',
    },
    whyUseful: {
      en: 'Gives instant calculators, binary conversions, and live topology matrix tests without leaving the canvas.',
      si: 'Canvas එකෙන් පිටතට නොයා ක්ෂණික ගණක යන්ත්‍ර සහ topology matrix පරීක්ෂණ ලබා දෙයි.',
    },
    whereToFind: {
      en: 'Inside Network Simulator → Click "Tools" button in the workspace toolbar.',
      si: 'Network Simulator තුළ → toolbar හි "Tools" බොත්තම ක්ලික් කරන්න.',
    },
    steps: {
      en: [
        'Open the Network Simulator and click Tools.',
        'Use the DHCP Pool tab to exclude reserved static IPs and find usable dynamic lease range.',
        'Use the Binary/Hex Converter to practice CCNA decimal-to-binary IPv4 octet math.',
        'Use the Topology Analyzer tab to run a live connectivity matrix across your workspace devices.',
      ],
      si: [
        'Network Simulator විවෘත කර Tools ක්ලික් කරන්න.',
        'වෙන් කළ static IPs අත්හැර usable DHCP පරාසය සොයාගැනීමට DHCP Pool ටැබය භාවිතා කරන්න.',
        'Binary/Hex Converter මගින් IPv4 binary ගණිතය පුහුණු වන්න.',
        'ඔබේ උපකරණ අතර සම්බන්ධතා matrix එක පරීක්ෂා කිරීමට Topology Analyzer භාවිතා කරන්න.',
      ],
    },
    example: {
      en: 'Convert 192.168.10.25 in Binary/Hex Converter to inspect all four 8-bit octets side by side.',
      si: '192.168.10.25 අගය Binary/Hex Converter හි දමා 8-bit octets 4ම පැහැදිලිව බලන්න.',
    },
    tips: {
      en: [
        'Search the Bilingual Glossary in either English or Sinhala for instant key-term definitions.',
      ],
      si: [
        'Bilingual Glossary හි ඉංග්‍රීසියෙන් හෝ සිංහලෙන් පද සෙවිය හැක.',
      ],
    },
  },

  // ─── 1.7 ADMIN DASHBOARD (29–31) — CLEARLY ADMIN ONLY ──────────────────────────
  {
    id: 'admin-overview-rbac',
    module: 'admin',
    number: 29,
    adminOnly: true,
    title: {
      en: 'Admin & Super Admin Console Overview (Authorized Personnel Only)',
      si: 'Admin සහ Super Admin පාලන පුවරුව (බලයලත් පරිපාලකයින්ට පමණි)',
    },
    whatItDoes: {
      en: 'Protected administrative console (/admin/*) enforced by server-signed Firebase Custom Claims (admin: true, superAdmin: true)—never editable client fields. Normal students CANNOT access these routes. Includes 12 sections: Overview (with Admin SDK health diagnostics), Users, Role Management*, Courses, Lessons, Quizzes, Student Analytics, Certificates, Announcements, Reports, Audit Logs*, and Admin Settings* (*Super Admin only).',
      si: 'සේවාදායකයෙන් අත්සන් කළ Firebase Custom Claims (admin: true, superAdmin: true) මගින් පමණක් ආරක්ෂා කළ පාලන පුවරුවකි (/admin/*). සාමාන්‍ය ශිෂ්‍යයින්ට මෙයට ප්‍රවේශ විය නොහැක. කොටස් 12ක් ඇත: Overview, Users, Role Management*, Courses, Lessons, Quizzes, Student Analytics, Certificates, Announcements, Reports, Audit Logs* සහ Admin Settings* (*Super Admin පමණි).',
    },
    whyUseful: {
      en: 'Allows educators and platform administrators to maintain Academy content, monitor student completion, verify certificates, and audit privileged actions safely.',
      si: 'Academy අන්තර්ගතය යාවත්කාලීන කිරීමට, ශිෂ්‍ය ප්‍රගතිය බැලීමට, සහතික තහවුරු කිරීමට සහ ආරක්ෂිතව පාලනය කිරීමට උපකාරී වේ.',
    },
    whereToFind: {
      en: 'Visible ONLY to authorized Admins in the Top Navbar ("Admin" / "Super Admin") → /admin.',
      si: 'බලයලත් පරිපාලකයින්ට පමණක් ඉහළ Navbar හි ("Admin" / "Super Admin") දිස්වේ → /admin.',
    },
    steps: {
      en: [
        'Sign in using an account granted server-signed Admin or Super Admin Custom Claims.',
        'Click "Admin" or "Super Admin" in the top Navbar.',
        'Check the Overview tab to confirm Admin SDK, Auth Verification, and Firestore reachability status.',
        'Confirm important administrative actions in the AdminConfirmModal popup before they execute.',
      ],
      si: [
        'Admin හෝ Super Admin Custom Claims ඇති ගිණුමකින් Sign In වන්න.',
        'ඉහළ Navbar හි "Admin" හෝ "Super Admin" ක්ලික් කරන්න.',
        'Admin SDK, Auth සහ Firestore තත්ත්වය Overview ටැබයෙන් පරීක්ෂා කරන්න.',
        'වැදගත් වෙනස්කම් ක්‍රියාත්මක කිරීමට පෙර AdminConfirmModal පොප්-අප් එක තහවුරු කරන්න.',
      ],
    },
    example: {
      en: 'Normal Admin clicks Users to view and support student accounts; Super Admin alone can access Role Management, Audit Logs, and Admin Settings.',
      si: 'සාමාන්‍ය Admin හට Users හරහා ශිෂ්‍ය ගිණුම් කළමනාකරණය කළ හැකි අතර Role Management, Audit Logs සහ Admin Settings Super Admin හට පමණක් විවෘත වේ.',
    },
    tips: {
      en: [
        'If a newly promoted Admin does not see the button yet, sign out and sign back in to refresh ID token claims.',
      ],
      si: [
        'නව Admin බලතල ලැබුණු පසු බොත්තම නොපෙනේ නම්, ID token අලුත් කිරීමට Sign Out වී නැවත Sign In වන්න.',
      ],
    },
  },
  {
    id: 'admin-content-certs',
    module: 'admin',
    number: 30,
    adminOnly: true,
    title: {
      en: 'Managing Courses, Lessons, Quizzes, Students & Certificates',
      si: 'පාඨමාලා, පාඩම්, ප්‍රශ්නාවලි, ශිෂ්‍යයින් සහ සහතික කළමනාකරණය',
    },
    whatItDoes: {
      en: 'AdminContentManager lets Admins create/edit/publish/unpublish Courses, Lessons, and Managed Quizzes (answer keys saved strictly in server/admin-only /quizKeys). Student Analytics tracks completions and quiz attempts, while Certificates includes verification code lookup.',
      si: 'AdminContentManager මගින් Courses, Lessons සහ Quizzes සෑදීම/සංස්කරණය/ප්‍රකාශයට පත් කිරීම කළ හැක (පිළිතුරු /quizKeys හි ආරක්ෂිතව තබයි). Student Analytics සහ Certificates lookup ද ඇත.',
    },
    whyUseful: {
      en: 'Keeps built-in curriculum intact while letting instructors add or override bilingual courses safely.',
      si: 'මුල් පාඨමාලා නොවෙනස්ව තබාගනිමින් නව ද්විභාෂා පාඨමාලා හෝ පාඩම් ආරක්ෂිතව එක් කළ හැක.',
    },
    whereToFind: {
      en: 'Admin Dashboard → Courses, Lessons, Quizzes, Student Analytics, Certificates, Reports.',
      si: 'Admin Dashboard → Courses, Lessons, Quizzes, Student Analytics, Certificates, Reports.',
    },
    steps: {
      en: [
        'Open Courses, Lessons, or Quizzes to create a new draft or update an existing override.',
        'Toggle Published when ready for students to view.',
        'In Certificates, paste a verification code (e.g., PTN-LEVEL1-...) to confirm authenticity.',
      ],
      si: [
        'නව අන්තර්ගතයක් සෑදීමට හෝ යාවත්කාලීන කිරීමට Courses, Lessons හෝ Quizzes විවෘත කරන්න.',
        'ශිෂ්‍යයින්ට පෙන්වීමට සූදානම් වූ විට Published සක්‍රිය කරන්න.',
        'සහතිකයක් තහවුරු කිරීමට Certificates හි verification code ඇතුළත් කරන්න.',
      ],
    },
    example: {
      en: 'Create a draft course with published: false—only Admins preview drafts until toggled to published: true.',
      si: 'published: false ලෙස draft පාඨමාලාවක් සාදන්න—published: true කරන තෙක් එය පරිපාලකයින්ට පමණක් පෙනේ.',
    },
    tips: {
      en: [
        'Every delete and role change asks for confirmation in AdminConfirmModal first.',
      ],
      si: [
        'සෑම delete සහ role වෙනසකටම පෙර AdminConfirmModal තහවුරු කිරීම අසනු ලැබේ.',
      ],
    },
  },
  {
    id: 'admin-super-only',
    module: 'admin',
    number: 31,
    adminOnly: true,
    title: {
      en: 'Super Admin Controls: Roles, Announcements, Audit Logs & Settings',
      si: 'Super Admin පාලන: Roles, Announcements, Audit Logs සහ Settings',
    },
    whatItDoes: {
      en: 'Strictly restricted to Super Admins: promote/revoke Admin roles (self-demotion blocked), disable/delete user accounts, publish global Dashboard Announcements, inspect immutable server-written Audit Logs, and update system settings (e.g., allowing new registrations).',
      si: 'Super Admin වරුන්ට පමණක් සීමා වේ: Admin භූමිකා පිරිනැමීම/ඉවත් කිරීම, ගිණුම් disable/delete කිරීම, Dashboard නිවේදන පළ කිරීම, Audit Logs පරීක්ෂා කිරීම සහ system settings යාවත්කාලීන කිරීම.',
    },
    whyUseful: {
      en: 'Guarantees least-privilege governance and a permanent tamper-proof trail for every sensitive admin action.',
      si: 'සෑම වැදගත් පරිපාලන ක්‍රියාවකටම ආරක්ෂිත වාර්තාවක් සහ වගකීමක් සහතික කරයි.',
    },
    whereToFind: {
      en: 'Admin Dashboard (Super Admin only) → Role Management, Announcements, Audit Logs, Admin Settings.',
      si: 'Admin Dashboard (Super Admin පමණි) → Role Management, Announcements, Audit Logs, Admin Settings.',
    },
    steps: {
      en: [
        'Open Role Management to promote a verified user to Admin or revoke privileges.',
        'Open Announcements to broadcast maintenance or new course notices to all Dashboards.',
        'Open Audit Logs to review who performed privileged actions and when.',
        'Open Admin Settings to configure runtime settings like new user registration availability.',
      ],
      si: [
        'පරිශීලකයෙකු Admin කිරීමට හෝ ඉවත් කිරීමට Role Management විවෘත කරන්න.',
        'සියලුම Dashboards වෙත දැනුම්දීම් යැවීමට Announcements භාවිතා කරන්න.',
        'පරිපාලන ක්‍රියා ඉතිහාසය බැලීමට Audit Logs විවෘත කරන්න.',
        'ලියාපදිංචිය වැනි සැකසුම් වෙනස් කිරීමට Admin Settings භාවිතා කරන්න.',
      ],
    },
    example: {
      en: 'Temporarily turn off new registrations in Admin Settings during scheduled maintenance, then review the entry in Audit Logs.',
      si: 'නඩත්තු කාලයකදී Admin Settings හි නව ලියාපදිංචිය නවතා Audit Logs හි සටහන පරීක්ෂා කරන්න.',
    },
    tips: {
      en: [
        'Audit logs are strictly read-only from the browser—only the server Admin SDK can write them.',
      ],
      si: [
        'Audit logs වෙත ලිවිය හැක්කේ සේවාදායකයේ Admin SDK එකට පමණි.',
      ],
    },
  },

  // ─── 1.8 ACCOUNT, EMAIL OTP, PROFILE & HELP (32–34) ───────────────────────────
  {
    id: 'acct-otp-auth',
    module: 'account',
    number: 32,
    diagram: 'otp-flow',
    title: {
      en: 'Registration, Email OTP Verification, Login & Password Reset',
      si: 'ලියාපදිංචිය, Email OTP තහවුරු කිරීම, Login සහ මුරපද නැවත සැකසීම',
    },
    whatItDoes: {
      en: 'Provides secure Firebase Authentication paired with server-verified 6-digit Email OTP delivery (via Google Apps Script). New accounts are NOT created until the emailed 6-digit OTP is verified. Password resets use an enumeration-safe OTP flow with short-lived reset grants. OTPs expire in 5 minutes, allow max 5 wrong tries, enforce a 60-second resend cooldown, and are never stored in plaintext.',
      si: 'Google Apps Script හරහා යවන ඉලක්කම් 6ක Email OTP තහවුරු කිරීමක් සමඟ ආරක්ෂිත Firebase Authentication සපයයි. OTP තහවුරු කරන තෙක් නව ගිණුම සාදනු නොලැබේ. මුරපද නැවත සැකසීමටද ආරක්ෂිත OTP ක්‍රමය භාවිතා වේ (මිනිත්තු 5 කල් ඉකුත් වීම, උපරිම වැරදි උත්සාහ 5, තත්පර 60 resend cooldown).',
    },
    whyUseful: {
      en: 'Prevents spam/unverified accounts, protects user passwords (never stored in Firestore), and keeps login reliable across devices.',
      si: 'ව්‍යාජ ගිණුම් වළක්වමින් මුරපද Firestore හි ගබඩා නොකර ආරක්ෂිත ගිණුම් අත්දැකීමක් ලබා දෙයි.',
    },
    whereToFind: {
      en: 'Top Navbar → "Sign In" button (AuthModal: Login, Register, Reset Password).',
      si: 'ඉහළ Navbar → "Sign In" බොත්තම (AuthModal: Login, Register, Reset Password).',
    },
    steps: {
      en: [
        'For Registration: Click Sign In → Register → Enter Name, Email, Password, Confirm Password → Send Verification Code.',
        'Check your email inbox (and Spam/Promotions folder) for the 6-digit code and enter it in the OTP boxes.',
        'For Login: Enter your email and password and click Sign In.',
        'For Password Reset: Click Forgot Password → Enter Email → Verify the 6-digit OTP → Enter a strong new password.',
      ],
      si: [
        'ලියාපදිංචිය සඳහා: Sign In → Register → නම, ඊමේල්, මුරපදය ඇතුළත් කර Send Verification Code ක්ලික් කරන්න.',
        'ඔබගේ ඊමේල් inbox (හෝ Spam folder) පරීක්ෂා කර ඉලක්කම් 6ක OTP කේතය ඇතුළත් කරන්න.',
        'Login සඳහා: ඊමේල් සහ මුරපදය දී Sign In ක්ලික් කරන්න.',
        'මුරපද නැවත සැකසීමට: Forgot Password → ඊමේල් → 6-digit OTP තහවුරු කර නව මුරපදයක් ලබා දෙන්න.',
      ],
    },
    example: {
      en: 'If an OTP expires after 5 minutes, wait for the cooldown timer to hit 0 and click "Resend Code" to receive a fresh code.',
      si: 'මිනිත්තු 5කට පසු OTP කල් ඉකුත් වුවහොත්, cooldown timer එක 0 වූ පසු "Resend Code" ක්ලික් කර නව කේතයක් ලබාගන්න.',
    },
    tips: {
      en: [
        'OTP codes are held strictly in memory—never saved in browser localStorage.',
      ],
      si: [
        'OTP කේත browser localStorage හි කිසිදා සුරකිනු නොලැබේ.',
      ],
    },
  },
  {
    id: 'acct-profile-settings',
    module: 'account',
    number: 33,
    title: {
      en: 'Profile Modal, Language Persistence, Theme & Logout',
      si: 'Profile Modal, භාෂාව, තේමාව සහ Sign Out',
    },
    whatItDoes: {
      en: 'Lets signed-in users inspect their display name, email, role badge, synced project counts, and learning progress inside ProfileModal, while language (EN | සිං) and theme (Dark | Light) persist cleanly across reloads.',
      si: 'පිවිස සිටින පරිශීලකයින්ට ProfileModal හරහා තම නම, ඊමේල්, භූමිකාව, ව්‍යාපෘති ගණන සහ ඉගෙනුම් ප්‍රගතිය බැලිය හැක. භාෂාව සහ තේමාව refresh කළත් සුරැකී පවතී.',
    },
    whyUseful: {
      en: 'Personalizes the entire workspace for comfortable extended study sessions in your preferred language and brightness.',
      si: 'ඔබ කැමති භාෂාවෙන් සහ තේමාවෙන් පහසුවෙන් ඉගෙන ගැනීමට වැඩබිම සකසා ගත හැක.',
    },
    whereToFind: {
      en: 'Top-right Navbar controls: EN | සිං toggle, Sun/Moon theme icon, Profile button, and Sign Out button.',
      si: 'Navbar ඉහළ දකුණු පස: EN | සිං, ඉර/සඳ තේමා බොත්තම, Profile සහ Sign Out බොත්තම්.',
    },
    steps: {
      en: [
        'Toggle EN or සිං anytime—the entire UI and User Guide switch instantly.',
        'Toggle Sun/Moon to switch between Dark and Light modes.',
        'Click your Profile button to inspect account details and progress.',
        'Click Sign Out when finished on a shared computer.',
      ],
      si: [
        'ඕනෑම වේලාවක EN හෝ සිං තෝරා මුළු යෙදුමම මාරු කරන්න.',
        'Dark සහ Light modes අතර මාරු වීමට ඉර/සඳ බොත්තම ඔබන්න.',
        'ගිණුම් තොරතුරු බැලීමට Profile බොත්තම ක්ලික් කරන්න.',
        'පොදු පරිගණකයක් නම් අවසානයේ Sign Out ක්ලික් කරන්න.',
      ],
    },
    example: {
      en: 'Switch to Light Theme before taking topology screenshots for printed university reports.',
      si: 'මුද්‍රිත විශ්වවිද්‍යාල වාර්තා සඳහා screenshots ගැනීමට පෙර Light Theme වෙත මාරු වන්න.',
    },
    tips: {
      en: [
        'Your language preference also saves to your cloud profile when signed in.',
      ],
      si: [
        'පිවිස සිටින විට ඔබේ භාෂා තේරීම cloud profile එකේද සුරැකේ.',
      ],
    },
  },
  {
    id: 'acct-errors-help',
    module: 'account',
    number: 34,
    title: {
      en: 'Common Error Messages, Offline Handling & Support',
      si: 'පොදු දෝෂ පණිවිඩ, Offline හැසිරවීම සහ සහාය',
    },
    whatItDoes: {
      en: 'Explains the clear diagnostic messages displayed by PrasaTek NetLab when offline, encountering Firestore permission errors, hitting OTP rate limits, or opening an unconfigured server endpoint.',
      si: 'අන්තර්ජාලය විසන්ධි වූ විට, Firestore අවසර දෝෂ, OTP සීමාවන් හෝ server වින්‍යාස ගැටළු වලදී දිස්වන පණිවිඩ පැහැදිලි කරයි.',
    },
    whyUseful: {
      en: 'Helps learners and administrators quickly resolve issues without losing unsaved work.',
      si: 'සුරැකි නැති වැඩ නැති නොකර ගැටළු ඉක්මනින් විසඳාගැනීමට උපකාරී වේ.',
    },
    whereToFind: {
      en: 'Inline banners on Dashboard, AuthModal, Workspace Save Badge, and Office Builder feedback strip.',
      si: 'Dashboard, AuthModal, Workspace Save Badge සහ Office Builder දැනුම්දීම් තීරුව.',
    },
    steps: {
      en: [
        '"Offline" banner: Keep designing—your work autosaves locally. Click Retry Cloud Sync once back online.',
        '"Permission denied": Verify you are signed into the owner account and latest firestore.rules are deployed.',
        '"Cooldown active / Rate limited" (OTP): Wait for the countdown timer before clicking Resend.',
        '"Service unavailable (503)" on OTP/Admin routes: Server environment variables (e.g., FIREBASE_SERVICE_ACCOUNT_JSON) are missing on the host.',
      ],
      si: [
        '"Offline" දැනුම්දීම: ඔබේ වැඩ local ලෙස autosave වේ. අන්තර්ජාලය ලැබුණු පසු Retry Cloud Sync ක්ලික් කරන්න.',
        '"Permission denied": නිවැරදි ගිණුමෙන් පිවිස සිටින බව සහ firestore.rules යාවත්කාලීන බව තහවුරු කරන්න.',
        '"Cooldown active / Rate limited" (OTP): Resend කිරීමට පෙර timer එක අවසන් වන තෙක් රැඳී සිටින්න.',
        '"Service unavailable (503)": Server host හි අවශ්‍ය env variables (උදා: FIREBASE_SERVICE_ACCOUNT_JSON) සකසා නොමැත.',
      ],
    },
    example: {
      en: 'If a project save fails while Wi-Fi drops, export a quick JSON backup or reconnect Wi-Fi and press Retry Save.',
      si: 'Wi-Fi විසන්ධි වී Save අසාර්ථක වුවහොත් JSON backup එකක් ගන්න නැතිනම් නැවත සම්බන්ධ වී Retry Save ඔබන්න.',
    },
    tips: {
      en: [
        'For licensing, support, or official contact, visit https://netlab.prasatek.lk or GitHub https://github.com/PRASA8591/Netlab.',
      ],
      si: [
        'සහාය සහ වැඩි විස්තර සඳහා https://netlab.prasatek.lk හෝ GitHub https://github.com/PRASA8591/Netlab වෙත පිවිසෙන්න.',
      ],
    },
  },
];
