import type { AppView } from '../types/itWorld';

export interface BilingualText {
  en: string;
  si: string;
}

export type AppGuideModuleId =
  | 'dashboard'
  | 'network-sim'
  | 'cctv-lab'
  | 'it-world'
  | 'academy'
  | 'tools'
  | 'admin'
  | 'account'
  | 'office-builder';

export interface AppGuideModuleMeta {
  id: AppGuideModuleId;
  label: BilingualText;
  description: BilingualText;
  routeLabel: string;
  targetView?: AppView;
  adminOnly?: boolean;
}

export interface AppGuideSection {
  id: string;
  module: Exclude<AppGuideModuleId, 'office-builder'>;
  number: number;
  adminOnly?: boolean;
  diagram?: 'app-overview' | 'net-lab' | 'cctv-flow' | 'otp-flow' | 'hierarchy' | 'fov' | 'cabling' | 'architectures';
  title: BilingualText;
  whatItDoes: BilingualText;
  whyUseful: BilingualText;
  whereToFind: BilingualText;
  steps: { en: string[]; si: string[] };
  controls?: { en: string[]; si: string[] };
  example: BilingualText;
  expectedResult?: BilingualText;
  tips: { en: string[]; si: string[] };
  commonMistakes?: BilingualText;
}

export const APP_GUIDE_MODULES: AppGuideModuleMeta[] = [
  {
    id: 'dashboard',
    label: { en: 'Dashboard', si: 'මුල් පුවරුව (Dashboard)' },
    description: {
      en: 'Projects, templates, announcements, cloud sync & quick actions',
      si: 'ව්‍යාපෘති, ආකෘති, නිවේදන, cloud sync සහ ඉක්මන් ක්‍රියා',
    },
    routeLabel: '/',
    targetView: 'dashboard',
  },
  {
    id: 'network-sim',
    label: { en: 'Network Simulator', si: 'Network Simulator' },
    description: {
      en: '22 network devices, IP/VLAN/CLI, routing, services & 212 guided tasks',
      si: 'ජාල උපකරණ 22, IP/VLAN/CLI, routing, සේවා සහ guided tasks 212',
    },
    routeLabel: '/simulator',
    targetView: 'workspace',
  },
  {
    id: 'cctv-lab',
    label: { en: 'CCTV Lab', si: 'CCTV Lab' },
    description: {
      en: '15 CCTV devices, Analog/IP/PoE/Hybrid, preview wall & 228 guided tasks',
      si: 'CCTV උපකරණ 15, Analog/IP/PoE/Hybrid, preview wall සහ guided tasks 228',
    },
    routeLabel: '/cctv',
    targetView: 'cctv',
  },
  {
    id: 'it-world',
    label: { en: 'IT World', si: 'IT World' },
    description: {
      en: 'Integrated Office Builder, Virtual PC, Traffic, AI Engineer, Challenges & Career',
      si: 'ඒකාබද්ධ Office Builder, Virtual PC, Traffic, AI Engineer, අභියෝග සහ වෘත්තීය මාදිලිය',
    },
    routeLabel: '/office',
    targetView: 'office',
  },
  {
    id: 'academy',
    label: { en: 'Academy', si: 'Academy' },
    description: {
      en: '15 bilingual courses, 139 lessons, diagrams, labs, quizzes & certificates',
      si: 'ද්විභාෂා පාඨමාලා 15, පාඩම් 139, රූපසටහන්, ප්‍රායෝගික labs, ප්‍රශ්නාවලි සහ සහතික',
    },
    routeLabel: '/academy',
    targetView: 'academy',
  },
  {
    id: 'tools',
    label: { en: 'Tools Center', si: 'Tools Center' },
    description: {
      en: 'Subnet, VLSM, IPv6, MAC/OUI, CCTV storage, PoE, Rack & IPAM calculators',
      si: 'Subnet, VLSM, IPv6, MAC/OUI, CCTV storage, PoE, Rack සහ IPAM ගණක යන්ත්‍ර',
    },
    routeLabel: '/tools',
    targetView: 'tools',
  },
  {
    id: 'admin',
    label: { en: 'Admin Dashboard', si: 'Admin Dashboard' },
    description: {
      en: 'Authorized Admin & Super Admin management console (RBAC protected)',
      si: 'බලයලත් Admin සහ Super Admin පාලන පුවරුව (RBAC ආරක්ෂිත)',
    },
    routeLabel: '/admin',
    adminOnly: true,
  },
  {
    id: 'account',
    label: { en: 'Account & Help', si: 'ගිණුම සහ සහාය' },
    description: {
      en: 'Login, Email OTP registration, password reset, profile, errors & language',
      si: 'පිවිසීම, Email OTP ලියාපදිංචිය, මුරපද නැවත සැකසීම, profile සහ දෝෂ පණිවිඩ',
    },
    routeLabel: 'Global',
  },
  {
    id: 'office-builder',
    label: { en: 'Office Builder (40-Part)', si: 'Office Builder (කොටස් 40)' },
    description: {
      en: 'Deep-dive 40-section bilingual manual for multi-floor building design',
      si: 'බහු-මහල් ගොඩනැගිලි නිර්මාණය සඳහා කොටස් 40ක සවිස්තරාත්මක අත්පොත',
    },
    routeLabel: '/office',
    targetView: 'office',
  },
];

export const APP_GUIDE_PART_1: AppGuideSection[] = [
  // ─── 1.1 DASHBOARD (1–4) ───────────────────────────────────────────────────────
  {
    id: 'dash-overview',
    module: 'dashboard',
    number: 1,
    diagram: 'app-overview',
    title: {
      en: 'Dashboard Introduction & Top Navigation Bar',
      si: 'මුල් පුවරුව (Dashboard) හැඳින්වීම සහ ඉහළ Navigation Bar එක',
    },
    whatItDoes: {
      en: 'The Dashboard is the home screen of PrasaTek NetLab (/). Together with the fixed top Navbar, it lets you switch between every module: Dashboard, Academy, Network Simulator (when a network project is open), CCTV Lab, IT World dropdown, Tools, How to Use, Language (EN | සිං), Theme (Dark/Light), and your Account.',
      si: 'Dashboard එක PrasaTek NetLab හි මුල් තිරය (/) වේ. ඉහළින් ඇති ස්ථාවර Navbar එක හරහා Dashboard, Academy, Network Simulator (ව්‍යාපෘතියක් විවෘත නම්), CCTV Lab, IT World ලැයිස්තුව, Tools, How to Use, භාෂාව (EN | සිං), තේමාව (Dark/Light) සහ ඔබගේ ගිණුම අතර පහසුවෙන් මාරු විය හැක.',
    },
    whyUseful: {
      en: 'Every major simulator, learning course, and saved project starts from one clean hub—whether you are using Guest Mode locally or signed in with Cloud sync.',
      si: 'Guest Mode එකේදී හෝ Cloud sync සමඟ පිවිස සිටින විට, සියලුම simulators, පාඨමාලා සහ සුරැකි ව්‍යාපෘති එකම තැනකින් පාලනය කළ හැක.',
    },
    whereToFind: {
      en: 'Click the PrasaTek NetLab logo or "Dashboard" in the top navigation bar (URL: /).',
      si: 'ඉහළ navigation bar එකේ PrasaTek NetLab ලාංඡනය හෝ "Dashboard" බොත්තම ක්ලික් කරන්න (URL: /).',
    },
    steps: {
      en: [
        'Open the app to land on the Dashboard hero section showing your branding, Import JSON, New CCTV Lab, and New Network Lab buttons.',
        'Use the top Navbar to jump to Academy, CCTV Lab, IT World (dropdown with 9 modules), Tools, or How to Use.',
        'Use the EN | සිං toggle to change language across the interface without losing your current work.',
        'Use the Sun/Moon icon to switch between Dark and Light engineering themes.',
      ],
      si: [
        'යෙදුම විවෘත කළ විට Import JSON, New CCTV Lab සහ New Network Lab බොත්තම් සහිත Dashboard මුල් කොටස දිස්වේ.',
        'Academy, CCTV Lab, IT World (මොඩියුල 9ක ලැයිස්තුව), Tools හෝ How to Use වෙත යාමට ඉහළ Navbar එක භාවිතා කරන්න.',
        'වත්මන් වැඩ නැති නොකර භාෂාව මාරු කිරීමට EN | සිං බොත්තම ඔබන්න.',
        'Dark සහ Light තේමා අතර මාරු වීමට ඉර/සඳ අයිකනය ක්ලික් කරන්න.',
      ],
    },
    controls: {
      en: [
        'EN | සිං Language Toggle — Instant bilingual switching.',
        'Dark / Light Theme Button — WCAG-readable engineering color palettes.',
        'IT World Dropdown — Opens Virtual IT Office, Virtual Windows PC, Traffic Monitor, AI Network Engineer, CCTV Control Room, Challenges, Career Mode, IT Tools Center, and Leaderboard & Badges.',
        'Sign In / Profile / Sign Out — Opens authentication modal or your profile summary.',
        'Admin / Super Admin (Authorized Only) — Visible strictly when signed in with server-verified Admin custom claims.',
      ],
      si: [
        'EN | සිං භාෂා බොත්තම — ක්ෂණික ද්විභාෂා මාරුවීම.',
        'Dark / Light තේමා බොත්තම — ඇසට පහසු Dark සහ Light වර්ණ තේමා.',
        'IT World Dropdown — Virtual IT Office, Virtual Windows PC, Traffic Monitor, AI Network Engineer, CCTV Control Room, Challenges, Career Mode, IT Tools Center සහ Leaderboard & Badges විවෘත කරයි.',
        'Sign In / Profile / Sign Out — පිවිසීමේ කවුළුව හෝ ඔබගේ ගිණුම් තොරතුරු විවෘත කරයි.',
        'Admin / Super Admin (බලයලත් පරිපාලකයින්ට පමණි) — සේවාදායකයෙන් තහවුරු කළ Admin claims ඇති විට පමණක් පෙන්වයි.',
      ],
    },
    example: {
      en: 'A beginner opens the Dashboard, clicks "How to Use" to read this guide, switches to සිංහල, then clicks "Academy" to start Level 1 Networking Foundations.',
      si: 'ආධුනිකයෙක් Dashboard එක විවෘත කර "How to Use" ක්ලික් කර මාර්ගෝපදේශය කියවා, සිංහල භාෂාවට මාරු වී, "Academy" මගින් Level 1 ආරම්භ කරයි.',
    },
    tips: {
      en: [
        'Guest Mode works immediately without creating an account—projects are stored in browser localStorage.',
        'On small mobile screens, scroll the top Navbar horizontally to reach all links.',
      ],
      si: [
        'ගිණුමක් නොමැතිව Guest Mode හරහා කෙලින්ම වැඩ ආරම්භ කළ හැක—ව්‍යාපෘති ඔබේ browser එකේ localStorage හි සුරැකේ.',
        'කුඩා දුරකථන තිරවල සියලුම බොත්තම් බැලීමට ඉහළ Navbar එක දකුණට/වමට scroll කරන්න.',
      ],
    },
  },
  {
    id: 'dash-projects',
    module: 'dashboard',
    number: 2,
    title: {
      en: 'Creating, Filtering, Sorting & Managing Saved Projects',
      si: 'ව්‍යාපෘති සෑදීම, පෙරීම (Filter), වර්ග කිරීම (Sort) සහ කළමනාකරණය',
    },
    whatItDoes: {
      en: 'The Dashboard separates Network Simulator projects and CCTV Lab projects clearly. It lets you create projects from starter templates or blank canvases, search, filter by All / Network / CCTV, sort by Newest / Name / Devices, rename, duplicate, inspect revision history, share, export JSON, import JSON, or delete.',
      si: 'Dashboard එක Network Simulator සහ CCTV Lab ව්‍යාපෘති වෙන වෙනම පැහැදිලිව වෙන් කර පෙන්වයි. ආකෘති (templates) හෝ හිස් canvas එකකින් නව ව්‍යාපෘති සෑදීම, සෙවීම, All / Network / CCTV ලෙස filter කිරීම, Newest / Name / Devices අනුව sort කිරීම, නම වෙනස් කිරීම, පිටපත් කිරීම, history බැලීම, බෙදාගැනීම, JSON export/import සහ මැකීම කළ හැක.',
    },
    whyUseful: {
      en: 'Keeping Network and CCTV labs organized prevents confusion when working on multiple student assignments or client-style practice designs.',
      si: 'බහු පැවරුම් හෝ පුහුණු සැලසුම් සමඟ වැඩ කරන විට Network සහ CCTV ව්‍යාපෘති පිළිවෙලට තබාගැනීමට මෙය උපකාරී වේ.',
    },
    whereToFind: {
      en: 'Dashboard → Project List & Hero action buttons (New Network Lab, New CCTV Lab, Import JSON).',
      si: 'Dashboard → ව්‍යාපෘති ලැයිස්තුව සහ ඉහළ ක්‍රියා බොත්තම් (New Network Lab, New CCTV Lab, Import JSON).',
    },
    steps: {
      en: [
        'Click "New Network Lab" or "New CCTV Lab".',
        'Enter a project name and optional description, then pick a starter template (or Blank).',
        'Use the Search box, type pills (All / Network / CCTV), and Sort menu to find saved labs quickly.',
        'On any project card, use the action buttons to Open, Rename, Duplicate, View History, Share (cloud projects), Export JSON, or Delete.',
      ],
      si: [
        '"New Network Lab" හෝ "New CCTV Lab" ක්ලික් කරන්න.',
        'ව්‍යාපෘතියට නමක් සහ අවශ්‍ය නම් විස්තරයක් ලබා දී starter template එකක් (හෝ Blank) තෝරන්න.',
        'සුරැකි ව්‍යාපෘති ඉක්මනින් සොයාගැනීමට Search කොටුව, All / Network / CCTV filter බොත්තම් සහ Sort මෙනුව භාවිතා කරන්න.',
        'ඕනෑම ව්‍යාපෘති කාඩ්පතක Open, Rename, Duplicate, History, Share (cloud ව්‍යාපෘති), Export JSON හෝ Delete ක්‍රියා භාවිතා කරන්න.',
      ],
    },
    example: {
      en: 'Export a working VLAN lab as a .json file, send it to a classmate, and they click "Import JSON" on their Dashboard to inspect and test it.',
      si: 'වැඩ කරන VLAN lab එකක් .json ගොනුවක් ලෙස export කර මිතුරෙකුට යවා, ඔහුට "Import JSON" මගින් එය Dashboard එකෙන් විවෘත කර පරීක්ෂා කළ හැක.',
    },
    tips: {
      en: [
        'Use "Duplicate" before experimenting with ACLs or subnet changes so you always have a clean backup.',
        'Each project card displays real device count, link count, storage mode (Cloud / Shared / Guest), and last-updated timestamp.',
      ],
      si: [
        'ACL හෝ subnet වෙනස්කම් පරීක්ෂා කිරීමට පෙර "Duplicate" කර ආරක්ෂිත පිටපතක් තබාගන්න.',
        'සෑම ව්‍යාපෘති කාඩ්පතකම උපකරණ ගණන, සම්බන්ධතා ගණන, ගබඩා වර්ගය (Cloud / Shared / Guest) සහ අවසන් යාවත්කාලීන වේලාව දිස්වේ.',
      ],
    },
    commonMistakes: {
      en: 'Forgetting to sign in before switching devices: Guest projects stay only in that browser until you sign in and click "Transfer All to Cloud".',
      si: 'වෙනත් උපාංගයකට යාමට පෙර Sign In වීම අමතක කිරීම: Guest ව්‍යාපෘති ඔබ පිවිස "Transfer All to Cloud" ක්ලික් කරන තෙක් එම browser එකේ පමණක් තිබේ.',
    },
  },
  {
    id: 'dash-announcements-sync',
    module: 'dashboard',
    number: 3,
    title: {
      en: 'Announcements, Cloud Sync Status & Guest-to-Cloud Transfer',
      si: 'නිවේදන (Announcements), Cloud Sync තත්ත්වය සහ Guest → Cloud මාරු කිරීම',
    },
    whatItDoes: {
      en: 'Displays published platform announcements from Super Admins, offline/online warnings when internet disconnects, Retry Cloud Sync controls when Firestore fails to load, and a one-click migration tool to upload local Guest projects into your signed-in Firebase account.',
      si: 'Super Admin වරුන් ප්‍රකාශයට පත් කළ නිවේදන, අන්තර්ජාලය විසන්ධි වූ විට offline අනතුරු ඇඟවීම්, Firestore දෝෂයකදී Retry Cloud Sync බොත්තම, සහ Guest ව්‍යාපෘති ඔබගේ Firebase ගිණුමට උඩුගත කිරීමේ පහසුකම ලබා දෙයි.',
    },
    whyUseful: {
      en: 'You never lose practice labs created before creating an account, and you always know whether your data is saved locally or synced to the cloud.',
      si: 'ගිණුමක් සෑදීමට පෙර කළ පුහුණු labs කිසිදා නැති නොවන අතර, ඔබේ දත්ත local ද cloud ද යන්න සැමවිටම පැහැදිලිව දැනගත හැක.',
    },
    whereToFind: {
      en: 'Dashboard → Top banners (when offline, announcements published, or guest projects exist after login).',
      si: 'Dashboard → ඉහළ දැනුම්දීම් තීරු (offline විට, නිවේදන ඇති විට හෝ පිවිසි පසු guest ව්‍යාපෘති ඇති විට).',
    },
    steps: {
      en: [
        'Start creating labs as a guest if you want to explore right away.',
        'When ready to sync across devices, click "Sign In" and register or log in.',
        'On the Dashboard migration banner, click "Transfer All to Cloud" to upload guest projects safely.',
        'If any item fails due to connectivity, click the Retry button to re-upload only failed items.',
      ],
      si: [
        'වහාම අත්හදා බැලීමට Guest ලෙස labs සාදන්න.',
        'වෙනත් උපාංගවලත් භාවිතා කිරීමට "Sign In" ක්ලික් කර ලියාපදිංචි වී පිවිසෙන්න.',
        'Dashboard හි දිස්වන migration banner එකෙන් "Transfer All to Cloud" ක්ලික් කර guest ව්‍යාපෘති ආරක්ෂිතව උඩුගත කරන්න.',
        'ජාල දෝෂයක් නිසා යමක් අසාර්ථක වුවහොත් Retry බොත්තම මගින් එය නැවත උත්සාහ කරන්න.',
      ],
    },
    example: {
      en: 'A student builds 2 switch labs at a university PC in Guest Mode, logs in, transfers both to cloud, and reopens them at home.',
      si: 'ශිෂ්‍යයෙක් Guest Mode හිදී switch labs 2ක් සාදා, පිවිසී ඒවා cloud වෙත මාරු කර, නිවසේ සිට නැවත විවෘත කරයි.',
    },
    tips: {
      en: [
        'Migration uses deterministic IDs so re-running never creates accidental duplicate cloud copies.',
      ],
      si: [
        'Migration ක්‍රියාවලිය deterministic IDs භාවිතා කරන නිසා නැවත ධාවනය කළත් අනවශ්‍ය duplicate ව්‍යාපෘති නොසෑදේ.',
      ],
    },
  },
  {
    id: 'dash-quick-access',
    module: 'dashboard',
    number: 4,
    title: {
      en: 'Quick Module Navigation & Profile Summary',
      si: 'ඉක්මන් මොඩියුල සංචාලනය සහ Profile සාරාංශය',
    },
    whatItDoes: {
      en: 'Provides quick navigation from the Dashboard to the Academy, Simulator, CCTV Lab, and Shared-With-Me projects. Signed-in users can also click their name in the Navbar to open the Profile Modal showing account details, email verification status, role badge, and learning progress.',
      si: 'Dashboard එකෙන් Academy, Simulator, CCTV Lab සහ Shared-With-Me ව්‍යාපෘති වෙත ඉක්මනින් යාමට ඉඩ සලසයි. පිවිස සිටින පරිශීලකයින්ට Navbar එකේ තම නම ක්ලික් කර ගිණුම් තොරතුරු, භූමිකාව (role) සහ ඉගෙනුම් ප්‍රගතිය දැක්වෙන Profile Modal එක විවෘත කළ හැක.',
    },
    whyUseful: {
      en: 'Gives students and instructors instant visibility into their account status and active workspace without hunting through settings pages.',
      si: 'Settings පිටු හරහා නොයා තම ගිණුම් තත්ත්වය සහ ක්‍රියාකාරී වැඩබිම වහාම බලාගැනීමට පහසු වේ.',
    },
    whereToFind: {
      en: 'Dashboard hero/action strip & top-right User button in Navbar.',
      si: 'Dashboard මුල් තීරුව සහ Navbar එකේ ඉහළ දකුණු පස ඇති පරිශීලක බොත්තම.',
    },
    steps: {
      en: [
        'Click "Academy" on the Dashboard or Navbar to continue your networking/CCTV lessons.',
        'If signed in, click your name/email button in the Navbar to inspect your Profile, preferred language, XP/progress, and sign out option.',
        'Switch between open projects at any time using the Dashboard link.',
      ],
      si: [
        'ඔබගේ networking/CCTV පාඩම් දිගටම හැදෑරීමට Dashboard හෝ Navbar හි "Academy" ක්ලික් කරන්න.',
        'පිවිස සිටින විට Navbar හි ඔබේ නම/ඊමේල් බොත්තම ක්ලික් කර Profile, භාෂාව, XP/ප්‍රගතිය සහ Sign Out බලන්න.',
        'ඕනෑම වේලාවක Dashboard ලින්ක් එකෙන් වෙනත් ව්‍යාපෘතියකට මාරු විය හැක.',
      ],
    },
    example: {
      en: 'Open Profile Modal after completing Level 1 lessons to confirm your role badge is Student and review your synced account email.',
      si: 'Level 1 පාඩම් අවසන් කළ පසු Profile Modal විවෘත කර ඔබගේ ගිණුම් භූමිකාව සහ synced ඊමේල් ලිපිනය තහවුරු කරගන්න.',
    },
    tips: {
      en: [
        'Click "Sign Out" on shared lab computers so the next student cannot access your cloud projects.',
      ],
      si: [
        'පොදු පරිගණක භාවිතා කරන විට අවසානයේ "Sign Out" ක්ලික් කරන්න.',
      ],
    },
  },

  // ─── 1.2 NETWORK SIMULATOR (5–9) ───────────────────────────────────────────────
  {
    id: 'net-canvas-devices',
    module: 'network-sim',
    number: 5,
    diagram: 'net-lab',
    title: {
      en: 'Adding, Moving & Organizing Network Devices on the Canvas',
      si: 'Network Simulator Canvas එකට උපකරණ එක් කිරීම, ගෙනයාම සහ සංවිධානය කිරීම',
    },
    whatItDoes: {
      en: 'The left Device Library provides 22 real configurable devices across End Devices (PC, Laptop, Server, Printer, Network Printer, IP Phone, Tablet, Smartphone), Network Devices (Hub, L2 Switch, L3 Switch, Router, Wireless Router, Access Point, Firewall, Modem, Bridge, Repeater), and Infrastructure (WAN Cloud, Internet Cloud, Generic Network, Custom Device).',
      si: 'වම් පස Device Library එකේ උපකරණ 22ක් ඇත: End Devices (PC, Laptop, Server, Printer, Network Printer, IP Phone, Tablet, Smartphone), Network Devices (Hub, L2 Switch, L3 Switch, Router, Wireless Router, Access Point, Firewall, Modem, Bridge, Repeater) සහ Infrastructure (WAN Cloud, Internet Cloud, Generic Network, Custom Device).',
    },
    whyUseful: {
      en: 'Lets you practice building anything from a 2-PC home switch LAN to multi-subnet enterprise campuses right in your browser.',
      si: 'PC 2ක සරල LAN එකක සිට බහු-subnet ආයතනික ජාලයක් දක්වා ඕනෑම දෙයක් browser එක තුළම පුහුණු විය හැක.',
    },
    whereToFind: {
      en: 'Open any Network project from Dashboard → /simulator → Left Device Library Sidebar.',
      si: 'Dashboard එකෙන් Network ව්‍යාපෘතියක් විවෘත කරන්න → /simulator → වම් පස Device Library Sidebar.',
    },
    steps: {
      en: [
        'Choose a category in the left sidebar (End Devices, Network Devices, or Infrastructure).',
        'Click or drag a device onto the center canvas.',
        'Drag devices to arrange them cleanly; use mouse wheel / zoom buttons / Fit to Screen to navigate.',
        'Use right-click context menu or toolbar buttons to Rename, Duplicate, Copy/Paste, Group, Undo/Redo, or Delete.',
      ],
      si: [
        'වම් පස sidebar එකෙන් කාණ්ඩයක් (End Devices, Network Devices හෝ Infrastructure) තෝරන්න.',
        'උපකරණයක් ක්ලික් කර හෝ ඇදගෙන (drag) මැද canvas එකට දමන්න.',
        'පිළිවෙලට තැබීමට උපකරණ drag කරන්න; zoom බොත්තම් හෝ Fit to Screen භාවිතා කරන්න.',
        'Rename, Duplicate, Copy/Paste, Group, Undo/Redo හෝ Delete කිරීමට right-click මෙනුව හෝ toolbar භාවිතා කරන්න.',
      ],
    },
    example: {
      en: 'Place 2 PCs, 1 L2 Switch (PT-SW-2960), and 1 Router (PT-RTR-2911) to build your first routed office LAN.',
      si: 'ඔබගේ පළමු office LAN එක සෑදීමට PC 2ක්, L2 Switch (PT-SW-2960) 1ක් සහ Router (PT-RTR-2911) 1ක් තබන්න.',
    },
    tips: {
      en: [
        'Turn on Grid Snap for clean architectural diagrams ready for PNG/SVG export.',
        'You can also load 14 pre-wired topologies from the Templates button in the toolbar.',
      ],
      si: [
        'පිළිවෙලැති PNG/SVG රූපසටහන් සඳහා Grid Snap සක්‍රිය කරන්න.',
        'Toolbar එකේ Templates බොත්තමෙන් පෙර-සකස් කළ ආකෘති 14ක් වහාම load කළ හැක.',
      ],
    },
  },
  {
    id: 'net-cables-ports',
    module: 'network-sim',
    number: 6,
    diagram: 'cabling',
    title: {
      en: 'Connecting Devices, Cable Types & Dynamic Switch Ports',
      si: 'උපකරණ සම්බන්ධ කිරීම, කේබල් වර්ග සහ Dynamic Switch Ports',
    },
    whatItDoes: {
      en: 'Supports 6 cable types: Copper Straight-Through, Copper Crossover, Fiber Optic, Serial DCE/DTE, Console (RS-232), and 802.11 Wireless Link. L2/L3 switches support dynamic port counts (8, 12, 16, 24, 32, 48, or custom 4–48 ports) with an interactive faceplate, VLAN assignment, speed/duplex, port security, and PoE controls.',
      si: 'කේබල් වර්ග 6ක් සඳහා සහය දක්වයි: Copper Straight-Through, Copper Crossover, Fiber Optic, Serial DCE/DTE, Console (RS-232) සහ 802.11 Wireless Link. L2/L3 switches වලට dynamic port ගණන් (8, 12, 16, 24, 32, 48 හෝ custom 4–48) සහිත interactive faceplate, VLAN, speed/duplex, port security සහ PoE පාලන ඇත.',
    },
    whyUseful: {
      en: 'Prevents invalid physical cabling (like fiber into an RJ-45-only PC) and includes a bilingual Cable Assistant explaining WHY a cable is recommended.',
      si: 'වැරදි කේබල් සම්බන්ධතා වළක්වන අතර, නිවැරදි කේබල් තෝරාගත යුත්තේ ඇයිදැයි Cable Assistant මගින් ද්විභාෂාවෙන් පැහැදිලි කරයි.',
    },
    whereToFind: {
      en: 'Network Simulator → Cable tool in sidebar/toolbar → Click Source Device & Port → Click Target Device & Port.',
      si: 'Network Simulator → Cable මෙවලම → මුල් උපකරණය සහ port එක ක්ලික් කරන්න → ඉලක්ක උපකරණය සහ port එක ක්ලික් කරන්න.',
    },
    steps: {
      en: [
        'Select a cable type (for example Straight-Through for PC-to-Switch or Fiber for Switch-to-Switch uplinks).',
        'Click the first device and pick an available interface (e.g., eth0 or Fa0/1).',
        'Click the destination device and pick a compatible free port.',
        'Watch the link LED indicators turn green when both interfaces are powered and Admin Up.',
        'To change a switch port count (e.g., 24→48 ports), open Device Config → Switch Port Manager.',
      ],
      si: [
        'කේබල් වර්ගයක් තෝරන්න (උදා: PC-සිට-Switch සඳහා Straight-Through හෝ Switch-සිට-Switch uplink සඳහා Fiber).',
        'පළමු උපකරණය ක්ලික් කර හිස් interface එකක් (උදා: eth0 හෝ Fa0/1) තෝරන්න.',
        'දෙවන උපකරණය ක්ලික් කර ගැලපෙන හිස් port එකක් තෝරන්න.',
        'දෙපසම power on සහ Admin Up නම් link LED එක කොළ පැහැයට හැරේ.',
        'Switch port ගණන වෙනස් කිරීමට (උදා: 24→48) Device Config → Switch Port Manager විවෘත කරන්න.',
      ],
    },
    example: {
      en: 'Connect PC1 (eth0) → Switch (Fa0/1) using Straight-Through, and Switch (Gi0/1) → Router (Gi0/0) using Straight-Through.',
      si: 'PC1 (eth0) → Switch (Fa0/1) Straight-Through කේබලයකින්ද, Switch (Gi0/1) → Router (Gi0/0) Straight-Through කේබලයකින්ද සම්බන්ධ කරන්න.',
    },
    tips: {
      en: [
        'Shrinking a switch port count warns you first before affecting any connected links.',
      ],
      si: [
        'Switch port ගණන අඩු කිරීමට පෙර සම්බන්ධිත links වලට බලපාන්නේ නම් පද්ධතිය ඔබට අනතුරු අඟවයි.',
      ],
    },
    commonMistakes: {
      en: 'Plugging two devices into the wrong VLAN access ports—both LEDs look green, yet Ping fails with ARP timeout!',
      si: 'උපකරණ දෙකක් වැරදි VLAN access ports වලට සම්බන්ධ කිරීම—LED කොළ පැහැයෙන් දිස්වුවත් Ping අසාර්ථක වේ!',
    },
  },
  {
    id: 'net-config-ip-vlan',
    module: 'network-sim',
    number: 7,
    title: {
      en: 'Configuring Interfaces, IP, Subnets, Gateways, VLANs, DHCP, DNS & CLI',
      si: 'Interfaces, IP, Subnets, Gateways, VLANs, DHCP, DNS සහ CLI සකසන ආකාරය',
    },
    whatItDoes: {
      en: 'Double-clicking any device opens DeviceConfigModal where you configure Power state, IPv4/IPv6 addressing, Subnet Mask, Default Gateway, DNS server, DHCP mode, 802.1Q VLANs (Access/Trunk), Static Routes, RIPv2/OSPF, NAT/PAT, Firewall ACLs, Wi-Fi SSID/WPA2, and Enterprise Server services (DHCP, DNS, HTTP/HTTPS, FTP, SMB, Email, NTP). Switches, routers, and firewalls also provide an interactive Cisco IOS-inspired CLI console.',
      si: 'ඕනෑම උපකරණයක් double-click කළ විට DeviceConfigModal විවෘත වේ. එහි Power, IPv4/IPv6, Subnet Mask, Default Gateway, DNS, DHCP, 802.1Q VLAN (Access/Trunk), Static Routes, RIPv2/OSPF, NAT/PAT, Firewall ACL, Wi-Fi SSID/WPA2 සහ Server සේවා (DHCP, DNS, HTTP/HTTPS, FTP, SMB, Email, NTP) සැකසිය හැක. Switches, routers සහ firewalls සඳහා Cisco IOS ආකාරයේ CLI console එකක්ද ඇත.',
    },
    whyUseful: {
      en: 'Mirrors real CCNA-style configuration workflows with instant IP Assistant warnings for duplicate IPs, invalid masks, and wrong-subnet gateways.',
      si: 'Duplicate IP, වැරදි mask සහ වැරදි gateway පිළිබඳ IP Assistant අනතුරු ඇඟවීම් සමඟ සැබෑ CCNA ආකාරයේ වින්‍යාසය පුහුණු විය හැක.',
    },
    whereToFind: {
      en: 'Double-click a device on the canvas (or select it → Properties Sidebar → Configure Device).',
      si: 'Canvas එකේ උපකරණයක් double-click කරන්න (හෝ තෝරා Properties Sidebar → Configure Device ක්ලික් කරන්න).',
    },
    steps: {
      en: [
        'Verify the device Power switch is ON.',
        'Open the Interfaces tab and enter IP Address, Subnet Mask (e.g., 255.255.255.0), and Admin Up.',
        'Set Default Gateway and DNS Server for end devices needing inter-subnet routing or domain lookup.',
        'For switches, open VLANs/Ports to create VLAN IDs and switch ports between Access and Trunk modes.',
        'For routers/switches, open CLI to run commands like "enable", "show ip interface brief", or "show vlan brief".',
      ],
      si: [
        'උපකරණයේ Power ON බව තහවුරු කරගන්න.',
        'Interfaces ටැබයෙන් IP ලිපිනය, Subnet Mask (උදා: 255.255.255.0) සහ Admin Up සකසන්න.',
        'වෙනත් subnet වෙත යාමට හෝ domain lookup සඳහා Default Gateway සහ DNS Server ඇතුළත් කරන්න.',
        'Switches සඳහා VLANs/Ports ටැබයෙන් VLAN IDs සාදා Access/Trunk mode වෙනස් කරන්න.',
        'Routers/switches සඳහා CLI විවෘත කර "enable", "show ip interface brief", හෝ "show vlan brief" වැනි විධාන ධාවනය කරන්න.',
      ],
    },
    example: {
      en: 'Set Server eth0 to 192.168.10.10/24, enable DHCP pool starting at 192.168.10.50, add DNS A record "netlab.local → 192.168.10.10", and set PC to DHCP.',
      si: 'Server eth0 සඳහා 192.168.10.10/24 දී, 192.168.10.50 සිට DHCP pool සක්‍රිය කර, "netlab.local → 192.168.10.10" DNS record එකතු කර, PC එක DHCP වෙත මාරු කරන්න.',
    },
    tips: {
      en: [
        'Use the "Auto Network Designer" inside the Pro Network Suite modal to inspect 5 working enterprise architectures instantly.',
      ],
      si: [
        'ක්‍රියාකාරී ආයතනික ජාල ව්‍යුහ 5ක් බැලීමට Pro Network Suite හි "Auto Network Designer" භාවිතා කරන්න.',
      ],
    },
  },
  {
    id: 'net-testing-guided',
    module: 'network-sim',
    number: 8,
    title: {
      en: 'Packet Testing, Troubleshooter, 212 Guided Tasks & Reports',
      si: 'පැකට් පරීක්ෂාව, Troubleshooter, Guided Tasks 212 සහ වාර්තා',
    },
    whatItDoes: {
      en: 'Runs real deterministic simulations for Ping (ICMP), Traceroute, DHCP DORA, DNS, HTTP (:80), HTTPS (:443 TLS), FTP Upload/Download, SMB File Shares (RO/RW), Email, and Print Jobs. Includes a 10+ layer live TroubleshootModal, Equipment Checklist, Diagnostic Report export (MD/JSON/Print PDF), and 212 live-validated Guided Tasks (Categories A–H).',
      si: 'Ping (ICMP), Traceroute, DHCP DORA, DNS, HTTP (:80), HTTPS (:443 TLS), FTP Upload/Download, SMB File Shares (RO/RW), Email සහ Print Jobs සඳහා සැබෑ simulation පරීක්ෂණ ධාවනය කරයි. 10+ layer TroubleshootModal, Equipment Checklist, Diagnostic Report (MD/JSON/Print PDF) සහ Guided Tasks 212ක් (A–H) අඩංගු වේ.',
    },
    whyUseful: {
      en: 'Guided Mode validates your ACTUAL canvas state non-destructively (never deletes your devices) and tracks step completion automatically.',
      si: 'Guided Mode ඔබගේ සැබෑ canvas තත්ත්වය උපකරණ මකා නොදමා පරීක්ෂා කරමින් පියවර සම්පූර්ණ වීම ස්වයංක්‍රීයව සලකුණු කරයි.',
    },
    whereToFind: {
      en: 'Network Simulator Top Toolbar → Guided Tasks, Troubleshoot, Checklist, Report, Pro Suite, and Bottom Console Panel.',
      si: 'Network Simulator ඉහළ Toolbar → Guided Tasks, Troubleshoot, Checklist, Report, Pro Suite සහ පහළ Console Panel.',
    },
    steps: {
      en: [
        'Run Ping or Traceroute from the PC CLI or Ping tool between two IP addresses.',
        'If it fails, click "Troubleshoot" to run the automated audit and inspect the step-by-step Fix Guide.',
        'Click "Guided Tasks" to choose from 212 tasks across Beginner, Intermediate, Advanced, and Professional tiers.',
        'Click "Report" to export Markdown, JSON, or Print/Save as PDF.',
      ],
      si: [
        'PC CLI හෝ Ping මෙවලමෙන් IP ලිපින දෙකක් අතර Ping හෝ Traceroute ධාවනය කරන්න.',
        'අසාර්ථක වුවහොත් "Troubleshoot" ක්ලික් කර ස්වයංක්‍රීය පරීක්ෂාව සහ Fix Guide බලන්න.',
        'Beginner සිට Professional දක්වා tasks 212කින් තෝරාගැනීමට "Guided Tasks" ක්ලික් කරන්න.',
        'Markdown, JSON හෝ Print/PDF ලෙස export කිරීමට "Report" ක්ලික් කරන්න.',
      ],
    },
    example: {
      en: 'Start Guided Task A1 ("Basic 2-PC Switch LAN") and follow the live checklist until every step turns green at 100%.',
      si: 'Guided Task A1 ("Basic 2-PC Switch LAN") ආරම්භ කර සියලුම පියවර 100% කොළ පැහැයට හැරෙන තෙක් අනුගමනය කරන්න.',
    },
    tips: {
      en: [
        'Guided task progress auto-saves per project in browser localStorage.',
      ],
      si: [
        'Guided task ප්‍රගතිය එක් එක් ව්‍යාපෘතියට වෙන වෙනම browser localStorage හි සුරැකේ.',
      ],
    },
  },
  {
    id: 'net-save-export',
    module: 'network-sim',
    number: 9,
    title: {
      en: 'Saving, Auto-Save, Sharing & Exporting Network Projects',
      si: 'Network ව්‍යාපෘති සුරැකීම, Auto-Save, බෙදාගැනීම සහ Export කිරීම',
    },
    whatItDoes: {
      en: 'Provides manual Save, Save As, local Auto-Save drafts, Cloud Firestore sync (when signed in), live collaboration sharing (view/edit links via ShareProjectModal), and JSON / SVG / PNG exports.',
      si: 'Manual Save, Save As, local Auto-Save කෙටුම්පත්, Cloud Firestore sync (පිවිස සිටින විට), ShareProjectModal හරහා බෙදාගැනීම (view/edit) සහ JSON / SVG / PNG exports සපයයි.',
    },
    whyUseful: {
      en: 'Protects your work from accidental browser refreshes and lets you embed crisp SVG/PNG topology diagrams inside assignments.',
      si: 'අහම්බෙන් browser එක refresh වුවත් ඔබගේ වැඩ ආරක්ෂා වන අතර, පැවරුම් සඳහා පැහැදිලි SVG/PNG රූපසටහන් ලබාගත හැක.',
    },
    whereToFind: {
      en: 'Network Simulator Top Toolbar → Save / Save As / Share / Export buttons.',
      si: 'Network Simulator ඉහළ Toolbar → Save / Save As / Share / Export බොත්තම්.',
    },
    steps: {
      en: [
        'Click "Save" after major changes and watch the sync badge switch from Saving to Saved.',
        'Click "Export" → choose JSON (editable backup), SVG (vector diagram), or PNG (image).',
        'For cloud projects, use "Share" to grant view or edit access to another user.',
      ],
      si: [
        'විශාල වෙනස්කම් වලින් පසු "Save" ක්ලික් කර Saving → Saved ලෙස පෙන්වන තෙක් බලන්න.',
        '"Export" ක්ලික් කර JSON (backup), SVG (vector) හෝ PNG (රූපය) තෝරන්න.',
        'Cloud ව්‍යාපෘති වෙනත් කෙනෙකු සමඟ බෙදාගැනීමට "Share" භාවිතා කරන්න.',
      ],
    },
    example: {
      en: 'Export your completed Capstone topology as PNG for your report and as JSON so you can reload it later.',
      si: 'ඔබගේ වාර්තාව සඳහා topology එක PNG ලෙසත්, පසුව නැවත විවෘත කිරීමට JSON ලෙසත් export කරන්න.',
    },
    tips: {
      en: [
        'If Save Failed appears due to offline mode, click "Retry Save" once internet returns.',
      ],
      si: [
        'අන්තර්ජාලය නැති නිසා Save Failed දිස්වුවහොත්, සම්බන්ධතාවය ලැබුණු පසු "Retry Save" ක්ලික් කරන්න.',
      ],
    },
  },

  // ─── 1.3 CCTV LAB (10–13) ──────────────────────────────────────────────────────
  {
    id: 'cctv-startup-devices',
    module: 'cctv-lab',
    number: 10,
    diagram: 'cctv-flow',
    title: {
      en: 'CCTV Lab Startup & 15 Real CCTV Hardware Devices',
      si: 'CCTV Lab ආරම්භය සහ CCTV උපකරණ 15',
    },
    whatItDoes: {
      en: 'Opening /cctv without an active CCTV project shows the 3-option Startup Screen (Sample Architecture, Blank Canvas, or Saved CCTV Project). The hardware library provides 15 simulated devices: Analog Bullet/Dome, IP Bullet/Dome, PTZ, Indoor/Outdoor Cameras, DVR, NVR, Hybrid DVR (XVR), PoE Switch, Ethernet Switch, CCTV Router, CCTV Monitor, and Surveillance HDD.',
      si: 'සක්‍රිය CCTV ව්‍යාපෘතියක් නොමැතිව /cctv විවෘත කළ විට Startup තිරයේ විකල්ප 3ක් (Sample, Blank, Saved) පෙන්වයි. උපකරණ 15ක් ඇත: Analog Bullet/Dome, IP Bullet/Dome, PTZ, Indoor/Outdoor Cameras, DVR, NVR, Hybrid DVR (XVR), PoE Switch, Ethernet Switch, CCTV Router, CCTV Monitor සහ Surveillance HDD.',
    },
    whyUseful: {
      en: 'Separates CCTV projects from Network projects cleanly and models analog coaxial, IP/NVR, direct-PoE, and hybrid XVR architectures accurately.',
      si: 'CCTV ව්‍යාපෘති Network ව්‍යාපෘති වලින් වෙන් කර තබමින් analog, IP/NVR, direct-PoE සහ hybrid XVR ව්‍යුහයන් නිවැරදිව පුහුණු විය හැක.',
    },
    whereToFind: {
      en: 'Top Navbar → "CCTV Lab" (URL: /cctv).',
      si: 'ඉහළ Navbar → "CCTV Lab" (URL: /cctv).',
    },
    steps: {
      en: [
        'Choose Analog, IP, Direct PoE, Hybrid template, Blank Canvas, or a saved project on the startup screen.',
        'Drag cameras, recorders (DVR/NVR/XVR), PoE switches, monitor, and HDD onto the canvas.',
        'Click any device to inspect its IP, resolution, FPS, codec (H.264/H.265), scene preset, PoE draw watts, FOV angle, and distance.',
      ],
      si: [
        'Startup තිරයෙන් Analog, IP, Direct PoE, Hybrid, Blank Canvas හෝ සුරැකි ව්‍යාපෘතියක් තෝරන්න.',
        'Cameras, DVR/NVR/XVR, PoE switches, monitor සහ HDD canvas එකට දමන්න.',
        'ඕනෑම උපකරණයක් ක්ලික් කර IP, resolution, FPS, codec (H.264/H.265), scene preset, PoE watts, FOV සහ දුර පරීක්ෂා කරන්න.',
      ],
    },
    example: {
      en: 'Load the IP NVR template to see 4 IP cameras powered by a PoE switch, linked to an NVR with a formatted HDD and HDMI monitor.',
      si: 'PoE switch එකකින් බලගැන්වෙන IP cameras 4ක්, formatted HDD සහිත NVR එකක් සහ HDMI monitor එකක් බැලීමට IP NVR template එක load කරන්න.',
    },
    tips: {
      en: [
        'All video feeds and telemetry are explicitly labeled SIMULATED — never real camera video.',
      ],
      si: [
        'සියලුම වීඩියෝ දර්ශන සහ දත්ත SIMULATED (සමාකරණ) ලෙස පැහැදිලිව සලකුණු කර ඇත.',
      ],
    },
  },
  {
    id: 'cctv-cabling-poe-hdd',
    module: 'cctv-lab',
    number: 11,
    title: {
      en: 'CCTV Cabling Rules, PoE Wattage Budgets & HDD Format Gate',
      si: 'CCTV කේබල් නීති, PoE බල සීමා සහ HDD Format පරීක්ෂාව',
    },
    whatItDoes: {
      en: 'Supports 5 CCTV cable types: BNC Coaxial, Cat6 Ethernet (PoE), Cat6 Ethernet (Data), HDMI/VGA, and SATA Storage. Enforces port compatibility (e.g., rejects BNC on a PoE switch), calculates live PoE switch wattage headroom, and blocks recording simulation until a connected Surveillance HDD is formatted.',
      si: 'CCTV කේබල් වර්ග 5ක් සඳහා සහය දක්වයි: BNC Coaxial, Cat6 Ethernet (PoE), Cat6 Ethernet (Data), HDMI/VGA සහ SATA Storage. Port ගැලපීම පරීක්ෂා කරයි, PoE switch බල සීමාව ගණනය කරයි, සහ Surveillance HDD එක format කරන තෙක් recording අවහිර කරයි.',
    },
    whyUseful: {
      en: 'Teaches real field mistakes—overloaded PoE switches, wrong cables, and unformatted hard drives—before students ever touch real hardware.',
      si: 'සැබෑ උපකරණ ස්පර්ශ කිරීමට පෙර PoE overload, වැරදි කේබල් සහ unformatted HDD වැනි ප්‍රායෝගික වැරදි ඉගෙන ගත හැක.',
    },
    whereToFind: {
      en: 'CCTV Lab → Cable Tool, Device Config → PoE Switch / Recorder / HDD Settings.',
      si: 'CCTV Lab → Cable මෙවලම, Device Config → PoE Switch / Recorder / HDD සැකසුම්.',
    },
    steps: {
      en: [
        'Connect Analog cameras to DVR/XVR using BNC Coaxial.',
        'Connect IP cameras to a PoE Switch (or PoE NVR ports) using Ethernet PoE cables.',
        'Connect Surveillance HDD to DVR/NVR using SATA Storage, open HDD config, and click Format HDD.',
        'Connect a CCTV Monitor to the recorder using HDMI/VGA.',
        'Register each IP camera inside the NVR/XVR configuration so recording turns active.',
      ],
      si: [
        'Analog cameras DVR/XVR වෙත BNC Coaxial කේබලයෙන් සම්බන්ධ කරන්න.',
        'IP cameras PoE Switch (හෝ PoE NVR) වෙත Ethernet PoE කේබලයෙන් සම්බන්ධ කරන්න.',
        'Surveillance HDD එක DVR/NVR වෙත SATA Storage මගින් සම්බන්ධ කර Format HDD ක්ලික් කරන්න.',
        'CCTV Monitor එක HDMI/VGA කේබලයෙන් recorder එකට සම්බන්ධ කරන්න.',
        'Recording සක්‍රිය වීමට NVR/XVR සැකසුම් තුළ එක් එක් IP camera එක register කරන්න.',
      ],
    },
    example: {
      en: 'Two 24W PTZ cameras (48W total) on a 30W PoE switch trigger an immediate PoE overload alert until you upgrade the budget or add local power adapters.',
      si: '30W PoE switch එකකට 24W PTZ cameras 2ක් (මුළු 48W) සම්බන්ධ කළ විට PoE overload අනතුරු ඇඟවීමක් දිස්වේ.',
    },
    tips: {
      en: [
        'Keep at least +25% PoE wattage headroom (checked automatically in the Equipment Checklist).',
      ],
      si: [
        'සැමවිටම +25% ක PoE බල අතිරික්තයක් (headroom) තබාගන්න.',
      ],
    },
    commonMistakes: {
      en: 'Forgetting to format the HDD or register IP cameras inside the NVR—cameras appear online, but REC stays OFF.',
      si: 'HDD එක format කිරීම හෝ NVR එකේ cameras register කිරීම අමතක කිරීම—camera online වුවත් REC OFF ලෙස පවතී.',
    },
  },
  {
    id: 'cctv-preview-troubleshoot',
    module: 'cctv-lab',
    number: 12,
    title: {
      en: 'Live Preview Wall (1/4/9/16), FOV & 6-Point CCTV Troubleshooter',
      si: 'Live Preview Wall (1/4/9/16), FOV සහ 6-Point CCTV Troubleshooter',
    },
    whatItDoes: {
      en: 'The Preview Wall shows simulated camera tiles in 1 / 4 / 9 / 16 grids with Fullscreen and Diagnostic Overlay toggles (IP, PWR, REC). The 6-Point CCTV Troubleshooter audits every camera across Physical Link, Power/PoE, IP/Subnet, Reachability, DVR/NVR Registration, and Storage/Recording.',
      si: 'Preview Wall එක 1 / 4 / 9 / 16 ජාලක වල සමාකරණ camera tiles, Fullscreen සහ Diagnostic Overlay (IP, PWR, REC) සමඟ පෙන්වයි. 6-Point CCTV Troubleshooter එක Physical Link, Power/PoE, IP/Subnet, Reachability, DVR/NVR Registration සහ Storage/Recording යන කරුණු 6 පරීක්ෂා කරයි.',
    },
    whyUseful: {
      en: 'Pins down immediately whether a blank camera tile is caused by a dead link, PoE budget, IP mismatch, missing registration, or unformatted HDD.',
      si: 'කැමරාවක් නොපෙනීමට හේතුව කේබලයද, PoE බලයද, IP දෝෂයද, registration අඩුපාඩුවක්ද නැතිනම් HDD දෝෂයක්දැයි ක්ෂණිකව සොයාගත හැක.',
    },
    whereToFind: {
      en: 'CCTV Lab Top Toolbar → Preview Wall, Troubleshoot, Pro CCTV Tools, Checklist, and Report.',
      si: 'CCTV Lab ඉහළ Toolbar → Preview Wall, Troubleshoot, Pro CCTV Tools, Checklist සහ Report.',
    },
    steps: {
      en: [
        'Click "Preview Wall" and switch between 1, 4, 9, or 16 camera grid views.',
        'Toggle the Diagnostic Overlay to inspect IP, PWR, and REC badges directly on each tile.',
        'Click "Troubleshoot" to run the 6-point per-camera pipeline and fix any red/amber alerts.',
        'Use Pro CCTV Tools for live storage/retention/bandwidth calculations (H.264/H.265, RAID 1/5, motion %).',
      ],
      si: [
        '"Preview Wall" ක්ලික් කර 1, 4, 9 හෝ 16 grid views අතර මාරු වන්න.',
        'IP, PWR සහ REC තත්ත්වයන් බැලීමට Diagnostic Overlay සක්‍රිය කරන්න.',
        '6-point පරීක්ෂාව ධාවනය කිරීමට "Troubleshoot" ක්ලික් කර රතු/කහ අනතුරු ඇඟවීම් නිවැරදි කරන්න.',
        'Storage, retention සහ bandwidth ගණනය කිරීමට Pro CCTV Tools භාවිතා කරන්න.',
      ],
    },
    example: {
      en: 'Set 8 cameras at 4MP / 25fps / H.265 for 30 days in Pro CCTV Tools to calculate exact TB capacity needed.',
      si: 'Pro CCTV Tools හි 4MP / 25fps / H.265 කැමරා 8ක් දින 30ක් සඳහා අවශ්‍ය TB ධාරිතාව ගණනය කරන්න.',
    },
    tips: {
      en: [
        'Every preview screen states "Simulated CCTV Feed · Not Real Camera Video".',
      ],
      si: [
        'සෑම preview තිරයකම "Simulated CCTV Feed · Not Real Camera Video" ලෙස සඳහන් වේ.',
      ],
    },
  },
  {
    id: 'cctv-guided-save',
    module: 'cctv-lab',
    number: 13,
    title: {
      en: '228 CCTV Guided Tasks (A–I) & Project Saving',
      si: 'CCTV Guided Tasks 228 (A–I) සහ ව්‍යාපෘති සුරැකීම',
    },
    whatItDoes: {
      en: 'Provides 228 simulator-validated guided tasks across 9 categories (Analog DVR, IP/NVR, PoE Budget, Hybrid XVR, Residential, Office/Commercial, Multi-Building/PTZ/Remote, Storage/RAID, and Diagnostics) in 4 difficulty tiers. Includes Pause/Resume/Skip/Save per project and full JSON/PDF reporting.',
      si: 'කාණ්ඩ 9ක් යටතේ (Analog DVR, IP/NVR, PoE Budget, Hybrid XVR, Residential, Office, Multi-Building/PTZ, Storage/RAID, Diagnostics) difficulty මට්ටම් 4කින් guided tasks 228ක් ලබා දෙයි. Pause/Resume/Skip/Save සහ JSON/PDF වාර්තා සහිතයි.',
    },
    whyUseful: {
      en: 'Guides complete beginners all the way to enterprise surveillance architectures using real checks on the CCTV canvas.',
      si: 'ආධුනිකයන්ගේ සිට ආයතනික CCTV පද්ධති නිර්මාණය දක්වා සැබෑ canvas පරීක්ෂාවන් සමඟ මග පෙන්වයි.',
    },
    whereToFind: {
      en: 'CCTV Lab Top Toolbar → Guided Tasks / Save / Report.',
      si: 'CCTV Lab ඉහළ Toolbar → Guided Tasks / Save / Report.',
    },
    steps: {
      en: [
        'Click "Guided Tasks" in the CCTV Lab toolbar and filter by Category (A–I) or Difficulty.',
        'Launch any task and follow each bilingual step until its validation check turns green.',
        'Click "Save" to persist your CCTV project locally (Guest) or to Cloud Firestore (signed in).',
      ],
      si: [
        'CCTV Lab toolbar හි "Guided Tasks" ක්ලික් කර Category (A–I) හෝ Difficulty අනුව තෝරන්න.',
        'Task එකක් ආරම්භ කර සෑම පියවරක්ම කොළ පැහැයට හැරෙන තෙක් සම්පූර්ණ කරන්න.',
        'ව්‍යාපෘතිය සුරැකීමට "Save" ක්ලික් කරන්න (Guest: local, පිවිස සිටින විට: Cloud Firestore).',
      ],
    },
    example: {
      en: 'Complete Category C ("PoE Switch & Power Budget Design") tasks to master wattage planning for commercial sites.',
      si: 'ව්‍යාපාරික ස්ථාන සඳහා බල සැලසුම් ප්‍රගුණ කිරීමට Category C tasks සම්පූර්ණ කරන්න.',
    },
    tips: {
      en: [
        'Use "Checklist" to auto-generate a shopping list including cable length rules and PoE headroom.',
      ],
      si: [
        'කේබල් දුර නීති සහ PoE headroom සමඟ උපකරණ ලැයිස්තුවක් ලබාගැනීමට "Checklist" භාවිතා කරන්න.',
      ],
    },
  },

  // ─── 1.4 IT WORLD & INTEGRATED VIRTUAL OFFICE (14–21) ─────────────────────────
  {
    id: 'itw-office-integrated',
    module: 'it-world',
    number: 14,
    diagram: 'hierarchy',
    title: {
      en: 'Virtual IT Office Builder — Integrated Virtual IT World Hub',
      si: 'Virtual IT Office Builder — ඒකාබද්ධ Virtual IT World මධ්‍යස්ථානය',
    },
    whatItDoes: {
      en: 'Combines the complete multi-floor, department-based building designer (Blank Start from Scratch or optional 4-floor template, floors, departments, rooms, room focus filter, doors/windows, snap-to-grid, categorized Network & CCTV libraries, Central Server Room, exact port cabling, live ping test, validation, PoE summary, 10 PDF reports) WITH live embedded IT World tabs: Virtual Windows PC, Traffic Monitor, AI Network Engineer, CCTV Control Room, and IT Tools Center—all running directly on the active building topology!',
      si: 'බහු-මහල් ගොඩනැගිලි නිර්මාණ පද්ධතිය (Blank Start හෝ 4-floor template, මහල්, දෙපාර්තමේන්තු, කාමර, Room Focus filter, දොර/ජනෙල්, snap-to-grid, Network & CCTV පුස්තකාල, Central Server Room, port cabling, ping test, validation, PoE සහ PDF වාර්තා 10) සමඟ Virtual Windows PC, Traffic Monitor, AI Network Engineer, CCTV Control Room සහ IT Tools Center යන IT World මොඩියුල සජීවීව එකම ගොඩනැගිලි topology එක මත ධාවනය වේ!',
    },
    whyUseful: {
      en: 'You never have to leave your office building design to run CMD ping tests, inspect live packets, ask the AI Engineer for fault checks, view the multi-camera CCTV wall, or calculate subnets and rack layouts.',
      si: 'CMD ping, packet පරීක්ෂාව, AI Engineer දෝෂ විශ්ලේෂණය, CCTV wall හෝ subnet/rack ගණනය සඳහා office builder එකෙන් පිටතට යාමට අවශ්‍ය නැත.',
    },
    whereToFind: {
      en: 'Top Navbar → IT World → "Virtual IT Office" (URL: /office).',
      si: 'ඉහළ Navbar → IT World → "Virtual IT Office" (URL: /office).',
    },
    steps: {
      en: [
        'Click "Start Blank" to build from zero, or "4F Template" to explore a pre-built corporate tower.',
        'Use the top tab bar to switch between Building Design views (Overview, Floor Plan, Department, Topology, Server Room) and live IT World labs (Virtual PC, Traffic, AI Eng, CCTV Wall, IT Tools).',
        'Use the left sidebar Explorer to add/rename/reorder/duplicate/delete floors and departments, or switch architectures (Centralized, Distributed, Hybrid, Independent).',
        'Use the right Inspector to configure IP/VLAN/MAC/FOV/HDD/Room openings, move departments between floors, review issues, cables, and PoE.',
        'Open the 40-section "Office Builder (40-Part)" tab in this guide for step-by-step mastery of every building feature.',
      ],
      si: [
        'මුල සිටම සෑදීමට "Start Blank" හෝ උදාහරණයක් බැලීමට "4F Template" ක්ලික් කරන්න.',
        'ඉහළ tab bar එකෙන් Design views (Overview, Floor Plan, Department, Topology, Server Room) සහ සජීවී IT World labs (Virtual PC, Traffic, AI Eng, CCTV Wall, IT Tools) අතර මාරු වන්න.',
        'වම් Explorer එකෙන් මහල්/දෙපාර්තමේන්තු කළමනාකරණය කර architecture (Centralized, Distributed, Hybrid, Independent) වෙනස් කරන්න.',
        'දකුණු Inspector එකෙන් IP/VLAN/MAC/FOV/HDD/දොර-ජනෙල්, department මාරු කිරීම, issues, cables සහ PoE පාලනය කරන්න.',
        'ගොඩනැගිලි සැලසුම් විශේෂාංග ගැඹුරින් ඉගෙනගැනීමට මෙම මාර්ගෝපදේශයේ "Office Builder (40-Part)" ටැබය බලන්න.',
      ],
    },
    example: {
      en: 'Design a 2-floor office in Department view, cable it in Topology view, click the "AI Eng" tab to audit any IP/VLAN faults, then click "Virtual PC" to ping across departments.',
      si: 'Department view එකේ මහල් 2ක කාර්යාලයක් නිර්මාණය කර, Topology view එකේ කේබල් යොදා, "AI Eng" මගින් දෝෂ පරීක්ෂා කර, "Virtual PC" මගින් ping කරන්න.',
    },
    expectedResult: {
      en: 'Changes made inside Virtual PC or CCTV Control Room immediately update the active building project with full Undo/Redo and Save support.',
      si: 'Virtual PC හෝ CCTV Control Room හි සිදු කරන වෙනස්කම් Undo/Redo සහ Save සමඟ වහාම වත්මන් ගොඩනැගිලි ව්‍යාපෘතියට යාවත්කාලීන වේ.',
    },
    tips: {
      en: [
        'Use the "All Rooms" dropdown inside Department or Server Room view to focus on one room at a time.',
        'Click "How to Use" in the Office Builder toolbar anytime to jump back here.',
      ],
      si: [
        'එක් කාමරයක් පමණක් focus කර බැලීමට Department/Server Room view හි "All Rooms" dropdown එක භාවිතා කරන්න.',
        'ඕනෑම වේලාවක toolbar හි "How to Use" ක්ලික් කර මෙම මාර්ගෝපදේශයට පැමිණෙන්න.',
      ],
    },
  },
  {
    id: 'itw-virtual-pc',
    module: 'it-world',
    number: 15,
    title: {
      en: 'Virtual Windows PC (CMD, Browser, SMB File Explorer & Printers)',
      si: 'Virtual Windows PC (CMD, Browser, SMB File Explorer සහ Printers)',
    },
    whatItDoes: {
      en: 'A simulated Windows workstation connected to your active Network Simulator or Virtual IT Office topology. Includes 6 working tabs: Command Prompt (ping, ipconfig, tracert, nslookup, etc.), Network & IP Settings, NetLab Browser (HTTP/HTTPS), File Explorer (SMB shares), Printers & Scanners, and Network Sharing Center.',
      si: 'ඔබගේ සක්‍රිය Network Simulator හෝ Virtual IT Office topology එකට සම්බන්ධ වූ සමාකරණ Windows පරිගණකයකි. කොටස් 6ක් ඇත: Command Prompt, Network & IP Settings, NetLab Browser (HTTP/HTTPS), File Explorer (SMB), Printers & Scanners සහ Network Sharing Center.',
    },
    whyUseful: {
      en: 'Lets students test real network services from the perspective of an everyday end user instead of only reading topology diagrams.',
      si: 'Topology රූපසටහන් පමණක් නොව, සාමාන්‍ය පරිශීලකයෙකුගේ පැත්තෙන් ජාල සේවා අත්හදා බැලීමට ඉඩ සලසයි.',
    },
    whereToFind: {
      en: 'Navbar → IT World → "Virtual Windows PC" (/virtual-pc), OR Virtual IT Office → "Virtual PC" tab.',
      si: 'Navbar → IT World → "Virtual Windows PC" (/virtual-pc), හෝ Virtual IT Office → "Virtual PC" ටැබය.',
    },
    steps: {
      en: [
        'Pick a PC or Laptop host from the dropdown at the top.',
        'Open Command Prompt and run commands like "ipconfig" or "ping <target-ip>".',
        'Switch to NetLab Browser to load HTTP/HTTPS pages hosted on a simulated server.',
        'Switch to File Explorer (SMB) or Printers to test shared folders and network print jobs.',
      ],
      si: [
        'ඉහළ dropdown එකෙන් PC හෝ Laptop එකක් තෝරන්න.',
        'Command Prompt විවෘත කර "ipconfig" හෝ "ping <target-ip>" ධාවනය කරන්න.',
        'Server එකක HTTP/HTTPS වෙබ් පිටු විවෘත කිරීමට NetLab Browser භාවිතා කරන්න.',
        'Shared folders සහ print jobs පරීක්ෂා කිරීමට File Explorer (SMB) හෝ Printers වෙත යන්න.',
      ],
    },
    example: {
      en: 'Select ACC-PC1 in your office building, run ipconfig to verify 192.168.20.10, and ping the server or another PC.',
      si: 'ඔබගේ කාර්යාලයේ ACC-PC1 තෝරා, ipconfig මගින් 192.168.20.10 පරීක්ෂා කර server එකට ping කරන්න.',
    },
    tips: {
      en: [
        'Editing IP settings inside Virtual Windows PC updates the live topology directly.',
      ],
      si: [
        'Virtual Windows PC තුළ IP වෙනස් කළ විට එය සජීවී topology එකෙහිද වහාම යාවත්කාලීන වේ.',
      ],
    },
  },
  {
    id: 'itw-traffic-monitor',
    module: 'it-world',
    number: 16,
    title: {
      en: 'Network Traffic Monitor (Live Packet Inspector)',
      si: 'Network Traffic Monitor (සජීවී පැකට් පරීක්ෂකය)',
    },
    whatItDoes: {
      en: 'Captures and displays real simulated packet flows generated from your active topology across 6 protocols: ICMP, TCP, UDP, DNS, HTTP, and DHCP, with filtering and inspection details.',
      si: 'ඔබගේ සක්‍රිය topology එකෙන් ජනනය වන සැබෑ සමාකරණ පැකට් ICMP, TCP, UDP, DNS, HTTP සහ DHCP ප්‍රොටෝකෝල 6 හරහා පෙරීම සහ පරීක්ෂා කිරීම සමඟ පෙන්වයි.',
    },
    whyUseful: {
      en: 'Helps learners visualize what actually travels across the wire during Ping, DHCP lease, DNS lookup, and web requests.',
      si: 'Ping, DHCP, DNS සහ වෙබ් ඉල්ලීම් වලදී කේබලය හරහා යන පැකට් සැබැවින්ම දැකගැනීමට උපකාරී වේ.',
    },
    whereToFind: {
      en: 'Navbar → IT World → "Traffic Monitor" (/traffic), OR Virtual IT Office → "Traffic" tab.',
      si: 'Navbar → IT World → "Traffic Monitor" (/traffic), හෝ Virtual IT Office → "Traffic" ටැබය.',
    },
    steps: {
      en: [
        'Ensure your active project or office building has connected devices.',
        'Open Traffic Monitor and trigger packet captures or filter by protocol (ICMP, TCP, UDP, DNS, HTTP, DHCP).',
        'Inspect source, destination, protocol summary, and simulation status for each frame.',
      ],
      si: [
        'ඔබගේ ව්‍යාපෘතියේ උපකරණ සම්බන්ධ කර ඇති බව තහවුරු කරගන්න.',
        'Traffic Monitor විවෘත කර ICMP, TCP, UDP, DNS, HTTP, DHCP අනුව filter කරන්න.',
        'එක් එක් පැකට්ටුවේ source, destination සහ protocol විස්තර පරීක්ෂා කරන්න.',
      ],
    },
    example: {
      en: 'Filter to ICMP only to inspect request/reply packets while checking reachability.',
      si: 'සම්බන්ධතාවය පරීක්ෂා කරන විට ICMP පමණක් filter කර request/reply පැකට් නරඹන්න.',
    },
    tips: {
      en: [
        'Note: All packet rows represent deterministic simulated traffic—not live OS packet sniffing (Wireshark).',
      ],
      si: [
        'සටහන: මෙය සමාකරණ පැකට් පරීක්ෂාවකි—සැබෑ Wireshark OS sniffing එකක් නොවේ.',
      ],
    },
  },
  {
    id: 'itw-ai-engineer',
    module: 'it-world',
    number: 17,
    title: {
      en: 'AI Network Engineer (Live Topology Diagnostics Assistant)',
      si: 'AI Network Engineer (සජීවී දෝෂ විශ්ලේෂණ සහකරු)',
    },
    whatItDoes: {
      en: 'Deterministic bilingual (EN/SI) diagnostic chat assistant that inspects your real active Network and CCTV topology states—reporting zero fabricated issues and providing grounded explanations for IP conflicts, power-off nodes, missing gateways, VLAN mismatches, PoE overload, and recording failures.',
      si: 'ඔබගේ සක්‍රිය Network සහ CCTV topology තත්ත්වය සැබැවින්ම පරීක්ෂා කර IP ගැටුම්, power-off උපකරණ, අඩු gateways, VLAN දෝෂ, PoE overload සහ recording අසාර්ථකතා සඳහා පදනම් වූ ද්විභාෂා පිළිතුරු ලබා දෙන සහකරුවෙකි.',
    },
    whyUseful: {
      en: 'Teaches structured troubleshooting reasoning in English or Sinhala based purely on the actual state of your current lab.',
      si: 'ඔබගේ වත්මන් lab එකේ සැබෑ තත්ත්වය මත පදනම්ව ඉංග්‍රීසි හෝ සිංහලෙන් දෝෂ විසඳන ආකාරය ඉගෙන ගත හැක.',
    },
    whereToFind: {
      en: 'Navbar → IT World → "AI Network Engineer" (/ai-engineer), OR Virtual IT Office → "AI Eng" tab.',
      si: 'Navbar → IT World → "AI Network Engineer" (/ai-engineer), හෝ Virtual IT Office → "AI Eng" ටැබය.',
    },
    steps: {
      en: [
        'Open AI Network Engineer while a project or Virtual IT Office is loaded.',
        'Click quick diagnostic prompts or type a question about your topology, VLANs, IPs, or CCTV PoE.',
        'Re-scan after fixing issues on the canvas to verify the fault disappears.',
      ],
      si: [
        'ව්‍යාපෘතියක් හෝ Virtual IT Office විවෘතව තිබියදී AI Network Engineer විවෘත කරන්න.',
        'ඉක්මන් ප්‍රශ්න බොත්තම් ක්ලික් කරන්න හෝ IP, VLAN, PoE පිළිබඳ ප්‍රශ්නයක් ටයිප් කරන්න.',
        'දෝෂ නිවැරදි කළ පසු නැවත scan කර දෝෂය ඉවත් වී ඇති බව තහවුරු කරන්න.',
      ],
    },
    example: {
      en: 'Ask "Why are my cameras offline?" after exceeding a PoE switch budget to receive exact switch wattage findings.',
      si: 'PoE සීමාව ඉක්මවූ පසු "Why are my cameras offline?" ලෙස ඇසීමෙන් නිශ්චිත wattage විස්තර ලැබේ.',
    },
    tips: {
      en: [
        'Works entirely deterministically offline in the browser with no external API key required.',
      ],
      si: [
        'බාහිර API key එකක් අවශ්‍ය නොවී browser එක තුළම ක්‍රියාත්මක වේ.',
      ],
    },
  },
  {
    id: 'itw-cctv-control',
    module: 'it-world',
    number: 18,
    title: {
      en: 'CCTV Surveillance Control Room (1/4/9/16 Multi-Cam Grid)',
      si: 'CCTV පාලන මැදිරිය (1/4/9/16 Multi-Cam Grid)',
    },
    whatItDoes: {
      en: 'Dedicated monitoring room displaying all cameras from the active CCTV Lab or Virtual IT Office in 1 / 4 / 9 / 16 layouts, with scene backgrounds (entrance, parking, lobby, warehouse, corridor, perimeter), power/recording indicators, NVR status, and quick controls.',
      si: 'සක්‍රිය CCTV Lab හෝ Virtual IT Office හි සියලුම කැමරා 1 / 4 / 9 / 16 ජාලක වලින් entrance, parking, lobby, warehouse, corridor, perimeter දර්ශන සහ power/recording/NVR තත්ත්වයන් සමඟ පෙන්වන පාලන මැදිරියකි.',
    },
    whyUseful: {
      en: 'Gives security operators and students a centralized SOC/monitoring wall linked live to their designed cameras.',
      si: 'නිර්මාණය කළ කැමරා සජීවීව එකම මධ්‍යම තිරයක නිරීක්ෂණය කිරීමේ අත්දැකීම ලබා දෙයි.',
    },
    whereToFind: {
      en: 'Navbar → IT World → "CCTV Control Room" (/cctv-control), OR Virtual IT Office → "CCTV Wall" tab.',
      si: 'Navbar → IT World → "CCTV Control Room" (/cctv-control), හෝ Virtual IT Office → "CCTV Wall" ටැබය.',
    },
    steps: {
      en: [
        'Ensure your office building or CCTV project contains at least one camera.',
        'Switch grid layouts between 1, 4, 9, and 16 cameras.',
        'Monitor online/offline and REC badges, and jump back to CCTV Lab or Office Builder to resolve faults.',
      ],
      si: [
        'ඔබගේ ගොඩනැගිල්ලේ හෝ CCTV ව්‍යාපෘතියේ අවම වශයෙන් එක් කැමරාවක්වත් ඇති බව තහවුරු කරන්න.',
        '1, 4, 9 සහ 16 camera layouts අතර මාරු වන්න.',
        'Online/offline සහ REC තත්ත්ව නිරීක්ෂණය කර දෝෂ විසඳීමට CCTV Lab හෝ Office Builder වෙත යන්න.',
      ],
    },
    example: {
      en: 'Switch to 4-camera grid inside Virtual IT Office to inspect Ground Floor Lobby, Parking, Accounts, and Server Room cameras simultaneously.',
      si: 'Ground Floor Lobby, Parking, Accounts සහ Server Room කැමරා 4ම එකවර බැලීමට 4-camera grid වෙත මාරු වන්න.',
    },
    tips: {
      en: [
        'All camera scenes are simulated illustrations labeled SIMULATED—not real RTSP/ONVIF streams.',
      ],
      si: [
        'සියලුම කැමරා දර්ශන SIMULATED ලෙස සලකුණු කළ සමාකරණ රූප වේ.',
      ],
    },
  },
  {
    id: 'itw-challenges',
    module: 'it-world',
    number: 19,
    title: {
      en: 'Network Challenge Mode (10 Simulator-Validated Tasks)',
      si: 'Network Challenge Mode (ප්‍රායෝගික අභියෝග 10)',
    },
    whatItDoes: {
      en: 'Contains 10 hands-on troubleshooting and design challenges across Beginner, Intermediate, Advanced, and Professional levels. Each challenge launches a real topology and validates your actual fix directly using the simulator engine.',
      si: 'Beginner සිට Professional දක්වා මට්ටම් 4ක් යටතේ ප්‍රායෝගික අභියෝග 10ක් අඩංගු වේ. සෑම අභියෝගයක්ම සැබෑ topology එකක් විවෘත කර simulator engine එක මගින් ඔබේ විසඳුම ස්වයංක්‍රීයව පරීක්ෂා කරයි.',
    },
    whyUseful: {
      en: 'Earns XP points and tracks verified completions in Firestore (signed in) or localStorage (guest).',
      si: 'XP ලකුණු උපයාගෙන ඔබගේ ප්‍රගතිය Firestore හෝ localStorage හි සටහන් කරගත හැක.',
    },
    whereToFind: {
      en: 'Navbar → IT World → "Network Challenges" (/challenges), OR Virtual IT Office Inspector → Network Challenges link.',
      si: 'Navbar → IT World → "Network Challenges" (/challenges), හෝ Virtual IT Office Inspector → Network Challenges.',
    },
    steps: {
      en: [
        'Open Network Challenges and browse the 10 cards with difficulty badges and XP rewards.',
        'Click Launch to open the broken challenge topology in the simulator.',
        'Fix the network or CCTV issue and return/verify to record your completion.',
      ],
      si: [
        'Network Challenges විවෘත කර difficulty සහ XP ලකුණු සහිත අභියෝග 10 බලන්න.',
        'අභියෝග topology එක විවෘත කිරීමට Launch ක්ලික් කරන්න.',
        'දෝෂය නිවැරදි කර verify කර සම්පූර්ණ වීම සටහන් කරගන්න.',
      ],
    },
    example: {
      en: 'Fix a broken subnet gateway challenge so Ping succeeds and earn verified XP toward your Leaderboard rank.',
      si: 'වැරදි subnet gateway අභියෝගයක් නිවැරදි කර Ping සාර්ථක කර XP උපයාගන්න.',
    },
    tips: {
      en: [
        'Use the Troubleshooter only if stuck—trying manually first builds faster diagnostic instincts!',
      ],
      si: [
        'මුලින්ම තනිවම විසඳීමට උත්සාහ කරන්න—හිර වුවහොත් පමණක් Troubleshooter භාවිතා කරන්න!',
      ],
    },
  },
  {
    id: 'itw-career',
    module: 'it-world',
    number: 20,
    title: {
      en: 'IT Technician Career Mode (7 Job Tickets)',
      si: 'IT Technician Career Mode (වෘත්තීය Tickets 7)',
    },
    whatItDoes: {
      en: 'Presents 7 realistic client-style IT job tickets simulating real technician work (office LAN setup, CCTV deployment, troubleshooting outages, and multi-floor office design), validated against your actual simulator/office state.',
      si: 'සැබෑ IT තාක්ෂණික ශිල්පියෙකුගේ රාජකාරි නිරූපණය කරන customer job tickets 7ක් (කාර්යාල LAN, CCTV, දෝෂ විසඳීම, බහු-මහල් නිර්මාණය) සපයයි.',
    },
    whyUseful: {
      en: 'Bridges textbook theory and real workplace scenarios with structured acceptance criteria and XP rewards.',
      si: 'පොත් දැනුම සහ සැබෑ රැකියා අවස්ථා අතර පාලමක් ලෙස ක්‍රියා කරයි.',
    },
    whereToFind: {
      en: 'Navbar → IT World → "IT Career Mode" (/career), OR Virtual IT Office Inspector → IT Career Mode link.',
      si: 'Navbar → IT World → "IT Career Mode" (/career), හෝ Virtual IT Office Inspector → IT Career Mode.',
    },
    steps: {
      en: [
        'Open IT Career Mode and read the client brief and requirements for a ticket.',
        'Click Launch Job to open the relevant simulator or Office Builder workspace.',
        'Complete every ticket requirement, then verify to mark the ticket completed.',
      ],
      si: [
        'IT Career Mode විවෘත කර ticket එකේ පාරිභෝගික අවශ්‍යතා කියවන්න.',
        'අදාළ simulator හෝ Office Builder විවෘත කිරීමට Launch Job ක්ලික් කරන්න.',
        'සියලුම අවශ්‍යතා සම්පූර්ණ කර verify ක්ලික් කරන්න.',
      ],
    },
    example: {
      en: 'Save at least one Virtual IT Office project to satisfy the corporate office design career ticket criteria.',
      si: 'ආයතනික කාර්යාල නිර්මාණ ticket එක සම්පූර්ණ කිරීමට අවම වශයෙන් එක් Virtual IT Office ව්‍යාපෘතියක් සුරකින්න.',
    },
    tips: {
      en: [
        'Completed career tickets count toward your Achievement Badges and total XP.',
      ],
      si: [
        'සම්පූර්ණ කළ job tickets ඔබගේ Badges සහ මුළු XP සඳහා එකතු වේ.',
      ],
    },
  },
  {
    id: 'itw-achievements',
    module: 'it-world',
    number: 21,
    title: {
      en: 'Leaderboard, Badges & Completion Certificates',
      si: 'Leaderboard, Badges සහ සම්පූර්ණ කිරීමේ සහතික',
    },
    whatItDoes: {
      en: 'Displays your combined XP points, unlocked achievement badges, PII-free public leaderboard rankings, and eligible PrasaTek NetLab Academy completion certificates (gated strictly on finishing required course lessons & labs) with verification codes and SVG download.',
      si: 'ඔබගේ මුළු XP ලකුණු, දිනාගත් badges, පෞද්ගලික තොරතුරු රහිත (PII-free) public leaderboard එක සහ අදාළ පාඨමාලා අවසන් කළ විට ලැබෙන verification code සහිත PrasaTek NetLab Academy සහතික පෙන්වයි.',
    },
    whyUseful: {
      en: 'Motivates consistent learning across Academy lessons, Network Challenges, Career Tickets, and Office Builder designs.',
      si: 'Academy පාඩම්, අභියෝග, Career Tickets සහ Office Builder නිර්මාණ හරහා අඛණ්ඩව ඉගෙනීමට දිරිගන්වයි.',
    },
    whereToFind: {
      en: 'Navbar → IT World → "Leaderboard & Badges" (/achievements).',
      si: 'Navbar → IT World → "Leaderboard & Badges" (/achievements).',
    },
    steps: {
      en: [
        'Open Leaderboard & Badges to see your current XP, badge progress, and rank.',
        'Complete all required lessons and labs in an Academy course to unlock its Claim Certificate button.',
        'View or download your verified PrasaTek NetLab Academy SVG certificate.',
      ],
      si: [
        'ඔබගේ XP, badges සහ ශ්‍රේණිගත කිරීම බැලීමට Leaderboard & Badges විවෘත කරන්න.',
        'සහතිකයක් ලබාගැනීමට අදාළ Academy පාඨමාලාවේ සියලුම පාඩම් සහ labs සම්පූර්ණ කරන්න.',
        'ඔබගේ verification code සහිත SVG සහතිකය බැලීම හෝ download කිරීම කරන්න.',
      ],
    },
    example: {
      en: 'Finish every Level 1 lesson and lab, then click "Claim Certificate" to generate a code formatted PTN-LEVEL1-XXXXXX.',
      si: 'Level 1 හි සියලුම පාඩම් සහ labs අවසන් කර PTN-LEVEL1-XXXXXX ආකෘතියේ verification code සහිත සහතිකය ලබාගන්න.',
    },
    tips: {
      en: [
        'Certificates are issued by PrasaTek NetLab Academy (independent educational platform, not Cisco Systems).',
      ],
      si: [
        'සහතික නිකුත් කරනු ලබන්නේ PrasaTek NetLab Academy මගිනි (Cisco Systems මගින් නොවේ).',
      ],
    },
  },
];
