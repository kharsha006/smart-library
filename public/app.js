// public/app.js
// ─────────────────────────────────────────────────────────────
// LibraNet — Frontend JS  (matches redesigned HTML/CSS)
// ─────────────────────────────────────────────────────────────

const API = '/api';

let selectedBookId   = null;
let selectedMemberId = null;
let allIssueBooks    = [];
let allIssueMembers  = [];
let searchTimer      = null;

// ── Init ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setHeroDate();
  showPage('dashboard');
  loadGenres();
});

function setHeroDate() {
  const el = document.getElementById('heroDate');
  if (!el) return;
  const d = new Date();
  el.innerHTML = d.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
}

// ═════════════════════════════════════════════════════════════
// NAVIGATION
// ═════════════════════════════════════════════════════════════
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(n => n.classList.remove('active'));
  const page = document.getElementById(`page-${name}`);
  if (page) page.classList.add('active');
  const link = document.querySelector(`.nav-link[data-page="${name}"]`);
  if (link) link.classList.add('active');

  if (name === 'dashboard')    loadDashboard();
  if (name === 'books')        loadBooks();
  if (name === 'members')      loadMembers();
  if (name === 'transactions') loadTransactions();
  if (name === 'issue')        loadIssueData();

  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.remove('open');
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ─── Global search ────────────────────────────────────────────
function handleGlobalSearch(val) {
  if (!val.trim()) return;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    showPage('books');
    const inp = document.getElementById('bookSearch');
    if (inp) inp.value = val;
    loadBooks(val);
  }, 300);
}

// ═════════════════════════════════════════════════════════════
// DASHBOARD
// ═════════════════════════════════════════════════════════════
async function loadDashboard() {
  try {
    const res  = await fetch(`${API}/transactions/stats/dashboard`);
    const json = await res.json();
    if (!json.success) return;
    const d = json.data;

    setText('stat-books',   d.totalBooks);
    setText('stat-members', d.totalMembers);
    setText('stat-issued',  d.issuedBooks);
    setText('stat-overdue', d.overdueBooks);
    setText('overdueCount', d.overdueBooks);

    // Activity feed
    const actEl = document.getElementById('recentActivity');
    if (!d.recentActivity.length) {
      actEl.innerHTML = emptyState('📋', 'No recent activity yet');
    } else {
      actEl.innerHTML = d.recentActivity.map(tx => `
        <div class="activity-item">
          <div class="act-dot" style="background:${tx.status==='Issued'?'#3b82f6':'#22c55e'}"></div>
          <div class="act-text">
            <div class="act-title">${esc(tx.book_title)}</div>
            <div class="act-sub">${esc(tx.member_name)} · ${tx.status}</div>
          </div>
          <div class="act-time">${fmtDate(tx.issue_date)}</div>
        </div>
      `).join('');
    }

    // Popular books
    const popEl = document.getElementById('popularBooks');
    if (!d.topBooks.length) {
      popEl.innerHTML = emptyState('📚', 'No loan data yet');
    } else {
      popEl.innerHTML = d.topBooks.map((b, i) => `
        <div class="pop-item">
          <span class="pop-rank">#${i+1}</span>
          <div class="pop-info">
            <div class="pop-title">${esc(b.title)}</div>
            <div class="pop-author">${esc(b.author)}</div>
          </div>
          <span class="pop-count">${b.issue_count} loans</span>
        </div>
      `).join('');
    }
  } catch (err) { console.error('Dashboard error:', err); }
}

// ═════════════════════════════════════════════════════════════
// BOOKS
// ═════════════════════════════════════════════════════════════
async function loadBooks(search = '', genre = '') {
  const grid = document.getElementById('booksGrid');
  grid.innerHTML = `<div class="shimmer" style="height:200px;border-radius:14px"></div>`;
  try {
    const p = new URLSearchParams();
    if (search) p.set('search', search);
    const g = genre || document.getElementById('genreFilter')?.value || 'All';
    if (g && g !== 'All') p.set('genre', g);

    const res  = await fetch(`${API}/books?${p}`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    setText('bookCount', `${json.count} book${json.count !== 1 ? 's' : ''} in catalog`);

    if (!json.data.length) {
      grid.innerHTML = emptyState('📚', 'No books found');
      return;
    }

    grid.innerHTML = json.data.map(b => `
      <div class="book-card">
        <div class="bc-cover" style="background:${b.cover_color||'#c9974a'}20;border-bottom:1px solid rgba(255,255,255,.05)">
          <span style="filter:drop-shadow(0 2px 8px rgba(0,0,0,.4))">📖</span>
          <div class="bc-avail">${b.available_copies}/${b.total_copies} left</div>
        </div>
        <div class="bc-body">
          <div class="bc-title">${esc(b.title)}</div>
          <div class="bc-author">${esc(b.author)}</div>
          <div class="bc-genre">${esc(b.genre||'General')}</div>
          <div class="bc-actions">
            <button class="btn-edit btn-sm" onclick="editBook(${b.id})">Edit</button>
            <button class="btn-del btn-sm" onclick="deleteBook(${b.id},'${esc(b.title)}')">Delete</button>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    grid.innerHTML = emptyState('⚠️', 'Failed to load books');
    showToast(err.message, 'error');
  }
}

function searchBooks(val) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadBooks(val), 280);
}

async function loadGenres() {
  try {
    const res  = await fetch(`${API}/books/meta/genres`);
    const json = await res.json();
    if (!json.success) return;
    const sel = document.getElementById('genreFilter');
    if (!sel) return;
    json.data.forEach(g => {
      const o = document.createElement('option');
      o.value = o.textContent = g;
      sel.appendChild(o);
    });
  } catch (_) {}
}

async function addBook() {
  const body = {
    title:        val('book-title'),
    author:       val('book-author'),
    isbn:         val('book-isbn'),
    genre:        val('book-genre'),
    publisher:    val('book-publisher'),
    year:         val('book-year'),
    total_copies: val('book-copies'),
    cover_color:  val('book-color'),
  };
  if (!body.title || !body.author) { showToast('Title and Author are required', 'error'); return; }
  try {
    const res  = await fetch(`${API}/books`, { method:'POST', headers:jh(), body:JSON.stringify(body) });
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    showToast(json.message, 'success');
    closeModal('addBookModal');
    clearFields(['book-title','book-author','book-isbn','book-publisher','book-year']);
    loadBooks(); loadGenres();
  } catch { showToast('Failed to add book', 'error'); }
}

async function editBook(id) {
  try {
    const res  = await fetch(`${API}/books/${id}`);
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    const b = json.data;
    setVal('edit-book-id',        b.id);
    setVal('edit-book-title',     b.title);
    setVal('edit-book-author',    b.author);
    setVal('edit-book-isbn',      b.isbn||'');
    setVal('edit-book-genre',     b.genre||'General');
    setVal('edit-book-publisher', b.publisher||'');
    setVal('edit-book-year',      b.year||'');
    setVal('edit-book-copies',    b.total_copies);
    setVal('edit-book-color',     b.cover_color||'#c9974a');
    openModal('editBookModal');
  } catch { showToast('Failed to load book', 'error'); }
}

async function updateBook() {
  const id   = val('edit-book-id');
  const body = {
    title:        val('edit-book-title'),
    author:       val('edit-book-author'),
    isbn:         val('edit-book-isbn'),
    genre:        val('edit-book-genre'),
    publisher:    val('edit-book-publisher'),
    year:         val('edit-book-year'),
    total_copies: val('edit-book-copies'),
    cover_color:  val('edit-book-color'),
  };
  try {
    const res  = await fetch(`${API}/books/${id}`, { method:'PUT', headers:jh(), body:JSON.stringify(body) });
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    showToast(json.message, 'success');
    closeModal('editBookModal');
    loadBooks();
  } catch { showToast('Failed to update book', 'error'); }
}

async function deleteBook(id, title) {
  if (!confirm(`Delete "${title}"?\nThis cannot be undone.`)) return;
  try {
    const res  = await fetch(`${API}/books/${id}`, { method:'DELETE' });
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    showToast(json.message, 'success');
    loadBooks();
  } catch { showToast('Failed to delete', 'error'); }
}

// ═════════════════════════════════════════════════════════════
// MEMBERS
// ═════════════════════════════════════════════════════════════
async function loadMembers(search = '', status = '') {
  const tbody = document.getElementById('membersBody');
  tbody.innerHTML = `<tr><td colspan="7"><div class="shimmer" style="height:60px;margin:.5rem"></div></td></tr>`;
  try {
    const p = new URLSearchParams();
    if (search) p.set('search', search);
    const s = status || document.getElementById('statusFilter')?.value || 'All';
    if (s && s !== 'All') p.set('status', s);

    const res  = await fetch(`${API}/members?${p}`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    setText('memberCount', `${json.count} member${json.count !== 1 ? 's' : ''} registered`);

    if (!json.data.length) {
      tbody.innerHTML = `<tr><td colspan="7">${emptyState('👥','No members found')}</td></tr>`;
      return;
    }

    tbody.innerHTML = json.data.map(m => `
      <tr>
        <td>
          <div class="member-cell">
            <div class="m-avatar" style="background:${strColor(m.name)}">${initials(m.name)}</div>
            <div>
              <div class="m-name">${esc(m.name)}</div>
              <div class="m-email">${esc(m.email)}</div>
            </div>
          </div>
        </td>
        <td style="color:var(--t2);font-size:.82rem">${esc(m.phone||'—')}</td>
        <td><span class="badge bg-amber">${esc(m.membership_type)}</span></td>
        <td><span class="badge ${m.status==='Active'?'bg-green':'bg-gray'}">${m.status}</span></td>
        <td><strong style="color:var(--t1)">${m.active_loans}</strong></td>
        <td style="color:var(--t2);font-size:.82rem">${fmtDate(m.joined_date)}</td>
        <td>
          <div style="display:flex;gap:.35rem">
            <button class="btn-edit btn-sm" onclick="editMemberPrompt(${m.id})">Edit</button>
            <button class="btn-del btn-sm" onclick="deleteMember(${m.id},'${esc(m.name)}')">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7">${emptyState('⚠️','Failed to load members')}</td></tr>`;
    showToast(err.message, 'error');
  }
}

function searchMembers(val) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadMembers(val), 280);
}

async function addMember() {
  const body = {
    name:            val('member-name'),
    email:           val('member-email'),
    phone:           val('member-phone'),
    address:         val('member-address'),
    membership_type: val('member-type'),
  };
  if (!body.name || !body.email) { showToast('Name and Email are required', 'error'); return; }
  try {
    const res  = await fetch(`${API}/members`, { method:'POST', headers:jh(), body:JSON.stringify(body) });
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    showToast(json.message, 'success');
    closeModal('addMemberModal');
    clearFields(['member-name','member-email','member-phone','member-address']);
    loadMembers();
  } catch { showToast('Failed to add member', 'error'); }
}

function editMemberPrompt(id) {
  showToast('Full edit modal available — extend as needed', 'error');
}

async function deleteMember(id, name) {
  if (!confirm(`Remove member "${name}"?`)) return;
  try {
    const res  = await fetch(`${API}/members/${id}`, { method:'DELETE' });
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    showToast(json.message, 'success');
    loadMembers();
  } catch { showToast('Failed to delete member', 'error'); }
}

// ═════════════════════════════════════════════════════════════
// TRANSACTIONS
// ═════════════════════════════════════════════════════════════
async function loadTransactions() {
  const tbody = document.getElementById('txBody');
  tbody.innerHTML = `<tr><td colspan="8"><div class="shimmer" style="height:60px;margin:.5rem"></div></td></tr>`;
  try {
    const status = document.getElementById('txStatusFilter')?.value || 'All';
    const p = new URLSearchParams();
    if (status !== 'All') p.set('status', status);

    const res  = await fetch(`${API}/transactions?${p}`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    setText('txCount', `${json.count} record${json.count !== 1 ? 's' : ''}`);

    if (!json.data.length) {
      tbody.innerHTML = `<tr><td colspan="8">${emptyState('🔄','No transactions found')}</td></tr>`;
      return;
    }

    tbody.innerHTML = json.data.map(tx => `
      <tr style="${tx.is_overdue ? 'background:rgba(239,68,68,.04)' : ''}">
        <td>
          <div style="font-weight:500;font-size:.855rem;color:var(--t1)">${esc(tx.book_title)}</div>
          <div style="font-size:.75rem;color:var(--t2)">${esc(tx.book_author)}</div>
        </td>
        <td style="font-size:.85rem">${esc(tx.member_name)}</td>
        <td style="font-size:.82rem;color:var(--t2)">${fmtDate(tx.issue_date)}</td>
        <td style="font-size:.82rem;color:${tx.is_overdue?'var(--red)':'var(--t2)'};font-weight:${tx.is_overdue?'600':'400'}">
          ${fmtDate(tx.due_date)} ${tx.is_overdue ? '⚠️' : ''}
        </td>
        <td style="font-size:.82rem;color:var(--t2)">${tx.return_date ? fmtDate(tx.return_date) : '—'}</td>
        <td>
          <span class="badge ${tx.status==='Issued'?(tx.is_overdue?'bg-red':'bg-blue'):'bg-green'}">
            ${tx.status}
          </span>
        </td>
        <td>
          ${tx.computed_fine > 0
            ? `<span style="color:var(--red);font-weight:600;font-size:.82rem">$${tx.computed_fine.toFixed(2)}</span>`
            : `<span style="color:var(--t3)">—</span>`}
        </td>
        <td>
          ${tx.status === 'Issued'
            ? `<button class="btn-ret btn-sm" onclick="returnBook(${tx.id})">↩ Return</button>`
            : `<span style="font-size:.72rem;color:var(--t3)">Done</span>`}
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8">${emptyState('⚠️','Failed to load records')}</td></tr>`;
    showToast(err.message, 'error');
  }
}

async function returnBook(txId) {
  if (!confirm('Confirm book return?')) return;
  try {
    const res  = await fetch(`${API}/transactions/return/${txId}`, { method:'POST', headers:jh(), body:'{}' });
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    showToast(json.message, 'success');
    loadTransactions();
    refreshOverdueBadge();
  } catch { showToast('Failed to process return', 'error'); }
}

async function refreshOverdueBadge() {
  try {
    const res  = await fetch(`${API}/transactions/stats/dashboard`);
    const json = await res.json();
    if (json.success) setText('overdueCount', json.data.overdueBooks);
  } catch (_) {}
}

// ═════════════════════════════════════════════════════════════
// ISSUE BOOK
// ═════════════════════════════════════════════════════════════
async function loadIssueData() {
  selectedBookId = null;
  selectedMemberId = null;
  document.getElementById('selectedBookBadge').style.display   = 'none';
  document.getElementById('selectedMemberBadge').style.display = 'none';

  try {
    const [bRes, mRes] = await Promise.all([
      fetch(`${API}/books`),
      fetch(`${API}/members?status=Active`),
    ]);
    const [bJson, mJson] = await Promise.all([bRes.json(), mRes.json()]);
    allIssueBooks   = (bJson.data||[]).filter(b => b.available_copies > 0);
    allIssueMembers = mJson.data||[];
    renderPickBooks(allIssueBooks);
    renderPickMembers(allIssueMembers);
  } catch { showToast('Failed to load data', 'error'); }
}

function searchIssueBooks(q) {
  const filtered = allIssueBooks.filter(b =>
    b.title.toLowerCase().includes(q.toLowerCase()) ||
    b.author.toLowerCase().includes(q.toLowerCase())
  );
  renderPickBooks(filtered);
}

function searchIssueMembers(q) {
  const filtered = allIssueMembers.filter(m =>
    m.name.toLowerCase().includes(q.toLowerCase()) ||
    m.email.toLowerCase().includes(q.toLowerCase())
  );
  renderPickMembers(filtered);
}

function renderPickBooks(list) {
  const el = document.getElementById('issueBookList');
  if (!list.length) { el.innerHTML = emptyState('📚','No available books'); return; }
  el.innerHTML = list.map(b => `
    <div class="pick-item ${selectedBookId==b.id?'chosen':''}"
         onclick="pickBook(${b.id},'${esc(b.title)}','${esc(b.author)}')">
      <div>
        <div class="pick-title">${esc(b.title)}</div>
        <div class="pick-sub">${esc(b.author)}</div>
      </div>
      <span class="badge bg-green">${b.available_copies} avail</span>
    </div>
  `).join('');
}

function renderPickMembers(list) {
  const el = document.getElementById('issueMemberList');
  if (!list.length) { el.innerHTML = emptyState('👥','No active members'); return; }
  el.innerHTML = list.map(m => `
    <div class="pick-item ${selectedMemberId==m.id?'chosen':''}"
         onclick="pickMember(${m.id},'${esc(m.name)}','${esc(m.email)}')">
      <div>
        <div class="pick-title">${esc(m.name)}</div>
        <div class="pick-sub">${esc(m.email)}</div>
      </div>
      <span class="badge bg-amber">${m.membership_type}</span>
    </div>
  `).join('');
}

function pickBook(id, title, author) {
  selectedBookId = id;
  renderPickBooks(allIssueBooks.filter(b =>
    b.title.toLowerCase().includes(document.getElementById('issueBookSearch').value.toLowerCase())
  ));
  const badge = document.getElementById('selectedBookBadge');
  badge.style.display = 'block';
  badge.textContent = `✓ ${title} — ${author}`;
}

function pickMember(id, name, email) {
  selectedMemberId = id;
  renderPickMembers(allIssueMembers.filter(m =>
    m.name.toLowerCase().includes(document.getElementById('issueMemberSearch').value.toLowerCase())
  ));
  const badge = document.getElementById('selectedMemberBadge');
  badge.style.display = 'block';
  badge.textContent = `✓ ${name} (${email})`;
}

async function issueBook() {
  if (!selectedBookId)   { showToast('Please select a book first',   'error'); return; }
  if (!selectedMemberId) { showToast('Please select a member first', 'error'); return; }
  const dur = document.querySelector('input[name="dur"]:checked')?.value || 14;
  try {
    const res  = await fetch(`${API}/transactions/issue`, {
      method:'POST', headers:jh(),
      body: JSON.stringify({ book_id:selectedBookId, member_id:selectedMemberId, due_days:parseInt(dur) })
    });
    const json = await res.json();
    if (!json.success) { showToast(json.error, 'error'); return; }
    showToast(json.message, 'success');
    loadIssueData();
    setTimeout(() => showPage('transactions'), 1200);
  } catch { showToast('Failed to issue book', 'error'); }
}

// ═════════════════════════════════════════════════════════════
// MODALS
// ═════════════════════════════════════════════════════════════
function openModal(id)  { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-bg')) {
    e.target.classList.remove('open');
  }
});

// ═════════════════════════════════════════════════════════════
// TOAST
// ═════════════════════════════════════════════════════════════
let toastTimer = null;
function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

// ═════════════════════════════════════════════════════════════
// HELPERS
// ═════════════════════════════════════════════════════════════
const jh   = ()  => ({ 'Content-Type': 'application/json' });
const val  = id  => document.getElementById(id)?.value?.trim() || '';
const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
const clearFields = ids => ids.forEach(id => setVal(id, ''));

function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
}

function initials(name) {
  return (name||'?').split(' ').map(n=>n[0]).slice(0,2).join('').toUpperCase();
}

function strColor(str) {
  const colors = ['#c9974a','#3b82f6','#10b981','#8b5cf6','#ef4444','#f97316','#06b6d4','#ec4899'];
  let h = 0;
  for (let i=0; i<str.length; i++) h = str.charCodeAt(i) + ((h<<5)-h);
  return colors[Math.abs(h) % colors.length];
}

function emptyState(ico, msg) {
  return `<div class="empty"><div class="empty-ico">${ico}</div><p>${msg}</p></div>`;
}
