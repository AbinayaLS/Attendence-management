let token = localStorage.getItem('token');
let user = JSON.parse(localStorage.getItem('user') || 'null');
let currentPage = 'dashboard';
const app = document.getElementById('app');
const todayStr = new Date().toLocaleDateString('en-CA');

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (res.status === 401 && token) logout();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function esc(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

function showMsg(id, text, isError) {
  const el = document.getElementById(id);
  if (el) { el.textContent = text; el.className = isError ? 'error' : 'ok'; }
}

// ---------- login / logout ----------
function showLogin() {
  app.innerHTML = `
    <form class="box login" id="loginForm">
      <h2>Attendance Tracker</h2>
      <input id="email" type="email" placeholder="Email" required>
      <input id="password" type="password" placeholder="Password" required>
      <button class="primary" type="submit">Login</button>
      <div id="loginMsg"></div>
    </form>`;
  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await api('/auth/login', 'POST', {
        email: document.getElementById('email').value,
        password: document.getElementById('password').value,
      });
      token = data.token;
      user = data.user;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      showApp();
    } catch (err) {
      showMsg('loginMsg', err.message, true);
    }
  };
}

function logout() {
  localStorage.clear();
  token = user = null;
  showLogin();
}

// ---------- layout ----------
function showApp() {
  const pages = user.role === 'admin'
    ? { dashboard: 'Dashboard', teachers: 'Teachers', students: 'Students', reports: 'Reports' }
    : { dashboard: 'Dashboard', students: 'My students', attendance: 'Mark attendance', reports: 'Reports' };

  app.innerHTML = `
    <header>
      <h1>Attendance Tracker</h1>
      <nav>${Object.entries(pages).map(([key, label]) =>
        `<button data-page="${key}">${label}</button>`).join('')}</nav>
      <span>${esc(user.name)} (${user.role})</span>
      <button class="link" id="logoutBtn">Logout</button>
    </header>
    <main id="content"></main>`;

  document.querySelectorAll('nav button').forEach((btn) => {
    btn.onclick = () => go(btn.dataset.page);
  });
  document.getElementById('logoutBtn').onclick = logout;
  go('dashboard');
}

function go(page) {
  currentPage = page;
  document.querySelectorAll('nav button').forEach((b) =>
    b.classList.toggle('active', b.dataset.page === page));
  pages[page]().catch((err) => {
    document.getElementById('content').innerHTML = `<p class="error">${esc(err.message)}</p>`;
  });
}

const content = () => document.getElementById('content');

// ---------- pages ----------
const pages = {
  async dashboard() {
    const d = await api('/reports/dashboard');
    const stat = (label, value) => `<div class="stat"><b>${value}</b>${label}</div>`;
    content().innerHTML = `<div class="box"><h2>Welcome, ${esc(user.name)}</h2><div class="stats">
      ${user.role === 'admin' ? stat('Teachers', d.teachers) : ''}
      ${stat('Students', d.students)}
      ${stat('Present today', d.present)}
      ${stat('Absent today', d.absent)}
    </div></div>`;
  },

  async teachers() {
    const teachers = await api('/teachers');
    content().innerHTML = `
      <div class="box"><h3>Add teacher</h3>
        <div class="row">
          <input id="tName" placeholder="Name">
          <input id="tEmail" type="email" placeholder="Email">
          <input id="tPass" type="password" placeholder="Password">
          <button class="primary" id="addTeacher">Add teacher</button>
        </div><div id="msg"></div></div>
      <div class="box"><table>
        <tr><th>Name</th><th>Email</th><th>Students</th><th></th></tr>
        ${teachers.map((t) => `<tr><td>${esc(t.name)}</td><td>${esc(t.email)}</td><td>${t.student_count}</td>
          <td><button class="link" data-edit="${t.id}" data-name="${esc(t.name)}" data-email="${esc(t.email)}">Edit</button>
          <button class="link danger" data-del="${t.id}">Delete</button></td></tr>`).join('')}
      </table></div>`;

    document.getElementById('addTeacher').onclick = async () => {
      try {
        await api('/teachers', 'POST', {
          name: document.getElementById('tName').value,
          email: document.getElementById('tEmail').value,
          password: document.getElementById('tPass').value,
        });
        pages.teachers();
      } catch (err) { showMsg('msg', err.message, true); }
    };
    content().querySelectorAll('[data-edit]').forEach((btn) => btn.onclick = async () => {
      const name = prompt('Teacher name', btn.dataset.name);
      const email = name && prompt('Teacher email', btn.dataset.email);
      if (!name || !email) return;
      await api('/teachers/' + btn.dataset.edit, 'PUT', { name, email });
      pages.teachers();
    });
    content().querySelectorAll('[data-del]').forEach((btn) => btn.onclick = async () => {
      if (!confirm('Delete this teacher?')) return;
      await api('/teachers/' + btn.dataset.del, 'DELETE');
      pages.teachers();
    });
  },

  async students(page = 1) {
    const isAdmin = user.role === 'admin';
    const q = document.getElementById('q')?.value || '';
    const className = document.getElementById('classFilter')?.value || '';
    const { students, totalPages } = await api(
      `/students?q=${encodeURIComponent(q)}&className=${encodeURIComponent(className)}&page=${page}`);
    const teachers = isAdmin ? await api('/teachers') : [];

    content().innerHTML = `
      ${isAdmin ? `<div class="box"><h3>Add student</h3><div class="row">
        <input id="sName" placeholder="Name"><input id="sRoll" placeholder="Roll no">
        <input id="sClass" placeholder="Class"><button class="primary" id="addStudent">Add student</button>
        </div><div id="msg"></div></div>` : ''}
      <div class="box">
        <div class="row">
          <input id="q" placeholder="Search name or roll no" value="${esc(q)}">
          <input id="classFilter" placeholder="Class" value="${esc(className)}">
          <button class="primary" id="filterBtn">Search</button>
        </div>
        <table><tr><th>Roll no</th><th>Name</th><th>Class</th><th>Teacher</th>${isAdmin ? '<th></th>' : ''}</tr>
        ${students.map((s) => `<tr><td>${esc(s.roll_no)}</td><td>${esc(s.name)}</td><td>${esc(s.class_name)}</td>
          <td>${isAdmin ? `<select data-assign="${s.id}"><option value="">Not assigned</option>
            ${teachers.map((t) => `<option value="${t.id}" ${t.id === s.teacher_id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
            </select>` : esc(s.teacher_name)}</td>
          ${isAdmin ? `<td><button class="link" data-edit="${s.id}" data-name="${esc(s.name)}" data-roll="${esc(s.roll_no)}" data-class="${esc(s.class_name)}">Edit</button>
            <button class="link danger" data-del="${s.id}">Delete</button></td>` : ''}</tr>`).join('')}
        </table>
        <div class="row" style="margin-top:12px">
          <button class="link" id="prev" ${page <= 1 ? 'disabled' : ''}>Previous</button>
          <span>Page ${page} of ${totalPages}</span>
          <button class="link" id="next" ${page >= totalPages ? 'disabled' : ''}>Next</button>
        </div>
      </div>`;

    document.getElementById('filterBtn').onclick = () => pages.students(1);
    document.getElementById('prev').onclick = () => pages.students(page - 1);
    document.getElementById('next').onclick = () => pages.students(page + 1);
    if (!isAdmin) return;

    document.getElementById('addStudent').onclick = async () => {
      try {
        await api('/students', 'POST', {
          name: document.getElementById('sName').value,
          rollNo: document.getElementById('sRoll').value,
          className: document.getElementById('sClass').value,
        });
        pages.students(page);
      } catch (err) { showMsg('msg', err.message, true); }
    };
    content().querySelectorAll('[data-assign]').forEach((sel) => sel.onchange = () =>
      api(`/students/${sel.dataset.assign}/teacher`, 'PUT', { teacherId: sel.value }));
    content().querySelectorAll('[data-edit]').forEach((btn) => btn.onclick = async () => {
      const name = prompt('Name', btn.dataset.name);
      const rollNo = name && prompt('Roll no', btn.dataset.roll);
      const className = rollNo && prompt('Class', btn.dataset.class);
      if (!className) return;
      await api('/students/' + btn.dataset.edit, 'PUT', { name, rollNo, className });
      pages.students(page);
    });
    content().querySelectorAll('[data-del]').forEach((btn) => btn.onclick = async () => {
      if (!confirm('Delete this student and their attendance?')) return;
      await api('/students/' + btn.dataset.del, 'DELETE');
      pages.students(page);
    });
  },

  async attendance() {
    const date = document.getElementById('attDate')?.value || todayStr;
    const students = await api('/attendance?date=' + date);

    content().innerHTML = `
      <div class="box">
        <div class="row"><label>Date <input type="date" id="attDate" value="${date}" max="${todayStr}"></label></div>
        ${students.length ? `<table><tr><th>Roll no</th><th>Name</th><th>Class</th><th>Status</th></tr>
        ${students.map((s) => `<tr><td>${esc(s.roll_no)}</td><td>${esc(s.name)}</td><td>${esc(s.class_name)}</td>
          <td><select data-student="${s.id}">
            <option ${s.status !== 'Absent' ? 'selected' : ''}>Present</option>
            <option ${s.status === 'Absent' ? 'selected' : ''}>Absent</option></select></td></tr>`).join('')}
        </table><p><button class="primary" id="saveAtt">Save attendance</button></p><div id="msg"></div>`
        : '<p>No students are assigned to you yet.</p>'}
      </div>`;

    document.getElementById('attDate').onchange = () => pages.attendance();
    document.getElementById('saveAtt')?.addEventListener('click', async () => {
      const records = [...content().querySelectorAll('[data-student]')].map((sel) => ({
        studentId: Number(sel.dataset.student), status: sel.value,
      }));
      try {
        const data = await api('/attendance', 'POST', { date: document.getElementById('attDate').value, records });
        showMsg('msg', data.message, false);
      } catch (err) { showMsg('msg', err.message, true); }
    });
  },

  async reports() {
    const month = document.getElementById('month')?.value || todayStr.slice(0, 7);
    const className = document.getElementById('rClass')?.value || '';
    const rows = await api(`/reports/monthly?month=${month}&className=${encodeURIComponent(className)}`);

    content().innerHTML = `
      <div class="box">
        <div class="row">
          <input type="month" id="month" value="${month}">
          <input id="rClass" placeholder="Class" value="${esc(className)}">
          <button class="primary" id="showBtn">Show</button>
          <button class="primary" id="csvBtn">Download CSV</button>
        </div>
        <table><tr><th>Roll no</th><th>Name</th><th>Class</th><th>Present</th><th>Absent</th><th>Present %</th><th></th></tr>
        ${rows.map((r) => `<tr><td>${esc(r.roll_no)}</td><td>${esc(r.name)}</td><td>${esc(r.class_name)}</td>
          <td>${r.present}</td><td>${r.absent}</td><td>${r.percent}%</td>
          <td><button class="link" data-detail="${r.id}" data-name="${esc(r.name)}">Daily</button></td></tr>`).join('')}
        </table>
      </div>
      <div class="box" id="detail" hidden></div>`;

    document.getElementById('showBtn').onclick = () => pages.reports();
    document.getElementById('csvBtn').onclick = async () => {
      const res = await fetch(`/api/reports/monthly?month=${month}&className=${encodeURIComponent(className)}&format=csv`,
        { headers: { Authorization: 'Bearer ' + token } });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await res.blob());
      link.download = `attendance-${month}.csv`;
      link.click();
    };
    content().querySelectorAll('[data-detail]').forEach((btn) => btn.onclick = async () => {
      const days = await api(`/reports/student/${btn.dataset.detail}?month=${month}`);
      const box = document.getElementById('detail');
      box.hidden = false;
      box.innerHTML = `<h3>${esc(btn.dataset.name)} - ${month}</h3>` + (days.length
        ? `<table>${days.map((d) => `<tr><td>${d.date}</td><td>${d.status}</td></tr>`).join('')}</table>`
        : '<p>No attendance marked this month.</p>');
    });
  },
};

token ? showApp() : showLogin();
