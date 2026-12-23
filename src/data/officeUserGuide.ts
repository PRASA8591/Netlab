export interface BilingualText {
  en: string;
  si: string;
}

export interface OfficeGuideSection {
  id: string;
  number: number;
  category:
    | 'getting-started'
    | 'building-layout'
    | 'network-devices'
    | 'cctv-system'
    | 'cabling-ip'
    | 'architecture'
    | 'testing-reports';
  diagram?: 'hierarchy' | 'canvas' | 'cabling' | 'architectures' | 'fov';
  title: BilingualText;
  whatItDoes: BilingualText;
  whyUseful: BilingualText;
  whereToFind: BilingualText;
  steps: { en: string[]; si: string[] };
  example: BilingualText;
  tips: { en: string[]; si: string[] };
  commonMistakes?: BilingualText;
}

export const GUIDE_CATEGORIES: Array<{
  id: OfficeGuideSection['category'];
  label: BilingualText;
}> = [
  { id: 'getting-started', label: { en: 'Getting Started', si: 'ආරම්භ කිරීම' } },
  { id: 'building-layout', label: { en: 'Building, Floors & Rooms', si: 'ගොඩනැගිල්ල, මහල් සහ කාමර' } },
  { id: 'network-devices', label: { en: 'Network Equipment Library', si: 'ජාල උපකරණ පුස්තකාලය' } },
  { id: 'cctv-system', label: { en: 'CCTV System Design', si: 'CCTV පද්ධති නිර්මාණය' } },
  { id: 'cabling-ip', label: { en: 'Cabling, IP & VLANs', si: 'කේබල්, IP සහ VLAN' } },
  { id: 'architecture', label: { en: 'Architecture & Server Room', si: 'ව්‍යුහය සහ Server Room' } },
  { id: 'testing-reports', label: { en: 'Testing, Save & Reports', si: 'පරීක්ෂාව, Save සහ වාර්තා' } },
];

export const OFFICE_GUIDE_PART_1: OfficeGuideSection[] = [
  {
    id: 'intro-office-builder',
    number: 1,
    category: 'getting-started',
    diagram: 'hierarchy',
    title: {
      en: 'Introduction to Virtual IT Office Builder',
      si: 'Virtual IT Office Builder හැඳින්වීම',
    },
    whatItDoes: {
      en: 'The Virtual IT Office Builder lets you design a complete multi-floor office building with independent departments, rooms, computer networks, and CCTV camera systems inside your browser.',
      si: 'Virtual IT Office Builder මඟින් ඔබේ බ්‍රවුසරය තුළම මහල් කිහිපයකින් යුත් සම්පූර්ණ කාර්යාල ගොඩනැගිල්ලක්, දෙපාර්තමේන්තු, කාමර, පරිගණක ජාල සහ CCTV පද්ධති සමඟ නිර්මාණය කළ හැකිය.',
    },
    whyUseful: {
      en: 'It bridges theory and real-world IT office planning so students and technicians can practice multi-floor network and CCTV design without purchasing physical hardware.',
      si: 'සැබෑ උපකරණ මිලදී නොගෙන සිසුන්ට සහ තාක්ෂණ ශිල්පීන්ට මහල් කිහිපයක කාර්යාල ජාල සහ CCTV සැලසුම් ප්‍රායෝගිකව පුහුණු වීමට මෙය උපකාරී වේ.',
    },
    whereToFind: {
      en: 'Top Navbar → IT World ▾ → Virtual IT Office (or open /office directly).',
      si: 'ඉහළ Navbar → IT World ▾ → Virtual IT Office (හෝ /office වෙත යන්න).',
    },
    steps: {
      en: [
        'Click "IT World" in the top navigation bar.',
        'Select "Virtual IT Office".',
        'Use the left Building Explorer to browse floors, departments, and the Central Server Room.',
        'Switch between Overview, Floor Plan, Department, Topology, and Server Room views.',
      ],
      si: [
        'ඉහළ navigation bar එකේ "IT World" ක්ලික් කරන්න.',
        '"Virtual IT Office" තෝරන්න.',
        'වම් පස Building Explorer හරහා මහල්, දෙපාර්තමේන්තු සහ Central Server Room වෙත පිවිසෙන්න.',
        'Overview, Floor Plan, Department, Topology සහ Server Room දර්ශන අතර මාරු වන්න.',
      ],
    },
    example: {
      en: 'Design a 4-floor corporate office with Ground Floor Reception, First Floor Accounts & HR, Second Floor IT & Development, and a Central Server Room.',
      si: 'Ground Floor (Reception), First Floor (Accounts, HR), Second Floor (IT, Development) සහ Central Server Room සහිත මහල් 4ක කාර්යාලයක් නිර්මාණය කරන්න.',
    },
    tips: {
      en: ['Use the top search box in the explorer to find any department or device quickly.', 'Click "Blank" to start from scratch or "4F" to explore an example.'],
      si: ['ඕනෑම දෙපාර්තමේන්තුවක් හෝ උපකරණයක් ඉක්මනින් සොයාගැනීමට වම් පස Search කොටුව භාවිතා කරන්න.', 'මුල සිටම ආරම්භ කිරීමට "Blank" හෝ උදාහරණයක් බැලීමට "4F" ක්ලික් කරන්න.'],
    },
  },
  {
    id: 'simulation-environment',
    number: 2,
    category: 'getting-started',
    title: {
      en: 'What Is This Simulation Environment?',
      si: 'මෙම Simulation පරිසරය යනු කුමක්ද?',
    },
    whatItDoes: {
      en: 'All network devices, packet tests, PoE wattage calculations, and CCTV preview feeds are deterministic software simulations powered by the PrasaTek NetLab engine.',
      si: 'මෙහි ඇති සියලුම ජාල උපකරණ, packet පරීක්ෂණ, PoE බල ගණනය කිරීම් සහ CCTV දර්ශන PrasaTek NetLab engine එක මඟින් ක්‍රියාත්මක වන මෘදුකාංග simulation (අනුකරණ) වේ.',
    },
    whyUseful: {
      en: 'You can safely test broken cables, duplicate IP conflicts, wrong VLANs, or overloaded PoE switches without risking real office downtime.',
      si: 'සැබෑ කාර්යාලයක සේවාවන්ට බාධාවක් නොවී වැරදි කේබල්, duplicate IP ගැටලු, VLAN වැරදි හෝ PoE overload ආරක්ෂිතව පරීක්ෂා කළ හැකිය.',
    },
    whereToFind: {
      en: 'SIMULATED labels appear across Overview, CCTV views, and generated PDF reports.',
      si: 'Overview, CCTV දර්ශන සහ PDF වාර්තා වල SIMULATED ලේබල් පෙන්වයි.',
    },
    steps: {
      en: [
        'Build or open any topology inside the Office Builder.',
        'Configure real IP addresses, masks, gateways, and VLAN IDs.',
        'Notice that CCTV camera feeds represent simulated online/recording status rather than real live video.',
        'Export designs to Network Simulator or CCTV Lab for deep packet/CLI testing.',
      ],
      si: [
        'Office Builder තුළ topology එකක් නිර්මාණය කරන්න හෝ විවෘත කරන්න.',
        'IP ලිපින, subnet masks, gateways සහ VLAN IDs සකස් කරන්න.',
        'CCTV කැමරා feeds යනු සැබෑ වීඩියෝ නොව simulated online/recording තත්ත්වයන් බව මතක තබා ගන්න.',
        'ගැඹුරු CLI හෝ packet පරීක්ෂාවක් සඳහා Network Simulator හෝ CCTV Lab වෙත විවෘත කරන්න.',
      ],
    },
    example: {
      en: 'Testing a ping between Accounts PC1 (192.168.20.10) and HR PC1 (192.168.22.10) uses the real simulationEngine.ts routing logic.',
      si: 'Accounts PC1 (192.168.20.10) සහ HR PC1 (192.168.22.10) අතර ping පරීක්ෂාව සැබෑ simulationEngine.ts logic එක භාවිතා කරයි.',
    },
    tips: {
      en: ['Always treat site dimensions and cable lengths as planning estimates before physical installation.'],
      si: ['සැබෑ ස්ථාපනයකට පෙර කේබල් දිග සහ මිනුම් සැලසුම් ඇස්තමේන්තු ලෙස පමණක් සලකන්න.'],
    },
  },
  {
    id: 'creating-new-building',
    number: 3,
    category: 'building-layout',
    title: { en: 'Creating a New Building', si: 'නව ගොඩනැගිල්ලක් නිර්මාණය කිරීම' },
    whatItDoes: {
      en: 'Lets you start from a completely blank building or clone the optional 4-floor corporate starter template.',
      si: 'සම්පූර්ණයෙන්ම හිස් ගොඩනැගිල්ලකින් ආරම්භ කිරීමට හෝ විකල්ප මහල් 4ක ආදර්ශ සැලසුමක් භාවිතා කිරීමට ඉඩ දෙයි.',
    },
    whyUseful: {
      en: 'Every real project has a different shape—starting blank ensures you never have to delete unwanted template rooms.',
      si: 'සෑම ව්‍යාපෘතියක්ම වෙනස් නිසා හිස්ව ආරම්භ කිරීමෙන් අනවශ්‍ය කාමර මැකීමට සිදු නොවේ.',
    },
    whereToFind: {
      en: 'Left Building Explorer → "Blank" button or "4F" button.',
      si: 'වම් පස Building Explorer → "Blank" බොත්තම හෝ "4F" බොත්තම.',
    },
    steps: {
      en: [
        'Click "Blank" in the Building Explorer header.',
        'Click the pencil (Rename) icon beside the building name.',
        'Type your building name (e.g., "Colombo Tech Tower") and press Enter.',
        'Choose your preferred Network Mode and CCTV Mode.',
      ],
      si: [
        'Building Explorer ඉහළ ඇති "Blank" බොත්තම ක්ලික් කරන්න.',
        'ගොඩනැගිල්ලේ නම අසල ඇති පැන්සල් (Rename) අයිකනය ක්ලික් කරන්න.',
        'ඔබේ ගොඩනැගිල්ලේ නම (උදා: "Colombo Tech Tower") ටයිප් කර Enter ඔබන්න.',
        'ඔබ කැමති Network Mode සහ CCTV Mode තෝරන්න.',
      ],
    },
    example: {
      en: 'Creating "Branch Office Kandy" as a blank project with 2 floors and independent department networks.',
      si: 'මහල් 2ක් සහ ස්වාධීන දෙපාර්තමේන්තු ජාල සහිත "Branch Office Kandy" නම් හිස් ව්‍යාපෘතියක් සෑදීම.',
    },
    tips: { en: ['Save early using the green Save button in the top toolbar.'], si: ['ඉහළ toolbar එකේ කොළ පැහැති Save බොත්තමෙන් කලින්ම සුරකින්න.'] },
  },
  {
    id: 'adding-floors',
    number: 4,
    category: 'building-layout',
    title: { en: 'Adding, Reordering & Managing Floors', si: 'මහල් එකතු කිරීම, අනුපිළිවෙල වෙනස් කිරීම සහ කළමනාකරණය' },
    whatItDoes: {
      en: 'Allows adding multiple floors, setting floor dimensions (meters), renaming, reordering up/down, duplicating, or deleting floors with confirmation.',
      si: 'මහල් කිහිපයක් එකතු කිරීමට, මහල් ප්‍රමාණයන් (මීටර් වලින්) සැකසීමට, නම වෙනස් කිරීමට, ඉහළ/පහළ ගෙනයාමට, copy කිරීමට හෝ තහවුරු කිරීමක් සමඟ මකා දැමීමට හැකිය.',
    },
    whyUseful: {
      en: 'Keeping each floor in its own workspace prevents crowding and mirrors real multi-story IDF closets.',
      si: 'සෑම මහලක්ම වෙන වෙනම තබාගැනීමෙන් සැලසුම පිරිසිදුව සහ සැබෑ ගොඩනැගිලි IDF ව්‍යුහයට අනුකූලව පවත්වාගත හැක.',
    },
    whereToFind: {
      en: 'Building Explorer → "+ Floor" button next to "Floors & Departments".',
      si: 'Building Explorer → "Floors & Departments" අසල "+ Floor" බොත්තම.',
    },
    steps: {
      en: [
        'Click "+ Floor".',
        'Enter the floor name (e.g., "First Floor", "Server Floor") and click Add.',
        'Hover or expand the floor to use Move Up/Down, Rename, Duplicate, or Delete buttons.',
        'Click a floor name to open its dedicated Floor Plan view.',
      ],
      si: [
        '"+ Floor" ක්ලික් කරන්න.',
        'මහලේ නම (උදා: "First Floor") ටයිප් කර Add ක්ලික් කරන්න.',
        'මහලක් දිගහැර Move Up/Down, Rename, Duplicate හෝ Delete බොත්තම් භාවිතා කරන්න.',
        'මහලේ Floor Plan දර්ශනය විවෘත කිරීමට මහලේ නම ක්ලික් කරන්න.',
      ],
    },
    example: {
      en: 'Duplicate "First Floor" to instantly create a matching "Second Floor" with independent VLAN IDs.',
      si: '"First Floor" duplicate කර වෙනම VLAN IDs සහිත "Second Floor" එකක් ක්ෂණිකව සාදන්න.',
    },
    tips: { en: ['The Building Overview automatically stacks higher floors on top visually.'], si: ['Building Overview දර්ශනයේ ඉහළ මහල් ස්වයංක්‍රීයව ඉහළින් පෙන්වයි.'] },
  },
  {
    id: 'creating-departments',
    number: 5,
    category: 'building-layout',
    title: { en: 'Creating & Moving Departments', si: 'දෙපාර්තමේන්තු නිර්මාණය කිරීම සහ මහල් අතර මාරු කිරීම' },
    whatItDoes: {
      en: 'Creates independent departments on any floor with unique default VLAN IDs, subnets, and gateways. Supports renaming, duplicating, deleting, and moving departments between floors.',
      si: 'වෙනම VLAN IDs, subnets සහ gateways සහිත ස්වාධීන දෙපාර්තමේන්තු නිර්මාණය කරයි. නම වෙනස් කිරීම, copy කිරීම, මකා දැමීම සහ මහල් අතර මාරු කිරීම කළ හැක.',
    },
    whyUseful: {
      en: 'Accounts, HR, IT, and Security stay cleanly separated in both floor layout and logical network design.',
      si: 'Accounts, HR, IT සහ Security යන දෙපාර්තමේන්තු භෞතිකව සහ ජාලමය වශයෙන් පැහැදිලිව වෙන් කර තබාගත හැක.',
    },
    whereToFind: {
      en: 'Building Explorer → expand a floor → "Dept", OR open Floor Plan → "Add Department".',
      si: 'Building Explorer → මහලක් දිගහැර "Dept", හෝ Floor Plan → "Add Department".',
    },
    steps: {
      en: [
        'Choose a floor and click "Dept" / "Add Department".',
        'Pick a template (Accounts, HR, IT, Reception, Security, etc.) or enter a custom name.',
        'Click Create to open its independent Department Workspace.',
        'To move a department to another floor, select the target floor in the Floor Plan or Explorer move dropdown.',
      ],
      si: [
        'මහලක් තෝරා "Dept" / "Add Department" ක්ලික් කරන්න.',
        'Template එකක් තෝරන්න හෝ අභිරුචි නමක් ඇතුළත් කරන්න.',
        'ස්වාධීන Department Workspace විවෘත කිරීමට Create ක්ලික් කරන්න.',
        'දෙපාර්තමේන්තුවක් වෙනත් මහලකට ගෙනයාමට Move dropdown එකෙන් ඉලක්ක මහල තෝරන්න.',
      ],
    },
    example: {
      en: 'Building → First Floor → Accounts Department gets VLAN 20 (192.168.20.0/24) automatically.',
      si: 'Building → First Floor → Accounts Department සඳහා ස්වයංක්‍රීයව VLAN 20 (192.168.20.0/24) ලබාදෙයි.',
    },
    tips: { en: ['Moving a department keeps all of its internal devices and cables intact.'], si: ['දෙපාර්තමේන්තුවක් වෙනත් මහලකට ගෙනයන විට එහි සියලුම උපකරණ සහ කේබල් නොවෙනස්ව පවතී.'] },
  },
  {
    id: 'creating-rooms',
    number: 6,
    category: 'building-layout',
    title: { en: 'Creating & Managing Rooms', si: 'කාමර නිර්මාණය කිරීම සහ කළමනාකරණය' },
    whatItDoes: {
      en: 'Inside any Department or Central Server Room, create rectangular room boundaries, rename them, resize them, add visual doors/windows, and delete rooms with confirmation.',
      si: 'ඕනෑම දෙපාර්තමේන්තුවක් හෝ Server Room එකක් තුළ කාමර සීමා සෑදීමට, නම වෙනස් කිරීමට, ප්‍රමාණය වෙනස් කිරීමට, දොර/ජනෙල් එකතු කිරීමට සහ තහවුරු කිරීමෙන් මැකීමට හැකිය.',
    },
    whyUseful: {
      en: 'Rooms define physical space so camera blind-spot detection knows which areas lack surveillance coverage.',
      si: 'කාමර සීමා නිසා CCTV ආවරණය නොමැති Blind Spots පහසුවෙන් හඳුනාගත හැක.',
    },
    whereToFind: {
      en: 'Department Workspace or Server Room → Palette tab "ROOM".',
      si: 'Department Workspace හෝ Server Room → Palette "ROOM" ටැබ් එක.',
    },
    steps: {
      en: [
        'Open a Department or the Server Room.',
        'Switch the quick-add palette tab to "ROOM".',
        'Enter a room name (e.g., "Manager Cabin") and click Add Room.',
        'Click the room on the canvas to drag, resize, rename, or add doors/windows from the right Inspector.',
      ],
      si: [
        'දෙපාර්තමේන්තුවක් හෝ Server Room විවෘත කරන්න.',
        'Palette එකේ "ROOM" ටැබ් එක තෝරන්න.',
        'කාමරයේ නම ටයිප් කර Add Room ක්ලික් කරන්න.',
        'Canvas එකේ කාමරය තෝරා drag කිරීම, ප්‍රමාණය වෙනස් කිරීම, දොර/ජනෙල් එකතු කිරීම Inspector එකෙන් කරන්න.',
      ],
    },
    example: {
      en: 'Create "Cash Counter", "Filing Room", and "Patch Zone" inside Accounts Department.',
      si: 'Accounts Department තුළ "Cash Counter", "Filing Room" සහ "Patch Zone" කාමර සෑදීම.',
    },
    tips: { en: ['Turn on Snap-to-Grid for neat architectural wall alignment.'], si: ['කාමර බිත්ති පිළිවෙලට තැබීමට Snap-to-Grid සක්‍රිය කරන්න.'] },
  },
  {
    id: 'designing-floor-plans',
    number: 7,
    category: 'building-layout',
    diagram: 'canvas',
    title: { en: 'Designing 2D Floor Plans (Grid, Zoom & Pan)', si: '2D Floor Plans නිර්මාණය (Grid, Zoom & Pan)' },
    whatItDoes: {
      en: 'Provides an interactive SVG 2D grid canvas with Snap-to-Grid, zoom controls, background drag-to-pan, room resize handles, doors, windows, and live device links.',
      si: 'Snap-to-Grid, zoom පාලන, drag-to-pan, කාමර resize handle, දොරවල්, ජනෙල් සහ සජීවී link රේඛා සහිත 2D SVG canvas එකක් ලබාදෙයි.',
    },
    whyUseful: {
      en: 'Clear spatial layouts make cable estimation, Wi-Fi planning, and CCTV FOV placement accurate and intuitive.',
      si: 'පැහැදිලි 2D සැලසුමක් නිසා කේබල් දිග ඇස්තමේන්තු, Wi-Fi සහ CCTV FOV සැලසුම් කිරීම ඉතා පහසු වේ.',
    },
    whereToFind: {
      en: 'Department Workspace & Central Server Room toolbar.',
      si: 'Department Workspace සහ Central Server Room toolbar එක.',
    },
    steps: {
      en: [
        'Toggle "Grid Snap" to snap moved rooms and devices to 20px increments.',
        'Drag the empty grid background to pan around the floor plan.',
        'Use +, −, and Reset buttons to zoom from 60% up to 200%.',
        'Drag the bottom-right corner handle of a selected room to resize it.',
      ],
      si: [
        'උපකරණ 20px grid එකට පිළිවෙලට සවි කිරීමට "Grid Snap" ක්‍රියාත්මක කරන්න.',
        'Canvas හි හිස් පසුබිම drag කරමින් ඕනෑම පැත්තකට යන්න.',
        '+, − සහ Reset බොත්තම් භාවිතා කර 60% සිට 200% දක්වා zoom කරන්න.',
        'තෝරාගත් කාමරයක පහළ-දකුණු කෙළවර drag කර ප්‍රමාණය වෙනස් කරන්න.',
      ],
    },
    example: {
      en: 'Align 6 workstations in two neat rows inside the Accounts workspace with Snap-to-Grid enabled.',
      si: 'Snap-to-Grid සක්‍රිය කර Accounts කාමරයේ පරිගණක 6ක් පිළිවෙලට පේළි දෙකකට සකස් කිරීම.',
    },
    tips: { en: ['Use Undo/Redo buttons in the top bar if you want to revert a layout change.'], si: ['වෙනසක් ආපසු හැරවීමට ඉහළ Undo/Redo බොත්තම් භාවිතා කරන්න.'] },
  },
  {
    id: 'using-device-library',
    number: 8,
    category: 'network-devices',
    title: { en: 'Using the Categorized Device Library', si: 'වර්ගීකරණය කළ Device Library භාවිතා කිරීම' },
    whatItDoes: {
      en: 'Organizes all supported hardware into clear tabs: End User, Network, Server, Infra, Cameras, Recording, CCTV Net, and Other.',
      si: 'සියලුම උපකරණ End User, Network, Server, Infra, Cameras, Recording, CCTV Net සහ Other ලෙස පැහැදිලිව වර්ගීකරණය කර ඇත.',
    },
    whyUseful: {
      en: 'Lets you quickly drag-and-drop or click-to-place exact devices into any department or server room.',
      si: 'අවශ්‍ය උපකරණ ඉක්මනින් සොයාගෙන drag-and-drop හෝ click කර canvas එකට එකතු කළ හැක.',
    },
    whereToFind: {
      en: 'Palette strip directly above the Department / Server Room canvas.',
      si: 'Department / Server Room canvas එකට ඉහළින් ඇති Palette තීරුව.',
    },
    steps: {
      en: [
        'Select a category tab (e.g., End User, Network, Server, Cameras).',
        'Either click a device button to place it automatically, or drag it onto a specific spot on the canvas.',
        'Click the placed device to edit its name, IP, VLAN, or camera angle in the right Inspector.',
      ],
      si: [
        'අවශ්‍ය වර්ගයේ ටැබ් එක තෝරන්න (උදා: End User, Network, Server, Cameras).',
        'උපකරණය මත click කරන්න හෝ canvas එකේ අවශ්‍ය ස්ථානයට drag කරන්න.',
        'Canvas එකේ තැබූ උපකරණය click කර Inspector එකෙන් එහි නම, IP, VLAN හෝ කැමරා කෝණය වෙනස් කරන්න.',
      ],
    },
    example: {
      en: 'Open Server tab and place a DHCP Server, DNS Server, and File Server inside the Central Server Room.',
      si: 'Server ටැබ් එකෙන් DHCP Server, DNS Server සහ File Server Central Server Room වෙත එකතු කිරීම.',
    },
    tips: { en: ['Every Network and CCTV device placed creates a real simulator object automatically.'], si: ['එකතු කරන සෑම Network සහ CCTV උපකරණයක්ම සැබෑ simulator object එකක් ලෙස නිර්මාණය වේ.'] },
  },
  {
    id: 'adding-desktops',
    number: 9,
    category: 'network-devices',
    title: { en: 'Adding Desktop Computers & Workstations', si: 'Desktop පරිගණක සහ Workstations එකතු කිරීම' },
    whatItDoes: {
      en: 'Places real simulated PC hosts (with Ethernet NIC, IPv4, Subnet Mask, Default Gateway, DNS, and simulated MAC address).',
      si: 'Ethernet NIC, IPv4, Subnet Mask, Default Gateway, DNS සහ MAC ලිපිනයක් සහිත සැබෑ simulated PC උපකරණ එකතු කරයි.',
    },
    whyUseful: {
      en: 'Workstations are the endpoints used to test department LANs, VLAN isolation, DHCP, and ping connectivity.',
      si: 'දෙපාර්තමේන්තු LAN, VLAN වෙන්කිරීම්, DHCP සහ ping පරීක්ෂණ සිදුකරන්නේ මෙම පරිගණක හරහාය.',
    },
    whereToFind: { en: 'Palette → End User → Desktop PC / Workstation.', si: 'Palette → End User → Desktop PC / Workstation.' },
    steps: {
      en: ['Open the target department workspace.', 'Click or drag "Desktop PC" onto a room.', 'Select the PC and set its IPv4 address (e.g., 192.168.20.10) and gateway (192.168.20.1).', 'Connect it to the department access switch.'],
      si: ['අදාළ දෙපාර්තමේන්තුව විවෘත කරන්න.', '"Desktop PC" ක්ලික් කරන්න හෝ කාමරයට drag කරන්න.', 'PC එක තෝරා IP ලිපිනය (192.168.20.10) සහ gateway (192.168.20.1) සකසන්න.', 'දෙපාර්තමේන්තු access switch එකට සම්බන්ධ කරන්න.'],
    },
    example: { en: 'Assign ACC-PC1 = 192.168.20.10 and ACC-PC2 = 192.168.20.11 inside Accounts VLAN 20.', si: 'Accounts VLAN 20 තුළ ACC-PC1 = 192.168.20.10 සහ ACC-PC2 = 192.168.20.11 ලෙස සැකසීම.' },
    tips: { en: ['Ensure every PC has a unique IP address to avoid duplicate-IP validation errors.'], si: ['Duplicate IP දෝෂ වැළැක්වීමට සෑම පරිගණකයකටම වෙනම IP ලිපිනයක් ලබාදෙන්න.'] },
  },
  {
    id: 'adding-laptops',
    number: 10,
    category: 'network-devices',
    title: { en: 'Adding Laptops', si: 'Laptops එකතු කිරීම' },
    whatItDoes: { en: 'Adds mobile client laptops supporting wired Ethernet and Wi-Fi connections.', si: 'Ethernet සහ Wi-Fi සම්බන්ධතා දෙකටම සහාය දක්වන ජංගම laptops එකතු කරයි.' },
    whyUseful: { en: 'Ideal for meeting rooms, management cabins, and wireless coverage planning.', si: 'Meeting room, management කාමර සහ Wi-Fi සැලසුම් සඳහා වඩාත් සුදුසුය.' },
    whereToFind: { en: 'Palette → End User → Laptop.', si: 'Palette → End User → Laptop.' },
    steps: { en: ['Select End User tab.', 'Place Laptop inside the department.', 'Assign IP or enable DHCP in the full Network Simulator if needed.', 'Connect via Ethernet to a switch or wirelessly to an AP.'], si: ['End User ටැබ් එක තෝරන්න.', 'Laptop එක දෙපාර්තමේන්තුවට එකතු කරන්න.', 'IP සකසන්න හෝ Network Simulator හරහා DHCP භාවිතා කරන්න.', 'Switch එකකට හෝ Wi-Fi AP එකකට සම්බන්ධ කරන්න.'] },
    example: { en: 'Place 2 laptops in the Second Floor Meeting Room connected to MTG-WiFi-AP.', si: 'Second Floor Meeting Room එකේ MTG-WiFi-AP එකට සම්බන්ධ කළ laptops 2ක් තැබීම.' },
    tips: { en: ['Use static IPs for quick ping checks inside the Office Builder.'], si: ['ඉක්මන් ping පරීක්ෂණ සඳහා static IP භාවිතා කරන්න.'] },
  },
  {
    id: 'adding-printers',
    number: 11,
    category: 'network-devices',
    title: { en: 'Adding Network Printers & IP Phones', si: 'Network Printers සහ IP Phones එකතු කිරීම' },
    whatItDoes: { en: 'Places shared department network printers and VoIP IP phones onto your floor plan.', si: 'බෙදාගත් ජාල මුද්‍රණ යන්ත්‍ර සහ VoIP IP දුරකථන සැලසුමට එකතු කරයි.' },
    whyUseful: { en: 'Helps plan wall outlets, switch port capacity, and department IP reservations.', si: 'Wall outlets, switch port ප්‍රමාණය සහ IP ලිපින වෙන්කිරීම සැලසුම් කිරීමට උපකාරී වේ.' },
    whereToFind: { en: 'Palette → End User → Network Printer / IP Phone.', si: 'Palette → End User → Network Printer / IP Phone.' },
    steps: { en: ['Open the department.', 'Place Network Printer or IP Phone.', 'Assign a static IP such as 192.168.20.50 (conventionally separated from PCs).', 'Link it to the department switch.'], si: ['දෙපාර්තමේන්තුව විවෘත කරන්න.', 'Network Printer හෝ IP Phone එකතු කරන්න.', 'PCs වලින් වෙන් කර 192.168.20.50 වැනි static IP එකක් ලබාදෙන්න.', 'Switch එකට සම්බන්ධ කරන්න.'] },
    example: { en: 'Give Accounts Department a shared printer at 192.168.20.50 reachable by all Accounts PCs.', si: 'Accounts PC සියල්ලටම භාවිතා කළ හැකි 192.168.20.50 IP සහිත මුද්‍රණ යන්ත්‍රයක් සැකසීම.' },
    tips: { en: ['Reserve .50–.60 for printers inside each /24 department subnet.'], si: ['සෑම /24 subnet එකකම .50–.60 පරාසය printers සඳහා වෙන් කර තබන්න.'] },
  },
  {
    id: 'adding-switches',
    number: 12,
    category: 'network-devices',
    title: { en: 'Adding Switches (Managed, Unmanaged, L2 & L3)', si: 'Switches එකතු කිරීම (Managed, Unmanaged, L2 & L3)' },
    whatItDoes: { en: 'Provides Layer 2 access switches for departments and Layer 3 distribution/core switches for inter-VLAN routing and floor aggregation.', si: 'දෙපාර්තමේන්තු සඳහා Layer 2 switches සහ මහල්/VLAN routing සඳහා Layer 3 distribution/core switches ලබාදෙයි.' },
    whyUseful: { en: 'Real switch port limits are enforced when connecting cables—just like physical 8/16/24/48-port switches.', si: 'සැබෑ switch port සීමාවන් (8/16/24/48) මෙහිදී නිවැරදිව පරීක්ෂා කෙරේ.' },
    whereToFind: { en: 'Palette → Network → Managed Switch (L2), Unmanaged Switch, Layer 3 Core/Dist SW.', si: 'Palette → Network → Managed Switch (L2), Unmanaged Switch, Layer 3 Core/Dist SW.' },
    steps: { en: ['Place an L2 switch inside each department.', 'Place an L3 distribution switch inside each floor IDF closet.', 'Place an L3 core switch in the Central Server Room.', 'Inspect or adjust port counts in the Inspector / full Network Simulator.'], si: ['සෑම දෙපාර්තමේන්තුවකම L2 switch එකක් තබන්න.', 'සෑම මහලකම IDF එකේ L3 distribution switch එකක් තබන්න.', 'Central Server Room හි L3 core switch එකක් තබන්න.', 'Inspector හෝ Network Simulator තුළ port සැකසුම් බලන්න.'] },
    example: { en: 'ACC-ACC-SW (L2) → FL1-DIST-SW (L3) → HQ-Core-SW-L3.', si: 'ACC-ACC-SW (L2) → FL1-DIST-SW (L3) → HQ-Core-SW-L3.' },
    tips: { en: ['Always keep at least 20% spare ports on access switches for future staff growth.'], si: ['අනාගත අවශ්‍යතා සඳහා switch ports 20%ක් පමණ අමතරව ඉතිරි කරන්න.'] },
  },
  {
    id: 'adding-routers',
    number: 13,
    category: 'network-devices',
    title: { en: 'Adding Routers & Wireless Routers', si: 'Routers සහ Wireless Routers එකතු කිරීම' },
    whatItDoes: { en: 'Routes packets between different IP subnets, connects your office to ISP/WAN gateways, and supports NAT/DHCP in the simulator.', si: 'විවිධ IP subnets අතර packets ගමන් කරවීම, ISP/WAN සම්බන්ධ කිරීම සහ NAT/DHCP සේවා සඳහා භාවිතා කරයි.' },
    whyUseful: { en: 'Essential for internet edge design and connecting isolated office subnets together.', si: 'අන්තර්ජාල සීමාව (edge) සැලසුම් කිරීමට සහ වෙනස් subnets සම්බන්ධ කිරීමට අත්‍යවශ්‍ය වේ.' },
    whereToFind: { en: 'Palette → Network → Router / Wireless Router.', si: 'Palette → Network → Router / Wireless Router.' },
    steps: { en: ['Place a Router in the Central Server Room or branch floor.', 'Configure its LAN interface IP (e.g., 192.168.99.1).', 'Link it to your Firewall or Core L3 switch.', 'Open the full Network Simulator for static routes, RIP, or OSPF CLI commands.'], si: ['Central Server Room හි Router එකක් තබන්න.', 'LAN interface IP එක (192.168.99.1) සකසන්න.', 'Firewall හෝ Core L3 switch එකට සම්බන්ධ කරන්න.', 'Static routes, RIP හෝ OSPF CLI සඳහා Network Simulator විවෘත කරන්න.'] },
    example: { en: 'HQ-Edge-Router (192.168.99.1) connecting to HQ-Firewall and ISP modem.', si: 'HQ-Firewall සහ ISP modem එකට සම්බන්ධ කළ HQ-Edge-Router (192.168.99.1).' },
    tips: { en: ['Ensure PC Default Gateways match the router or L3 SVI IP on that subnet.'], si: ['PC Default Gateway එක එම subnet එකේ router හෝ L3 SVI IP එකට සමාන විය යුතුය.'] },
  },
  {
    id: 'adding-firewalls',
    number: 14,
    category: 'network-devices',
    title: { en: 'Adding Firewalls & Security Appliances', si: 'Firewalls සහ ආරක්ෂක උපකරණ එකතු කිරීම' },
    whatItDoes: { en: 'Places a perimeter or internal firewall between your edge router and core switch to model ACL traffic filtering.', si: 'Edge router සහ core switch අතර ආරක්ෂිත පවුරක් (firewall) තබා ACL traffic පෙරහන නිරූපණය කරයි.' },
    whyUseful: { en: 'Separates untrusted internet traffic from internal departments and CCTV subnets.', si: 'බාහිර අන්තර්ජාලයෙන් අභ්‍යන්තර දෙපාර්තමේන්තු සහ CCTV ජාල ආරක්ෂා කරයි.' },
    whereToFind: { en: 'Palette → Network → Firewall.', si: 'Palette → Network → Firewall.' },
    steps: { en: ['Place a Firewall in the Central Server Room.', 'Connect Edge Router → Firewall → Core Switch.', 'Launch Network Simulator to configure detailed ACL Permit/Deny rules.'], si: ['Central Server Room හි Firewall එකක් තබන්න.', 'Edge Router → Firewall → Core Switch ලෙස සම්බන්ධ කරන්න.', 'ACL Permit/Deny නීති සැකසීමට Network Simulator විවෘත කරන්න.'] },
    example: { en: 'Block Guest Wi-Fi traffic from reaching Accounts subnet (192.168.20.0/24).', si: 'Guest Wi-Fi මඟින් Accounts ජාලයට (192.168.20.0/24) පිවිසීම අවහිර කිරීම.' },
    tips: { en: ['Never expose NVR management interfaces directly to the public internet without VPN/firewall rules.'], si: ['VPN/firewall නීති නොමැතිව NVR එක කෙලින්ම අන්තර්ජාලයට විවෘත නොකරන්න.'] },
  },
  {
    id: 'adding-aps',
    number: 15,
    category: 'network-devices',
    title: { en: 'Adding Wireless Access Points (APs)', si: 'Wireless Access Points (APs) එකතු කිරීම' },
    whatItDoes: { en: 'Places Wi-Fi access points across departments and meeting rooms connected by Ethernet to department switches.', si: 'දෙපාර්තමේන්තු සහ meeting rooms වල Wi-Fi APs තබා Ethernet හරහා switches වලට සම්බන්ධ කරයි.' },
    whyUseful: { en: 'Helps visualize wireless coverage distribution across multi-floor offices.', si: 'මහල් කිහිපයක Wi-Fi ආවරණය බෙදා හැරීම පැහැදිලිව දැකගත හැක.' },
    whereToFind: { en: 'Palette → Network → Wireless AP.', si: 'Palette → Network → Wireless AP.' },
    steps: { en: ['Open a department workspace.', 'Place an Access Point near the center of the workspace.', 'Connect the AP to the department access switch.', 'Use the full Network Simulator to configure SSID and WPA2-PSK security.'], si: ['දෙපාර්තමේන්තුව විවෘත කරන්න.', 'කාමරයේ මැදට වන්නට AP එකක් තබන්න.', 'AP එක දෙපාර්තමේන්තු switch එකට සම්බන්ධ කරන්න.', 'SSID සහ WPA2-PSK සැකසීමට Network Simulator විවෘත කරන්න.'] },
    example: { en: 'One AP in Reception (REC-WiFi-AP) and one in Meeting Room (MTG-WiFi-AP).', si: 'Reception එකේ REC-WiFi-AP සහ Meeting Room එකේ MTG-WiFi-AP ලෙස AP දෙකක් තැබීම.' },
    tips: { en: ['Avoid stacking APs directly above each other on adjacent floors to minimize channel interference.'], si: ['Channel interference අවම කිරීමට යාබද මහල්වල APs එකම තැනක සිරස්ව නොතබන්න.'] },
  },
  {
    id: 'adding-servers',
    number: 16,
    category: 'network-devices',
    title: { en: 'Adding Servers (Web, File, DHCP, DNS, DB, DC)', si: 'Servers එකතු කිරීම (Web, File, DHCP, DNS, DB, DC)' },
    whatItDoes: { en: 'Adds real simulated enterprise server devices tagged for specific roles: Web, File, DHCP, DNS, Database, Application, Domain Controller, or Storage.', si: 'Web, File, DHCP, DNS, Database, Application, Domain Controller සහ Storage යන භූමිකාවන් සහිත simulated server උපකරණ එකතු කරයි.' },
    whyUseful: { en: 'Centralized servers simplify user authentication, IP assignment, and shared storage across all departments.', si: 'සියලුම දෙපාර්තමේන්තු වලට IP ලබාදීම, DNS සහ ගොනු බෙදාගැනීම පහසුවෙන් කළමනාකරණය කළ හැක.' },
    whereToFind: { en: 'Palette → Server tab.', si: 'Palette → Server ටැබ් එක.' },
    steps: { en: ['Open Central Server Room (or a department for distributed servers).', 'Select the Server tab and place needed server roles.', 'Assign static server IPs (e.g., 192.168.99.10).', 'Connect each server to the Core Switch.'], si: ['Central Server Room විවෘත කරන්න.', 'Server ටැබ් එකෙන් අවශ්‍ය server භූමිකා තෝරන්න.', 'Static IP ලිපින (192.168.99.10) ලබාදෙන්න.', 'Core Switch එකට සම්බන්ධ කරන්න.'] },
    example: { en: 'HQ-DC-DNS-DHCP (192.168.99.10) serving all 4 floors.', si: 'මහල් 4ටම සේවා සපයන HQ-DC-DNS-DHCP (192.168.99.10).' },
    tips: { en: ['Always assign static IPs to servers—never leave a DHCP/DNS server on dynamic addressing.'], si: ['Servers වලට සැමවිටම static IP ලිපින ලබාදෙන්න.'] },
  },
  {
    id: 'racks-patch-panels',
    number: 17,
    category: 'network-devices',
    title: { en: 'Network Racks, Patch Panels, Fiber Boxes & UPS', si: 'Network Racks, Patch Panels, Fiber Boxes සහ UPS' },
    whatItDoes: { en: 'Adds structured physical infrastructure planning items—racks, cabinets, patch panels, fiber termination boxes, wall outlets, and UPS backups.', si: 'Network racks, cabinets, patch panels, fiber termination boxes, wall outlets සහ UPS වැනි භෞතික සැලසුම් උපකරණ එකතු කරයි.' },
    whyUseful: { en: 'Documents real rack space, structured cabling terminations, and power backup needs for installation reports.', si: 'ස්ථාපන වාර්තා සඳහා rack ස්ථාන, cabling termination සහ UPS බල අවශ්‍යතා සටහන් කරගැනීමට උපකාරී වේ.' },
    whereToFind: { en: 'Palette → Infra tab.', si: 'Palette → Infra ටැබ් එක.' },
    steps: { en: ['Switch Palette to "Infra".', 'Place Racks, Patch Panels, Fiber Termination Boxes, and UPS units inside your Server Room or IDF zones.', 'Include them automatically in your Inventory PDF report.'], si: ['Palette එක "Infra" වෙත මාරු කරන්න.', 'Server Room හෝ IDF කාමරය තුළ Racks, Patch Panels, Fiber Boxes සහ UPS තබන්න.', 'Inventory PDF වාර්තාවේ ඒවා ස්වයංක්‍රීයව ඇතුළත් වේ.'] },
    example: { en: 'Place RACK-42U-A, Patch Panel 48P, Fiber Term Box, and UPS-10kVA inside Central Server Room.', si: 'Central Server Room තුළ RACK-42U-A, Patch Panel, Fiber Box සහ UPS-10kVA තැබීම.' },
    tips: { en: ['Infrared/ups units should protect Core switches, Servers, and NVRs from power outages.'], si: ['විදුලිය විසන්ධි වීමකදී Core switches, Servers සහ NVRs ආරක්ෂා කිරීමට UPS අත්‍යවශ්‍යය.'] },
  },
  {
    id: 'adding-cctv-cameras',
    number: 18,
    category: 'cctv-system',
    diagram: 'fov',
    title: { en: 'Adding CCTV Cameras (Simulated)', si: 'CCTV කැමරා එකතු කිරීම (Simulated)' },
    whatItDoes: { en: 'Places simulated IP Dome, Bullet, Turret, PTZ, Indoor, and Outdoor cameras with configurable aiming angle, FOV, and range.', si: 'කෝණය, FOV සහ දුර සැකසිය හැකි simulated IP Dome, Bullet, Turret, PTZ, Indoor සහ Outdoor කැමරා එකතු කරයි.' },
    whyUseful: { en: 'Lets you plan full visual security coverage alongside your network cabling before physical installation.', si: 'භෞතික ස්ථාපනයකට පෙර ජාල කේබල් සමඟම ආරක්ෂක කැමරා ආවරණය සැලසුම් කළ හැක.' },
    whereToFind: { en: 'Palette → Cameras tab.', si: 'Palette → Cameras ටැබ් එක.' },
    steps: { en: ['Open a Department or Server Room.', 'Open the Cameras tab and place cameras at room corners or entrances.', 'Select each camera to assign its CCTV VLAN 50 IP (e.g., 192.168.50.101).', 'Link it to a PoE switch or NVR using "Link CCTV".'], si: ['දෙපාර්තමේන්තුවක් හෝ Server Room විවෘත කරන්න.', 'Cameras ටැබ් එකෙන් කැමරා කාමර කෙළවරවල හෝ දොරටු අසල තබන්න.', 'එක් එක් කැමරාවට VLAN 50 IP (192.168.50.101) ලබාදෙන්න.', '"Link CCTV" මඟින් PoE switch හෝ NVR එකකට සම්බන්ධ කරන්න.'] },
    example: { en: 'Place 2 dome cameras covering Accounts cash counter and filing room.', si: 'Accounts මුදල් කවුන්ටරය සහ ගොනු කාමරය ආවරණය වන පරිදි dome කැමරා 2ක් තැබීම.' },
    tips: { en: ['Note: All camera previews and recording status are simulated—not live hardware streams.'], si: ['සටහන: සියලුම කැමරා දර්ශන සහ recording තත්ත්ව simulated පමණි.'] },
  },
  {
    id: 'camera-types',
    number: 19,
    category: 'cctv-system',
    title: { en: 'Understanding Camera Types', si: 'කැමරා වර්ග හඳුනාගැනීම' },
    whatItDoes: { en: 'Explains when to select Dome, Bullet, Turret, PTZ, Indoor, or Outdoor cameras in your office design.', si: 'කාර්යාල සැලසුමකදී Dome, Bullet, Turret, PTZ, Indoor හෝ Outdoor කැමරා තෝරාගත යුතු අවස්ථා පැහැදිලි කරයි.' },
    whyUseful: { en: 'Choosing the right housing ensures realistic coverage distance, vandal resistance, and weather rating.', si: 'නිවැරදි කැමරා වර්ගය තෝරාගැනීමෙන් වඩා හොඳ ආවරණයක් සහ ආරක්ෂාවක් ලැබේ.' },
    whereToFind: { en: 'Palette → Cameras tab.', si: 'Palette → Cameras ටැබ් එක.' },
    steps: { en: ['Use Dome/Turret cameras for indoor ceilings, reception, and offices.', 'Use Bullet/Outdoor cameras for long corridors, entrances, and parking perimeters.', 'Use PTZ cameras where wide-area panning and zoom are required (e.g., warehouses, parking lots).'], si: ['ගෘහස්ථ සිවිලිම්, reception සහ කාර්යාල සඳහා Dome/Turret තෝරන්න.', 'දිගු කොරිඩෝ, පිවිසුම් සහ වාහන නැවතුම් සඳහා Bullet/Outdoor තෝරන්න.', 'විශාල ප්‍රදේශ සහ zoom අවශ්‍ය තැන් (warehouse, parking) සඳහා PTZ භාවිතා කරන්න.'] },
    example: { en: 'IP Dome in HR Office, IP Bullet at Warehouse door, PTZ covering the loading bay.', si: 'HR හි IP Dome, Warehouse දොරටුවේ IP Bullet, සහ පැටවුම් අංගනයේ PTZ කැමරාවක්.' },
    tips: { en: ['PTZ cameras consume more PoE wattage than fixed domes—check the PoE tab in the Inspector!'], si: ['PTZ කැමරා වැඩි PoE බලයක් භාවිතා කරන නිසා Inspector හි PoE ටැබ් එක පරීක්ෂා කරන්න!'] },
  },
  {
    id: 'camera-placement-angles',
    number: 20,
    category: 'cctv-system',
    diagram: 'fov',
    title: { en: 'Camera Placement, FOV Angles & Blind Spots', si: 'කැමරා ස්ථානගත කිරීම, FOV කෝණ සහ Blind Spots' },
    whatItDoes: { en: 'Displays translucent Field-of-View (FOV) cones on the floor plan and highlights overlapping cameras and uncovered ("Blind Spot") rooms.', si: 'Floor plan මත කැමරා FOV කෝණ පෙන්වමින් අතිච්ඡාදනය වන කැමරා සහ ආවරණය නොමැති Blind Spot කාමර හඳුනාගනී.' },
    whyUseful: { en: 'Prevents dead zones at doorways and cash counters while avoiding unnecessary duplicate cameras.', si: 'දොරටු සහ වැදගත් තැන් වල blind spots ඇතිවීම වළක්වා අනවශ්‍ය කැමරා වියදම් අඩු කරයි.' },
    whereToFind: { en: 'Department Canvas → toggle "FOV" + select camera → Inspector sliders.', si: 'Department Canvas → "FOV" toggle + කැමරාව තෝරා Inspector sliders.' },
    steps: { en: ['Click any placed camera on the canvas.', 'Adjust Aim Angle (0°–360°), FOV (30°–140°), and Range (4m–40m) sliders in the right Inspector.', 'Use the Rotate button in the canvas toolbar for quick 30° turns.', 'Check the amber warning pill at the bottom-right for overlaps and blind spots.'], si: ['Canvas එකේ කැමරාවක් ක්ලික් කරන්න.', 'දකුණු Inspector එකේ Aim Angle, FOV සහ Range sliders සකසන්න.', 'ඉක්මනින් 30° කරකැවීමට canvas toolbar හි Rotate බොත්තම ඔබන්න.', 'පහළ-දකුණු කෙළවරේ පෙන්වන overlaps සහ blind spots අනතුරු ඇඟවීම් බලන්න.'] },
    example: { en: 'Mount two corner dome cameras at 35° and 215° so their FOV cones cover the entire room entrance.', si: 'මුළු කාමරයම ආවරණය වන පරිදි කෙළවරවල් දෙකක කැමරා 35° සහ 215° කෝණවලට යොමු කිරීම.' },
    tips: { en: ['Aim cameras away from bright exterior windows to minimize backlight glare in real installations.'], si: ['සැබෑ ස්ථාපනයකදී අධික හිරු එළිය ඇති ජනෙල් දෙසට කැමරා කෙලින්ම යොමු නොකරන්න.'] },
  },
];
