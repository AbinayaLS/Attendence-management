require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../db');

async function run() {
  await db.query(fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf8'));

  const adminHash = await bcrypt.hash('admin123', 10);
  const teacherHash = await bcrypt.hash('teacher123', 10);

  await db.query(
    `INSERT IGNORE INTO users (name, email, password_hash, role) VALUES
     ('Admin', 'admin@school.com', ?, 'admin'),
     ('Priya Teacher', 'teacher@school.com', ?, 'teacher')
     `,
    [adminHash, teacherHash]
  );
  console.log('Tables ready. Login: admin@school.com / admin123');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
