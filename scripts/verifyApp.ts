import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ACADEMY_COURSES, ALL_LESSONS, searchAcademyLessons } from '../src/data/curriculum';
import { calculateSubnetDetails, calculateVlsm } from '../src/engine/ipUtils';
import { buildLabTopology, validateLabTopology } from '../src/engine/labValidator';
import { simulatePing } from '../src/engine/simulationEngine';
import {
  applyLessonCompletionToProgress,
  generateVerificationCode,
} from '../src/services/academyService';
import { buildUserProfilePayload } from '../src/services/authService';
import {
  classifyFirebaseError,
  firebaseConfig,
  sanitizeForFirestore,
  timestampToMillis,
} from '../src/services/firebase';
import {
  buildCloudProjectDocument,
  createNewProject,
  getDeterministicMigratedId,
} from '../src/services/projectService';
import { createEmptyLearningProgress } from '../src/types/academy';

let passedCount = 0;
function test(name: string, fn: () => void) {
  fn();
  passedCount += 1;
  console.log(`PASS: ${name}`);
}

// 1. Firebase & Firestore Data Integrity Tests
test('Firebase configuration matches netlab-7c157 exactly', () => {
  assert.equal(firebaseConfig.projectId, 'netlab-7c157');
  assert.equal(firebaseConfig.authDomain, 'netlab-7c157.firebaseapp.com');
  assert.ok(firebaseConfig.apiKey.length > 10);
});

test('buildUserProfilePayload initializes student profile without sensitive fields', () => {
  const payload = buildUserProfilePayload('uid-123', 'student@prasatek.com', 'Kasun Perera', 'si');
  assert.equal(payload.uid, 'uid-123');
  assert.equal(payload.role, 'student');
  assert.equal(payload.preferredLanguage, 'si');
  assert.equal('password' in payload, false);
  assert.deepEqual(payload.learningProgress.completedLessons, []);
});

test('sanitizeForFirestore recursively removes undefined fields', () => {
  const cleaned = sanitizeForFirestore({
    a: 1,
    b: undefined,
    nested: { ok: 'yes', drop: undefined },
    arr: [1, undefined, { x: 'keep', y: undefined }],
  });
  assert.equal('b' in cleaned, false);
  assert.equal('drop' in cleaned.nested, false);
  assert.equal(cleaned.arr.length, 2);
  assert.equal('y' in (cleaned.arr[1] as Record<string, unknown>), false);
});

test('timestampToMillis normalizes numbers and Timestamp-like objects', () => {
  assert.equal(timestampToMillis(1700000000000), 1700000000000);
  assert.equal(
    timestampToMillis({ toMillis: () => 1700000123456 }),
    1700000123456
  );
});

test('classifyFirebaseError maps key Firestore errors cleanly in EN & SI', () => {
  const perm = classifyFirebaseError({ code: 'permission-denied', message: 'Denied' }, 'en');
  assert.match(perm, /Permission denied/i);

  const permSi = classifyFirebaseError({ code: 'permission-denied', message: 'Denied' }, 'si');
  assert.match(permSi, /අවසරය/);

  const offline = classifyFirebaseError({ code: 'unavailable', message: 'Offline' }, 'en');
  assert.match(offline, /offline/i);
  const permPath = classifyFirebaseError(
    { code: 'permission-denied', message: 'Denied' },
    'en',
    'users/u1/projects/p1'
  );
  assert.match(permPath, /users\/u1\/projects\/p1/);
});

test('buildCloudProjectDocument preserves complete topology & deterministic migration IDs', () => {
  const draft = createNewProject('Lab Topology', 'Desc', buildLabTopology('lab-l1-lan-ping'), 'cloud', 'u-1', 'a@b.com');
  draft.simulationSettings = { mode: 'simulation', speed: 2, gridSnap: false };
  const { firestorePayload } = buildCloudProjectDocument('u-1', draft, 'Unit test', true);
  assert.equal(firestorePayload.ownerId, 'u-1');
  assert.equal(firestorePayload.projectId, draft.id);
  assert.equal(firestorePayload.id, draft.id);
  assert.ok(Array.isArray(firestorePayload.devices) && firestorePayload.devices.length === 3);
  assert.ok(Array.isArray(firestorePayload.connections));
  assert.deepEqual(firestorePayload.simulationSettings, { mode: 'simulation', speed: 2, gridSnap: false });
  assert.equal(getDeterministicMigratedId('proj_abc'), 'mig_proj_abc');
  assert.equal(getDeterministicMigratedId('mig_proj_abc'), 'mig_proj_abc');
});

test('firestore.rules enforces Custom Claim RBAC, subcollections, and password bans', () => {
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /request\.auth\.token\.admin\s*==\s*true/);
  assert.match(rules, /!\('password' in request\.resource\.data\)/);
  assert.match(rules, /match \/users\/\{uid\}/);
  assert.match(rules, /match \/progress\/\{progressId\}/);
  assert.match(rules, /match \/bookmarks\/\{bookmarkId\}/);
  assert.match(rules, /match \/notes\/\{noteId\}/);
  assert.match(rules, /match \/quizResults\/\{resultId\}/);
  assert.match(rules, /match \/certificates\/\{certId\}/);
  assert.match(rules, /match \/sharedProjects\/\{projectId\}/);
  assert.match(rules, /match \/courses\/\{courseId\}/);
  assert.match(rules, /match \/lessons\/\{lessonId\}/);
  assert.match(rules, /match \/quizzes\/\{quizId\}/);
});

// 2. Bilingual 10-Level 90-Lesson Curriculum Integrity Tests
test('Curriculum contains exactly 10 levels and 90 complete bilingual lessons', () => {
  assert.equal(ACADEMY_COURSES.length, 10);
  assert.equal(ALL_LESSONS.length, 90);

  const seenIds = new Set<string>();
  for (const lesson of ALL_LESSONS) {
    assert.ok(!seenIds.has(lesson.id), `Duplicate lesson id: ${lesson.id}`);
    seenIds.add(lesson.id);
    assert.ok(lesson.title.en.length > 3);
    assert.ok(lesson.title.si.length > 3);
    assert.equal(lesson.objectives.length, 3);
    assert.ok(lesson.explanationEn.length > 30);
    assert.ok(lesson.explanationSi.length > 30);
    assert.ok(lesson.keyTerms.length >= 1);
    assert.ok(lesson.quiz.length >= 1);
  }
});

test('Bilingual lesson search finds lessons in both English and Sinhala', () => {
  const enHits = searchAcademyLessons('OSPF', 'en');
  const siHits = searchAcademyLessons('ජාල', 'si');
  assert.ok(enHits.length >= 1);
  assert.ok(siHits.length >= 1);
});

test('Progress tracker & certificate verification code generation work accurately', () => {
  const empty = createEmptyLearningProgress();
  const next = applyLessonCompletionToProgress(empty, 'l1-01', [], 25);
  assert.deepEqual(next.completedLessons, ['l1-01']);
  assert.equal(next.totalPoints, 25);
  assert.ok(next.achievements.includes('first-lesson'));

  const code = generateVerificationCode('uid123', 'level-1');
  assert.match(code, /^PTN-LEVEL1-[A-Z0-9]{6,}$/);
});

// 3. Honest Interactive Lab Validator Tests (must fail before fix & pass after real fix)
test('Lab L1 (LAN Ping) fails initially when PC-2 has no IP, passes after IP + cable fix', () => {
  const topo = buildLabTopology('lab-l1-lan-ping');
  const before = validateLabTopology('val-l1-lan-ping', topo, 'en');
  assert.equal(before.passed, false);

  const pc2 = topo.devices.find((d) => d.name === 'PC-2')!;
  const sw = topo.devices.find((d) => d.name === 'SW-Academy')!;
  pc2.interfaces[0].ipAddress = '192.168.10.20';
  pc2.interfaces[0].subnetMask = '255.255.255.0';
  topo.connections.push({
    id: 'l-pc2-sw',
    sourceDeviceId: pc2.id,
    sourceInterfaceId: pc2.interfaces[0].id,
    targetDeviceId: sw.id,
    targetInterfaceId: sw.interfaces[1].id,
    cableType: 'straight-through',
  });

  const after = validateLabTopology('val-l1-lan-ping', topo, 'en');
  assert.equal(after.passed, true);
});

test('Lab L4 (Subnetting /26) detects mismatch and passes once aligned to 192.168.50.20/26', () => {
  const topo = buildLabTopology('lab-l4-subnetting');
  assert.equal(validateLabTopology('val-l4-subnetting', topo, 'en').passed, false);

  const pcB = topo.devices.find((d) => d.name === 'HR-PC2')!;
  pcB.interfaces[0].ipAddress = '192.168.50.20';
  assert.equal(validateLabTopology('val-l4-subnetting', topo, 'en').passed, true);
});

test('Lab L5 (VLAN 10) enforces VLAN segmentation then passes when Fa0/2 joins VLAN 10', () => {
  const topo = buildLabTopology('lab-l5-vlan');
  assert.equal(validateLabTopology('val-l5-vlan', topo, 'en').passed, false);

  const sw = topo.devices.find((d) => d.name === 'SW-Core-VLAN')!;
  sw.interfaces[1].accessVlan = 10;
  assert.equal(validateLabTopology('val-l5-vlan', topo, 'en').passed, true);
});

test('Lab L6 (Static Routing) passes when R1 receives static route to 192.168.2.0/24', () => {
  const topo = buildLabTopology('lab-l6-static-routing');
  assert.equal(validateLabTopology('val-l6-static-routing', topo, 'en').passed, false);

  const r1 = topo.devices.find((d) => d.name === 'R1')!;
  r1.staticRoutes.push({
    id: 'rt-test',
    destination: '192.168.2.0',
    subnetMask: '255.255.255.0',
    nextHop: '10.0.0.2',
    metric: 1,
    protocol: 'static',
  });
  assert.equal(validateLabTopology('val-l6-static-routing', topo, 'en').passed, true);
});

test('Lab L7 (DHCP & DNS) passes once Server DHCP enabled & Client DNS configured', () => {
  const topo = buildLabTopology('lab-l7-dhcp-dns');
  assert.equal(validateLabTopology('val-l7-dhcp-dns', topo, 'en').passed, false);

  const srv = topo.devices.find((d) => d.type === 'server')!;
  const pc = topo.devices.find((d) => d.type === 'pc')!;
  if (srv.serverServices) srv.serverServices.dhcp.enabled = true;
  pc.dnsServer = '192.168.20.10';
  assert.equal(validateLabTopology('val-l7-dhcp-dns', topo, 'en').passed, true);
});

test('Lab L8 (Wireless WPA2) fails while Open/mismatched and passes once WPA2 + SSID match', () => {
  const topo = buildLabTopology('lab-l8-wireless');
  assert.equal(validateLabTopology('val-l8-wireless', topo, 'en').passed, false);

  const ap = topo.devices.find((d) => d.type === 'access-point')!;
  const laptop = topo.devices.find((d) => d.type === 'laptop')!;
  ap.wirelessConfig = {
    enabled: true,
    ssid: 'PrasaTek-Corp',
    security: 'wpa2',
    passphrase: 'NetLabSecure2026',
    channel: 6,
  };
  laptop.wirelessClient = {
    ssid: 'PrasaTek-Corp',
    passphrase: 'NetLabSecure2026',
  };
  assert.equal(validateLabTopology('val-l8-wireless', topo, 'en').passed, true);
});

test('Lab L9 (Firewall ACL) permits Ping before ACL, blocks Ping after Deny ICMP rule', () => {
  const topo = buildLabTopology('lab-l9-firewall-acl');
  assert.equal(validateLabTopology('val-l9-firewall-acl', topo, 'en').passed, false);

  const fw = topo.devices.find((d) => d.type === 'firewall')!;
  fw.acls = [
    {
      id: 'acl-deny-ext-icmp',
      type: 'extended',
      action: 'deny',
      protocol: 'icmp',
      srcIp: '203.0.113.0',
      srcMask: '255.255.255.0',
      dstIp: '192.168.100.0',
      dstMask: '255.255.255.0',
      direction: 'in',
    },
  ];
  assert.equal(validateLabTopology('val-l9-firewall-acl', topo, 'en').passed, true);
});

test('Lab L10 (Enterprise Capstone) passes once Staff-WS1 DNS points to Campus-DC1', () => {
  const topo = buildLabTopology('lab-l10-enterprise');
  assert.equal(validateLabTopology('val-l10-enterprise', topo, 'en').passed, false);

  const pc = topo.devices.find((d) => d.name === 'Staff-WS1')!;
  pc.dnsServer = '10.20.1.10';
  assert.equal(validateLabTopology('val-l10-enterprise', topo, 'en').passed, true);
});

// 4. Core Simulator Regressions (IPv4 & Simulation Ping)
test('IP Utils subnet & VLSM calculations remain accurate', () => {
  const sub = calculateSubnetDetails('192.168.10.42', '/26');
  assert.equal(sub.networkAddress, '192.168.10.0');
  assert.equal(sub.broadcastAddress, '192.168.10.63');
  assert.equal(sub.usableHosts, 62);

  const vlsm = calculateVlsm('192.168.0.0', '/24', [
    { name: 'LAN A', hostsNeeded: 100 },
    { name: 'LAN B', hostsNeeded: 25 },
  ]);
  assert.equal(vlsm[0].cidr, 25);
  assert.equal(vlsm[1].cidr, 27);
});

test('simulatePing runs end-to-end across fixed L3 Gateway lab', () => {
  const topo = buildLabTopology('lab-l3-ip-gateway');
  const pc = topo.devices.find((d) => d.name === 'LAN-Host')!;
  const srv = topo.devices.find((d) => d.name === 'Remote-Server')!;
  assert.equal(simulatePing(pc.id, srv.interfaces[0].ipAddress, topo.devices, topo.connections).success, false);

  pc.defaultGateway = '192.168.1.1';
  assert.equal(simulatePing(pc.id, srv.interfaces[0].ipAddress, topo.devices, topo.connections).success, true);
});

// 5. Admin & Super Admin Security, Custom Claims, Route Guards & Bootstrap Checks
import { mergeAcademyCatalog } from '../src/data/curriculum';
import { extractAuthClaimsFromMap } from '../src/services/authService';
import {
  adminSectionToPath,
  guardAdminRoute,
  parseAppRoute,
} from '../src/utils/adminRoutes';

test('extractAuthClaimsFromMap strictly enforces server Custom Claims', () => {
  assert.deepEqual(extractAuthClaimsFromMap(undefined), {
    isAdmin: false,
    isSuperAdmin: false,
    effectiveRole: 'student',
  });
  assert.deepEqual(extractAuthClaimsFromMap({ admin: true }), {
    isAdmin: true,
    isSuperAdmin: false,
    effectiveRole: 'admin',
  });
  assert.deepEqual(extractAuthClaimsFromMap({ superAdmin: true }), {
    isAdmin: true,
    isSuperAdmin: true,
    effectiveRole: 'super_admin',
  });
  assert.deepEqual(extractAuthClaimsFromMap({ role: 'super_admin' }), {
    isAdmin: false,
    isSuperAdmin: false,
    effectiveRole: 'student',
  });
});

test('Protected /admin route parser & RBAC guard block students and restrict Super Admin sections', () => {
  assert.deepEqual(parseAppRoute('/admin'), { view: 'admin', adminSection: 'overview' });
  assert.deepEqual(parseAppRoute('/admin/users'), { view: 'admin', adminSection: 'users' });
  assert.deepEqual(parseAppRoute('/admin/audit-logs'), {
    view: 'admin',
    adminSection: 'audit-logs',
  });

  const studentClaims = extractAuthClaimsFromMap({});
  const adminClaims = extractAuthClaimsFromMap({ admin: true });
  const superClaims = extractAuthClaimsFromMap({ admin: true, superAdmin: true });

  assert.equal(guardAdminRoute('overview', studentClaims).allowed, false);
  assert.equal(guardAdminRoute('overview', studentClaims).fallbackView, 'dashboard');
  assert.equal(guardAdminRoute('users', adminClaims).allowed, true);
  assert.equal(guardAdminRoute('roles', adminClaims).allowed, false);
  assert.equal(guardAdminRoute('audit-logs', adminClaims).allowed, false);
  assert.equal(guardAdminRoute('settings', adminClaims).allowed, false);
  assert.equal(guardAdminRoute('roles', superClaims).allowed, true);
  assert.equal(guardAdminRoute('audit-logs', superClaims).allowed, true);
  assert.equal(guardAdminRoute('settings', superClaims).allowed, true);
  assert.equal(adminSectionToPath('overview'), '/admin');
  assert.equal(adminSectionToPath('quizzes'), '/admin/quizzes');
});

test('mergeAcademyCatalog preserves built-in 10 levels while merging admin courses & lessons', () => {
  const merged = mergeAcademyCatalog(
    ACADEMY_COURSES,
    [
      {
        courseId: 'custom-l11',
        level: 11,
        titleEn: 'Cloud SDN Foundations',
        titleSi: 'Cloud SDN මූලිකාංග',
        subtitleEn: 'Modern SDN',
        subtitleSi: 'SDN',
        descriptionEn: 'Admin added course',
        descriptionSi: 'පරිපාලක පාඨමාලාව',
        illustrationKind: 'enterprise-campus',
        prerequisites: ['level-10'],
        estimatedHours: 4,
        passingScorePercent: 75,
        published: true,
        updatedAt: Date.now(),
      },
    ],
    [
      {
        lessonId: 'l11-01',
        courseId: 'custom-l11',
        order: 1,
        titleEn: 'Control vs Data Plane',
        titleSi: 'Control සහ Data Plane',
        introEn: 'Intro',
        introSi: 'හැඳින්වීම',
        explanationEn: 'Explanation text',
        explanationSi: 'පැහැදිලි කිරීම',
        diagramKind: 'enterprise-campus',
        realWorldEn: 'SD-WAN',
        realWorldSi: 'SD-WAN',
        practicalExerciseEn: 'Inspect flows',
        practicalExerciseSi: 'පරීක්ෂා කරන්න',
        summaryEn: 'Summary',
        summarySi: 'සාරාංශය',
        keyTerms: [],
        published: true,
        updatedAt: Date.now(),
      },
    ],
    false
  );
  assert.equal(merged.length, 11);
  assert.equal(merged[10].lessons.length, 1);
  assert.equal(merged[10].lessons[0].title.en, 'Control vs Data Plane');
});

test('firestore.rules protects superAdmin, quizKeys, auditLogs, system/bootstrap, and self-escalation', () => {
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.match(rules, /request\.auth\.token\.superAdmin\s*==\s*true/);
  assert.match(rules, /match \/quizKeys\/\{quizId\}/);
  assert.match(rules, /match \/announcements\/\{announcementId\}/);
  assert.match(rules, /match \/auditLogs\/\{logId\}/);
  assert.match(rules, /allow write:\s*if false;/);
  assert.match(rules, /match \/system\/\{docId\}/);
  assert.match(rules, /isValidUserSelfUpdate/);
});

test('Super Admin bootstrap script & Express Admin API server files exist with safety guards', () => {
  const bootstrapSrc = fs.readFileSync(path.resolve('scripts/create-super-admin.js'), 'utf8');
  assert.match(bootstrapSrc, /setCustomUserClaims/);
  assert.match(bootstrapSrc, /superAdmin:\s*true/);
  assert.match(bootstrapSrc, /collection\(['"]system['"]\)\.doc\(['"]bootstrap['"]\)/);

  const serverSrc = fs.readFileSync(path.resolve('server.ts'), 'utf8');
  assert.match(serverSrc, /\/api\/admin\/users\/:uid\/role/);
  assert.match(serverSrc, /\/api\/quiz\/grade/);
  assert.match(serverSrc, /requireSuperAdmin/);
});

console.log(`\nALL ${passedCount} AUTOMATED CHECKS PASSED!`);

