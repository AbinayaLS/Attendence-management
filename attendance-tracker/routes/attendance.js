const router = require('express').Router();
const db = require('../db');
const { requireRole } = require('../middleware/auth');

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD


router.get('/', requireRole('teacher'), async (req, res) => {
  const date = req.query.date || today();
  const result = await db.query(
    `SELECT s.id, s.name, s.roll_no, s.class_name, a.status
     FROM teacher_students ts
     JOIN students s ON s.id = ts.student_id
     LEFT JOIN attendance a ON a.student_id = s.id AND a.date = ?
     WHERE ts.teacher_id = ?
     ORDER BY s.class_name, s.name`,
    [date, req.user.id]
  );
  res.json(result.rows);
});

router.post('/', requireRole('teacher'), async (req, res) => {
  const { date, records } = req.body;
  if (!date || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'Date and attendance records are required' });
  }
  if (date > today()) {
    return res.status(400).json({ error: 'Cannot mark attendance for a future date' });
  }

  const ids = records.map((r) => r.studentId);

  // make sure every student really belongs to this teacher
  const own = await db.query(
    'SELECT student_id FROM teacher_students WHERE teacher_id = ? AND student_id IN (?)',
    [req.user.id, ids]
  );
  if (own.rows.length !== ids.length) {
    return res.status(403).json({ error: 'Some students are not assigned to you' });
  }

  if (date === today()) {
    const done = await db.query(
      'SELECT 1 FROM attendance WHERE date = ? AND student_id IN (?) LIMIT 1',
      [date, ids]
    );
    if (done.rows.length) {
      return res.status(409).json({ error: 'Attendance for today is already marked' });
    }
  }

  for (const r of records) {
    await db.query(
      `INSERT INTO attendance (student_id, date, status, marked_by) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), marked_by = VALUES(marked_by)`,
      [r.studentId, date, r.status === 'Absent' ? 'Absent' : 'Present', req.user.id]
    );
  }
  res.json({ message: 'Attendance saved' });
});

module.exports = router;
