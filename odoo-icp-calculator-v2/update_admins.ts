import Database from 'better-sqlite3';
import path from 'path';

const db = new Database(path.resolve(process.cwd(), 'icp_calculator.db'));

async function updateAdmins() {
  const users = db.prepare('SELECT * FROM users').all() as any[];
  for (const u of users) {
    const email = u.email || '';
    const name = u.name || '';
    if (email.toLowerCase().includes('felina') || email.toLowerCase().includes('lewi') || name.toLowerCase().includes('lewi') || name.toLowerCase().includes('felina')) {
      console.log(`Matched user: ${name} (${email}) - ID: ${u.id}`);
      
      const res = await fetch(`http://localhost:3000/api/users/${u.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...u,
          role: 'Administrator'
        })
      });

      if (res.ok) {
        console.log(`Updated user ${name} through API`);
      } else {
        console.error(`Failed to update ${name}: ${await res.text()}`);
      }
    }
  }
}

updateAdmins().catch(console.error);
