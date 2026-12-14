const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');

router.get('/', async (req, res) => {
  const result = await db.query(
    `SELECT u.id, u.name, u.email, COUNT(ts.student_id) AS student_count
     FROM users u LEFT JOIN teacher_students ts ON ts.teacher_id = u.id
     WHERE u.role = 'teacher' GROUP BY u.id ORDER BY u.name`
  );
  res.json(result.rows);
});

router.post('/', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    await db.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'teacher')`,
      [name, email, hash]
    );
    res.status(201).json({ message: 'Teacher added' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already exists' });
    throw err;
  }
});

router.put('/:id', async (req, res) => {
  const { name, email } = req.body;
  await db.query(
    `UPDATE users SET name = ?, email = ? WHERE id = ? AND role = 'teacher'`,
    [name, email, req.params.id]
  );
  res.json({ message: 'Teacher updated' });
});

router.delete('/:id', async (req, res) => {
  await db.query(`DELETE FROM users WHERE id = ? AND role = 'teacher'`, [req.params.id]);
  res.json({ message: 'Teacher deleted' });
});

module.exports = router;
