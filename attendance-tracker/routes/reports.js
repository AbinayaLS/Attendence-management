const router = require('express').Router();
const db = require('../db');

const thisMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

function withPercent(rows) {
  return rows.map((r) => {
    const total = r.present + r.absent;
    return { ...r, percent: total ? Math.round((r.present / total) * 100) : 0 };
  });
}

router.get('/dashboard', async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const teacherId = isAdmin ? null : req.user.id;

  const students = await db.query(
    `SELECT COUNT(*) AS count FROM students s
     LEFT JOIN teacher_students ts ON ts.student_id = s.id
     WHERE ? IS NULL OR ts.teacher_id = ?`,
    [teacherId, teacherId]
  );
  const marked = await db.query(
    `SELECT COUNT(CASE WHEN a.status = 'Present' THEN 1 END) AS present,
            COUNT(CASE WHEN a.status = 'Absent' THEN 1 END) AS absent
     FROM attendance a
     LEFT JOIN teacher_students ts ON ts.student_id = a.student_id
     WHERE a.date = CURDATE() AND (? IS NULL OR ts.teacher_id = ?)`,
    [teacherId, teacherId]
  );
  const data = { students: students.rows[0].count, ...marked.rows[0] };

  if (isAdmin) {
    const t = await db.query(`SELECT COUNT(*) AS count FROM users WHERE role = 'teacher'`);
    data.teachers = t.rows[0].count;
  }
  res.json(data);
});


router.get('/monthly', async (req, res) => {
  const month = req.query.month || thisMonth();
  const { className = '' } = req.query;
  const teacherId = req.user.role === 'teacher' ? req.user.id : null;

  const result = await db.query(
    `SELECT s.id, s.name, s.roll_no, s.class_name,
            COUNT(CASE WHEN a.status = 'Present' THEN 1 END) AS present,
            COUNT(CASE WHEN a.status = 'Absent' THEN 1 END) AS absent
     FROM students s
     LEFT JOIN teacher_students ts ON ts.student_id = s.id
     LEFT JOIN attendance a ON a.student_id = s.id AND DATE_FORMAT(a.date, '%Y-%m') = ?
     WHERE (? IS NULL OR ts.teacher_id = ?) AND (? = '' OR s.class_name = ?)
     GROUP BY s.id ORDER BY s.class_name, s.name`,
    [month, teacherId, teacherId, className, className]
  );
  const rows = withPercent(result.rows);

  if (req.query.format === 'csv') {
    const lines = ['Name,Roll No,Class,Present,Absent,Percent'];
    rows.forEach((r) =>
      lines.push(`"${r.name}",${r.roll_no},${r.class_name},${r.present},${r.absent},${r.percent}`)
    );
    res.type('text/csv').attachment(`attendance-${month}.csv`).send(lines.join('\n'));
  } else {
    res.json(rows);
  }
});


router.get('/student/:id', async (req, res) => {
  const month = req.query.month || thisMonth();

  if (req.user.role === 'teacher') {
    const own = await db.query(
      'SELECT 1 FROM teacher_students WHERE student_id = ? AND teacher_id = ?',
      [req.params.id, req.user.id]
    );
    if (!own.rows.length) return res.status(403).json({ error: 'This student is not assigned to you' });
  }

  const result = await db.query(
    `SELECT date, status FROM attendance
     WHERE student_id = ? AND DATE_FORMAT(date, '%Y-%m') = ? ORDER BY date`,
    [req.params.id, month]
  );
  res.json(result.rows);
});

module.exports = router;
