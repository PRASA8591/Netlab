#!/usr/bin/env node
/**
 * PrasaTek NetLab — One-Time First Super Admin Bootstrap Script
 * Organization: PrasaTek System Solutions
 *
 * USAGE:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json \
 *     node scripts/create-super-admin.js --email your-admin@example.com
 *
 *   OR by Firebase Auth UID:
 *   FIREBASE_SERVICE_ACCOUNT_PATH=/path/to/serviceAccountKey.json \
 *     node scripts/create-super-admin.js --uid YOUR_FIREBASE_UID
 *
 * SECURITY GUARANTEES:
 *   - Uses Firebase Admin SDK strictly in a trusted Node.js environment.
 *   - Verifies that the Firebase Auth account ALREADY EXISTS before elevating.
 *   - Sets verified Firebase Custom Claims: { admin: true, superAdmin: true }.
 *   - Idempotent: re-running for the same initial Super Admin succeeds cleanly.
 *   - Prevents accidental creation of multiple initial Super Admins unless
 *     explicitly confirmed with --allow-additional.
 */

import fs from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

function parseArgs(argv) {
  const args = {
    email: '',
    uid: '',
    allowAdditional: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--email' && argv[i + 1]) {
      args.email = argv[i + 1].trim();
      i += 1;
    } else if (token === '--uid' && argv[i + 1]) {
      args.uid = argv[i + 1].trim();
      i += 1;
    } else if (token === '--allow-additional') {
      args.allowAdditional = true;
    }
  }
  return args;
}

function loadServiceAccount() {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    return JSON.parse(inlineJson);
  }

  const filePath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  if (!filePath) {
    throw new Error(
      'Missing Firebase Admin credentials. Set GOOGLE_APPLICATION_CREDENTIALS, FIREBASE_SERVICE_ACCOUNT_PATH, or FIREBASE_SERVICE_ACCOUNT_JSON.'
    );
  }

  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Service account JSON file not found at: ${resolved}`);
  }
  return JSON.parse(fs.readFileSync(resolved, 'utf8'));
}

async function main() {
  const { email, uid, allowAdditional } = parseArgs(process.argv.slice(2));

  if (!email && !uid) {
    console.error(
      'Usage: node scripts/create-super-admin.js --email <user@example.com> | --uid <firebaseUid> [--allow-additional]'
    );
    process.exit(1);
  }

  const serviceAccount = loadServiceAccount();
  const projectId = serviceAccount.project_id || process.env.VITE_FIREBASE_PROJECT_ID || 'netlab-7c157';

  if (getApps().length === 0) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId,
    });
  }

  const auth = getAuth();
  const db = getFirestore();

  console.log(`\n[PrasaTek NetLab] Connected to Firebase project: ${projectId}`);

  // 1. Verify existing Firebase Authentication account
  let userRecord;
  try {
    userRecord = uid ? await auth.getUser(uid) : await auth.getUserByEmail(email);
  } catch (err) {
    console.error(
      `\nERROR: Existing Firebase Authentication user not found for ${uid ? `UID "${uid}"` : `email "${email}"`}.`
    );
    console.error(
      'Please register or create the account in PrasaTek NetLab (or Firebase Authentication Console) first, then re-run this script.'
    );
    process.exit(1);
  }

  console.log(
    `Verified Firebase Auth account: UID=${userRecord.uid}, Email=${userRecord.email || '(none)'}`
  );

  // 2. Check bootstrap guard to prevent accidental multiple initial Super Admins
  const bootstrapRef = db.collection('system').doc('bootstrap');
  const bootstrapSnap = await bootstrapRef.get();

  if (bootstrapSnap.exists) {
    const existingUid = bootstrapSnap.data()?.initialSuperAdminUid;
    if (existingUid && existingUid !== userRecord.uid && !allowAdditional) {
      console.error(
        `\nSECURITY GUARD BLOCKED: An Initial Super Admin is already provisioned (UID: ${existingUid}).`
      );
      console.error(
        'Use the Super Admin Role Manager in the Admin Dashboard to appoint additional admins, or pass --allow-additional explicitly.'
      );
      process.exit(1);
    }
  } else {
    // Also inspect existing Firebase Auth custom claims to catch pre-existing Super Admins
    const listResult = await auth.listUsers(1000);
    const preExistingSuper = listResult.users.find(
      (u) => u.uid !== userRecord.uid && u.customClaims?.superAdmin === true
    );
    if (preExistingSuper && !allowAdditional) {
      console.error(
        `\nSECURITY GUARD BLOCKED: Another Firebase user (${preExistingSuper.uid}) already holds superAdmin custom claims.`
      );
      console.error('Pass --allow-additional only if this elevation is intentional.');
      process.exit(1);
    }
  }

  // 3. Idempotently check & assign Firebase Auth Custom Claims
  const currentClaims = userRecord.customClaims || {};
  const alreadySuper = currentClaims.admin === true && currentClaims.superAdmin === true;

  if (!alreadySuper) {
    await auth.setCustomUserClaims(userRecord.uid, {
      ...currentClaims,
      admin: true,
      superAdmin: true,
    });
  }

  // 4. Sync /users/{uid} profile metadata & lock initial bootstrap record
  await db.collection('users').doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      email: userRecord.email || '',
      displayName:
        userRecord.displayName || (userRecord.email ? userRecord.email.split('@')[0] : 'Super Admin'),
      role: 'super_admin',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  if (!bootstrapSnap.exists) {
    await bootstrapRef.set({
      initialSuperAdminUid: userRecord.uid,
      initialSuperAdminEmail: userRecord.email || '',
      provisionedAt: FieldValue.serverTimestamp(),
      method: 'node-cli-bootstrap',
    });
  }

  // 5. Record immutable server-side audit log entry
  await db.collection('auditLogs').add({
    actorUid: 'cli-bootstrap',
    actorEmail: userRecord.email || '',
    action: alreadySuper ? 'SUPER_ADMIN_VERIFIED_IDEMPOTENT' : 'SUPER_ADMIN_BOOTSTRAPPED',
    target: `${userRecord.uid} (${userRecord.email || 'no-email'})`,
    details: 'Assigned Firebase Custom Claims { admin: true, superAdmin: true }',
    timestamp: FieldValue.serverTimestamp(),
  });

  console.log('\nSUCCESS: Super Admin privileges provisioned!');
  console.log('Assigned Custom Claims: { admin: true, superAdmin: true }');
  console.log(
    'IMPORTANT: If this account is currently signed in to the browser, sign out and sign in again (or refresh the page) so Firebase refreshes the ID token.'
  );
}

main().catch((err) => {
  console.error('\nFAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
