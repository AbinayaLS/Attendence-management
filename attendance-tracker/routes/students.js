const router = require('express').Router();
const db = require('../db');
const { requireRole } = require('../middleware/auth');

const PAGE_SIZE = 10;


router.get('/', async (req, res) => {
  const { q = '', className = '', page = 1 } = req.query;
  const like = `%${q}%`;
  const params = [like, like, className, className];
  let where = `(s.name LIKE ? OR s.roll_no LIKE ?) AND (? = '' OR s.class_name = ?)`;

  if (req.user.role === 'teacher') {
    params.push(req.user.id);
    where += ' AND ts.teacher_id = ?';
  }

  const offset = (Math.max(Number(page), 1) - 1) * PAGE_SIZE;
  const result = await db.query(
    `SELECT s.*, ts.teacher_id, u.name AS teacher_name, COUNT(*) OVER() AS total
     FROM students s
     LEFT JOIN teacher_students ts ON ts.student_id = s.id
     LEFT JOIN users u ON u.id = ts.teacher_id
     WHERE ${where}
     ORDER BY s.class_name, s.name
     LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    params
  );

  const total = result.rows.length ? result.rows[0].total : 0;
  res.json({ students: result.rows, totalPages: Math.ceil(total / PAGE_SIZE) || 1 });
});

router.post('/', requireRole('admin'), async (req, res) => {
  const { name, rollNo, className } = req.body;
  if (!name || !rollNo || !className) {
    return res.status(400).json({ error: 'Name, roll number and class are required' });
  }
  try {
    await db.query(
      'INSERT INTO students (name, roll_no, class_name) VALUES (?, ?, ?)',
      [name, rollNo, className]
    );
    res.status(201).json({ message: 'Student added' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Roll number already exists' });
    throw err;
  }
});

router.put('/:id', requireRole('admin'), async (req, res) => {
  const { name, rollNo, className } = req.body;
  await db.query(
    'UPDATE students SET name = ?, roll_no = ?, class_name = ? WHERE id = ?',
    [name, rollNo, className, req.params.id]
  );
  res.json({ message: 'Student updated' });
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  await db.query('DELETE FROM students WHERE id = ?', [req.params.id]);
  res.json({ message: 'Student deleted' });
});

// assign a student to a teacher (or unassign when teacherId is empty)
router.put('/:id/teacher', requireRole('admin'), async (req, res) => {
  const { teacherId } = req.body;
  if (!teacherId) {
    await db.query('DELETE FROM teacher_students WHERE student_id = ?', [req.params.id]);
  } else {
    await db.query(
      `INSERT INTO teacher_students (student_id, teacher_id) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE teacher_id = VALUES(teacher_id)`,
      [req.params.id, teacherId]
    );
  }
  res.json({ message: 'Assignment saved' });
});

module.exports = router;
