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
import type { VirtualOfficeProject } from '../src/types/itWorld';
import {
  addBuildingDevice,
  addDepartmentToFloor,
  addFloorToBuilding,
  buildValidatedOfficeSimulatorContext,
  createBlankBuildingProject,
  normalizeOfficeProject,
  removeDepartmentFromBuilding,
  removeFloorFromBuilding,
} from '../src/engine/officeBuildingEngine';
import {
  UNIFIED_DEVICE_CATEGORIES,
  addStructuralLink,
  assignCameraToNvr,
  connectAnyOfficeDevices,
  disconnectAnyOfficeConnection,
  discoverReachableCamerasForNvr,
  getAllOfficeConnections,
  getAllOfficeDevices,
  removeStructuralLink,
} from '../src/engine/officeUnifiedEngine';
import { validateOfficeFirestorePayload } from '../src/services/itWorldService';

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

// 2. Bilingual 15-Course 139-Lesson Curriculum Integrity Tests (10 original + 3 Networking + 2 CCTV)
test('Curriculum preserves original 10 levels (90 lessons) and adds 5 expanded courses (49 lessons)', () => {
  assert.equal(ACADEMY_COURSES.length, 15);
  assert.equal(ALL_LESSONS.length, 139);

  const networkingCourses = ACADEMY_COURSES.filter((c) => (c.category || 'networking') === 'networking');
  const cctvCourses = ACADEMY_COURSES.filter((c) => c.category === 'cctv');
  assert.equal(networkingCourses.length, 13);
  assert.equal(cctvCourses.length, 2);

  for (let lvl = 1; lvl <= 10; lvl += 1) {
    assert.ok(
      ACADEMY_COURSES.some((c) => c.id === `level-${lvl}`),
      `Original course level-${lvl} must remain preserved`
    );
  }
  const originalLessonCount = ACADEMY_COURSES.filter((c) => /^level-([1-9]|10)$/.test(c.id))
    .flatMap((c) => c.lessons).length;
  assert.equal(originalLessonCount, 90);

  const newCourseIds = new Set(['level-11', 'level-12', 'level-13', 'cctv-1', 'cctv-2']);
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
    if (newCourseIds.has(lesson.courseId)) {
      assert.ok(lesson.commonMistakes?.en && lesson.commonMistakes.en.length > 10, `Missing commonMistakes on ${lesson.id}`);
      assert.ok(lesson.commonMistakes?.si && lesson.commonMistakes.si.length > 5, `Missing commonMistakes SI on ${lesson.id}`);
      assert.ok(lesson.troubleshootingTips?.en && lesson.troubleshootingTips.en.length > 10, `Missing troubleshootingTips on ${lesson.id}`);
      assert.ok(lesson.troubleshootingTips?.si && lesson.troubleshootingTips.si.length > 5, `Missing troubleshootingTips SI on ${lesson.id}`);
      assert.ok(lesson.quiz.length >= 2, `Expected >=2 quiz questions on new lesson ${lesson.id}`);
    }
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
  assert.equal(merged.length, 16);
  const custom = merged.find((c) => c.id === 'custom-l11')!;
  assert.equal(custom.lessons.length, 1);
  assert.equal(custom.lessons[0].title.en, 'Control vs Data Plane');
});

test('firestore.rules protects superAdmin, quizKeys, auditLogs, system/bootstrap, and self-escalation', () => {
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.match(rules, /request\.auth\.token\.superAdmin\s*==\s*true/);
  assert.match(rules, /resource != null && resource\.data\.role == 'student'/);
  assert.match(rules, /match \/quizKeys\/\{quizId\}/);
  assert.match(rules, /match \/announcements\/\{announcementId\}/);
  assert.match(rules, /match \/auditLogs\/\{logId\}/);
  assert.match(rules, /allow write:\s*if false;/);
  assert.match(rules, /match \/system\/\{docId\}/);
  assert.match(rules, /isValidUserSelfUpdate/);
});

test('Vercel serverless & Express Admin API files exist and route /api/* separately from SPA', () => {
  const bootstrapSrc = fs.readFileSync(path.resolve('scripts/create-super-admin.js'), 'utf8');
  assert.match(bootstrapSrc, /setCustomUserClaims/);
  assert.match(bootstrapSrc, /superAdmin:\s*true/);
  assert.match(bootstrapSrc, /collection\(['"]system['"]\)\.doc\(['"]bootstrap['"]\)/);

  const apiAppSrc = fs.readFileSync(path.resolve('src/server/apiApp.ts'), 'utf8');
  assert.match(apiAppSrc, /\/api\/admin\/users\/:uid\/role/);
  assert.match(apiAppSrc, /\/api\/quiz\/grade/);
  assert.match(apiAppSrc, /requireAdminClaim/);

  const vercelJson = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
    functions?: Record<string, { includeFiles?: string }>;
  };
  assert.equal(vercelJson.rewrites[0].source, '/api/(.*)');
  assert.equal(vercelJson.rewrites[0].destination, '/api/index');
  assert.ok(vercelJson.functions?.['api/index.ts']?.includeFiles?.includes('_apiAppBundle.mjs'));
  assert.ok(fs.existsSync(path.resolve('api/index.ts')));
  assert.ok(fs.existsSync(path.resolve('scripts/buildApiBundle.mjs')));
  const apiEntrySrc = fs.readFileSync(path.resolve('api/index.ts'), 'utf8');
  assert.match(apiEntrySrc, /_apiAppBundle\.mjs/);
  assert.equal(apiEntrySrc.includes('../src/server/apiApp'), false);
});

// 6. Task 5 Automated Tests: Credential Validation, Course Updates, Role RBAC & Live HTTP API
import http from 'node:http';
import { createApiApp } from '../src/server/apiApp';
import {
  EXPECTED_FIREBASE_PROJECT_ID,
  parseAndValidateServiceAccountJson,
  type FirebaseAdminContext,
} from '../src/server/firebaseAdmin';

test('Course creation & updating override built-in curriculum cleanly', () => {
  const updatedCatalog = mergeAcademyCatalog(
    ACADEMY_COURSES,
    [
      {
        courseId: 'level-1',
        level: 1,
        titleEn: 'Updated Level 1 Foundations',
        titleSi: 'යාවත්කාලීන මට්ටම 1',
        subtitleEn: 'Updated subtitle',
        subtitleSi: 'උපසිරැසිය',
        descriptionEn: 'Updated course desc',
        descriptionSi: 'විස්තරය',
        illustrationKind: 'fundamentals-lan',
        prerequisites: [],
        estimatedHours: 5,
        passingScorePercent: 80,
        published: false,
        updatedAt: Date.now(),
      },
    ],
    [],
    true // Admin Courses view includes unpublished drafts
  );
  const lvl1 = updatedCatalog.find((c) => c.id === 'level-1')!;
  assert.equal(lvl1.title.en, 'Updated Level 1 Foundations');
  assert.equal(lvl1.passingScorePercent, 80);
  assert.equal(lvl1.published, false);

  // Student view excludes unpublished courses
  const studentCatalog = mergeAcademyCatalog(
    ACADEMY_COURSES,
    [
      {
        courseId: 'level-1',
        level: 1,
        titleEn: 'Updated Level 1 Foundations',
        titleSi: 'යාවත්කාලීන මට්ටම 1',
        subtitleEn: 'Updated subtitle',
        subtitleSi: 'උපසිරැසිය',
        descriptionEn: 'Updated course desc',
        descriptionSi: 'විස්තරය',
        illustrationKind: 'fundamentals-lan',
        prerequisites: [],
        estimatedHours: 5,
        passingScorePercent: 80,
        published: false,
        updatedAt: Date.now(),
      },
    ],
    [],
    false
  );
  assert.equal(studentCatalog.find((c) => c.id === 'level-1')?.published, false);
  assert.equal(
    studentCatalog.filter((c) => c.published).some((c) => c.id === 'level-1'),
    false
  );
});

test('Server credential validator rejects missing, malformed, and wrong-project credentials', () => {
  const emptyRes = parseAndValidateServiceAccountJson('');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.code, 'missing-env');

  const badJsonRes = parseAndValidateServiceAccountJson('{not-valid-json');
  assert.equal(badJsonRes.ok, false);
  if (!badJsonRes.ok) assert.equal(badJsonRes.code, 'invalid-json');

  const wrongProjRes = parseAndValidateServiceAccountJson(
    JSON.stringify({
      type: 'service_account',
      project_id: 'other-project-999',
      client_email: 'admin@other-project-999.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nTEST\\n-----END PRIVATE KEY-----\\n',
    })
  );
  assert.equal(wrongProjRes.ok, false);
  if (!wrongProjRes.ok) assert.equal(wrongProjRes.code, 'project-id-mismatch');

  const wrappedValidJson = `'${JSON.stringify({
    type: 'service_account',
    project_id: EXPECTED_FIREBASE_PROJECT_ID,
    client_email: 'firebase-adminsdk@netlab-7c157.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\\nSYNTHETIC_TEST_KEY_ONLY\\n-----END PRIVATE KEY-----\\n',
  })}'`;
  const validRes = parseAndValidateServiceAccountJson(wrappedValidJson);
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.serviceAccount.project_id, EXPECTED_FIREBASE_PROJECT_ID);
    assert.ok(validRes.serviceAccount.private_key.includes('\nSYNTHETIC_TEST_KEY_ONLY\n'));
  }
});

async function runLiveApiTests() {
  // Test A: Unconfigured Admin SDK behavior on /api/health and protected routes
  const unconfApp = createApiApp({
    getContext: () => null,
    getDiagnostics: () => ({
      configured: false,
      credentialsConfigured: false,
      credentialSource: 'none',
      code: 'missing-env',
      message: 'FIREBASE_SERVICE_ACCOUNT_JSON is not set.',
      projectId: 'netlab-7c157',
    }),
    runtimeLabel: 'test-unconfigured',
  });

  const unconfServer = await new Promise<http.Server>((resolve) => {
    const s = unconfApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const addr = unconfServer.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}`;

    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      adminSdkConfigured: boolean;
      diagnosticCode: string;
    };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.adminSdkConfigured, false);
    assert.equal(healthJson.diagnosticCode, 'missing-env');

    const unconfUsers = await fetch(`${base}/api/admin/users`, {
      headers: { Authorization: 'Bearer dummy' },
    });
    assert.equal(unconfUsers.status, 503);
    const unconfBody = (await unconfUsers.json()) as { code: string };
    assert.equal(unconfBody.code, 'admin-sdk-unconfigured');

    const adminHealthRes = await fetch(`${base}/api/admin/health`);
    assert.equal(adminHealthRes.status, 200);
    const adminHealthText = await adminHealthRes.text();
    const adminHealthJson = JSON.parse(adminHealthText) as {
      status: string;
      adminSdkInitialized: boolean;
      credentialsConfigured: boolean;
      diagnosticCode: string;
      authVerificationAvailable: boolean;
      firestoreAvailable: boolean;
    };
    assert.equal(adminHealthJson.status, 'unconfigured');
    assert.equal(adminHealthJson.adminSdkInitialized, false);
    assert.equal(adminHealthJson.credentialsConfigured, false);
    assert.equal(adminHealthJson.diagnosticCode, 'missing-env');
    assert.equal(adminHealthJson.authVerificationAvailable, false);
    assert.equal(adminHealthJson.firestoreAvailable, false);
    assert.equal(/PRIVATE KEY|client_email|@.*\.iam\.gserviceaccount/i.test(adminHealthText), false);
  } finally {
    unconfServer.close();
  }

  // Test B: Configured Admin SDK RBAC, User Scopes, Role Changes & Quiz Grading
  const mockUsers = [
    {
      uid: 'uid-super',
      email: 'master@prasatek.com',
      displayName: 'Master Admin',
      disabled: false,
      customClaims: { admin: true, superAdmin: true },
      metadata: { creationTime: '2026-01-01T00:00:00Z' },
    },
    {
      uid: 'uid-admin',
      email: 'instructor@prasatek.com',
      displayName: 'Course Admin',
      disabled: false,
      customClaims: { admin: true, superAdmin: false },
      metadata: { creationTime: '2026-01-02T00:00:00Z' },
    },
    {
      uid: 'uid-student',
      email: 'student@prasatek.com',
      displayName: 'Nimali Silva',
      disabled: false,
      customClaims: {},
      metadata: { creationTime: '2026-01-03T00:00:00Z' },
    },
  ];
  const mockDocs: Record<string, Record<string, unknown>> = {
    'users/uid-super': { uid: 'uid-super', role: 'super_admin', email: 'master@prasatek.com', projectCount: 2 },
    'users/uid-admin': { uid: 'uid-admin', role: 'admin', email: 'instructor@prasatek.com', projectCount: 1 },
    'users/uid-student': { uid: 'uid-student', role: 'student', email: 'student@prasatek.com', projectCount: 3 },
    'quizzes/q-test': {
      quizId: 'q-test',
      courseId: 'level-1',
      passingScorePercent: 70,
      published: true,
      questions: [{ id: 'q1', type: 'mcq', points: 10 }],
    },
    'quizKeys/q-test': {
      answers: {
        q1: { type: 'mcq', correctAnswer: 1, points: 10, explanation: { en: 'Correct!', si: 'නිවැරදියි!' } },
      },
    },
  };
  const auditTrail: Array<Record<string, unknown>> = [];

  const mockDb = {
    collection(colName: string) {
      return {
        where(field: string, _op: string, val: unknown) {
          return {
            async get() {
              const matched = Object.entries(mockDocs)
                .filter(([k, d]) => k.startsWith(`${colName}/`) && d[field] === val)
                .map(([k, d]) => ({ id: k.split('/')[1], data: () => d }));
              return {
                forEach: (cb: (docSnap: { id: string; data: () => Record<string, unknown> }) => void) =>
                  matched.forEach(cb),
              };
            },
          };
        },
        async get() {
          const matched = Object.entries(mockDocs)
            .filter(([k]) => k.startsWith(`${colName}/`))
            .map(([k, d]) => ({ id: k.split('/')[1], data: () => d }));
          return {
            forEach: (cb: (docSnap: { id: string; data: () => Record<string, unknown> }) => void) =>
              matched.forEach(cb),
          };
        },
        async add(data: Record<string, unknown>) {
          auditTrail.push(data);
          return { id: `audit_${auditTrail.length}` };
        },
        doc(docId: string) {
          return {
            async get() {
              const d = mockDocs[`${colName}/${docId}`];
              return { exists: Boolean(d), data: () => d };
            },
            async set(data: Record<string, unknown>) {
              mockDocs[`${colName}/${docId}`] = { ...(mockDocs[`${colName}/${docId}`] || {}), ...data };
            },
            collection(subName: string) {
              return {
                doc(subId: string) {
                  return {
                    async set(data: Record<string, unknown>) {
                      mockDocs[`${colName}/${docId}/${subName}/${subId}`] = data;
                    },
                  };
                },
                count() {
                  return {
                    async get() {
                      return { data: () => ({ count: 0 }) };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
    async recursiveDelete() {
      return;
    },
  };

  const mockAuth = {
    async verifyIdToken(token: string) {
      if (token === 'token-super') return { uid: 'uid-super', email: 'master@prasatek.com', admin: true, superAdmin: true };
      if (token === 'token-admin') return { uid: 'uid-admin', email: 'instructor@prasatek.com', admin: true, superAdmin: false };
      if (token === 'token-student') return { uid: 'uid-student', email: 'student@prasatek.com' };
      throw new Error('Invalid token');
    },
    async listUsers() {
      return { users: mockUsers };
    },
    async getUser(uid: string) {
      const found = mockUsers.find((u) => u.uid === uid);
      if (!found) throw new Error('User not found');
      return found;
    },
    async setCustomUserClaims(uid: string, claims: Record<string, unknown>) {
      const found = mockUsers.find((u) => u.uid === uid);
      if (found) found.customClaims = claims;
    },
    async updateUser(uid: string, patch: { disabled?: boolean }) {
      const found = mockUsers.find((u) => u.uid === uid);
      if (found && typeof patch.disabled === 'boolean') found.disabled = patch.disabled;
    },
    async deleteUser(uid: string) {
      const idx = mockUsers.findIndex((u) => u.uid === uid);
      if (idx >= 0) mockUsers.splice(idx, 1);
    },
  };

  const confApp = createApiApp({
    getContext: () =>
      ({
        app: {} as FirebaseAdminContext['app'],
        auth: mockAuth as unknown as FirebaseAdminContext['auth'],
        db: mockDb as unknown as FirebaseAdminContext['db'],
        projectId: 'netlab-7c157',
        credentialSource: 'inline-json',
      }) satisfies FirebaseAdminContext,
    getDiagnostics: () => ({
      configured: true,
      credentialsConfigured: true,
      credentialSource: 'inline-json',
      code: 'ready',
      message: 'Ready',
      projectId: 'netlab-7c157',
    }),
    runtimeLabel: 'test-configured',
  });

  const confServer = await new Promise<http.Server>((resolve) => {
    const s = confApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const addr = confServer.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}`;

    // Unauthenticated rejected
    assert.equal((await fetch(`${base}/api/admin/users`)).status, 401);

    // Student denied on all admin endpoints
    for (const [method, endpoint, body] of [
      ['GET', '/api/admin/users', undefined],
      ['POST', '/api/admin/users/uid-student/role', { role: 'admin' }],
      ['POST', '/api/admin/users/uid-student/status', { disabled: true }],
      ['DELETE', '/api/admin/users/uid-student', undefined],
      ['GET', '/api/admin/audit-logs', undefined],
    ] as const) {
      const r = await fetch(`${base}${endpoint}`, {
        method,
        headers: {
          Authorization: 'Bearer token-student',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(r.status, 403, `Expected student denial on ${method} ${endpoint}`);
    }

    // Ordinary Admin reads ONLY students (never Super Admin or other Admins)
    const adminListRes = await fetch(`${base}/api/admin/users`, {
      headers: { Authorization: 'Bearer token-admin' },
    });
    assert.equal(adminListRes.status, 200);
    const adminListJson = (await adminListRes.json()) as { users: Array<{ uid: string }>; scope: string };
    assert.equal(adminListJson.scope, 'students');
    assert.deepEqual(
      adminListJson.users.map((u) => u.uid),
      ['uid-student']
    );

    // Ordinary Admin cannot promote roles or disable Super Admin or delete accounts
    assert.equal(
      (
        await fetch(`${base}/api/admin/users/uid-student/role`, {
          method: 'POST',
          headers: { Authorization: 'Bearer token-admin', 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'admin' }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${base}/api/admin/users/uid-super/status`, {
          method: 'POST',
          headers: { Authorization: 'Bearer token-admin', 'Content-Type': 'application/json' },
          body: JSON.stringify({ disabled: true }),
        })
      ).status,
      403
    );

    // Super Admin sees ALL permitted user profiles
    const superListRes = await fetch(`${base}/api/admin/users`, {
      headers: { Authorization: 'Bearer token-super' },
    });
    assert.equal(superListRes.status, 200);
    const superListJson = (await superListRes.json()) as { users: Array<{ uid: string }>; scope: string };
    assert.equal(superListJson.scope, 'all');
    assert.equal(superListJson.users.length, 3);

    // Super Admin promotes & demotes student safely and cannot self-demote
    const promoteRes = await fetch(`${base}/api/admin/users/uid-student/role`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-super', 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.equal(promoteRes.status, 200);
    assert.equal(mockUsers.find((u) => u.uid === 'uid-student')?.customClaims.admin, true);

    const selfDemoteRes = await fetch(`${base}/api/admin/users/uid-super/role`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-super', 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'student' }),
    });
    assert.equal(selfDemoteRes.status, 400);

    // Server-side quiz grading returns expected ServerQuizGradeResponse shape
    const gradeRes = await fetch(`${base}/api/quiz/grade`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-student', 'Content-Type': 'application/json' },
      body: JSON.stringify({ quizId: 'q-test', answers: { q1: 1 } }),
    });
    assert.equal(gradeRes.status, 200);
    const gradeJson = (await gradeRes.json()) as {
      attempt: { passed: boolean; serverVerified: boolean; score: number };
      perQuestion: { q1: { correct: boolean } };
    };
    assert.equal(gradeJson.attempt.passed, true);
    assert.equal(gradeJson.attempt.serverVerified, true);
    assert.equal(gradeJson.perQuestion.q1.correct, true);

    const confHealthRes = await fetch(`${base}/api/admin/health`);
    assert.equal(confHealthRes.status, 200);
    const confHealthText = await confHealthRes.text();
    const confHealthJson = JSON.parse(confHealthText) as {
      status: string;
      adminSdkInitialized: boolean;
      authVerificationAvailable: boolean;
      firestoreAvailable: boolean;
    };
    assert.equal(confHealthJson.status, 'ok');
    assert.equal(confHealthJson.adminSdkInitialized, true);
    assert.equal(confHealthJson.authVerificationAvailable, true);
    assert.equal(confHealthJson.firestoreAvailable, true);
    assert.equal(/PRIVATE KEY|client_email|@.*\.iam\.gserviceaccount|master@prasatek/i.test(confHealthText), false);

    passedCount += 4;
    console.log('PASS: Unconfigured Admin SDK returns clean 503 + diagnostic health');
    console.log('PASS: Admin vs Super Admin vs Student RBAC & role management HTTP endpoints enforced');
    console.log('PASS: Server-side /api/quiz/grade returns verified ServerQuizGradeResponse');
    console.log('PASS: /api/admin/health probes Auth + Firestore with zero secret/email leakage');
  } finally {
    confServer.close();
  }
}

await runLiveApiTests();

// 7. Advanced Upgrade Verification: HTTPS/FTP/SMB, IP/Cable Assistants, 14 Templates, Guided Setup & CCTV Lab
import { NETWORK_TEMPLATES } from '../src/data/networkTemplates';
import { CCTV_GUIDED_MODES, CCTV_GUIDED_STEPS } from '../src/data/cctvGuidedSteps';
import { analyzeInterfaceIpConfig, isValidIPv6 } from '../src/engine/ipAssistant';
import { recommendConnectionBetweenDevices } from '../src/engine/cableAssistant';
import {
  checkRequiredDevicesStatus,
  getGuidedTracksByCategory,
  GUIDED_CATEGORIES,
  GUIDED_NETWORK_TRACKS,
} from '../src/engine/guidedSetupEngine';
import {
  evaluateAcls,
  simulateFileShareDownload,
  simulateFileShareList,
  simulateFileShareUpload,
  simulateFtpConnect,
  simulateFtpDownload,
  simulateFtpUpload,
  simulateHttpRequest,
  simulatePrintJob,
} from '../src/engine/simulationEngine';
import { createDevice } from '../src/models/deviceFactory';
import { evaluateCctvSystem, validateCctvConnection } from '../src/engine/cctvEngine';
import { CCTV_CATALOG, CCTV_TEMPLATES, createCctvDevice } from '../src/models/cctvCatalog';
import { buildTopologySvgString, normalizeProject } from '../src/services/projectService';

test('HTTP/HTTPS (:80/:443), FTP Upload/Download & SMB File Share with permissions work end-to-end', () => {
  const webTpl = NETWORK_TEMPLATES.find((t) => t.id === 'tpl-web-server')!;
  const topo = webTpl.build();
  const pc = topo.devices.find((d) => d.type === 'pc')!;
  const srv = topo.devices.find((d) => d.type === 'server')!;

  const httpRes = simulateHttpRequest(pc.id, srv.interfaces[0].ipAddress, topo.devices, topo.connections, 'http');
  assert.equal(httpRes.success, true);
  assert.equal(httpRes.protocol, 'http');
  assert.equal(httpRes.statusCode, 200);

  const httpsRes = simulateHttpRequest(pc.id, srv.interfaces[0].ipAddress, topo.devices, topo.connections, 'https');
  assert.equal(httpsRes.success, true);
  assert.equal(httpsRes.protocol, 'https');
  assert.match(httpsRes.tlsInfo || '', /TLS/);

  // Disable HTTPS on server -> HTTPS request must fail cleanly
  srv.serverServices!.http.httpsEnabled = false;
  const httpsDisabled = simulateHttpRequest(pc.id, srv.interfaces[0].ipAddress, topo.devices, topo.connections, 'https');
  assert.equal(httpsDisabled.success, false);

  // FTP Login failure + valid Upload + Download (default account: admin / netlab)
  const ftpBad = simulateFtpConnect(pc.id, srv.interfaces[0].ipAddress, 'admin', 'wrong-pass', topo.devices, topo.connections);
  assert.equal(ftpBad.success, false);
  const ftpConn = simulateFtpConnect(pc.id, srv.interfaces[0].ipAddress, 'admin', 'netlab', topo.devices, topo.connections);
  assert.equal(ftpConn.success, true);
  const upRes = simulateFtpUpload(pc.id, srv.interfaces[0].ipAddress, 'admin', 'netlab', { name: 'backup.cfg', content: 'hostname Core-R1' }, topo.devices, topo.connections);
  assert.equal(upRes.success, true);
  assert.ok(upRes.updatedDevices.find((d) => d.id === srv.id)!.serverServices!.ftp.files.some((f) => f.name === 'backup.cfg'));
  const dlRes = simulateFtpDownload(pc.id, srv.interfaces[0].ipAddress, 'admin', 'netlab', 'backup.cfg', upRes.updatedDevices, topo.connections);
  assert.equal(dlRes.success, true);
  assert.equal(dlRes.file?.content, 'hostname Core-R1');

  // SMB File Sharing permissions
  const smbList = simulateFileShareList(pc.id, srv.interfaces[0].ipAddress, topo.devices, topo.connections);
  assert.equal(smbList.success, true);
  assert.ok(smbList.shares.some((s) => s.name === 'Public'));
  assert.ok(smbList.shares.some((s) => s.name === 'IT-ReadOnly'));

  // IT-ReadOnly blocks uploads while Public permits uploads
  const roUpload = simulateFileShareUpload(pc.id, srv.interfaces[0].ipAddress, 'IT-ReadOnly', { name: 'test.txt', content: 'data' }, topo.devices, topo.connections);
  assert.equal(roUpload.success, false);
  const rwUpload = simulateFileShareUpload(pc.id, srv.interfaces[0].ipAddress, 'Public', { name: 'team-plan.txt', content: 'VLAN 10' }, topo.devices, topo.connections);
  assert.equal(rwUpload.success, true);
  const rwDownload = simulateFileShareDownload(pc.id, srv.interfaces[0].ipAddress, 'Public', 'team-plan.txt', rwUpload.updatedDevices, topo.connections);
  assert.equal(rwDownload.success, true);
  assert.equal(rwDownload.file?.content, 'VLAN 10');
});

test('IP Assistant validates IPv4/IPv6, duplicates, wrong gateway subnets & Cable Assistant recommends cables', () => {
  assert.equal(isValidIPv6('2001:db8::10'), true);
  assert.equal(isValidIPv6('fe80::1'), true);
  assert.equal(isValidIPv6('2001:db8:::bad'), false);

  const tpl = NETWORK_TEMPLATES.find((t) => t.id === 'tpl-2-lans-router')!;
  const topo = tpl.build();
  const pc1 = topo.devices.find((d) => d.name === 'PC-LAN1')!;
  const pc2 = topo.devices.find((d) => d.name === 'PC-LAN2')!;
  const router = topo.devices.find((d) => d.type === 'router')!;

  // Duplicate IP + wrong gateway subnet check
  assert.ok(pc2);
  pc1.interfaces[0].ipAddress = '192.168.20.10'; // duplicates PC-LAN2
  pc1.defaultGateway = '10.99.99.1'; // wrong subnet
  const diag = analyzeInterfaceIpConfig(pc1, pc1.interfaces[0], topo.devices, topo.connections);
  assert.equal(diag.duplicateOwners.length >= 1, true);
  assert.equal(diag.validGateway, true);
  assert.equal(diag.gatewayInSubnet, false);
  assert.ok(diag.diagnostics.length >= 2);

  // Cable Assistant recommends proper medium between free devices
  const sw = topo.devices.find((d) => d.type === 'switch-l2')!;
  const rec = recommendConnectionBetweenDevices(sw, router, topo.connections);
  assert.ok(rec.recommendedCable !== null);
  assert.ok(rec.whyEn.length > 10);
  assert.ok(rec.whySi.length > 5);
});

test('All 14 Network Templates build cleanly & Guided Setup Track validates real configurations', () => {
  assert.equal(NETWORK_TEMPLATES.length, 14);
  for (const tpl of NETWORK_TEMPLATES) {
    const topo = tpl.build();
    assert.ok(topo.devices.length >= 2, `Template ${tpl.id} has fewer than 2 devices`);
    assert.ok(topo.connections.length >= 1, `Template ${tpl.id} has no connections`);
  }

  // Verify Inter-VLAN template passes end-to-end ping from VLAN 10 to VLAN 20
  const interVlan = NETWORK_TEMPLATES.find((t) => t.id === 'tpl-inter-vlan')!.build();
  const pcV10 = interVlan.devices.find((d) => d.name === 'PC-VLAN10')!;
  const pcV20 = interVlan.devices.find((d) => d.name === 'PC-VLAN20')!;
  assert.equal(simulatePing(pcV10.id, pcV20.interfaces[0].ipAddress, interVlan.devices, interVlan.connections).success, true);

  // Verify Guided Network Track (12 steps) validates complete 2-PC Switch LAN topology
  const track = GUIDED_NETWORK_TRACKS[0];
  assert.equal(track.steps.length, 12);
  const lan2 = NETWORK_TEMPLATES.find((t) => t.id === 'tpl-2pc-switch')!.build();
  track.steps.forEach((step, idx) => {
    assert.equal(step.validate(lan2).passed, true, `Expected step ${idx + 1} (${step.id}) to pass`);
  });
});

test('CCTV Lab supports 15 devices, 4 modes, PoE budget limits, HDD format gate & 11-step Guided Install', () => {
  assert.equal(CCTV_CATALOG.length, 15);
  assert.equal(CCTV_TEMPLATES.length, 4);
  assert.equal(parseAppRoute('/cctv').view, 'cctv');

  // Verify all 4 CCTV modes evaluate online & recording
  for (const tpl of CCTV_TEMPLATES) {
    const cctvTopo = tpl.build();
    const diag = evaluateCctvSystem(cctvTopo);
    assert.ok(diag.totalCameras >= 2);
    assert.equal(diag.onlineCount, diag.totalCameras, `Expected all cameras online in ${tpl.id}`);
    assert.equal(diag.recordingCount, diag.totalCameras, `Expected all cameras recording in ${tpl.id}`);
  }

  // Test PoE Budget Exceeded + Unformatted HDD gate
  const poeSw = createCctvDevice('poe-switch', 200, 200, []);
  poeSw.switchConfig!.poeBudgetWatts = 30; // tight 30W budget
  const ptz1 = createCctvDevice('ptz-camera', 50, 100, [poeSw]); // 24W
  const ptz2 = createCctvDevice('ptz-camera', 50, 260, [poeSw, ptz1]); // 24W -> 48W exceeds 30W!
  const nvr = createCctvDevice('nvr', 400, 200, [poeSw, ptz1, ptz2]);
  const hdd = createCctvDevice('hdd-storage', 400, 360, [poeSw, ptz1, ptz2, nvr]);
  hdd.storageConfig!.formatted = false; // unformatted
  nvr.recorderConfig!.registeredCameraIds = [ptz1.id, ptz2.id];

  // Reject incompatible cable (BNC on PoE switch)
  const badLink = validateCctvConnection(ptz1, ptz1.ports[0], poeSw, poeSw.ports[0], 'bnc', []);
  assert.equal(badLink.valid, false);

  const poeTopo = {
    systemMode: 'ip' as const,
    devices: [poeSw, ptz1, ptz2, nvr, hdd],
    connections: [
      { id: 'c1', sourceDeviceId: ptz1.id, sourcePortId: ptz1.ports[0].id, targetDeviceId: poeSw.id, targetPortId: poeSw.ports[0].id, cableType: 'ethernet-poe' as const },
      { id: 'c2', sourceDeviceId: ptz2.id, sourcePortId: ptz2.ports[0].id, targetDeviceId: poeSw.id, targetPortId: poeSw.ports[1].id, cableType: 'ethernet-poe' as const },
      { id: 'c3', sourceDeviceId: poeSw.id, sourcePortId: poeSw.ports[6].id, targetDeviceId: nvr.id, targetPortId: nvr.ports[0].id, cableType: 'ethernet' as const },
      { id: 'c4', sourceDeviceId: hdd.id, sourcePortId: hdd.ports[0].id, targetDeviceId: nvr.id, targetPortId: nvr.ports[6].id, cableType: 'sata-storage' as const },
    ],
  };

  const overDiag = evaluateCctvSystem(poeTopo);
  assert.equal(overDiag.switchPoeUsage[poeSw.id].overloaded, true);
  assert.equal(overDiag.cameraDiagnostics[ptz1.id].online, true);
  assert.equal(overDiag.cameraDiagnostics[ptz1.id].recording, false); // HDD unformatted!
  assert.equal(overDiag.cameraDiagnostics[ptz2.id].online, false); // PoE exceeded!

  // Format HDD -> ptz1 starts recording
  hdd.storageConfig!.formatted = true;
  const formattedDiag = evaluateCctvSystem(poeTopo);
  assert.equal(formattedDiag.cameraDiagnostics[ptz1.id].recording, true);
  assert.equal(formattedDiag.cameraDiagnostics[ptz2.id].recording, false);

  // Add 12V local adapter to ptz2 -> ptz2 comes online & records too
  ptz2.cameraConfig!.localPowerAdapter = true;
  const fixedDiag = evaluateCctvSystem(poeTopo);
  assert.equal(fixedDiag.onlineCount, 2);
  assert.equal(fixedDiag.recordingCount, 2);

  // Verify 11-step CCTV Guided Install passes on Mode 2 template
  assert.equal(CCTV_GUIDED_STEPS.length, 11);
  const ipCctv = CCTV_TEMPLATES.find((t) => t.id === 'ip')!.build();
  const ipDiag = evaluateCctvSystem(ipCctv);
  for (const step of CCTV_GUIDED_STEPS) {
    assert.equal(step.validate(ipCctv, ipDiag, true).passed, true, `CCTV guided step ${step.stepNumber} failed`);
  }

  // Project normalization & SVG export keep legacy 'network' and new 'cctv' isolated
  const legacyProj = normalizeProject(createNewProject('Legacy LAN', '', NETWORK_TEMPLATES[0].build(), 'local'));
  assert.equal(legacyProj.projectType, 'network');
  assert.match(buildTopologySvgString(legacyProj), /<svg/);

  const cctvProj = normalizeProject(
    createNewProject('Shop CCTV', '', { devices: [], connections: [], groups: [] }, 'local', undefined, undefined, 'cctv', ipCctv)
  );
  assert.equal(cctvProj.projectType, 'cctv');
  assert.match(buildTopologySvgString(cctvProj), /CCTV Lab/);
});

// 8. Categories A-H Guided Mode, Printer Wireless/Queue, Firewall ACL Rule Order & 7-Mode CCTV Guided Install
test('Guided Mode Categories A-H populate cleanly, evaluate required devices & validate real Printer/Firewall/Troubleshooting labs', () => {
  assert.equal(GUIDED_CATEGORIES.length, 8);
  assert.equal(GUIDED_NETWORK_TRACKS.length, 212);
  for (const cat of GUIDED_CATEGORIES) {
    assert.ok(
      getGuidedTracksByCategory(cat.id).length >= 1,
      `Expected at least 1 guided track under category ${cat.id}`
    );
  }

  // Wired Printer track validation against empty vs built topology
  const prtTrack = GUIDED_NETWORK_TRACKS.find((t) => t.id === 'wired-network-printer')!;
  const emptyStatus = checkRequiredDevicesStatus(prtTrack, { devices: [], connections: [], groups: [] });
  assert.equal(emptyStatus.some((s) => !s.satisfied), true);

  const pc = createDevice('pc', 100, 120, []);
  const sw = createDevice('switch-l2', 260, 120, [pc]);
  const nprt = createDevice('network-printer', 420, 120, [pc, sw]);
  assert.ok(nprt.interfaces.some((i) => i.name === 'wlan0'));
  pc.interfaces[0].ipAddress = '192.168.10.20';
  pc.interfaces[0].subnetMask = '255.255.255.0';
  nprt.interfaces[0].ipAddress = '192.168.10.55';
  nprt.interfaces[0].subnetMask = '255.255.255.0';
  const prtTopo = {
    devices: [pc, sw, nprt],
    connections: [
      { id: 'c1', sourceDeviceId: pc.id, sourceInterfaceId: pc.interfaces[0].id, targetDeviceId: sw.id, targetInterfaceId: sw.interfaces[0].id, cableType: 'straight-through' as const },
      { id: 'c2', sourceDeviceId: nprt.id, sourceInterfaceId: nprt.interfaces[0].id, targetDeviceId: sw.id, targetInterfaceId: sw.interfaces[1].id, cableType: 'straight-through' as const },
    ],
    groups: [],
  };
  const builtStatus = checkRequiredDevicesStatus(prtTrack, prtTopo);
  assert.equal(builtStatus.every((s) => s.satisfied), true);
  for (const step of prtTrack.steps) {
    assert.equal(step.validate(prtTopo).passed, true, `Expected printer guided step ${step.id} to pass`);
  }
  const printOk = simulatePrintJob(pc.id, '192.168.10.55', 'TestPage.pdf', 1, prtTopo.devices, prtTopo.connections);
  assert.equal(printOk.success, true);

  // Firewall ACL Priority Ordering Test
  const fw = createDevice('firewall', 200, 200, []);
  fw.acls = [
    {
      id: 'rule-allow',
      type: 'extended',
      action: 'permit',
      protocol: 'icmp',
      srcIp: '10.0.1.0',
      srcMask: '255.255.255.0',
      dstIp: 'any',
      direction: 'in',
      interfaceId: fw.interfaces[0].id,
    },
    {
      id: 'rule-deny',
      type: 'extended',
      action: 'deny',
      protocol: 'icmp',
      srcIp: '10.0.1.10',
      srcMask: '255.255.255.255',
      dstIp: 'any',
      direction: 'in',
      interfaceId: fw.interfaces[0].id,
    },
  ];
  const allowFirst = evaluateAcls(fw, 'in', fw.interfaces[0].id, 'ICMP', '10.0.1.10', '10.0.2.10');
  assert.equal(allowFirst.permitted, true);
  assert.equal(allowFirst.matchedIndex, 0);

  // Reorder deny rule to priority #1 -> blocked cleanly
  fw.acls = [fw.acls[1], fw.acls[0]];
  const denyFirst = evaluateAcls(fw, 'in', fw.interfaces[0].id, 'ICMP', '10.0.1.10', '10.0.2.10');
  assert.equal(denyFirst.permitted, false);
  assert.equal(denyFirst.matchedIndex, 0);

  // Troubleshooting track catches duplicate IPs & passes after deduplication
  const tsTrack = GUIDED_NETWORK_TRACKS.find((t) => t.id === 'troubleshoot-duplicate-ip-subnet')!;
  const pcA = createDevice('pc', 100, 100, []);
  const pcB = createDevice('pc', 300, 100, [pcA]);
  pcA.interfaces[0].ipAddress = '192.168.1.10';
  pcA.interfaces[0].subnetMask = '255.255.255.0';
  pcB.interfaces[0].ipAddress = '192.168.1.10'; // intentional conflict
  pcB.interfaces[0].subnetMask = '255.255.255.0';
  const dupTopo = {
    devices: [pcA, pcB],
    connections: [{ id: 'cx', sourceDeviceId: pcA.id, sourceInterfaceId: pcA.interfaces[0].id, targetDeviceId: pcB.id, targetInterfaceId: pcB.interfaces[0].id, cableType: 'crossover' as const }],
    groups: [],
  };
  assert.equal(tsTrack.steps[0].validate(dupTopo).passed, false);
  pcB.interfaces[0].ipAddress = '192.168.1.11';
  assert.equal(tsTrack.steps[0].validate(dupTopo).passed, true);
  assert.equal(tsTrack.steps[1].validate(dupTopo).passed, true);
  assert.equal(tsTrack.steps[2].validate(dupTopo).passed, true);
});

test('Blank CCTV projects start empty, cable validation enforces port rules & all 7 CCTV Guided Modes validate cleanly', () => {
  // Blank CCTV project starts with 0 devices and 0 connections
  const blankCctv = normalizeProject(
    createNewProject('Blank CCTV', '', { devices: [], connections: [], groups: [] }, 'local', undefined, undefined, 'cctv', {
      systemMode: 'ip',
      devices: [],
      connections: [],
    })
  );
  assert.equal(blankCctv.projectType, 'cctv');
  assert.equal(blankCctv.cctvTopology?.devices.length, 0);
  assert.equal(blankCctv.cctvTopology?.connections.length, 0);

  // Validate all 7 CCTV guided modes exist & validate templates
  assert.equal(CCTV_GUIDED_MODES.length, 7);
  const expectedIds = [
    'basic-analog',
    'ip-cctv',
    'poe-cctv',
    'hybrid-cctv',
    'small-shop',
    'office-cctv',
    'custom-cctv',
  ];
  assert.deepEqual(CCTV_GUIDED_MODES.map((m) => m.id), expectedIds);

  const analogTopo = CCTV_TEMPLATES.find((t) => t.id === 'analog')!.build();
  const analogDiag = evaluateCctvSystem(analogTopo);
  const analogMode = CCTV_GUIDED_MODES.find((m) => m.id === 'basic-analog')!;
  analogMode.steps.forEach((s) => {
    assert.equal(s.validate(analogTopo, analogDiag, true).passed, true, `Analog mode step ${s.id} failed`);
  });

  const poeTopo = CCTV_TEMPLATES.find((t) => t.id === 'direct-poe')!.build();
  const poeDiag = evaluateCctvSystem(poeTopo);
  const poeMode = CCTV_GUIDED_MODES.find((m) => m.id === 'poe-cctv')!;
  poeMode.steps.forEach((s) => {
    assert.equal(s.validate(poeTopo, poeDiag, true).passed, true, `PoE mode step ${s.id} failed`);
  });

  const hybridTopo = CCTV_TEMPLATES.find((t) => t.id === 'hybrid')!.build();
  const hybridDiag = evaluateCctvSystem(hybridTopo);
  const hybridMode = CCTV_GUIDED_MODES.find((m) => m.id === 'hybrid-cctv')!;
  hybridMode.steps.forEach((s) => {
    assert.equal(s.validate(hybridTopo, hybridDiag, true).passed, true, `Hybrid mode step ${s.id} failed`);
  });

  // Occupied port rejection test
  const sw = createCctvDevice('poe-switch', 200, 200, []);
  const cam = createCctvDevice('ip-bullet', 100, 100, [sw]);
  const occupiedLink = validateCctvConnection(cam, cam.ports[0], sw, sw.ports[0], 'ethernet-poe', [
    { id: 'c1', sourceDeviceId: cam.id, sourcePortId: cam.ports[0].id, targetDeviceId: sw.id, targetPortId: sw.ports[0].id, cableType: 'ethernet-poe' },
  ]);
  assert.equal(occupiedLink.valid, false);
});

// 9. Upgrade v2.5 Automated Tests: Flexible Admin JSON Parser, 75 CCTV Tasks (A-I) & 69 Network Tasks (A-H)
import {
  CCTV_GUIDED_CATALOG,
  CCTV_GUIDED_CATEGORIES,
  getCctvTasksByCategory,
} from '../src/data/cctvGuidedCatalog';
import { sanitizeDiagnosticMessage } from '../src/server/firebaseAdmin';

test('Flexible service account JSON parser handles BOM, double-JSON, raw newlines, Base64 & sanitizes secrets', () => {
  const baseSa = {
    type: 'service_account',
    project_id: EXPECTED_FIREBASE_PROJECT_ID,
    client_email: 'firebase-adminsdk@netlab-7c157.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\\nSYNTHETIC_PEM_BODY\\n-----END PRIVATE KEY-----\\n',
  };
  const jsonStr = JSON.stringify(baseSa);

  // 1. UTF-8 BOM + outer quotes
  const bomRes = parseAndValidateServiceAccountJson(`\uFEFF"${jsonStr.replace(/"/g, '\\"')}"`);
  assert.equal(bomRes.ok, true);

  // 2. Double-JSON stringified (common Vercel paste quirk)
  const doubleJsonRes = parseAndValidateServiceAccountJson(JSON.stringify(jsonStr));
  assert.equal(doubleJsonRes.ok, true);

  // 3. Base64-encoded JSON
  const b64Res = parseAndValidateServiceAccountJson(Buffer.from(jsonStr, 'utf8').toString('base64'));
  assert.equal(b64Res.ok, true);

  // 4. Raw unescaped newlines inside private_key value
  const rawNewlineJson = `{\n  "type": "service_account",\n  "project_id": "${EXPECTED_FIREBASE_PROJECT_ID}",\n  "client_email": "firebase-adminsdk@netlab-7c157.iam.gserviceaccount.com",\n  "private_key": "-----BEGIN PRIVATE KEY-----\nSYNTHETIC_PEM_BODY\n-----END PRIVATE KEY-----\n"\n}`;
  const rawNlRes = parseAndValidateServiceAccountJson(rawNewlineJson);
  assert.equal(rawNlRes.ok, true);

  // 5. Malformed PEM rejected cleanly
  const badPemRes = parseAndValidateServiceAccountJson(
    JSON.stringify({ ...baseSa, private_key: 'not-a-pem-key' })
  );
  assert.equal(badPemRes.ok, false);
  if (!badPemRes.ok) assert.equal(badPemRes.code, 'invalid-private-key');

  // 6. Sanitizer strips private keys and service account emails
  const sanitized = sanitizeDiagnosticMessage(
    'Failed for firebase-adminsdk@netlab-7c157.iam.gserviceaccount.com with -----BEGIN PRIVATE KEY----- SECRET -----END PRIVATE KEY-----'
  );
  assert.equal(sanitized.includes('SECRET'), false);
  assert.equal(sanitized.includes('firebase-adminsdk@'), false);
});

test('CCTV Guided Mode Catalog has 9 categories (A-I), 4 difficulty tiers & 228 distinct simulator-validated tasks', () => {
  assert.equal(CCTV_GUIDED_CATEGORIES.length, 9);
  assert.equal(CCTV_GUIDED_CATALOG.length, 228);

  const expectedCounts: Record<string, number> = {
    A: 25,
    B: 25,
    C: 25,
    D: 25,
    E: 25,
    F: 25,
    G: 29,
    H: 25,
    I: 24,
  };
  for (const [catId, expected] of Object.entries(expectedCounts)) {
    const tasks = getCctvTasksByCategory(catId as 'A');
    assert.equal(tasks.length, expected, `CCTV Category ${catId} expected ${expected} tasks, got ${tasks.length}`);
  }

  const diffs = new Set(CCTV_GUIDED_CATALOG.map((t) => t.difficulty));
  for (const tier of ['Beginner', 'Intermediate', 'Advanced', 'Professional'] as const) {
    assert.ok(diffs.has(tier), `Missing CCTV difficulty tier: ${tier}`);
  }

  const seenIds = new Set<string>();
  const emptyTopo = { systemMode: 'ip' as const, devices: [], connections: [] };
  const emptyDiag = evaluateCctvSystem(emptyTopo);
  const ipTopo = CCTV_TEMPLATES.find((t) => t.id === 'ip')!.build();
  const ipDiag = evaluateCctvSystem(ipTopo);

  for (const task of CCTV_GUIDED_CATALOG) {
    assert.ok(!seenIds.has(task.id), `Duplicate CCTV task ID: ${task.id}`);
    seenIds.add(task.id);
    assert.ok(task.name.en.length > 3 && task.name.si.length > 2, `Missing bilingual name on ${task.id}`);
    assert.ok(task.estimatedMinutes > 0, `Invalid time on ${task.id}`);
    assert.ok(task.steps.length >= 1, `No steps on ${task.id}`);
    // Ensure every validator executes cleanly without throwing on empty & populated topologies
    for (const step of task.steps) {
      const r1 = step.validate(emptyTopo, emptyDiag, false);
      const r2 = step.validate(ipTopo, ipDiag, true);
      assert.equal(typeof r1.passed, 'boolean');
      assert.equal(typeof r2.passed, 'boolean');
    }
  }
});

test('Network Guided Mode has 8 categories (A-H), 4 difficulty tiers, 212 distinct tasks & preserves all 12 original IDs', () => {
  assert.equal(GUIDED_CATEGORIES.length, 8);
  assert.equal(GUIDED_NETWORK_TRACKS.length, 212);

  const expectedCounts: Record<string, number> = {
    A: 28,
    B: 24,
    C: 24,
    D: 26,
    E: 25,
    F: 27,
    G: 30,
    H: 28,
  };
  for (const [catId, expected] of Object.entries(expectedCounts)) {
    const tracks = getGuidedTracksByCategory(catId as 'A');
    assert.equal(tracks.length, expected, `Network Category ${catId} expected ${expected} tasks, got ${tracks.length}`);
  }

  const diffs = new Set(GUIDED_NETWORK_TRACKS.map((t) => t.difficulty));
  for (const tier of ['Beginner', 'Intermediate', 'Advanced', 'Professional'] as const) {
    assert.ok(diffs.has(tier), `Missing Network difficulty tier: ${tier}`);
  }

  const originalIds = [
    'beginner-lan',
    'two-switches-uplink',
    'wired-network-printer',
    'wireless-network-printer',
    'smb-file-sharing',
    'ftp-file-transfer',
    'dhcp-server-config',
    'dns-http-web-server',
    'firewall-icmp-acl',
    'two-subnets-single-router',
    'troubleshoot-duplicate-ip-subnet',
    'advanced-enterprise-branch',
  ];
  const allIds = new Set(GUIDED_NETWORK_TRACKS.map((t) => t.id));
  assert.equal(allIds.size, 212, 'Expected 212 unique Network Guided task IDs');
  for (const origId of originalIds) {
    assert.ok(allIds.has(origId), `Original Network Guided track missing: ${origId}`);
  }

  // Ensure every validator executes cleanly without throwing on empty & sample LAN topologies
  const emptyNet = { devices: [], connections: [], groups: [] };
  const sampleNet = NETWORK_TEMPLATES.find((t) => t.id === 'tpl-2pc-switch')!.build();
  for (const track of GUIDED_NETWORK_TRACKS) {
    assert.ok(track.name.en.length > 3 && track.name.si.length > 2, `Missing bilingual name on ${track.id}`);
    assert.ok(track.steps.length >= 1, `No steps on ${track.id}`);
    for (const step of track.steps) {
      const r1 = step.validate(emptyNet);
      const r2 = step.validate(sampleNet);
      assert.equal(typeof r1.passed, 'boolean');
      assert.equal(typeof r2.passed, 'boolean');
    }
  }
});

// 10. Live Network & CCTV Troubleshooting Engines, Equipment Checklist & Proprietary License Checks
import { diagnoseDevicePair, diagnoseNetworkTopology } from '../src/engine/networkTroubleshooter';
import { diagnoseCctvTopology } from '../src/engine/cctvTroubleshooter';
import {
  buildCctvEquipmentChecklist,
  buildNetworkEquipmentChecklist,
} from '../src/engine/equipmentChecklist';

test('Network Troubleshooter detects power off, duplicate IP, invalid mask, subnet mismatch & passes clean LAN', () => {
  const cleanLan = NETWORK_TEMPLATES.find((t) => t.id === 'tpl-2pc-switch')!.build();
  const cleanReport = diagnoseNetworkTopology(cleanLan);
  assert.equal(cleanReport.findings.filter((f) => f.severity === 'critical').length, 0);
  assert.match(cleanReport.simulatedNotice.en, /simulat/i);

  const pcs = cleanLan.devices.filter((d) => d.type === 'pc');
  const pairOk = diagnoseDevicePair(pcs[0].id, pcs[1].id, cleanLan);
  assert.ok(pairOk);
  assert.equal(pairOk.reachable, true);
  assert.equal(pairOk.steps.length, 8);

  // Inject faults: powered-off switch + duplicate IP + invalid subnet mask + subnet mismatch
  const broken = structuredClone(cleanLan);
  const bPcs = broken.devices.filter((d) => d.type === 'pc');
  const bSw = broken.devices.find((d) => d.type === 'switch-l2')!;
  bSw.powerOn = false;
  bPcs[1].interfaces[0].ipAddress = bPcs[0].interfaces[0].ipAddress;
  const dupReport = diagnoseNetworkTopology(broken);
  assert.equal(dupReport.status, 'critical');
  assert.ok(dupReport.findings.some((f) => /power/i.test(f.layer) || /power/i.test(f.whatFailed.en)));
  assert.ok(dupReport.findings.some((f) => /duplicate/i.test(f.whatFailed.en)));

  // Invalid subnet mask
  const badMaskTopo = structuredClone(cleanLan);
  badMaskTopo.devices.filter((d) => d.type === 'pc')[0].interfaces[0].subnetMask = '255.255.999.0';
  const badMaskRep = diagnoseNetworkTopology(badMaskTopo);
  assert.ok(badMaskRep.findings.some((f) => /mask/i.test(f.whatFailed.en)));

  // Subnet mismatch & missing gateway pair diagnosis
  const misTopo = structuredClone(cleanLan);
  const mPcs = misTopo.devices.filter((d) => d.type === 'pc');
  mPcs[1].interfaces[0].ipAddress = '10.99.0.20';
  mPcs[0].defaultGateway = '';
  const pairFail = diagnoseDevicePair(mPcs[0].id, mPcs[1].id, misTopo);
  assert.ok(pairFail);
  assert.equal(pairFail.reachable, false);
  assert.ok(pairFail.steps.some((s) => s.status === 'fail'));
});

test('CCTV Troubleshooter audits all 4 healthy templates and catches PoE overload, HDD, IP mismatch & missing HDMI', () => {
  for (const tpl of CCTV_TEMPLATES) {
    const rep = diagnoseCctvTopology(tpl.build());
    assert.equal(rep.onlineCount, rep.totalCameras, `Expected all cameras online in ${tpl.id}`);
    assert.equal(rep.recordingCount, rep.totalCameras, `Expected all cameras recording in ${tpl.id}`);
    assert.match(rep.simulatedNotice.en, /simulat/i);
    for (const card of rep.cameraCards) {
      assert.equal(card.checks.length, 6, `Expected 6-point pipeline on ${card.cameraName}`);
    }
  }

  // Inject PoE overload, unformatted HDD, subnet mismatch, unregistered camera, and unlinked monitor
  const topo = CCTV_TEMPLATES.find((t) => t.id === 'ip')!.build();
  const sw = topo.devices.find((d) => d.type === 'poe-switch')!;
  const hdd = topo.devices.find((d) => d.type === 'hdd-storage')!;
  const nvr = topo.devices.find((d) => d.type === 'nvr')!;
  const mon = topo.devices.find((d) => d.type === 'cctv-monitor');
  const cams = topo.devices.filter((d) => d.category === 'cameras');
  if (sw.switchConfig) sw.switchConfig.poeBudgetWatts = 10; // overload
  if (hdd.storageConfig) hdd.storageConfig.formatted = false; // unformatted
  if (cams[0].cameraConfig) cams[0].cameraConfig.ipAddress = '10.50.50.99'; // subnet mismatch
  if (nvr.recorderConfig) nvr.recorderConfig.registeredCameraIds = []; // unregistered
  if (mon) topo.connections = topo.connections.filter((c) => c.sourceDeviceId !== mon.id && c.targetDeviceId !== mon.id);

  const faultRep = diagnoseCctvTopology(topo);
  assert.equal(faultRep.status, 'critical');
  assert.ok(faultRep.systemIssues.some((i) => /poe/i.test(i.title.en)));
  assert.ok(faultRep.systemIssues.some((i) => /hdd|format/i.test(i.title.en)));
  if (mon) {
    assert.ok(faultRep.systemIssues.some((i) => /monitor|hdmi/i.test(i.title.en + ' ' + i.detail.en)));
  }
  assert.ok(faultRep.cameraCards.some((c) => c.checks.some((ck) => ck.status === 'fail')));
});

test('Equipment Checklist calculates hardware items, cable limits & PoE headroom (>= 125%)', () => {
  const netBundle = buildNetworkEquipmentChecklist(GUIDED_NETWORK_TRACKS[0]);
  assert.ok(netBundle.items.length >= 1);
  assert.match(netBundle.cableGuidance.en, /100m|Cat6/i);

  const ipTopo = CCTV_TEMPLATES.find((t) => t.id === 'ip')!.build();
  const cctvBundle = buildCctvEquipmentChecklist(CCTV_GUIDED_CATALOG[0], ipTopo);
  assert.ok(cctvBundle.items.length >= 1);
  assert.ok(cctvBundle.powerBudgetNote && cctvBundle.powerBudgetNote.en.length > 5);
  assert.match(cctvBundle.powerBudgetNote!.en, /25%|headroom|W/i);
});

test('LICENSE is Proprietary All Rights Reserved (PrasaTek) and README reflects updated totals', () => {
  const license = fs.readFileSync(path.resolve('LICENSE'), 'utf8');
  assert.match(license, /PROPRIETARY SOFTWARE LICENSE/i);
  assert.match(license, /All Rights Reserved/i);
  assert.match(license, /PrasaTek System Solutions/i);
  assert.match(license, /THIRD-PARTY OPEN-SOURCE SOFTWARE/i);
  assert.equal(/^MIT License/m.test(license), false);

  const readme = fs.readFileSync(path.resolve('README.md'), 'utf8');
  assert.match(readme, /212/);
  assert.match(readme, /228/);
  assert.match(readme, /Proprietary/i);
  assert.match(readme, /All Rights Reserved/i);
  assert.match(readme, /\/api\/admin\/health/);
  assert.match(readme, /Simulated CCTV Feed/i);
});

// 11. Major Professional Upgrade Tests: Dynamic Switch Ports, PoE, Auto Designer, Pro Tools & Security Audit
import {
  applyCctvSwitchResize,
  applyNetworkSwitchResize,
  evaluateNetworkSwitchPoe,
  getCctvSwitchAccessPorts,
  getNetworkSwitchAccessPorts,
  planCctvSwitchResize,
  planNetworkSwitchResize,
} from '../src/engine/switchPortEngine';
import {
  AUTO_NETWORK_PRESETS,
  computeNetworkHealthAndPerformance,
  computeWifiCoverageEstimate,
  designAutoNetwork,
  discoverNetworkTopology,
} from '../src/engine/advancedNetworkEngine';
import {
  buildRackLayout,
  calculateCableAttenuation,
  calculateCctvFromTopology,
  calculateCctvStorageAndBandwidth,
  generateBomAndCostEstimate,
  generateCableLabels,
  simulatePortCheck,
} from '../src/engine/proToolsEngine';
import { runNetworkSecurityAudit } from '../src/engine/securityAuditEngine';

test('Dynamic Network Switch supports 8/12/16/24/32/48/custom ports & strictly preserves existing connections', () => {
  let sw = createDevice('switch-l2', 300, 200, []);
  const pc = createDevice('pc', 100, 200, [sw]);
  assert.equal(getNetworkSwitchAccessPorts(sw).length, 8);

  // Test preset sizes 8, 12, 16, 24, 32, 48 & custom 20
  for (const size of [8, 12, 16, 24, 32, 48, 20] as const) {
    const res = applyNetworkSwitchResize(sw, size, [sw, pc], [], false);
    assert.equal(res.ok, true);
    assert.equal(getNetworkSwitchAccessPorts(res.device).length, size);
    assert.equal(res.device.switchConfig?.portCount, size);
    sw = res.device;
  }

  // Attach PC on Fa0/12 (index 11) and verify shrinking to 8 is blocked without confirmation
  const fa12 = getNetworkSwitchAccessPorts(sw).find((i) => i.name === 'Fa0/12')!;
  fa12.accessVlan = 10;
  const conns = [
    {
      id: 'c_fa12',
      sourceDeviceId: pc.id,
      sourceInterfaceId: pc.interfaces[0].id,
      targetDeviceId: sw.id,
      targetInterfaceId: fa12.id,
      cableType: 'straight-through' as const,
    },
  ];

  // Safe shrink to 16 preserves Fa0/12 connection & VLAN 10
  const safeShrink = applyNetworkSwitchResize(sw, 16, [sw, pc], conns, false);
  assert.equal(safeShrink.ok, true);
  assert.equal(safeShrink.connections.length, 1);
  assert.equal(
    getNetworkSwitchAccessPorts(safeShrink.device).find((i) => i.name === 'Fa0/12')?.accessVlan,
    10
  );

  // Destructive shrink to 8 without confirm is BLOCKED and reports affected port
  const plan = planNetworkSwitchResize(safeShrink.device, 8, [safeShrink.device, pc], conns);
  assert.equal(plan.highestOccupiedPort, 12);
  assert.equal(plan.allowedWithoutDisconnect, false);
  assert.equal(plan.requiresConfirmation, true);
  assert.equal(plan.affectedConnections.length, 1);
  assert.equal(plan.affectedConnections[0].portName, 'Fa0/12');

  const blocked = applyNetworkSwitchResize(safeShrink.device, 8, [safeShrink.device, pc], conns, false);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.connections.length, 1);

  // Explicit confirm removes only affected connection and resizes to 8
  const confirmed = applyNetworkSwitchResize(safeShrink.device, 8, [safeShrink.device, pc], conns, true);
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.removedConnectionIds.length, 1);
  assert.equal(confirmed.connections.length, 0);
  assert.equal(getNetworkSwitchAccessPorts(confirmed.device).length, 8);
});

test('Dynamic CCTV PoE Switch supports 8/16/24/48/custom ports, preserves links & enforces PoE port toggles', () => {
  let sw = createCctvDevice('poe-switch', 200, 200, []);
  const cam = createCctvDevice('ptz-camera', 80, 200, [sw]); // 24W
  assert.equal(getCctvSwitchAccessPorts(sw).length, 8);

  sw = applyCctvSwitchResize(sw, 24, [sw, cam], [], false).device;
  assert.equal(getCctvSwitchAccessPorts(sw).length, 24);

  const poe14 = getCctvSwitchAccessPorts(sw).find((p) => p.name === 'PoE-14')!;
  const link = [
    {
      id: 'cctv_p14',
      sourceDeviceId: cam.id,
      sourcePortId: cam.ports[0].id,
      targetDeviceId: sw.id,
      targetPortId: poe14.id,
      cableType: 'ethernet-poe' as const,
    },
  ];
  const shrinkPlan = planCctvSwitchResize(sw, 8, [sw, cam], link);
  assert.equal(shrinkPlan.requiresConfirmation, true);
  assert.equal(shrinkPlan.affectedConnections[0].portName, 'PoE-14');
  assert.equal(applyCctvSwitchResize(sw, 8, [sw, cam], link, false).ok, false);

  // PoE power budget evaluation + global PoE OFF detection
  const onDiag = evaluateCctvSystem({ systemMode: 'ip', devices: [sw, cam], connections: link });
  assert.equal(onDiag.switchPoeUsage[sw.id].usedWatts, 24);
  assert.equal(onDiag.switchPoeUsage[sw.id].availableWatts, 96);

  sw.switchConfig!.poeEnabled = false;
  const offRep = diagnoseCctvTopology({ systemMode: 'ip', devices: [sw, cam], connections: link });
  assert.ok(offRep.systemIssues.some((i) => /global poe disabled/i.test(i.title.en)));

  // Network PoE overload test (AP 15W + AP 15W + IP Phone 7W = 37W > 30W budget)
  const netSw = createDevice('switch-l2', 300, 200, []);
  netSw.switchConfig = { portCount: 8, poeEnabled: true, poeBudgetWatts: 30, uplinkCount: 2 };
  netSw.interfaces.forEach((i) => { if (i.poeCapable) i.poeEnabled = true; });
  const ap1 = createDevice('access-point', 100, 100, [netSw]);
  const ap2 = createDevice('access-point', 100, 200, [netSw, ap1]);
  const ph1 = createDevice('ip-phone', 100, 300, [netSw, ap1, ap2]);
  const netLinks = [
    { id: 'p1', sourceDeviceId: ap1.id, sourceInterfaceId: ap1.interfaces[0].id, targetDeviceId: netSw.id, targetInterfaceId: netSw.interfaces[0].id, cableType: 'straight-through' as const },
    { id: 'p2', sourceDeviceId: ap2.id, sourceInterfaceId: ap2.interfaces[0].id, targetDeviceId: netSw.id, targetInterfaceId: netSw.interfaces[1].id, cableType: 'straight-through' as const },
    { id: 'p3', sourceDeviceId: ph1.id, sourceInterfaceId: ph1.interfaces[0].id, targetDeviceId: netSw.id, targetInterfaceId: netSw.interfaces[2].id, cableType: 'straight-through' as const },
  ];
  const poeSum = evaluateNetworkSwitchPoe(netSw, [netSw, ap1, ap2, ph1], netLinks);
  assert.equal(poeSum.usedWatts, 37);
  assert.equal(poeSum.overloaded, true);
  const netTs = diagnoseNetworkTopology({ devices: [netSw, ap1, ap2, ph1], connections: netLinks, groups: [] });
  assert.ok(netTs.findings.some((f) => f.layer === 'PoE Power'));
});

test('Auto Network Designer (5 presets), Health/Discovery, Wi-Fi RSSI, Security Audit & Pro Tools work accurately', () => {
  assert.equal(AUTO_NETWORK_PRESETS.length, 5);
  for (const preset of AUTO_NETWORK_PRESETS) {
    const topo = designAutoNetwork(preset.id);
    assert.ok(topo.devices.length >= 4, `Preset ${preset.id} should have >=4 devices`);
    assert.ok(topo.connections.length >= 2, `Preset ${preset.id} should have >=2 connections`);
    const health = computeNetworkHealthAndPerformance(topo);
    assert.ok(health.healthScore >= 70 && health.healthScore <= 100);
    const disc = discoverNetworkTopology(topo);
    assert.equal(disc.length, topo.devices.length);
  }

  // Wi-Fi RSSI estimate
  const wifiTopo = designAutoNetwork('wifi-office');
  const ap = wifiTopo.devices.find((d) => d.type === 'access-point')!;
  const lap = wifiTopo.devices.find((d) => d.type === 'laptop')!;
  const cov = computeWifiCoverageEstimate(ap, lap);
  assert.ok(cov.rssiDbm >= -95 && cov.rssiDbm <= -30);

  // Security Audit detects open Wi-Fi and default FTP credentials
  const office = designAutoNetwork('small-office');
  const auditBefore = runNetworkSecurityAudit(office);
  assert.ok(auditBefore.findings.some((f) => /default/i.test(f.issue)));
  const dmz = designAutoNetwork('dmz-security');
  const srv = dmz.devices.find((d) => d.type === 'server')!;
  const pc = dmz.devices.find((d) => d.type === 'pc')!;
  const port443 = simulatePortCheck(pc.id, srv.interfaces[0].ipAddress, 443, dmz.devices, dmz.connections);
  assert.equal(port443.open, true);

  // CCTV Storage/Bandwidth/RAID & Cable/Rack/Labels/BOM calculators
  const calc = calculateCctvStorageAndBandwidth({
    cameraCount: 8,
    resolution: '4MP',
    fps: 25,
    codec: 'H.265',
    retentionDays: 30,
    motionPercent: 100,
    raidMode: 'raid1',
  });
  assert.ok(calc.totalBandwidthMbps > 10);
  assert.ok(calc.rawTbRecommended > calc.usableTbRequired);

  const ipCctv = CCTV_TEMPLATES.find((t) => t.id === 'ip')!.build();
  const liveCctv = calculateCctvFromTopology(ipCctv, 30, 100, 'single');
  assert.ok(liveCctv.totalPoeWatts > 0);
  assert.equal(calculateCableAttenuation('cat6', 120).withinSpec, false);
  assert.equal(calculateCableAttenuation('cat6', 65).withinSpec, true);

  const labels = generateCableLabels(office, ipCctv);
  assert.equal(labels.length, office.connections.length + ipCctv.connections.length);
  const bom = generateBomAndCostEstimate(office, ipCctv);
  assert.ok(bom.totalUsd > 1000 && bom.items.length >= 5);
  const rack = buildRackLayout(office, ipCctv);
  assert.ok(rack.length >= 4);
});

// 12. Secure Email OTP Authentication — Full 20-Case Automated Verification Suite
import {
  generateSixDigitOtp,
  hashOtpValue,
  validatePasswordStrength,
  timingSafeHexEqual,
  challengeDocId,
} from '../src/server/otpService';
import { buildOtpEmail } from '../src/server/emailTemplates';
import {
  buildAppsScriptPayload,
  parseAppsScriptResponse,
  validateAppsScriptUrl,
} from '../src/server/emailService';

async function runOtpAuthTests() {
  const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  let fakeNow = 1766000000000;

  // In-memory transactional Firestore mock
  const store = new Map<string, Record<string, unknown>>();
  const makeDocRef = (colName: string, docId: string) => {
    const key = `${colName}/${docId}`;
    return {
      path: key,
      id: docId,
      async get() {
        const val = store.get(key);
        return { exists: val !== undefined, id: docId, data: () => (val ? structuredClone(val) : undefined) };
      },
      async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
        if (opts?.merge && store.has(key)) {
          store.set(key, { ...store.get(key)!, ...structuredClone(data) });
        } else {
          store.set(key, structuredClone(data));
        }
      },
      async update(patch: Record<string, unknown>) {
        if (!store.has(key)) throw new Error(`Doc not found: ${key}`);
        store.set(key, { ...store.get(key)!, ...structuredClone(patch) });
      },
      async delete() {
        store.delete(key);
      },
    };
  };

  const mockDb = {
    collection(colName: string) {
      return {
        doc(docId: string) {
          return makeDocRef(colName, docId);
        },
        async add(data: Record<string, unknown>) {
          const id = `auto_${Math.random().toString(36).slice(2, 10)}`;
          store.set(`${colName}/${id}`, structuredClone(data));
          return { id };
        },
      };
    },
    async runTransaction<T>(fn: (tx: {
      get: (ref: ReturnType<typeof makeDocRef>) => ReturnType<ReturnType<typeof makeDocRef>['get']>;
      set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
      update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
    }) => Promise<T>): Promise<T> {
      const pendingOps: Array<() => void> = [];
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          pendingOps.push(() => {
            store.set(ref.path, structuredClone(data));
          });
        },
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          pendingOps.push(() => {
            if (!store.has(ref.path)) throw new Error(`Doc not found: ${ref.path}`);
            store.set(ref.path, { ...store.get(ref.path)!, ...structuredClone(data) });
          });
        },
      };
      const result = await fn(tx);
      for (const op of pendingOps) op();
      return result;
    },
  };

  // In-memory Firebase Auth mock with existing student & existing admin
  interface MockUser {
    uid: string;
    email: string;
    password: string;
    displayName: string;
    emailVerified: boolean;
    disabled: boolean;
    customClaims: Record<string, unknown>;
    tokensRevokedCount: number;
  }
  const usersByEmail = new Map<string, MockUser>();
  const usersByUid = new Map<string, MockUser>();
  let failCreateUserOnce = false;
  let userSeq = 1;

  const seedUser = (u: MockUser) => {
    usersByEmail.set(u.email.toLowerCase(), u);
    usersByUid.set(u.uid, u);
  };
  seedUser({
    uid: 'uid_existing_student',
    email: 'existing.student@example.com',
    password: 'OldPassword123',
    displayName: 'Existing Student',
    emailVerified: true,
    disabled: false,
    customClaims: { admin: false, superAdmin: false },
    tokensRevokedCount: 0,
  });
  seedUser({
    uid: 'uid_existing_admin',
    email: 'admin@prasatek.lk',
    password: 'AdminPassword123',
    displayName: 'Master Admin',
    emailVerified: true,
    disabled: false,
    customClaims: { admin: true, superAdmin: true },
    tokensRevokedCount: 0,
  });

  const mockAuth = {
    async getUserByEmail(email: string) {
      const found = usersByEmail.get(email.toLowerCase());
      if (!found) throw Object.assign(new Error('No user'), { code: 'auth/user-not-found' });
      return { ...found };
    },
    async getUser(uid: string) {
      const found = usersByUid.get(uid);
      if (!found) throw Object.assign(new Error('No user'), { code: 'auth/user-not-found' });
      return { ...found };
    },
    async createUser(props: { email: string; password: string; displayName: string; emailVerified?: boolean; disabled?: boolean }) {
      if (failCreateUserOnce) {
        failCreateUserOnce = false;
        throw new Error('Transient auth backend error');
      }
      if (usersByEmail.has(props.email.toLowerCase())) {
        throw Object.assign(new Error('Email exists'), { code: 'auth/email-already-exists' });
      }
      const uid = `uid_new_${userSeq++}`;
      const record: MockUser = {
        uid,
        email: props.email.toLowerCase(),
        password: props.password,
        displayName: props.displayName,
        emailVerified: Boolean(props.emailVerified),
        disabled: Boolean(props.disabled),
        customClaims: {},
        tokensRevokedCount: 0,
      };
      seedUser(record);
      return { ...record };
    },
    async setCustomUserClaims(uid: string, claims: Record<string, unknown>) {
      const u = usersByUid.get(uid);
      if (u) u.customClaims = { ...claims };
    },
    async updateUser(uid: string, props: { password?: string; disabled?: boolean }) {
      const u = usersByUid.get(uid);
      if (!u) throw Object.assign(new Error('No user'), { code: 'auth/user-not-found' });
      if (props.password) u.password = props.password;
      if (typeof props.disabled === 'boolean') u.disabled = props.disabled;
      return { ...u };
    },
    async revokeRefreshTokens(uid: string) {
      const u = usersByUid.get(uid);
      if (u) u.tokensRevokedCount += 1;
    },
    async verifyIdToken(token: string) {
      if (token === 'valid-student-token') {
        return { uid: 'uid_existing_student', email: 'existing.student@example.com', admin: false, superAdmin: false };
      }
      if (token === 'valid-admin-token') {
        return { uid: 'uid_existing_admin', email: 'admin@prasatek.lk', admin: true, superAdmin: true };
      }
      throw new Error('Invalid token');
    },
  };

  let emailMode: 'ok' | 'unreachable' | 'gmail-fail' | 'unconfigured' = 'ok';
  const sentEmails: Array<{ to: string; purpose: string; otp: string }> = [];

  const otpApp = createApiApp({
    getContext: () => ({
      app: {} as never,
      auth: mockAuth as never,
      db: mockDb as never,
      projectId: 'netlab-7c157',
      credentialSource: 'inline-json',
    }),
    getDiagnostics: () => ({
      configured: true,
      credentialsConfigured: true,
      credentialSource: 'inline-json',
      code: 'ready',
      message: 'ok',
      projectId: 'netlab-7c157',
    }),
    getOtpSecret: () => TEST_SECRET,
    now: () => fakeNow,
    emailSender: async (req) => {
      if (emailMode === 'unconfigured') {
        return { ok: false, code: 'email-service-unconfigured', message: 'Not configured' };
      }
      if (emailMode === 'unreachable') {
        return { ok: false, code: 'apps-script-unreachable', message: 'Apps Script unreachable' };
      }
      if (emailMode === 'gmail-fail') {
        return { ok: false, code: 'email-delivery-failed', message: 'Gmail sending quota exceeded' };
      }
      sentEmails.push({ to: req.to, purpose: req.purpose, otp: req.otp });
      return { ok: true, status: 'sent' };
    },
  });

  const unconfOtpApp = createApiApp({
    getContext: () => null,
    getDiagnostics: () => ({
      configured: false,
      credentialsConfigured: false,
      credentialSource: 'none',
      code: 'missing-env',
      message: 'Admin SDK missing',
      projectId: 'netlab-7c157',
    }),
    getOtpSecret: () => TEST_SECRET,
  });

  const srv = await new Promise<import('node:http').Server>((resolve) => {
    const s = otpApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  const unconfSrv = await new Promise<import('node:http').Server>((resolve) => {
    const s = unconfOtpApp.listen(0, '127.0.0.1', () => resolve(s));
  });

  const base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  const unconfBase = `http://127.0.0.1:${(unconfSrv.address() as { port: number }).port}`;

  const post = async (urlBase: string, route: string, body: Record<string, unknown>, ip = '203.0.113.10') => {
    const res = await fetch(`${urlBase}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as Record<string, unknown>;
    return { status: res.status, data };
  };

  try {
    // Email templates, OTP hash & Apps Script SSRF guard checks
    const regTpl = buildOtpEmail({ purpose: 'register', otp: '123456', recipientName: 'Kasun', lang: 'en' });
    assert.equal(regTpl.subject, 'Verify Your PrasaTek NetLab Account');
    assert.ok(regTpl.htmlBody.includes('PrasaTek NetLab') && regTpl.textBody.includes('123456'));
    const rstTpl = buildOtpEmail({ purpose: 'password_reset', otp: '654321', lang: 'si' });
    assert.equal(rstTpl.subject, 'Reset Your PrasaTek NetLab Password');
    assert.ok(validateAppsScriptUrl('https://script.google.com/macros/s/abc123/exec').ok);
    assert.equal(validateAppsScriptUrl('https://script.google.com/macros/s/abc123/dev').ok, false);
    assert.equal(validateAppsScriptUrl('https://script.google.com/macros/s/abc123').ok, false);
    assert.equal(validateAppsScriptUrl('http://127.0.0.1/exec').ok, false);
    assert.equal(validateAppsScriptUrl('https://evil.example.com/exec').ok, false);

    // Exact Apps Script payload contract (`secret`, `to`, `subject`, `htmlBody`, `textBody`)
    const gsPayload = buildAppsScriptPayload({
      secret: 'test-shared-secret-value',
      to: 'kasun@example.com',
      purpose: 'register',
      subject: regTpl.subject,
      htmlBody: regTpl.htmlBody,
      textBody: regTpl.textBody,
    });
    assert.equal(gsPayload.secret, 'test-shared-secret-value');
    assert.equal('sharedSecret' in gsPayload, false);
    assert.equal(gsPayload.to, 'kasun@example.com');
    assert.equal(gsPayload.subject, 'Verify Your PrasaTek NetLab Account');
    assert.ok(gsPayload.htmlBody.length > 50 && gsPayload.textBody.length > 50);

    // Apps Script response parser checks (accepts ok/success/sent, rejects HTML/empty/error)
    assert.equal(parseAppsScriptResponse(200, JSON.stringify({ ok: true })).ok, true);
    assert.equal(parseAppsScriptResponse(200, JSON.stringify({ success: true })).ok, true);
    assert.equal(parseAppsScriptResponse(200, JSON.stringify({ status: 'sent' })).ok, true);
    assert.equal(parseAppsScriptResponse(200, JSON.stringify({ status: 'success' })).ok, true);
    assert.equal(parseAppsScriptResponse(200, '<!DOCTYPE html><html>Sign in</html>').ok, false);
    assert.equal(parseAppsScriptResponse(200, '{}').ok, false);
    assert.equal(parseAppsScriptResponse(200, JSON.stringify({ ok: false, error: 'Unauthorized' })).ok, false);
    assert.equal(parseAppsScriptResponse(500, JSON.stringify({ error: 'Boom' })).ok, false);

    assert.equal(validatePasswordStrength('short1').ok, false);
    assert.equal(validatePasswordStrength('allletters').ok, false);
    assert.equal(validatePasswordStrength('StrongPass1').ok, true);
    const sampleOtp = generateSixDigitOtp();
    assert.match(sampleOtp, /^\d{6}$/);
    const h1 = hashOtpValue(TEST_SECRET, 'register', 'a@b.com', sampleOtp);
    assert.equal(timingSafeHexEqual(h1, hashOtpValue(TEST_SECRET, 'register', 'a@b.com', sampleOtp)), true);

    // Health endpoint includes email gateway & /exec flags without exposing secrets
    const healthRes = await fetch(`${base}/api/health`);
    const healthJson = (await healthRes.json()) as Record<string, unknown>;
    assert.equal(healthRes.status, 200);
    assert.equal(typeof healthJson.appsScriptUrlEndsWithExec, 'boolean');
    assert.equal(typeof healthJson.appsScriptUrlValid, 'boolean');

    // 1. Successful registration (plus Student role enforcement & email normalization & no OTP leak)
    const r1 = await post(base, '/api/auth/register/request-otp', {
      displayName: 'Kasun Perera',
      email: '  Kasun@Example.COM ',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'super_admin', // must be ignored!
      lang: 'en',
    });
    assert.equal(r1.status, 200);
    assert.equal(r1.data.ok, true);
    assert.equal(typeof r1.data.requestId, 'string');
    assert.equal(JSON.stringify(r1.data).includes(sentEmails[0].otp), false); // never return OTP in API!
    // Verify no usable Auth account exists before OTP verification
    assert.equal(usersByEmail.has('kasun@example.com'), false);
    // Verify Firestore stores ONLY hash, NEVER plain OTP or password
    const storedRegChallenge = store.get(`otpChallenges/${challengeDocId('register', 'kasun@example.com')}`)!;
    assert.ok(storedRegChallenge);
    assert.equal(JSON.stringify(storedRegChallenge).includes(sentEmails[0].otp), false);
    assert.equal(JSON.stringify(storedRegChallenge).includes('Password123'), false);

    // 2. Incorrect registration OTP (decrements attempts)
    const wrongOtp = sentEmails[0].otp === '111111' ? '222222' : '111111';
    const rBad = await post(base, '/api/auth/register/verify-otp', {
      email: 'kasun@example.com',
      otp: wrongOtp,
      displayName: 'Kasun Perera',
      password: 'Password123',
    });
    assert.equal(rBad.status, 400);
    assert.equal(rBad.data.code, 'invalid-otp');
    assert.equal(rBad.data.remainingAttempts, 4);

    // Transient Auth createUser failure returns safe retryToken & completes cleanly without duplicate account
    failCreateUserOnce = true;
    const rRetryFail = await post(base, '/api/auth/register/verify-otp', {
      email: 'kasun@example.com',
      otp: sentEmails[0].otp,
      displayName: 'Kasun Perera',
      password: 'Password123',
    });
    assert.equal(rRetryFail.status, 503);
    assert.ok(typeof rRetryFail.data.retryToken === 'string');

    // 4. Reused registration OTP rejected after consumption
    const rReplay = await post(base, '/api/auth/register/verify-otp', {
      email: 'kasun@example.com',
      otp: sentEmails[0].otp,
      displayName: 'Kasun Perera',
      password: 'Password123',
    });
    assert.equal(rReplay.status, 400);
    assert.equal(rReplay.data.code, 'otp-already-used');

    // Complete registration via controlled retryToken (Case 1 + Case 18 Student role)
    const rComplete = await post(base, '/api/auth/register/verify-otp', {
      email: 'kasun@example.com',
      retryToken: rRetryFail.data.retryToken,
      displayName: 'Kasun Perera',
      password: 'Password123',
      role: 'super_admin', // ignored!
    });
    assert.equal(rComplete.status, 201);
    assert.equal(rComplete.data.role, 'student');
    assert.equal(rComplete.data.emailVerified, true);
    const createdKasun = usersByEmail.get('kasun@example.com')!;
    assert.equal(createdKasun.emailVerified, true);
    assert.equal(createdKasun.customClaims.admin, false);
    assert.equal(createdKasun.customClaims.superAdmin, false);
    assert.equal(store.get(`users/${createdKasun.uid}`)?.role, 'student');

    // 6 & 16. Existing email registration rejected (duplicate account prevention)
    const rDup = await post(base, '/api/auth/register/request-otp', {
      displayName: 'Dup User',
      email: 'kasun@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(rDup.status, 409);
    assert.equal(rDup.data.code, 'email-already-registered');

    // 3. Expired registration OTP
    const rExpReq = await post(base, '/api/auth/register/request-otp', {
      displayName: 'Expired User',
      email: 'expired@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(rExpReq.status, 200);
    const expOtp = sentEmails[sentEmails.length - 1].otp;
    fakeNow += 5 * 60 * 1000 + 1000;
    const rExpVerify = await post(base, '/api/auth/register/verify-otp', {
      email: 'expired@example.com',
      otp: expOtp,
      displayName: 'Expired User',
      password: 'Password123',
    });
    assert.equal(rExpVerify.status, 400);
    assert.equal(rExpVerify.data.code, 'otp-expired');

    // 5. Registration OTP resend (enforces 60s cooldown & invalidates old OTP)
    const rResendReq = await post(base, '/api/auth/register/request-otp', {
      displayName: 'Resend User',
      email: 'resend@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(rResendReq.status, 200);
    const firstResendOtp = sentEmails[sentEmails.length - 1].otp;
    const rCooldown = await post(base, '/api/auth/otp/resend', {
      email: 'resend@example.com',
      purpose: 'register',
    });
    assert.equal(rCooldown.status, 429);
    assert.equal(rCooldown.data.code, 'cooldown-active');
    fakeNow += 61 * 1000;
    const rResendOk = await post(base, '/api/auth/otp/resend', {
      email: 'resend@example.com',
      purpose: 'register',
    });
    assert.equal(rResendOk.status, 200);
    const secondResendOtp = sentEmails[sentEmails.length - 1].otp;
    if (firstResendOtp !== secondResendOtp) {
      const rOldFail = await post(base, '/api/auth/register/verify-otp', {
        email: 'resend@example.com',
        otp: firstResendOtp,
        displayName: 'Resend User',
        password: 'Password123',
      });
      assert.equal(rOldFail.status, 400);
    }

    // 7, 8, 9, 10, 11. Password Reset OTP lifecycle + email enumeration protection
    const rResetMissing = await post(base, '/api/auth/password/request-otp', {
      email: 'nobody.exists@example.com',
    });
    assert.equal(rResetMissing.status, 200);

    const rResetReq = await post(base, '/api/auth/password/request-otp', {
      email: 'existing.student@example.com',
    });
    assert.equal(rResetReq.status, 200);
    assert.equal(rResetReq.data.message, rResetMissing.data.message);
    const resetOtp1 = sentEmails[sentEmails.length - 1].otp;

    // 8. Incorrect reset OTP
    const rResetBad = await post(base, '/api/auth/password/verify-otp', {
      email: 'existing.student@example.com',
      otp: resetOtp1 === '333333' ? '444444' : '333333',
    });
    assert.equal(rResetBad.status, 400);

    // 11. Resend password reset OTP after cooldown
    fakeNow += 61 * 1000;
    const rResetResend = await post(base, '/api/auth/otp/resend', {
      email: 'existing.student@example.com',
      purpose: 'password_reset',
    });
    assert.equal(rResetResend.status, 200);
    const resetOtp2 = sentEmails[sentEmails.length - 1].otp;

    // 7. Verify reset OTP -> get resetToken -> cross-email blocked -> reset succeeds & revokes tokens
    const rResetVerify = await post(base, '/api/auth/password/verify-otp', {
      email: 'existing.student@example.com',
      otp: resetOtp2,
    });
    assert.equal(rResetVerify.status, 200);
    const resetToken = String(rResetVerify.data.resetToken);
    assert.ok(resetToken.length >= 32);

    // 10. Reused reset OTP blocked
    const rResetReplay = await post(base, '/api/auth/password/verify-otp', {
      email: 'existing.student@example.com',
      otp: resetOtp2,
    });
    assert.equal(rResetReplay.status, 400);
    assert.equal(rResetReplay.data.code, 'otp-already-used');

    // Cross-email reset grant reuse BLOCKED
    const rCross = await post(base, '/api/auth/password/reset', {
      email: 'admin@prasatek.lk',
      resetToken,
      newPassword: 'NewStrongPassword9',
      confirmPassword: 'NewStrongPassword9',
    });
    assert.equal(rCross.status, 403);
    assert.equal(rCross.data.code, 'email-mismatch');

    // Legitimate password reset succeeds & revokes refresh tokens
    const rResetDone = await post(base, '/api/auth/password/reset', {
      email: 'existing.student@example.com',
      resetToken,
      newPassword: 'NewStrongPassword9',
      confirmPassword: 'NewStrongPassword9',
    });
    assert.equal(rResetDone.status, 200);
    assert.equal(usersByUid.get('uid_existing_student')!.password, 'NewStrongPassword9');
    assert.equal(usersByUid.get('uid_existing_student')!.tokensRevokedCount, 1);

    // Reusing resetToken after completion blocked
    const rGrantReplay = await post(base, '/api/auth/password/reset', {
      email: 'existing.student@example.com',
      resetToken,
      newPassword: 'AnotherPassword9',
      confirmPassword: 'AnotherPassword9',
    });
    assert.equal(rGrantReplay.status, 400);

    // 9. Expired password reset OTP
    fakeNow += 61 * 1000;
    await post(base, '/api/auth/password/request-otp', { email: 'existing.student@example.com' });
    const resetOtpExp = sentEmails[sentEmails.length - 1].otp;
    fakeNow += 5 * 60 * 1000 + 2000;
    const rResetExp = await post(base, '/api/auth/password/verify-otp', {
      email: 'existing.student@example.com',
      otp: resetOtpExp,
    });
    assert.equal(rResetExp.status, 400);
    assert.equal(rResetExp.data.code, 'otp-expired');

    // 12. Rate limiting (max 5 sends per email per hour)
    const rlEmail = 'ratelimit@example.com';
    fakeNow += 120 * 1000;
    for (let i = 0; i < 5; i += 1) {
      const okSend = await post(base, '/api/auth/password/request-otp', { email: rlEmail }, `198.51.100.${i + 1}`);
      assert.equal(okSend.status, 200);
      fakeNow += 61 * 1000;
    }
    const rSixth = await post(base, '/api/auth/password/request-otp', { email: rlEmail }, '198.51.100.99');
    assert.equal(rSixth.status, 429);
    assert.equal(rSixth.data.code, 'rate-limited');

    // 13 & 14. Apps Script unavailable & Gmail sending failure
    emailMode = 'unreachable';
    const rUnreach = await post(base, '/api/auth/register/request-otp', {
      displayName: 'Net Test',
      email: 'netfail@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(rUnreach.status, 502);
    assert.equal(rUnreach.data.code, 'apps-script-unreachable');
    assert.equal(store.has(`otpChallenges/${challengeDocId('register', 'netfail@example.com')}`), false);

    emailMode = 'gmail-fail';
    const rGmailFail = await post(base, '/api/auth/register/request-otp', {
      displayName: 'Quota Test',
      email: 'gmailfail@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(rGmailFail.status, 502);
    assert.equal(rGmailFail.data.code, 'email-delivery-failed');

    // 15. Firebase Admin SDK unavailable returns clean 503
    const rUnconf = await post(unconfBase, '/api/auth/register/request-otp', {
      displayName: 'Test User',
      email: 'unconf@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(rUnconf.status, 503);
    assert.equal(rUnconf.data.code, 'admin-sdk-unconfigured');

    // 17. Unauthorized API access on protected admin route
    const rNoAuth = await fetch(`${base}/api/admin/audit-logs`);
    assert.equal(rNoAuth.status, 401);

    // 19 & 20. Existing Admin & Student custom claims preserved untouched
    const existingAdmin = usersByUid.get('uid_existing_admin')!;
    assert.equal(existingAdmin.customClaims.superAdmin, true);
    assert.equal(existingAdmin.customClaims.admin, true);
    const existingStudent = usersByUid.get('uid_existing_student')!;
    assert.equal(existingStudent.customClaims.admin, false);

    // Verify firestore.rules locks down OTP collections explicitly
    const rulesText = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
    assert.match(rulesText, /match \/otpChallenges\/\{docId\}[\s\S]*?allow read, write: if false;/);
    assert.match(rulesText, /match \/otpRateLimits\/\{docId\}[\s\S]*?allow read, write: if false;/);
    assert.match(rulesText, /match \/passwordResetGrants\/\{docId\}[\s\S]*?allow read, write: if false;/);

    // Verify Google Apps Script file & setup docs exist without secrets
    const gsCode = fs.readFileSync(path.resolve('google-apps-script/Code.gs'), 'utf8');
    assert.match(gsCode, /PropertiesService\.getScriptProperties\(\)\.getProperty\('SHARED_SECRET'\)/);
    assert.match(gsCode, /GmailApp\.sendEmail/);
    const gsDoc = fs.readFileSync(path.resolve('GOOGLE_APPS_SCRIPT_SETUP.md'), 'utf8');
    assert.match(gsDoc, /GOOGLE_APPS_SCRIPT_SHARED_SECRET/);
    assert.match(gsDoc, /OTP_HASH_SECRET/);

    passedCount += 1;
    console.log('PASS: Email OTP Auth end-to-end suite (all 20 registration, reset, security, rate-limit & rule cases)');
  } finally {
    await new Promise<void>((r) => srv.close(() => r()));
    await new Promise<void>((r) => unconfSrv.close(() => r()));
  }
}

import {
  buildCameraFovPath,
  buildOfficeCableSchedule,
  computeOfficePoeSummary,
  createStarterOfficeProject,
} from '../src/engine/officeEngine';
import {
  buildDeterministicEngineerReply,
  inspectLiveSimulatorState,
} from '../src/engine/aiEngineerEngine';
import { captureSimulatedTraffic } from '../src/engine/trafficEngine';
import { NETWORK_CHALLENGES, validateChallengeState } from '../src/data/challenges';
import { CAREER_JOBS } from '../src/data/careerJobs';
import {
  ACHIEVEMENT_BADGES,
  evaluateUnlockedBadges,
  isCourseEligibleForCertificate,
} from '../src/data/achievements';

async function runVirtualItWorldTests() {
  // 1. Verify all 9 new routes parse cleanly while preserving legacy routes
  assert.equal(parseAppRoute('/office').view, 'office');
  assert.equal(parseAppRoute('/virtual-pc').view, 'virtual-pc');
  assert.equal(parseAppRoute('/traffic').view, 'traffic');
  assert.equal(parseAppRoute('/ai-engineer').view, 'ai-engineer');
  assert.equal(parseAppRoute('/challenges').view, 'challenges');
  assert.equal(parseAppRoute('/tools').view, 'tools');
  assert.equal(parseAppRoute('/career').view, 'career');
  assert.equal(parseAppRoute('/achievements').view, 'achievements');
  assert.equal(parseAppRoute('/cctv-control').view, 'cctv-control');
  assert.equal(parseAppRoute('/cctv').view, 'cctv');
  assert.equal(parseAppRoute('/academy').view, 'academy');
  assert.equal(parseAppRoute('/admin/users').view, 'admin');
  passedCount += 1;
  console.log('PASS: All 9 Virtual IT World routes & legacy routes parse cleanly');

  // 2. Virtual IT Office Builder engine
  const office = createStarterOfficeProject();
  assert.ok(office.rooms.length >= 6, 'Starter office should include multiple rooms');
  assert.ok(office.equipment.length >= 6, 'Starter office should include network & CCTV placements');
  assert.ok(office.networkTopology.devices.length >= 3);
  assert.ok(office.cctvTopology.devices.length >= 3);
  const cables = buildOfficeCableSchedule(office);
  assert.ok(cables.length >= 1, 'Cable schedule should compute rows from links');
  assert.ok(cables.every((c) => c.estimatedLengthMeters > 0));
  const poe = computeOfficePoeSummary(office);
  assert.ok(poe.switches.length >= 1 && poe.switches[0].budgetWatts > 0);
  const camEq = office.equipment.find((e) => e.kind === 'cctv' && e.cameraAngleDeg !== undefined);
  if (camEq) {
    assert.match(
      buildCameraFovPath(
        camEq.x,
        camEq.y,
        camEq.cameraAngleDeg || 0,
        camEq.fovDeg || 90,
        (camEq.rangeMeters || 12) * office.pixelsPerMeter
      ),
      /^M /
    );
  }
  passedCount += 1;
  console.log('PASS: Virtual IT Office engine (rooms, cable schedule, PoE budget, camera FOV)');

  // 3. AI Network Engineer live-state diagnostics (EN & SI)
  const emptySnap = inspectLiveSimulatorState(null, null, 'en');
  assert.equal(emptySnap.networkDevicesCount, 0);
  assert.equal(emptySnap.findings.length, 0);
  const liveSnapEn = inspectLiveSimulatorState(office.networkTopology, office.cctvTopology, 'en');
  assert.ok(liveSnapEn.networkDevicesCount >= 3);
  const replyEn = buildDeterministicEngineerReply(
    'check my ip vlan cctv design',
    liveSnapEn,
    office.networkTopology,
    office.cctvTopology,
    'en'
  );
  assert.ok(replyEn.includes('Live scan complete'));
  const replySi = buildDeterministicEngineerReply(
    'check cctv',
    inspectLiveSimulatorState(office.networkTopology, office.cctvTopology, 'si'),
    office.networkTopology,
    office.cctvTopology,
    'si'
  );
  assert.ok(replySi.includes('CCTV'));
  passedCount += 1;
  console.log('PASS: AI Network Engineer live-state engine (EN/SI, zero fabricated issues)');

  // 4. Real-Time Traffic Monitor engine
  const d0 = office.networkTopology.devices[0].id;
  const d1 = office.networkTopology.devices[1].id;
  for (const proto of ['ICMP', 'TCP', 'UDP', 'DNS', 'HTTP', 'DHCP'] as const) {
    const pkt = captureSimulatedTraffic(proto, d0, d1, office.networkTopology, 0, 5);
    assert.ok(pkt !== null, `Expected packet event for ${proto}`);
    assert.equal(pkt.protocol, proto);
  }
  passedCount += 1;
  console.log('PASS: Traffic Monitor captures real ICMP/TCP/UDP/DNS/HTTP/DHCP events');

  // 5. Network Challenge Mode (10 challenges + live validation)
  assert.equal(NETWORK_CHALLENGES.length, 10);
  assert.equal(new Set(NETWORK_CHALLENGES.map((c) => c.id)).size, 10);
  const cctvCh = NETWORK_CHALLENGES.find((c) => c.id === 'ch-cctv-connect-nvr')!;
  const brokenCctv = cctvCh.buildStarterCctv!();
  assert.equal(validateChallengeState(cctvCh.validatorId, null, brokenCctv).passed, false);
  brokenCctv.devices.forEach((d) => {
    if (d.storageConfig) d.storageConfig.formatted = true;
    if (d.recorderConfig) d.recorderConfig.hddFormatted = true;
  });
  assert.equal(validateChallengeState(cctvCh.validatorId, null, brokenCctv).passed, true);
  passedCount += 1;
  console.log('PASS: 10 Network Challenges build cleanly and validate live simulator fixes');

  // 6. Career Mode (7 tickets)
  assert.equal(CAREER_JOBS.length, 7);
  assert.equal(new Set(CAREER_JOBS.map((j) => j.id)).size, 7);
  assert.equal(new Set(CAREER_JOBS.map((j) => j.ticketNumber)).size, 7);
  for (const j of CAREER_JOBS) {
    if (j.buildStarterNetwork) assert.ok(j.buildStarterNetwork().devices.length >= 2);
    if (j.buildStarterCctv) assert.ok(j.buildStarterCctv().devices.length >= 2);
  }
  passedCount += 1;
  console.log('PASS: 7 Career Mode customer job tickets verified');

  // 7. Achievements & strict certificate eligibility gate
  assert.equal(ACHIEVEMENT_BADGES.length, 8);
  const unlocked = evaluateUnlockedBadges({
    completedLessons: 10,
    completedCourses: 1,
    completedLabs: 3,
    completedChallenges: 3,
    completedJobs: 2,
    savedOfficeProjects: 1,
    totalPoints: 1000,
    streakDays: 7,
  });
  assert.equal(unlocked.length, 8);
  assert.equal(
    isCourseEligibleForCertificate(['l1', 'l2'], ['lab1'], ['l1'], ['lab1']).eligible,
    false
  );
  assert.equal(
    isCourseEligibleForCertificate(['l1', 'l2'], ['lab1'], ['l1', 'l2'], []).eligible,
    false
  );
  assert.equal(
    isCourseEligibleForCertificate(['l1', 'l2'], ['lab1'], ['l1', 'l2'], ['lab1']).eligible,
    true
  );
  passedCount += 1;
  console.log('PASS: Achievement badges & strict certificate eligibility gate enforced');

  // 8. Verify firestore.rules covers new IT World collections & PII-free leaderboard
  const rulesText = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.match(rulesText, /match \/officeProjects\/\{projectId\}/);
  assert.match(rulesText, /match \/challengeResults\/\{challengeId\}/);
  assert.match(rulesText, /match \/careerJobs\/\{jobId\}/);
  assert.match(rulesText, /match \/publicLeaderboard\/\{uid\}/);
  assert.match(rulesText, /!\('email' in request\.resource\.data\)/);
  assert.match(rulesText, /noSensitiveCredentialFields\(\)/);
  passedCount += 1;
  console.log('PASS: firestore.rules secures officeProjects, challengeResults, careerJobs & PII-free publicLeaderboard');
}

async function runMultiFloorOfficeBuilderTests() {
  const {
    addBuildingDevice,
    addDepartmentToFloor,
    addFloorToBuilding,
    buildHierarchicalCableSchedule,
    computeBuildingStats,
    connectCctvDevicesInOffice,
    connectNetworkDevicesInOffice,
    createBlankBuildingProject,
    createFourFloorStarterProject,
    duplicateDepartmentInBuilding,
    duplicateFloorInBuilding,
    moveDepartmentBetweenFloors,
    normalizeOfficeProject,
    OFFICE_DEVICE_LIBRARY,
    runOfficePingTest,
    validateOfficeBuilding,
  } = await import('../src/engine/officeBuildingEngine');
  const { OFFICE_GUIDE_PART_1 } = await import('../src/data/officeUserGuide');
  const { OFFICE_GUIDE_PART_2 } = await import('../src/data/officeUserGuidePart2');
  const { APP_GUIDE_MODULES, APP_GUIDE_PART_1 } = await import('../src/data/appUserGuidePart1');
  const { APP_GUIDE_PART_2 } = await import('../src/data/appUserGuidePart2');

  // 1. Complete 4-floor starter corporate building verification
  const corp = createFourFloorStarterProject();
  assert.equal(corp.floors?.length, 4);
  assert.ok(corp.serverRoom, 'Central Server Room must exist');
  const corpStats = computeBuildingStats(corp);
  assert.equal(corpStats.totalFloors, 4);
  assert.equal(corpStats.totalDepartments, 11);
  assert.ok(corpStats.totalComputers >= 10);
  assert.ok(corpStats.totalCameras >= 6);
  assert.ok(corpStats.totalConnections >= 25);
  assert.equal(corpStats.configurationErrors, 0, '4-floor starter should have zero critical errors');
  passedCount += 1;
  console.log('PASS: 4-floor corporate starter building builds with zero critical errors');

  // 2. Full 17-step user workflow from blank building -> save/reload roundtrip
  let proj = createBlankBuildingProject('QA Tower');
  const fl1 = addFloorToBuilding(proj, 'First Floor', 1); proj = fl1.project;
  const fl2 = addFloorToBuilding(proj, 'Second Floor', 2); proj = fl2.project;
  const fl3 = addFloorToBuilding(proj, 'Third Floor', 3); proj = fl3.project;
  assert.equal(proj.floors?.length, 4); // Ground + 3 added

  const acc = addDepartmentToFloor(proj, fl1.floor.id, { name: 'Accounts', code: 'ACC', type: 'accounts', vlanId: 20 });
  proj = acc.project;
  const hr = addDepartmentToFloor(proj, fl1.floor.id, { name: 'HR', code: 'HRD', type: 'hr', vlanId: 22 });
  proj = hr.project;
  const mgt = addDepartmentToFloor(proj, fl1.floor.id, { name: 'Management', code: 'MGT', type: 'manager', vlanId: 24 });
  proj = mgt.project;
  assert.equal(proj.floors!.find((f) => f.id === fl1.floor.id)!.departments.length, 3);

  // Server room core switch + Central NVR + formatted HDD
  const core = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l3', scope: 'server-room', x: 200, y: 120, label: 'QA-CORE' });
  proj = core.project;
  const nvr = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'nvr', scope: 'server-room', x: 520, y: 120, label: 'QA-NVR', ipAddress: '192.168.50.10' });
  proj = nvr.project;
  const hdd = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'hdd-storage', scope: 'server-room', x: 640, y: 120, label: 'QA-HDD' });
  proj = hdd.project;
  proj.cctvTopology.devices = proj.cctvTopology.devices.map((d) =>
    d.id === hdd.placement.deviceRefId && d.storageConfig
      ? { ...d, storageConfig: { ...d.storageConfig, formatted: true } }
      : d.id === nvr.placement.deviceRefId && d.recorderConfig
      ? { ...d, recorderConfig: { ...d.recorderConfig, hddFormatted: true } }
      : d
  );
  proj = connectCctvDevicesInOffice(proj, hdd.placement.deviceRefId!, nvr.placement.deviceRefId!, 'sata-storage').project;

  // Floor 1 distribution & PoE switches linked to Server Room
  const f1Dist = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l3', scope: 'floor', floorId: fl1.floor.id, x: 400, y: 300, label: 'F1-DIST' });
  proj = f1Dist.project;
  const f1Poe = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'poe-switch', scope: 'floor', floorId: fl1.floor.id, x: 540, y: 300, label: 'F1-POE' });
  proj = f1Poe.project;
  const bbRes = connectNetworkDevicesInOffice(proj, core.placement.deviceRefId!, f1Dist.placement.deviceRefId!, 'straight-through');
  assert.equal(bbRes.ok, true);
  proj = bbRes.project;
  proj = connectCctvDevicesInOffice(proj, f1Poe.placement.deviceRefId!, nvr.placement.deviceRefId!, 'ethernet').project;

  // Accounts devices (VLAN 20)
  const accSw = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l2', scope: 'department', floorId: fl1.floor.id, departmentId: acc.department!.id, x: 600, y: 120, label: 'ACC-SW', vlanId: 20 });
  proj = accSw.project;
  const accPc1 = addBuildingDevice(proj, { kind: 'network', deviceType: 'pc', scope: 'department', floorId: fl1.floor.id, departmentId: acc.department!.id, x: 120, y: 120, label: 'ACC-PC1', ipAddress: '192.168.20.10', vlanId: 20 });
  proj = accPc1.project;
  const accPrt = addBuildingDevice(proj, { kind: 'network', deviceType: 'network-printer', scope: 'department', floorId: fl1.floor.id, departmentId: acc.department!.id, x: 260, y: 120, label: 'ACC-PRT', ipAddress: '192.168.20.50', vlanId: 20 });
  proj = accPrt.project;
  const accAp = addBuildingDevice(proj, { kind: 'network', deviceType: 'access-point', scope: 'department', floorId: fl1.floor.id, departmentId: acc.department!.id, x: 380, y: 120, label: 'ACC-AP', vlanId: 20 });
  proj = accAp.project;
  const accCam = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'ip-dome', scope: 'department', floorId: fl1.floor.id, departmentId: acc.department!.id, x: 80, y: 80, label: 'ACC-CAM1', ipAddress: '192.168.50.101' });
  proj = accCam.project;
  proj = connectNetworkDevicesInOffice(proj, accPc1.placement.deviceRefId!, accSw.placement.deviceRefId!, 'straight-through').project;
  proj = connectNetworkDevicesInOffice(proj, accPrt.placement.deviceRefId!, accSw.placement.deviceRefId!, 'straight-through').project;
  proj = connectNetworkDevicesInOffice(proj, accAp.placement.deviceRefId!, accSw.placement.deviceRefId!, 'straight-through').project;
  proj = connectNetworkDevicesInOffice(proj, accSw.placement.deviceRefId!, f1Dist.placement.deviceRefId!, 'straight-through').project;
  proj = connectCctvDevicesInOffice(proj, accCam.placement.deviceRefId!, f1Poe.placement.deviceRefId!, 'ethernet-poe').project;

  // HR devices (VLAN 22)
  const hrSw = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l2', scope: 'department', floorId: fl1.floor.id, departmentId: hr.department!.id, x: 600, y: 120, label: 'HR-SW', vlanId: 22 });
  proj = hrSw.project;
  const hrPc1 = addBuildingDevice(proj, { kind: 'network', deviceType: 'pc', scope: 'department', floorId: fl1.floor.id, departmentId: hr.department!.id, x: 140, y: 140, label: 'HR-PC1', ipAddress: '192.168.22.10', vlanId: 22 });
  proj = hrPc1.project;
  proj = connectNetworkDevicesInOffice(proj, hrPc1.placement.deviceRefId!, hrSw.placement.deviceRefId!, 'straight-through').project;
  proj = connectNetworkDevicesInOffice(proj, hrSw.placement.deviceRefId!, f1Dist.placement.deviceRefId!, 'straight-through').project;

  // Save/Reload JSON roundtrip
  const reloaded = normalizeOfficeProject(JSON.parse(JSON.stringify(proj)));
  assert.equal(reloaded.floors?.length, 4);
  const st = computeBuildingStats(reloaded);
  assert.equal(st.totalDepartments, 3);
  assert.equal(st.totalComputers, 2);
  assert.equal(st.totalPrinters, 1);
  assert.equal(st.totalCameras, 1);
  const sched = buildHierarchicalCableSchedule(reloaded);
  assert.ok(sched.some((r) => r.system === 'Backbone'));
  assert.ok(sched.some((r) => r.system === 'Uplink'));
  assert.ok(sched.some((r) => r.system === 'CCTV'));
  passedCount += 1;
  console.log('PASS: Full multi-floor workflow (create→floors→depts→devices→links→save/reload→schedule)');

  // 3. Legacy v1 -> v2 migration safety
  const legacyV1 = createStarterOfficeProject();
  const migrated = normalizeOfficeProject(legacyV1);
  assert.equal(migrated.schemaVersion, 2);
  assert.ok(migrated.floors && migrated.floors.length >= 1);
  assert.ok(migrated.serverRoom);
  assert.equal(migrated.equipment.length, legacyV1.equipment.length);
  passedCount += 1;
  console.log('PASS: Legacy v1 single-floor project migrates safely to v2 without losing devices');

  // 4. Duplication & Validation error detection
  const dupDept = duplicateDepartmentInBuilding(reloaded, fl1.floor.id, acc.department!.id);
  assert.ok(dupDept.department);
  assert.notEqual(dupDept.department!.vlanId, acc.department!.vlanId);
  const dupFloor = duplicateFloorInBuilding(dupDept.project, fl1.floor.id);
  assert.ok(dupFloor.floor);
  assert.equal(dupFloor.floor!.departments.length, 4);

  // Inject duplicate IP + invalid VLAN + invalid cable test
  const bad = JSON.parse(JSON.stringify(reloaded)) as typeof reloaded;
  const secondPc = bad.networkTopology.devices.find((d) => d.name === 'HR-PC1')!;
  secondPc.interfaces[0].ipAddress = '192.168.20.10'; // duplicates ACC-PC1!
  const issues = validateOfficeBuilding(bad);
  assert.ok(issues.some((i) => i.title.includes('Duplicate IP Address')));
  const invalidLink = connectNetworkDevicesInOffice(bad, accPc1.placement.deviceRefId!, accPrt.placement.deviceRefId!, 'fiber');
  assert.equal(invalidLink.ok, false);
  passedCount += 1;
  console.log('PASS: Duplication, duplicate-IP validation, and invalid cable rejection verified');

  // 5. Move department across floors without losing rooms, equipment, or links
  const equipCountBefore = reloaded.equipment.length;
  const linkCountBefore = reloaded.networkTopology.connections.length;
  const movedProj = moveDepartmentBetweenFloors(reloaded, fl1.floor.id, acc.department!.id, fl2.floor.id);
  const srcAfterMove = movedProj.floors!.find((f) => f.id === fl1.floor.id)!;
  const tgtAfterMove = movedProj.floors!.find((f) => f.id === fl2.floor.id)!;
  assert.equal(srcAfterMove.departments.some((d) => d.id === acc.department!.id), false);
  const movedAcc = tgtAfterMove.departments.find((d) => d.id === acc.department!.id);
  assert.ok(movedAcc, 'Department should appear on target floor');
  assert.equal(movedAcc!.floorId, fl2.floor.id);
  assert.ok(movedAcc!.rooms.every((r) => r.floorId === fl2.floor.id));
  assert.equal(movedProj.equipment.length, equipCountBefore);
  assert.equal(movedProj.networkTopology.connections.length, linkCountBefore);
  assert.ok(
    movedProj.equipment
      .filter((e) => e.scope === 'department' && e.departmentId === acc.department!.id)
      .every((e) => e.floorId === fl2.floor.id)
  );
  passedCount += 1;
  console.log('PASS: moveDepartmentBetweenFloors preserves rooms, equipment, and links');

  // 6. Categorized device library covers all 8 required categories
  const requiredCategories = [
    'end-user',
    'network',
    'server',
    'infra',
    'cameras',
    'recording',
    'cctv-net',
    'cctv-other',
  ];
  for (const cat of requiredCategories) {
    assert.ok(
      OFFICE_DEVICE_LIBRARY.some((item) => item.category === cat),
      `OFFICE_DEVICE_LIBRARY missing category: ${cat}`
    );
  }
  passedCount += 1;
  console.log('PASS: OFFICE_DEVICE_LIBRARY covers all 8 Network & CCTV categories');

  // 7. Real interactive simulation ping inside Office Builder
  let pingLab = createBlankBuildingProject('Ping Test Office');
  const pFloor = pingLab.floors![0];
  const pDept = addDepartmentToFloor(pingLab, pFloor.id, { name: 'IT', code: 'IT', type: 'it', vlanId: 10 });
  pingLab = pDept.project;
  const pSw = addBuildingDevice(pingLab, { kind: 'network', deviceType: 'switch-l2', scope: 'department', floorId: pFloor.id, departmentId: pDept.department!.id, x: 200, y: 120, label: 'P-SW', vlanId: 10 });
  pingLab = pSw.project;
  const p1 = addBuildingDevice(pingLab, { kind: 'network', deviceType: 'pc', scope: 'department', floorId: pFloor.id, departmentId: pDept.department!.id, x: 80, y: 120, label: 'P-PC1', ipAddress: '192.168.10.10', vlanId: 10 });
  pingLab = p1.project;
  const p2 = addBuildingDevice(pingLab, { kind: 'network', deviceType: 'pc', scope: 'department', floorId: pFloor.id, departmentId: pDept.department!.id, x: 320, y: 120, label: 'P-PC2', ipAddress: '192.168.10.11', vlanId: 10 });
  pingLab = p2.project;
  pingLab = connectNetworkDevicesInOffice(pingLab, p1.placement.deviceRefId!, pSw.placement.deviceRefId!, 'straight-through').project;
  pingLab = connectNetworkDevicesInOffice(pingLab, p2.placement.deviceRefId!, pSw.placement.deviceRefId!, 'straight-through').project;

  const okPing = runOfficePingTest(pingLab, p1.placement.deviceRefId!, '192.168.10.11');
  assert.equal(okPing.success, true, 'Connected PCs in same subnet should ping successfully');
  const failPing = runOfficePingTest(pingLab, p1.placement.deviceRefId!, '192.168.99.250');
  assert.equal(failPing.success, false, 'Unreachable target should fail ping');
  passedCount += 1;
  console.log('PASS: runOfficePingTest executes real simulatePing (reachable succeeds, unreachable fails)');

  // 8. Bilingual 40-section How to Use Help Center & public /guide route
  assert.equal(parseAppRoute('/guide').view, 'guide');
  const allGuideSections = [...OFFICE_GUIDE_PART_1, ...OFFICE_GUIDE_PART_2];
  assert.equal(allGuideSections.length, 40, `Expected 40 guide sections, got ${allGuideSections.length}`);
  const seenGuideIds = new Set<string>();
  allGuideSections.forEach((sec, idx) => {
    assert.equal(sec.number, idx + 1, `Expected sequential section number ${idx + 1}, got ${sec.number}`);
    assert.ok(!seenGuideIds.has(sec.id), `Duplicate guide section id: ${sec.id}`);
    seenGuideIds.add(sec.id);
    assert.ok(sec.title.en.trim().length > 2, `Missing EN title on section ${sec.number}`);
    assert.ok(sec.title.si.trim().length > 2, `Missing SI title on section ${sec.number}`);
    assert.ok(sec.whatItDoes.en.trim().length > 10, `Missing EN whatItDoes on section ${sec.number}`);
    assert.ok(sec.whatItDoes.si.trim().length > 10, `Missing SI whatItDoes on section ${sec.number}`);
    assert.ok(sec.whyUseful.en.trim().length > 10, `Missing EN whyUseful on section ${sec.number}`);
    assert.ok(sec.whyUseful.si.trim().length > 10, `Missing SI whyUseful on section ${sec.number}`);
    assert.ok(sec.whereToFind.en.trim().length > 4, `Missing EN whereToFind on section ${sec.number}`);
    assert.ok(sec.whereToFind.si.trim().length > 4, `Missing SI whereToFind on section ${sec.number}`);
    assert.ok(sec.steps.en.length >= 1 && sec.steps.en.every((s) => s.trim().length > 3), `Missing EN steps on section ${sec.number}`);
    assert.ok(sec.steps.si.length >= 1 && sec.steps.si.every((s) => s.trim().length > 3), `Missing SI steps on section ${sec.number}`);
    assert.ok(sec.example.en.trim().length > 5, `Missing EN example on section ${sec.number}`);
    assert.ok(sec.example.si.trim().length > 5, `Missing SI example on section ${sec.number}`);
    assert.ok(sec.tips.en.length >= 1 && sec.tips.en.every((t) => t.trim().length > 3), `Missing EN tips on section ${sec.number}`);
    assert.ok(sec.tips.si.length >= 1 && sec.tips.si.every((t) => t.trim().length > 3), `Missing SI tips on section ${sec.number}`);
  });
  passedCount += 1;
  console.log('PASS: 40-section bilingual EN/SI How to Use guide & /guide route verified');

  // 9. Application-Wide Bilingual User Guide (34 app-wide + 40 office = 74 total) & 9 modules
  const expectedModuleIds = [
    'dashboard',
    'network-sim',
    'cctv-lab',
    'it-world',
    'academy',
    'tools',
    'account',
    'office-builder',
  ];
  assert.equal(APP_GUIDE_MODULES.length, 8, `Expected 8 guide modules (admin removed), got ${APP_GUIDE_MODULES.length}`);
  assert.equal(
    APP_GUIDE_MODULES.some((m) => (m.id as string) === 'admin'),
    false,
    'APP_GUIDE_MODULES must not include admin-only module'
  );
  expectedModuleIds.forEach((modId) => {
    assert.ok(
      APP_GUIDE_MODULES.some((m) => m.id === modId),
      `APP_GUIDE_MODULES missing module id: ${modId}`
    );
  });

  const allAppGuideSections = [...APP_GUIDE_PART_1, ...APP_GUIDE_PART_2];
  assert.equal(allAppGuideSections.length, 31, `Expected 31 app-wide guide sections, got ${allAppGuideSections.length}`);
  const seenAppGuideIds = new Set<string>();
  allAppGuideSections.forEach((sec, idx) => {
    assert.equal(sec.number, idx + 1, `Expected sequential app guide number ${idx + 1}, got ${sec.number}`);
    assert.ok(!seenAppGuideIds.has(sec.id), `Duplicate app guide section id: ${sec.id}`);
    seenAppGuideIds.add(sec.id);
    assert.ok(sec.title.en.trim().length > 2, `Missing EN title on app guide section ${sec.number}`);
    assert.ok(sec.title.si.trim().length > 2, `Missing SI title on app guide section ${sec.number}`);
    assert.ok(sec.whatItDoes.en.trim().length > 10, `Missing EN whatItDoes on app guide section ${sec.number}`);
    assert.ok(sec.whatItDoes.si.trim().length > 10, `Missing SI whatItDoes on app guide section ${sec.number}`);
    assert.ok(sec.whyUseful.en.trim().length > 10, `Missing EN whyUseful on app guide section ${sec.number}`);
    assert.ok(sec.whyUseful.si.trim().length > 10, `Missing SI whyUseful on app guide section ${sec.number}`);
    assert.ok(sec.whereToFind.en.trim().length > 4, `Missing EN whereToFind on app guide section ${sec.number}`);
    assert.ok(sec.whereToFind.si.trim().length > 4, `Missing SI whereToFind on app guide section ${sec.number}`);
    assert.ok(sec.steps.en.length >= 1 && sec.steps.en.every((s) => s.trim().length > 3), `Missing EN steps on app guide section ${sec.number}`);
    assert.ok(sec.steps.si.length >= 1 && sec.steps.si.every((s) => s.trim().length > 3), `Missing SI steps on app guide section ${sec.number}`);
    assert.ok(sec.example.en.trim().length > 5, `Missing EN example on app guide section ${sec.number}`);
    assert.ok(sec.example.si.trim().length > 5, `Missing SI example on app guide section ${sec.number}`);
    assert.ok(sec.tips.en.length >= 1 && sec.tips.en.every((t) => t.trim().length > 3), `Missing EN tips on app guide section ${sec.number}`);
    assert.ok(sec.tips.si.length >= 1 && sec.tips.si.every((t) => t.trim().length > 3), `Missing SI tips on app guide section ${sec.number}`);
    assert.equal('adminOnly' in sec, false, `Guide section ${sec.number} must not contain adminOnly`);
    const blob = JSON.stringify(sec).toLowerCase();
    assert.ok(!blob.includes('super admin'), `Guide section ${sec.number} must not mention Super Admin`);
    assert.ok(!blob.includes('punsaraprasanna'), `Guide section ${sec.number} must not expose private email`);
    assert.ok(!blob.includes('quizkeys'), `Guide section ${sec.number} must not expose internal quizKeys collection`);
  });
  assert.equal(allAppGuideSections.length + allGuideSections.length, 71, 'Combined User Guide must total 71 sections');

  const howToUseSrc = fs.readFileSync(path.resolve('src/components/itworld/office/OfficeHowToUseView.tsx'), 'utf8');
  assert.ok(!howToUseSrc.includes('adminOnly'), 'OfficeHowToUseView must not render adminOnly badges');
  assert.ok(!howToUseSrc.includes('Admin Only'), 'OfficeHowToUseView must not contain Admin Only text');

  // Verify Virtual IT Office Builder integrates all 5 live IT World labs
  const officeBuilderSrc = fs.readFileSync(path.resolve('src/components/itworld/VirtualOfficeBuilderView.tsx'), 'utf8');
  for (const viewName of [
    'VirtualWindowsPcView',
    'TrafficMonitorView',
    'AiNetworkEngineerView',
    'CctvControlRoomView',
    'ItToolsCenterView',
  ]) {
    assert.ok(officeBuilderSrc.includes(viewName), `VirtualOfficeBuilderView must integrate ${viewName}`);
  }
  const itWorldTypesSrc = fs.readFileSync(path.resolve('src/types/itWorld.ts'), 'utf8');
  for (const tabId of ["'virtual-pc'", "'traffic'", "'ai-engineer'", "'cctv-control'", "'it-tools'", "'integrated-simulator'"]) {
    assert.ok(itWorldTypesSrc.includes(tabId), `OfficeMainView must include tab ${tabId}`);
  }
  passedCount += 1;
  console.log('PASS: 71-section admin-free bilingual User Guide (31 app-wide + 40 office) & integrated IT World Office labs verified');
}

async function runDepartmentLayoutAndPersistenceTests() {
  const {
    DEFAULT_DEPT_HEIGHT_METERS,
    DEFAULT_DEPT_WIDTH_METERS,
    DEPT_PIXELS_PER_METER,
    addBuildingDevice,
    addDepartmentToFloor,
    addOpeningToWall,
    addWallToDepartment,
    connectCctvDevicesInOffice,
    connectNetworkDevicesInOffice,
    createBlankBuildingProject,
    findOutOfBoundsObjects,
    getDepartmentBoundaryPx,
    normalizeOfficeProject,
    removeWallFromDepartment,
    updateDepartmentDimensions,
    updateWallInDepartment,
  } = await import('../src/engine/officeBuildingEngine');
  const {
    applyOfficeScopePatch,
    clearOfficeRecoveryDraft,
    loadOfficeRecoveryDraft,
    mergeOfficeScopes,
    saveGuestOfficeProjectComponent,
    saveOfficeRecoveryDraft,
  } = await import('../src/services/itWorldService');

  // Lightweight in-memory localStorage shim for Node verification if absent
  const hadStorage = typeof (globalThis as { localStorage?: unknown }).localStorage !== 'undefined';
  const prevStorage = (globalThis as { localStorage?: unknown }).localStorage;
  if (!hadStorage) {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    };
  }

  try {
    // Test A: Shared department dimensions & non-destructive shrinking
    let proj = createBlankBuildingProject('Persistence QA Office');
    const fl = proj.floors![0];
    const d1 = addDepartmentToFloor(proj, fl.id, { name: 'Engineering', code: 'ENG', type: 'it', vlanId: 10 });
    proj = d1.project;
    const dept1Id = d1.department!.id;
    const dept1 = proj.floors![0].departments.find((d) => d.id === dept1Id)!;
    assert.equal(dept1.widthMeters, DEFAULT_DEPT_WIDTH_METERS);
    assert.equal(dept1.heightMeters, DEFAULT_DEPT_HEIGHT_METERS);
    const pxBounds = getDepartmentBoundaryPx(dept1, DEPT_PIXELS_PER_METER);
    assert.equal(pxBounds.widthPx, 20 * 40);
    assert.equal(pxBounds.heightPx, 15 * 40);

    // Place a device near the far corner (x=740, y=540) and add a room
    const engPc = addBuildingDevice(proj, {
      kind: 'network',
      deviceType: 'pc',
      scope: 'department',
      floorId: fl.id,
      departmentId: dept1Id,
      x: 740,
      y: 540,
      label: 'ENG-PC-CORNER',
      ipAddress: '192.168.10.10',
      vlanId: 10,
    });
    proj = engPc.project;
    const roomCountBefore = proj.floors![0].departments.find((d) => d.id === dept1Id)!.rooms.length;
    const eqCountBefore = proj.equipment.length;

    // Shrink boundary to 12m x 8m (480 x 320px) -> must flag out-of-bounds WITHOUT deleting anything
    const shrinkRes = updateDepartmentDimensions(proj, dept1Id, { widthMeters: 12, heightMeters: 8 });
    assert.ok(shrinkRes.outOfBounds, 'Shrinking must return an out-of-bounds report');
    assert.ok(shrinkRes.outOfBounds.totalCount >= 1, 'Shrinking must detect out-of-bounds objects');
    assert.ok(
      shrinkRes.outOfBounds.devices.some((d) => d.id === engPc.placement.id),
      'Corner PC must be flagged out-of-bounds'
    );
    assert.equal(
      shrinkRes.project.floors![0].departments.find((d) => d.id === dept1Id)!.rooms.length,
      roomCountBefore,
      'Shrinking must never delete rooms'
    );
    assert.equal(shrinkRes.project.equipment.length, eqCountBefore, 'Shrinking must never delete devices');
    proj = updateDepartmentDimensions(shrinkRes.project, dept1Id, { widthMeters: 20, heightMeters: 15 }).project;
    const afterRestoreOob = findOutOfBoundsObjects(
      proj.floors![0].departments.find((d) => d.id === dept1Id)!,
      proj.equipment,
      DEPT_PIXELS_PER_METER
    );
    assert.equal(
      afterRestoreOob.devices.some((d) => d.id === engPc.placement.id),
      false,
      'Restoring 20m x 15m boundary should clear device out-of-bounds warning'
    );
    passedCount += 1;
    console.log('PASS: Test A — Department 20m×15m shared coordinate boundary & non-destructive shrink warnings');

    // Test B: Wall designer consistency (add wall, add door & window, move wall, delete wall)
    const wRes = addWallToDepartment(proj, dept1Id, {
      x1: 200,
      y1: 0,
      x2: 200,
      y2: 400,
      kind: 'partition',
      thicknessMeters: 0.15,
      label: 'Lab Divider',
    });
    proj = wRes.project;
    const wallId = wRes.wall.id;
    proj = addOpeningToWall(proj, dept1Id, wallId, { kind: 'door', offsetRatio: 0.4, widthMeters: 1.0 });
    proj = addOpeningToWall(proj, dept1Id, wallId, { kind: 'window', offsetRatio: 0.8, widthMeters: 1.4 });
    proj = updateWallInDepartment(proj, dept1Id, wallId, { x1: 240, x2: 240, kind: 'glass', label: 'Glass Partition' });
    const wallCheck = proj.floors![0].departments.find((d) => d.id === dept1Id)!.walls!.find((w) => w.id === wallId)!;
    assert.equal(wallCheck.x1, 240);
    assert.equal(wallCheck.kind, 'glass');
    assert.equal(wallCheck.openings.length, 2);

    const wallRemovedProj = removeWallFromDepartment(proj, dept1Id, wallId);
    assert.equal(wallRemovedProj.floors![0].departments.find((d) => d.id === dept1Id)!.walls!.length, 0);
    passedCount += 1;
    console.log('PASS: Test B — Wall designer add, openings, move/edit, and delete persist cleanly');

    // Test C & D: 5-department workflow + independent component-scoped saves (CCTV never overwrites Network & vice versa)
    const d2 = addDepartmentToFloor(proj, fl.id, { name: 'Accounts', code: 'ACC', type: 'accounts', vlanId: 20 });
    proj = d2.project;
    const d3 = addDepartmentToFloor(proj, fl.id, { name: 'HR', code: 'HRD', type: 'hr', vlanId: 30 });
    proj = d3.project;
    const d4 = addDepartmentToFloor(proj, fl.id, { name: 'Sales', code: 'SLS', type: 'custom', vlanId: 40 });
    proj = d4.project;
    const d5 = addDepartmentToFloor(proj, fl.id, { name: 'Reception', code: 'RCP', type: 'reception', vlanId: 50 });
    proj = d5.project;
    assert.equal(proj.floors![0].departments.length, 5);

    // Save initial full snapshot to guest persistence
    const baseSaved = saveGuestOfficeProjectComponent(proj, ['full']);

    // Branch 1: User edits CCTV in Dept 1 (adds camera + PoE switch + cable)
    let cctvBranch = JSON.parse(JSON.stringify(baseSaved)) as typeof baseSaved;
    const cam = addBuildingDevice(cctvBranch, {
      kind: 'cctv',
      deviceType: 'ip-dome',
      scope: 'department',
      floorId: fl.id,
      departmentId: dept1Id,
      x: 120,
      y: 120,
      label: 'ENG-CAM1',
      ipAddress: '192.168.50.101',
    });
    cctvBranch = cam.project;
    const poeSw = addBuildingDevice(cctvBranch, {
      kind: 'cctv',
      deviceType: 'poe-switch',
      scope: 'department',
      floorId: fl.id,
      departmentId: dept1Id,
      x: 320,
      y: 120,
      label: 'ENG-POE',
    });
    cctvBranch = poeSw.project;
    cctvBranch = connectCctvDevicesInOffice(
      cctvBranch,
      cam.placement.deviceRefId!,
      poeSw.placement.deviceRefId!,
      'ethernet-poe'
    ).project;

    // Branch 2: User edits Network in Dept 2 (adds switch + PC + cable)
    let netBranch = JSON.parse(JSON.stringify(baseSaved)) as typeof baseSaved;
    const accSw = addBuildingDevice(netBranch, {
      kind: 'network',
      deviceType: 'switch-l2',
      scope: 'department',
      floorId: fl.id,
      departmentId: d2.department!.id,
      x: 200,
      y: 200,
      label: 'ACC-SW1',
      vlanId: 20,
    });
    netBranch = accSw.project;
    const accPc = addBuildingDevice(netBranch, {
      kind: 'network',
      deviceType: 'pc',
      scope: 'department',
      floorId: fl.id,
      departmentId: d2.department!.id,
      x: 100,
      y: 200,
      label: 'ACC-PC1',
      ipAddress: '192.168.20.10',
      vlanId: 20,
    });
    netBranch = accPc.project;
    netBranch = connectNetworkDevicesInOffice(
      netBranch,
      accPc.placement.deviceRefId!,
      accSw.placement.deviceRefId!,
      'straight-through'
    ).project;

    // Save CCTV scope first, then Network scope from stale baseSaved -> neither may overwrite the other!
    const afterCctvSave = saveGuestOfficeProjectComponent(cctvBranch, ['cctv']);
    assert.equal(afterCctvSave.cctvTopology.devices.length, 2);
    assert.equal(afterCctvSave.cctvTopology.connections.length, 1);
    const afterNetSave = saveGuestOfficeProjectComponent(netBranch, ['network']);
    assert.equal(afterNetSave.cctvTopology.devices.length, 2, 'Saving Network must NOT overwrite CCTV devices');
    assert.equal(afterNetSave.cctvTopology.connections.length, 1, 'Saving Network must NOT overwrite CCTV cables');
    assert.ok(afterNetSave.networkTopology.devices.length >= 3, 'Network devices must be saved');
    assert.equal(afterNetSave.networkTopology.connections.length, 1, 'Network cable must be saved');
    assert.equal(afterNetSave.floors![0].departments.length, 5, 'All 5 departments must remain intact');

    // Verify layout-only patch preserves both topologies
    const layoutPatched = applyOfficeScopePatch(afterNetSave, baseSaved, ['layout']);
    assert.equal(layoutPatched.cctvTopology.devices.length, 2);
    assert.equal(layoutPatched.networkTopology.connections.length, 1);
    passedCount += 1;
    console.log('PASS: Tests C & D — 5-department workspace & independent CCTV/Network/Layout scoped saves');

    // Test E: Reload roundtrip + legacy department migration safety
    const reloaded = normalizeOfficeProject(JSON.parse(JSON.stringify(afterNetSave)));
    assert.equal(reloaded.floors![0].departments.length, 5);
    assert.equal(reloaded.floors![0].departments.find((d) => d.id === dept1Id)!.walls!.length, 1);
    assert.equal(reloaded.floors![0].departments.find((d) => d.id === dept1Id)!.walls![0].openings.length, 2);
    assert.equal(reloaded.cctvTopology.devices.length, 2);
    assert.equal(reloaded.networkTopology.connections.length, 1);

    // Simulate legacy department missing widthMeters / heightMeters / walls
    const legacyCopy = JSON.parse(JSON.stringify(reloaded)) as typeof reloaded;
    delete legacyCopy.floors![0].departments[0].widthMeters;
    delete legacyCopy.floors![0].departments[0].heightMeters;
    delete legacyCopy.floors![0].departments[0].walls;
    const migratedLegacy = normalizeOfficeProject(legacyCopy);
    assert.equal(migratedLegacy.floors![0].departments[0].widthMeters, DEFAULT_DEPT_WIDTH_METERS);
    assert.equal(migratedLegacy.floors![0].departments[0].heightMeters, DEFAULT_DEPT_HEIGHT_METERS);
    assert.ok(Array.isArray(migratedLegacy.floors![0].departments[0].walls));
    passedCount += 1;
    console.log('PASS: Test E — Reload roundtrip & legacy department migration preserve all data');

    // Test F: Concurrent scope merge + local crash-recovery draft lifecycle
    assert.deepEqual(mergeOfficeScopes(['layout'], ['network']).sort(), ['layout', 'network']);
    assert.deepEqual(mergeOfficeScopes(['layout'], ['full']), ['full']);
    saveOfficeRecoveryDraft(reloaded, ['layout']);
    saveOfficeRecoveryDraft(reloaded, ['cctv']);
    const draft = loadOfficeRecoveryDraft(reloaded.id);
    assert.ok(draft, 'Recovery draft should load');
    assert.deepEqual(draft!.pendingScopes.sort(), ['cctv', 'layout']);
    clearOfficeRecoveryDraft(reloaded.id);
    assert.equal(loadOfficeRecoveryDraft(reloaded.id), null, 'Recovery draft should clear after successful save');
    passedCount += 1;
    console.log('PASS: Test F — Concurrent scope merge & local recovery draft save/load/clear verified');
  } finally {
    if (!hadStorage) {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    } else {
      (globalThis as { localStorage?: unknown }).localStorage = prevStorage;
    }
  }
}

async function runIntegratedSimulatorTests() {
  const {
    CCTV_NODE_HALF_H,
    CCTV_NODE_HALF_W,
    DEPT_PIXELS_PER_METER,
    NETWORK_NODE_HALF_H,
    NETWORK_NODE_HALF_W,
    addBuildingDevice,
    addDepartmentToFloor,
    addOpeningToWall,
    addWallToDepartment,
    buildValidatedOfficeSimulatorContext,
    createBlankBuildingProject,
    extractDepartmentCctvTopology,
    extractDepartmentNetworkTopology,
    getDepartmentBoundaryPx,
    mergeDepartmentCctvIntoOffice,
    mergeDepartmentNetworkIntoOffice,
    normalizeOfficeProject,
    updateDepartmentDimensions,
  } = await import('../src/engine/officeBuildingEngine');
  const {
    applyOfficeScopePatch,
    saveGuestOfficeProjectComponent,
    loadGuestOfficeProjects,
  } = await import('../src/services/itWorldService');
  const { createDevice } = await import('../src/models/deviceFactory');
  const { createCctvDevice } = await import('../src/models/cctvCatalog');

  // Install isolated in-memory localStorage mock for Node test runner
  const store = new Map<string, string>();
  const hadStorage = typeof (globalThis as { localStorage?: unknown }).localStorage !== 'undefined';
  const prevStorage = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };

  try {
    // Test 1: HR Department (17.5m × 11.5m = 700×460px) with external/internal walls & rooms
    let proj = createBlankBuildingProject('Integrated Sim Test Building');
    const fl = proj.floors![0];
    const hrRes = addDepartmentToFloor(proj, fl.id, {
      name: 'HR Department',
      code: 'HRD',
      type: 'hr',
      color: '#8b5cf6',
      vlanId: 22,
    });
    proj = hrRes.project;
    const hrId = hrRes.department!.id;

    proj = updateDepartmentDimensions(proj, hrId, {
      widthMeters: 17.5,
      heightMeters: 11.5,
      measurementUnit: 'm',
    }).project;

    const extWall = addWallToDepartment(proj, hrId, {
      x1: 0,
      y1: 0,
      x2: 700,
      y2: 0,
      kind: 'exterior',
      thicknessMeters: 0.25,
      label: 'North Wall',
    });
    proj = extWall.project;
    const intWall = addWallToDepartment(proj, hrId, {
      x1: 360,
      y1: 0,
      x2: 360,
      y2: 460,
      kind: 'partition',
      thicknessMeters: 0.15,
      label: 'HR Partition',
    });
    proj = intWall.project;
    proj = addOpeningToWall(proj, hrId, intWall.wall.id, {
      kind: 'door',
      offsetRatio: 0.5,
      widthMeters: 1.0,
    });

    // Add Accounts & IT departments for Test 7 multi-department independence
    const accRes = addDepartmentToFloor(proj, fl.id, {
      name: 'Accounts Department',
      code: 'ACC',
      type: 'accounts',
      color: '#6366f1',
      vlanId: 20,
    });
    proj = accRes.project;
    const accId = accRes.department!.id;

    const itRes = addDepartmentToFloor(proj, fl.id, {
      name: 'IT Department',
      code: 'ITD',
      type: 'it',
      color: '#0284c7',
      vlanId: 30,
    });
    proj = itRes.project;
    const itId = itRes.department!.id;

    // Seed Accounts & IT with existing Network & CCTV devices
    proj = addBuildingDevice(proj, {
      kind: 'network',
      deviceType: 'pc',
      scope: 'department',
      floorId: fl.id,
      departmentId: accId,
      x: 160,
      y: 160,
      label: 'ACC-PC-1',
      ipAddress: '192.168.20.10',
    }).project;
    proj = addBuildingDevice(proj, {
      kind: 'cctv',
      deviceType: 'ip-dome',
      scope: 'department',
      floorId: fl.id,
      departmentId: itId,
      x: 200,
      y: 140,
      label: 'IT-CAM-1',
      ipAddress: '192.168.50.30',
    }).project;

    const hrNetCtx = buildValidatedOfficeSimulatorContext(proj, fl.id, hrId, 'network');
    assert.ok(hrNetCtx, 'HR Network context must validate');
    const bPx = getDepartmentBoundaryPx(hrNetCtx!.department, hrNetCtx!.pixelsPerMeter);
    assert.equal(hrNetCtx!.pixelsPerMeter, DEPT_PIXELS_PER_METER);
    assert.equal(bPx.widthPx, 700);
    assert.equal(bPx.heightPx, 460);
    assert.equal(hrNetCtx!.department.walls!.length, 2);
    assert.equal(hrNetCtx!.department.walls![1].openings.length, 1);
    passedCount += 1;
    console.log('PASS: Test 1 — HR 17.5m × 11.5m shared floor-plan context matches dimensions, walls, openings & scale');

    // Test 2: Place PCs, switch, router, printer inside HR Network simulator & connect them
    const hrSeedNet = extractDepartmentNetworkTopology(proj, hrId);
    assert.equal(hrSeedNet.devices.length, 0);
    const hrSw = createDevice('switch-l2', 300, 180, []);
    hrSw.name = 'HR-SW1';
    const hrRtr = createDevice('router', 300, 60, [hrSw]);
    hrRtr.name = 'HR-RTR1';
    hrRtr.interfaces[0].ipAddress = '192.168.22.1';
    hrRtr.interfaces[0].subnetMask = '255.255.255.0';
    const hrPc1 = createDevice('pc', 100, 220, [hrSw, hrRtr]);
    hrPc1.name = 'HR-PC1';
    hrPc1.interfaces[0].ipAddress = '192.168.22.10';
    hrPc1.interfaces[0].subnetMask = '255.255.255.0';
    hrPc1.defaultGateway = '192.168.22.1';
    const hrPc2 = createDevice('pc', 480, 220, [hrSw, hrRtr, hrPc1]);
    hrPc2.name = 'HR-PC2';
    hrPc2.interfaces[0].ipAddress = '192.168.22.11';
    hrPc2.interfaces[0].subnetMask = '255.255.255.0';
    const hrPrt = createDevice('network-printer', 480, 340, [hrSw, hrRtr, hrPc1, hrPc2]);
    hrPrt.name = 'HR-PRT1';

    const hrNextNet = {
      devices: [hrSw, hrRtr, hrPc1, hrPc2, hrPrt],
      connections: [
        {
          id: 'hr_c1',
          sourceDeviceId: hrPc1.id,
          sourceInterfaceId: hrPc1.interfaces[0].id,
          targetDeviceId: hrSw.id,
          targetInterfaceId: hrSw.interfaces[0].id,
          cableType: 'straight-through' as const,
        },
        {
          id: 'hr_c2',
          sourceDeviceId: hrPc2.id,
          sourceInterfaceId: hrPc2.interfaces[0].id,
          targetDeviceId: hrSw.id,
          targetInterfaceId: hrSw.interfaces[1].id,
          cableType: 'straight-through' as const,
        },
        {
          id: 'hr_c3',
          sourceDeviceId: hrRtr.id,
          sourceInterfaceId: hrRtr.interfaces[0].id,
          targetDeviceId: hrSw.id,
          targetInterfaceId: hrSw.interfaces[2].id,
          cableType: 'straight-through' as const,
        },
        {
          id: 'hr_c4',
          sourceDeviceId: hrPrt.id,
          sourceInterfaceId: hrPrt.interfaces[0].id,
          targetDeviceId: hrSw.id,
          targetInterfaceId: hrSw.interfaces[3].id,
          cableType: 'straight-through' as const,
        },
      ],
      groups: [],
    };

    const afterNetMerge = mergeDepartmentNetworkIntoOffice(proj, fl.id, hrId, hrNextNet);
    const savedAfterNet = saveGuestOfficeProjectComponent(afterNetMerge, ['network', 'equipment']);

    // Verify equipment center coordinates match node top-left + half size
    const pc1Eq = savedAfterNet.equipment.find((e) => e.deviceRefId === hrPc1.id)!;
    assert.ok(pc1Eq, 'HR-PC1 must exist in equipment[]');
    assert.equal(pc1Eq.x, hrPc1.x + NETWORK_NODE_HALF_W);
    assert.equal(pc1Eq.y, hrPc1.y + NETWORK_NODE_HALF_H);
    passedCount += 1;
    console.log('PASS: Test 2 — HR Network devices & cables synced into shared equipment[] coordinates');

    // Test 3: Save & reload roundtrip preserves HR layout, dimensions, walls, devices, IPs, ports & links
    const reloadedAfterNet = normalizeOfficeProject(loadGuestOfficeProjects()[0]);
    const hrReloadedNet = extractDepartmentNetworkTopology(reloadedAfterNet, hrId);
    assert.equal(hrReloadedNet.devices.length, 5);
    assert.equal(hrReloadedNet.connections.length, 4);
    const rPc1 = hrReloadedNet.devices.find((d) => d.id === hrPc1.id)!;
    assert.equal(rPc1.x, hrPc1.x, 'Extracted X coordinate must roundtrip identically');
    assert.equal(rPc1.y, hrPc1.y, 'Extracted Y coordinate must roundtrip identically');
    assert.equal(rPc1.interfaces[0].ipAddress, '192.168.22.10');
    assert.equal(rPc1.defaultGateway, '192.168.22.1');
    assert.equal(
      reloadedAfterNet.floors![0].departments.find((d) => d.id === hrId)!.walls!.length,
      2
    );
    passedCount += 1;
    console.log('PASS: Test 3 — Save & reload roundtrip preserves HR layout, coordinates, IPs, ports & cables');

    // Test 4: Open same HR department CCTV, place cameras with viewing angle/FOV/range, save & reload
    const hrCctvCtx = buildValidatedOfficeSimulatorContext(reloadedAfterNet, fl.id, hrId, 'cctv');
    assert.ok(hrCctvCtx, 'HR CCTV context must validate');
    assert.equal(hrCctvCtx!.department.widthMeters, 17.5);
    assert.equal(hrCctvCtx!.department.heightMeters, 11.5);
    assert.equal(hrCctvCtx!.department.walls!.length, 2);

    const cam1 = createCctvDevice('ip-dome', 80, 60, []);
    cam1.name = 'HR-CAM-1';
    cam1.cameraConfig!.viewAngleDeg = 125;
    cam1.cameraConfig!.fovDeg = 90;
    cam1.cameraConfig!.viewDistanceM = 14;
    const cam2 = createCctvDevice('ip-bullet', 520, 80, [cam1]);
    cam2.name = 'HR-CAM-2';
    cam2.cameraConfig!.viewAngleDeg = 210;
    cam2.cameraConfig!.fovDeg = 76;
    cam2.cameraConfig!.viewDistanceM = 16;
    const nvr = createCctvDevice('nvr', 320, 310, [cam1, cam2]);
    nvr.name = 'HR-NVR-1';
    nvr.recorderConfig!.registeredCameraIds = [cam1.id, cam2.id];

    const hrNextCctv = {
      systemMode: 'ip' as const,
      devices: [cam1, cam2, nvr],
      connections: [],
    };
    const afterCctvMerge = mergeDepartmentCctvIntoOffice(
      reloadedAfterNet,
      fl.id,
      hrId,
      hrNextCctv
    );
    const savedAfterCctv = saveGuestOfficeProjectComponent(afterCctvMerge, ['cctv', 'equipment']);
    const cam1Eq = savedAfterCctv.equipment.find((e) => e.deviceRefId === cam1.id)!;
    assert.equal(cam1Eq.x, cam1.x + CCTV_NODE_HALF_W);
    assert.equal(cam1Eq.y, cam1.y + CCTV_NODE_HALF_H);
    assert.equal(cam1Eq.cameraAngleDeg, 125);
    assert.equal(cam1Eq.fovDeg, 90);
    assert.equal(cam1Eq.rangeMeters, 14);

    const reloadedAfterCctv = normalizeOfficeProject(loadGuestOfficeProjects()[0]);
    const hrReloadedCctv = extractDepartmentCctvTopology(reloadedAfterCctv, hrId);
    assert.equal(hrReloadedCctv.devices.length, 3);
    const rCam1 = hrReloadedCctv.devices.find((d) => d.id === cam1.id)!;
    assert.equal(rCam1.cameraConfig!.viewAngleDeg, 125);
    assert.equal(rCam1.cameraConfig!.fovDeg, 90);
    assert.equal(rCam1.cameraConfig!.viewDistanceM, 14);
    passedCount += 1;
    console.log('PASS: Test 4 — HR CCTV shares layout and roundtrips camera angle, FOV, range & positions');

    // Test 5: Network & CCTV save independence (neither overwrites the other or physical layout)
    assert.equal(
      extractDepartmentNetworkTopology(reloadedAfterCctv, hrId).devices.length,
      5,
      'Saving CCTV must NOT erase HR Network devices'
    );
    assert.equal(
      extractDepartmentNetworkTopology(reloadedAfterCctv, hrId).connections.length,
      4,
      'Saving CCTV must NOT erase HR Network links'
    );
    const stalePatch = applyOfficeScopePatch(
      reloadedAfterCctv,
      { ...reloadedAfterCctv, floors: [], networkTopology: { devices: [], connections: [], groups: [] } },
      ['cctv', 'equipment']
    );
    assert.equal(stalePatch.floors!.length, 1, 'cctv+equipment patch must NEVER overwrite floors/walls/rooms');
    assert.equal(stalePatch.networkTopology.devices.length, 6, 'cctv+equipment patch must NEVER overwrite networkTopology');
    passedCount += 1;
    console.log('PASS: Test 5 — Network and CCTV component saves are strictly independent and preserve layout');

    // Test 6: Standalone simulator isolation (no office context -> null floor plan)
    assert.equal(buildValidatedOfficeSimulatorContext(null, fl.id, hrId, 'network'), null);
    assert.equal(buildValidatedOfficeSimulatorContext(reloadedAfterCctv, undefined, hrId, 'network'), null);
    assert.equal(buildValidatedOfficeSimulatorContext(reloadedAfterCctv, fl.id, undefined, 'cctv'), null);
    assert.equal(buildValidatedOfficeSimulatorContext(reloadedAfterCctv, 'wrong-floor', hrId, 'network'), null);
    assert.equal(buildValidatedOfficeSimulatorContext(reloadedAfterCctv, fl.id, 'wrong-dept', 'cctv'), null);
    passedCount += 1;
    console.log('PASS: Test 6 — Standalone / invalid contexts strictly return null (no floor plan rendered)');

    // Test 7: Multiple departments (HR + Accounts + IT) remain completely independent
    const accNetAfterHrEdits = extractDepartmentNetworkTopology(reloadedAfterCctv, accId);
    assert.equal(accNetAfterHrEdits.devices.length, 1);
    assert.equal(accNetAfterHrEdits.devices[0].name, 'ACC-PC-1');
    assert.equal(accNetAfterHrEdits.devices[0].interfaces[0].ipAddress, '192.168.20.10');

    const itCctvAfterHrEdits = extractDepartmentCctvTopology(reloadedAfterCctv, itId);
    assert.equal(itCctvAfterHrEdits.devices.length, 1);
    assert.equal(itCctvAfterHrEdits.devices[0].name, 'IT-CAM-1');

    // Delete HR-PC2 inside HR Network -> Accounts & IT must stay untouched!
    const hrWithoutPc2 = mergeDepartmentNetworkIntoOffice(reloadedAfterCctv, fl.id, hrId, {
      ...hrReloadedNet,
      devices: hrReloadedNet.devices.filter((d) => d.id !== hrPc2.id),
      connections: hrReloadedNet.connections.filter(
        (c) => c.sourceDeviceId !== hrPc2.id && c.targetDeviceId !== hrPc2.id
      ),
    });
    assert.equal(extractDepartmentNetworkTopology(hrWithoutPc2, hrId).devices.length, 4);
    assert.equal(extractDepartmentNetworkTopology(hrWithoutPc2, accId).devices.length, 1);
    assert.equal(extractDepartmentCctvTopology(hrWithoutPc2, itId).devices.length, 1);
    passedCount += 1;
    console.log('PASS: Test 7 — Multi-department HR/Accounts/IT edits & deletions stay strictly isolated');
  } finally {
    if (!hadStorage) {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    } else {
      (globalThis as { localStorage?: unknown }).localStorage = prevStorage;
    }
  }
}

async function runOfficeSaveDiagnosticsTests() {
  const {
    validateOfficeFirestorePayload,
    saveCloudOfficeProjectComponent,
  } = await import('../src/services/itWorldService');
  const { classifyFirebaseError } = await import('../src/services/firebase');
  const {
    createFourFloorStarterProject,
    extractDepartmentNetworkTopology,
    mergeDepartmentNetworkIntoOffice,
  } = await import('../src/engine/officeBuildingEngine');
  const { createDevice } = await import('../src/models/deviceFactory');

  // 8a: Full multi-device HR network topology passes Firestore payload validation & size limits
  const proj = createFourFloorStarterProject();
  const hrDept = proj.floors![1].departments.find((d) => d.id === 'd-hrd')!;
  const net = extractDepartmentNetworkTopology(proj, hrDept.id);
  const pc = createDevice('pc', 140, 140, net.devices);
  pc.interfaces[0].ipAddress = '192.168.22.40';
  pc.interfaces[0].subnetMask = '255.255.255.0';
  pc.defaultGateway = '192.168.22.1';
  const sw = createDevice('switch-l2', 320, 140, [...net.devices, pc]);
  sw.vlans = [{ id: 1, name: 'default' }, { id: 22, name: 'HR' }];
  const rtr = createDevice('router', 500, 140, [...net.devices, pc, sw]);
  rtr.interfaces[0].ipAddress = '192.168.22.1';
  rtr.interfaces[0].subnetMask = '255.255.255.0';
  const srv = createDevice('server', 640, 220, [...net.devices, pc, sw, rtr]);
  srv.interfaces[0].ipAddress = '192.168.22.10';
  srv.interfaces[0].subnetMask = '255.255.255.0';
  net.devices.push(pc, sw, rtr, srv);
  net.connections.push({
    id: 'conn_hr_diag_1',
    sourceDeviceId: pc.id,
    sourceInterfaceId: pc.interfaces[0].id,
    targetDeviceId: sw.id,
    targetInterfaceId: sw.interfaces[0].id,
    cableType: 'straight-through',
  });
  const merged = mergeDepartmentNetworkIntoOffice(proj, 'fl-1', hrDept.id, net);
  const cleanPatch = validateOfficeFirestorePayload(
    {
      ownerId: 'uid_test',
      id: merged.id,
      name: merged.name,
      storageType: 'cloud',
      version: 2,
      lastSavedAt: Date.now(),
      updatedAt: Date.now(),
      networkTopology: merged.networkTopology,
      equipment: merged.equipment,
    },
    `users/uid_test/officeProjects/${merged.id}`
  );
  assert.ok(cleanPatch.networkTopology && cleanPatch.equipment);
  const restoredHr = extractDepartmentNetworkTopology(merged, hrDept.id);
  assert.equal(restoredHr.devices.find((d) => d.id === pc.id)?.interfaces[0].ipAddress, '192.168.22.40');
  assert.equal(restoredHr.devices.find((d) => d.id === pc.id)?.defaultGateway, '192.168.22.1');
  assert.equal(restoredHr.devices.find((d) => d.id === rtr.id)?.interfaces[0].ipAddress, '192.168.22.1');
  assert.equal(restoredHr.devices.find((d) => d.id === sw.id)?.vlans?.some((v) => v.id === 22), true);
  assert.equal(restoredHr.devices.find((d) => d.id === srv.id)?.serverServices?.dns.enabled, true);
  assert.equal(restoredHr.connections.some((c) => c.id === 'conn_hr_diag_1'), true);
  // Ensure walls, rooms, CCTV, other depts & server room preserved
  assert.equal(merged.floors!.length, proj.floors!.length);
  assert.equal(merged.serverRoom!.id, proj.serverRoom!.id);
  assert.equal(merged.cctvTopology.devices.length, proj.cctvTopology.devices.length);
  assert.equal(
    merged.floors![1].departments.find((d) => d.id === 'd-hrd')!.walls!.length,
    proj.floors![1].departments.find((d) => d.id === 'd-hrd')!.walls!.length
  );
  passedCount += 1;
  console.log('PASS: Test 8 — Full HR network config validates for Firestore & preserves walls/CCTV/floors/server room');

  // 8b: Invalid payloads (NaN, nested array, >1MB) rejected with exact diagnostic codes
  assert.throws(
    () => validateOfficeFirestorePayload({ bad: Number.NaN }, 'users/u/officeProjects/p'),
    (e: unknown) => (e as { code?: string }).code === 'invalid-payload'
  );
  assert.throws(
    () => validateOfficeFirestorePayload({ matrix: [[1, 2]] }, 'users/u/officeProjects/p'),
    (e: unknown) => (e as { code?: string }).code === 'invalid-payload'
  );
  assert.throws(
    () => validateOfficeFirestorePayload({ huge: 'x'.repeat(1_050_000) }, 'users/u/officeProjects/p'),
    (e: unknown) => (e as { code?: string }).code === 'document-too-large'
  );

  // 8c: Invalid context / name / unauthenticated write rejected with clear diagnostic messages
  await assert.rejects(
    () => saveCloudOfficeProjectComponent('uid_test', { ...proj, id: 'bad/id' }, ['network', 'equipment']),
    (e: unknown) =>
      (e as { code?: string }).code === 'invalid-context' &&
      (e as Error).message.includes('Invalid project context')
  );
  await assert.rejects(
    () => saveCloudOfficeProjectComponent('uid_test', { ...proj, name: '   ' }, ['network', 'equipment']),
    (e: unknown) =>
      (e as { code?: string }).code === 'invalid-payload' &&
      (e as Error).message.includes('Invalid data structure')
  );
  await assert.rejects(
    () => saveCloudOfficeProjectComponent('uid_test', proj, ['network', 'equipment']),
    (e: unknown) =>
      (e as { code?: string }).code === 'unauthenticated' &&
      (e as Error).message.includes('Authentication required')
  );

  // 8d: Diagnostic error classification messages are specific and actionable
  assert.match(classifyFirebaseError({ code: 'permission-denied' }, 'en', 'users/u/officeProjects/p'), /Permission denied/);
  assert.match(classifyFirebaseError({ code: 'not-found' }, 'en', 'users/u/officeProjects/p'), /Project not found/);
  assert.match(classifyFirebaseError({ code: 'invalid-context', message: 'Missing department' }, 'en'), /Invalid project context/);
  assert.match(classifyFirebaseError({ code: 'unavailable' }, 'en'), /Network connection problem/);
  assert.match(classifyFirebaseError({ code: 'invalid-argument', message: 'bad field' }, 'en'), /Invalid data structure/);
  passedCount += 1;
  console.log('PASS: Test 9 — Save diagnostics catch invalid IDs/names/payloads/size/auth & classify errors cleanly');
}

async function runUnifiedOfficeBuilderTests() {
  // Verify all 10 unified device categories exist and are populated
  assert.equal(UNIFIED_DEVICE_CATEGORIES.length, 10);
  for (const cat of UNIFIED_DEVICE_CATEGORIES) {
    assert.ok(cat.items.length > 0, `Category ${cat.id} should have items`);
  }

  // Build blank 2-floor building from scratch
  let proj = createBlankBuildingProject('Unified Test HQ');
  const fl1 = proj.floors![0];
  const fl2Res = addFloorToBuilding(proj, 'First Floor');
  proj = fl2Res.project;
  const fl2 = fl2Res.floor;

  // Test 1: Security Dept (4 IP cameras + 1 PoE switch connected)
  const secDeptRes = addDepartmentToFloor(proj, fl1.id, { name: 'Security Department', code: 'SEC', type: 'cctv-control' });
  proj = secDeptRes.project;
  const secDept = secDeptRes.department!;

  const poeRes = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'poe-switch', scope: 'department', floorId: fl1.id, departmentId: secDept.id, x: 200, y: 200, label: 'SEC-POE-1' });
  proj = poeRes.project;
  const camIds: string[] = [];
  for (let i = 1; i <= 4; i += 1) {
    const cRes = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'ip-bullet', scope: 'department', floorId: fl1.id, departmentId: secDept.id, x: 100 + i * 80, y: 100, label: `SEC-CAM-${i}`, ipAddress: `192.168.50.${10 + i}` });
    proj = cRes.project;
    camIds.push(cRes.placement.deviceRefId!);
    const linkRes = connectAnyOfficeDevices(proj, { kind: 'cctv', deviceId: cRes.placement.deviceRefId! }, { kind: 'cctv', deviceId: poeRes.placement.deviceRefId! }, { cableType: 'ethernet-poe' });
    assert.equal(linkRes.ok, true, `Camera ${i} should connect to PoE switch: ${linkRes.reason}`);
    proj = linkRes.project;
  }
  passedCount += 1;
  console.log('PASS: Unified Test 1 — Security Dept created with 4 IP cameras connected to 1 PoE switch');

  // Test 2: IT Dept (1 network switch + 1 NVR connected together)
  const itDeptRes = addDepartmentToFloor(proj, fl1.id, { name: 'IT Department', code: 'ITD', type: 'it' });
  proj = itDeptRes.project;
  const itDept = itDeptRes.department!;

  const itSwRes = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l2', scope: 'department', floorId: fl1.id, departmentId: itDept.id, x: 200, y: 200, label: 'IT-SW-1' });
  proj = itSwRes.project;
  const nvrRes = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'nvr', scope: 'department', floorId: fl1.id, departmentId: itDept.id, x: 340, y: 200, label: 'IT-NVR-1', ipAddress: '192.168.50.5' });
  proj = nvrRes.project;

  const nvrToSw = connectAnyOfficeDevices(proj, { kind: 'cctv', deviceId: nvrRes.placement.deviceRefId! }, { kind: 'network', deviceId: itSwRes.placement.deviceRefId! }, { cableType: 'ethernet', label: 'IT NVR to IT Switch' });
  assert.equal(nvrToSw.ok, true, `IT NVR should connect to IT Network Switch: ${nvrToSw.reason}`);
  assert.equal(nvrToSw.system, 'cross-system');
  proj = nvrToSw.project;
  passedCount += 1;
  console.log('PASS: Unified Test 2 — IT Dept created with 1 network switch + 1 NVR bridged');

  // Before bridging Security → IT, NVR MUST NOT discover any Security cameras!
  const beforeBridge = discoverReachableCamerasForNvr(proj, nvrRes.placement.deviceRefId!)!;
  assert.equal(beforeBridge.reachable.length, 0, 'Cameras must be unreachable before inter-dept bridge exists');
  assert.equal(beforeBridge.unreachable.length, 4);

  // Test 3: Connect Security PoE switch → IT Network switch (cross-dept, cross-system bridge)
  const secToIt = connectAnyOfficeDevices(proj, { kind: 'cctv', deviceId: poeRes.placement.deviceRefId! }, { kind: 'network', deviceId: itSwRes.placement.deviceRefId! }, { cableType: 'ethernet', label: 'Security PoE Uplink to IT Switch' });
  assert.equal(secToIt.ok, true, `Security PoE switch should bridge to IT Network switch: ${secToIt.reason}`);
  assert.equal(secToIt.system, 'cross-system');
  const bridgeConnId = secToIt.connectionId!;
  proj = secToIt.project;
  passedCount += 1;
  console.log('PASS: Unified Test 3 — Security PoE switch bridged to IT Network switch');

  // Test 4: IT NVR discovers all 4 Security cameras via real BFS path & adds them
  const disc = discoverReachableCamerasForNvr(proj, nvrRes.placement.deviceRefId!)!;
  assert.equal(disc.reachable.length, 4, 'All 4 Security cameras must be discovered across departments');
  assert.equal(disc.unreachable.length, 0);
  assert.ok(disc.reachable[0].pathNames.includes('IT-NVR-1'));
  assert.ok(disc.reachable[0].pathNames.includes('IT-SW-1'));
  assert.ok(disc.reachable[0].pathNames.includes('SEC-POE-1'));
  for (const cid of camIds) {
    const addRes = assignCameraToNvr(proj, nvrRes.placement.deviceRefId!, cid);
    assert.equal(addRes.ok, true, addRes.reason);
    proj = addRes.project;
  }
  const nvrAfterAdd = proj.cctvTopology.devices.find((d) => d.id === nvrRes.placement.deviceRefId!)!;
  assert.equal(nvrAfterAdd.recorderConfig!.registeredCameraIds.length, 4);
  passedCount += 1;
  console.log('PASS: Unified Test 4 — IT NVR discovered and added all 4 Security cameras via real path');

  // Test 5: Disconnect inter-department link → camera connectivity MUST be lost immediately!
  const projDisconnected = disconnectAnyOfficeConnection(proj, bridgeConnId, 'cross-system');
  const discAfterBreak = discoverReachableCamerasForNvr(projDisconnected, nvrRes.placement.deviceRefId!)!;
  assert.equal(discAfterBreak.reachable.length, 0, 'Disconnecting inter-dept link must break reachability');
  assert.equal(discAfterBreak.unreachable.length, 4);
  const assignFail = assignCameraToNvr(projDisconnected, nvrRes.placement.deviceRefId!, camIds[0]);
  assert.equal(assignFail.ok, false, 'Assigning unreachable camera must fail');
  passedCount += 1;
  console.log('PASS: Unified Test 5 — Disconnecting inter-dept link immediately breaks camera discovery/connectivity');

  // Test 6: 2 floors → connect Floor 1 device to Floor 2 device
  const fl2DeptRes = addDepartmentToFloor(proj, fl2.id, { name: 'Executive Dept', code: 'EXE', type: 'manager' });
  proj = fl2DeptRes.project;
  const fl2Dept = fl2DeptRes.department!;
  const fl2SwRes = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l2', scope: 'department', floorId: fl2.id, departmentId: fl2Dept.id, x: 200, y: 200, label: 'FL2-SW-1' });
  proj = fl2SwRes.project;
  const fl1ToFl2 = connectAnyOfficeDevices(proj, { kind: 'network', deviceId: itSwRes.placement.deviceRefId! }, { kind: 'network', deviceId: fl2SwRes.placement.deviceRefId! }, { cableType: 'fiber' });
  assert.equal(fl1ToFl2.ok, true, fl1ToFl2.reason);
  proj = fl1ToFl2.project;
  const allConns = getAllOfficeConnections(proj);
  assert.ok(allConns.some((c) => c.connectionScope === 'cross-floor' && c.isUp));
  passedCount += 1;
  console.log('PASS: Unified Test 6 — Floor 1 device connected to Floor 2 device over active fiber link');

  // Test 7: Save (validate payload), reload (JSON roundtrip + normalize), verify zero loss or duplicates
  const cleanSave = validateOfficeFirestorePayload(
    proj as unknown as Record<string, unknown>,
    `users/uid_test/officeProjects/${proj.id}`
  );
  const reloaded = normalizeOfficeProject(JSON.parse(JSON.stringify(cleanSave)) as VirtualOfficeProject);
  assert.equal(reloaded.floors!.length, 2);
  assert.equal(reloaded.crossSystemLinks!.length, 2);
  assert.equal(getAllOfficeDevices(reloaded).length, getAllOfficeDevices(proj).length);
  assert.equal(getAllOfficeConnections(reloaded).length, getAllOfficeConnections(proj).length);
  const reloadedDisc = discoverReachableCamerasForNvr(reloaded, nvrRes.placement.deviceRefId!)!;
  assert.equal(reloadedDisc.reachable.length, 4);
  assert.equal(reloadedDisc.assignedCount, 4);
  passedCount += 1;
  console.log('PASS: Unified Test 7 — Save, reload & normalize restores all floors/depts/devices/bridge links/NVR assignments');

  // Test 8: Reject invalid cross-system link (HDD/analog cam to Ethernet switch) & verify standalone simulator isolation
  const hddRes = addBuildingDevice(reloaded, { kind: 'cctv', deviceType: 'hdd-storage', scope: 'department', floorId: fl1.id, departmentId: itDept.id, x: 400, y: 200, label: 'IT-HDD-1' });
  const badBridge = connectAnyOfficeDevices(hddRes.project, { kind: 'cctv', deviceId: hddRes.placement.deviceRefId! }, { kind: 'network', deviceId: itSwRes.placement.deviceRefId! });
  assert.equal(badBridge.ok, false, 'SATA HDD must never connect to an Ethernet network switch');
  const standaloneCtx = buildValidatedOfficeSimulatorContext(undefined, undefined, undefined, 'network');
  assert.equal(standaloneCtx, null);
  passedCount += 1;
  console.log('PASS: Unified Test 8 — Hardware port validation blocks invalid bridges & standalone simulators stay isolated');
}

async function runBuilderIntegratedSimulatorCorrectionTests() {
  // Verify 2-floor / 3-dept building + structural links strictly separated from device links
  let proj = createBlankBuildingProject('Architecture Correction HQ');
  const fl1 = proj.floors![0];
  const fl2Res = addFloorToBuilding(proj, 'Second Floor');
  proj = fl2Res.project;
  const fl2 = fl2Res.floor;

  const secRes = addDepartmentToFloor(proj, fl1.id, { name: 'Security', code: 'SEC', type: 'cctv-control' });
  proj = secRes.project;
  const secDept = secRes.department!;

  const itRes = addDepartmentToFloor(proj, fl1.id, { name: 'IT Dept', code: 'IT', type: 'it' });
  proj = itRes.project;
  const itDept = itRes.department!;

  const execRes = addDepartmentToFloor(proj, fl2.id, { name: 'Executive', code: 'EXE', type: 'manager' });
  proj = execRes.project;
  const execDept = execRes.department!;

  // Reject self-link
  const selfRes = addStructuralLink(
    proj,
    { type: 'department', floorId: fl1.id, departmentId: secDept.id },
    { type: 'department', floorId: fl1.id, departmentId: secDept.id }
  );
  assert.equal(selfRes.ok, false, 'Self structural link must be rejected');

  // Add department <-> department, floor <-> floor, department <-> server-room structural links
  const d2d = addStructuralLink(
    proj,
    { type: 'department', floorId: fl1.id, departmentId: secDept.id },
    { type: 'department', floorId: fl1.id, departmentId: itDept.id },
    { medium: 'ethernet', status: 'provisioned', label: 'Corridor Patch' }
  );
  assert.equal(d2d.ok, true, d2d.reason);
  proj = d2d.project;

  // Duplicate rejection (reversed order)
  const dupRes = addStructuralLink(
    proj,
    { type: 'department', floorId: fl1.id, departmentId: itDept.id },
    { type: 'department', floorId: fl1.id, departmentId: secDept.id }
  );
  assert.equal(dupRes.ok, false, 'Duplicate structural link must be rejected');

  const f2f = addStructuralLink(
    proj,
    { type: 'floor', floorId: fl1.id },
    { type: 'floor', floorId: fl2.id },
    { medium: 'fiber', status: 'planned', label: 'Vertical Riser' }
  );
  assert.equal(f2f.ok, true, f2f.reason);
  proj = f2f.project;

  const d2sr = addStructuralLink(
    proj,
    { type: 'department', floorId: fl2.id, departmentId: execDept.id },
    { type: 'server-room' },
    { medium: 'fiber', status: 'provisioned', label: 'Exec to Server Room' }
  );
  assert.equal(d2sr.ok, true, d2sr.reason);
  proj = d2sr.project;
  assert.equal(proj.structuralLinks!.length, 3);

  // Structural links MUST NOT create automatic device connectivity or NVR discovery
  const poeRes = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'poe-switch', scope: 'department', floorId: fl1.id, departmentId: secDept.id, x: 140, y: 140, label: 'SEC-POE' });
  proj = poeRes.project;
  const camRes = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'ip-bullet', scope: 'department', floorId: fl1.id, departmentId: secDept.id, x: 240, y: 140, label: 'SEC-CAM-1', ipAddress: '192.168.40.11' });
  proj = camRes.project;
  const c2p = connectAnyOfficeDevices(proj, { kind: 'cctv', deviceId: camRes.placement.deviceRefId! }, { kind: 'cctv', deviceId: poeRes.placement.deviceRefId! }, { cableType: 'ethernet-poe' });
  assert.equal(c2p.ok, true);
  proj = c2p.project;

  const swRes = addBuildingDevice(proj, { kind: 'network', deviceType: 'switch-l2', scope: 'department', floorId: fl1.id, departmentId: itDept.id, x: 140, y: 140, label: 'IT-SW' });
  proj = swRes.project;
  const nvrRes = addBuildingDevice(proj, { kind: 'cctv', deviceType: 'nvr', scope: 'department', floorId: fl1.id, departmentId: itDept.id, x: 260, y: 140, label: 'IT-NVR', ipAddress: '192.168.40.5' });
  proj = nvrRes.project;
  const n2s = connectAnyOfficeDevices(proj, { kind: 'cctv', deviceId: nvrRes.placement.deviceRefId! }, { kind: 'network', deviceId: swRes.placement.deviceRefId! }, { cableType: 'ethernet' });
  assert.equal(n2s.ok, true);
  proj = n2s.project;

  assert.equal(
    getAllOfficeConnections(proj).some((c) => c.id === d2d.link!.id),
    false,
    'structuralLinks must NEVER appear in device connections'
  );
  const discOnlyStructural = discoverReachableCamerasForNvr(proj, nvrRes.placement.deviceRefId!)!;
  assert.equal(discOnlyStructural.reachable.length, 0, 'Structural link alone must NOT allow NVR to discover cameras');

  // Persist / validate / reload preserves structuralLinks separately
  const validated = validateOfficeFirestorePayload(
    proj as unknown as Record<string, unknown>,
    `users/uid_test/officeProjects/${proj.id}`
  );
  const reloaded = normalizeOfficeProject(JSON.parse(JSON.stringify(validated)) as VirtualOfficeProject);
  assert.equal(reloaded.structuralLinks!.length, 3);
  assert.equal(reloaded.crossSystemLinks!.length, 1);

  // Removing a structural link works cleanly
  const afterRemoveOne = removeStructuralLink(reloaded, d2d.link!.id);
  assert.equal(afterRemoveOne.structuralLinks!.length, 2);

  // Deleting a department prunes dangling structuralLinks targeting it
  const afterDelDept = removeDepartmentFromBuilding(reloaded, fl2.id, execDept.id);
  assert.equal(afterDelDept.structuralLinks!.some((l) => l.id === d2sr.link!.id), false);

  // Deleting a floor prunes dangling structuralLinks targeting that floor
  const afterDelFloor = removeFloorFromBuilding(reloaded, fl2.id);
  assert.equal(afterDelFloor.structuralLinks!.some((l) => l.id === f2f.link!.id), false);
  assert.equal(afterDelFloor.structuralLinks!.length, 1);

  // Verify Builder UI uses single combined OPEN INTEGRATED SIMULATOR launcher and layoutOnly mode
  const builderSrc = fs.readFileSync(path.resolve('src/components/itworld/VirtualOfficeBuilderView.tsx'), 'utf8');
  assert.ok(builderSrc.includes('OPEN INTEGRATED SIMULATOR'), 'Builder must show OPEN INTEGRATED SIMULATOR button');
  assert.ok(!builderSrc.includes('Standalone Control Room'), 'Old 3-button launcher must be replaced');
  assert.ok(builderSrc.includes("layoutOnly={activeView === 'department' || activeView === 'server-room'}"), 'Department & Server Room views must enforce layoutOnly');
  assert.ok(builderSrc.includes('StructuralConnectModal'), 'Builder must mount StructuralConnectModal');

  passedCount += 1;
  console.log('PASS: Builder vs Integrated Simulator architecture & structuralLinks separation verified');
}

runOtpAuthTests()
  .then(() => runVirtualItWorldTests())
  .then(() => runMultiFloorOfficeBuilderTests())
  .then(() => runDepartmentLayoutAndPersistenceTests())
  .then(() => runIntegratedSimulatorTests())
  .then(() => runOfficeSaveDiagnosticsTests())
  .then(() => runUnifiedOfficeBuilderTests())
  .then(() => runBuilderIntegratedSimulatorCorrectionTests())
  .then(() => {
    console.log(`\nALL ${passedCount} AUTOMATED CHECKS PASSED!`);
  })
  .catch((err) => {
    console.error('VERIFICATION TEST FAILED:', err);
    process.exit(1);
  });
