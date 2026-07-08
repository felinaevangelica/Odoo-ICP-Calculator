import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

const db = new Database(path.resolve(process.cwd(), 'icp_calculator.db'));

async function run() {
  let adminDb: admin.firestore.Firestore | null = null;
  const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(firebaseConfigPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    const app = admin.initializeApp({ projectId: firebaseConfig.projectId });
    adminDb = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
  }

  // Update in SQLite
  db.prepare("UPDATE users SET role = 'Administrator' WHERE email = 'felina.evangelica@visiniaga.com'").run();
  console.log("Updated Felina in SQLite");

  // Update in Firestore
  if (adminDb) {
    const usersSnap = await adminDb.collection('users').where('email', '==', 'felina.evangelica@visiniaga.com').get();
    for (const doc of usersSnap.docs) {
      await doc.ref.update({ role: 'Administrator' });
      console.log(`Updated Felina in Firestore (doc ID: ${doc.id})`);
    }
  } else {
    console.log("No Firebase admin initialized. Skipping Firestore update.");
  }
}

run().catch(console.error);
