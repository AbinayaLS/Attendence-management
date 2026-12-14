require('dotenv').config();
const express = require('express');
const path = require('path');
const { requireLogin, requireRole } = require('./middleware/auth');

require('express-async-errors');
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/teachers', requireLogin, requireRole('admin'), require('./routes/teachers'));
app.use('/api/students', requireLogin, require('./routes/students'));
app.use('/api/attendance', requireLogin, require('./routes/attendance'));
app.use('/api/reports', requireLogin, require('./routes/reports'));


app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
