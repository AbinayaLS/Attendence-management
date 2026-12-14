# Student Attendance Tracker

Web app to manage students and daily attendance. Admins manage teachers and students, teachers mark attendance for their own students, and both can see reports.

**Stack:** Node.js, Express, MySQL 8, plain HTML/CSS/JS.

## Setup

1. Install Node 18+ and MySQL 8, then create a database:
   `CREATE DATABASE attendance;` (in MySQL Workbench)
2. Install packages: `npm install`
3. Copy `.env.example` to `.env` and set DB_PASSWORD and the JWT secret.
4. Create tables and demo logins: `npm run seed`
5. Start: `npm start` and open http://localhost:3000

## Demo logins

| Role    | Email              | Password   |
|---------|--------------------|------------|
| Admin   | admin@school.com   | admin123   |
| Teacher | teacher@school.com | teacher123 |

## Folder structure

- `server.js` - app entry, wires up the routes
- `routes/` - auth, teachers, students, attendance, reports
- `middleware/auth.js` - JWT check and role check
- `schema.sql` - table definitions
- `public/` - frontend

## Notes

- Passwords are hashed with bcrypt, sessions use JWT (8 hours).
- Attendance for today can be submitted once; previous days can be edited. Future dates are blocked.
- Each student belongs to one teacher.
- Teachers can only see and mark their own students, enforced on the server.
