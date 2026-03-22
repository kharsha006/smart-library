// server/database.js
// ─────────────────────────────────────────────────────────────
// Database setup using sql.js (pure JavaScript — no build tools)
// Works on ALL Node.js versions and ALL operating systems
// ─────────────────────────────────────────────────────────────

const path = require('path');
const fs   = require('fs');

const DB_PATH = path.join(__dirname, '..', 'library.db');

let SQL;  // sql.js module
let db;   // database instance

// ─── Save database to disk ───────────────────────────────────
function saveDb() {
  const data = db.export();
  const buf  = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buf);
}

// ─── Run a write query and auto-save ────────────────────────
function run(sql, params = []) {
  db.run(sql, params);
  saveDb();
  return db;
}

// ─── Get one row ────────────────────────────────────────────
function get(sql, params = []) {
  const stmt   = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return undefined;
}

// ─── Get all rows ───────────────────────────────────────────
function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

// ─── Get last inserted row id ───────────────────────────────
function lastInsertRowid() {
  return get('SELECT last_insert_rowid() as id').id;
}

// ─── Transaction helper ─────────────────────────────────────
function transaction(fn) {
  db.run('BEGIN');
  try {
    fn();
    db.run('COMMIT');
    saveDb();
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}

// ─── Initialize ─────────────────────────────────────────────
async function init() {
  // Dynamically import sql.js (ESM compatible)
  const initSqlJs = require('sql.js');
  SQL = await initSqlJs();

  // Load existing DB from disk or create new
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    console.log('📂 Loaded existing database from disk');
  } else {
    db = new SQL.Database();
    console.log('🆕 Created new database');
  }

  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON');

  // ── Create Tables ─────────────────────────────────────────
  db.run(`
    CREATE TABLE IF NOT EXISTS books (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      title            TEXT    NOT NULL,
      author           TEXT    NOT NULL,
      isbn             TEXT    UNIQUE,
      genre            TEXT,
      publisher        TEXT,
      year             INTEGER,
      total_copies     INTEGER DEFAULT 1,
      available_copies INTEGER DEFAULT 1,
      cover_color      TEXT    DEFAULT '#c9974a',
      created_at       DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS members (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      name            TEXT    NOT NULL,
      email           TEXT    UNIQUE NOT NULL,
      phone           TEXT,
      address         TEXT,
      membership_type TEXT    DEFAULT 'Standard',
      status          TEXT    DEFAULT 'Active',
      joined_date     DATE    DEFAULT CURRENT_DATE,
      created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id       INTEGER NOT NULL,
      member_id     INTEGER NOT NULL,
      issue_date    DATE    DEFAULT CURRENT_DATE,
      due_date      DATE    NOT NULL,
      return_date   DATE,
      status        TEXT    DEFAULT 'Issued',
      fine_amount   REAL    DEFAULT 0,
      created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (book_id)   REFERENCES books(id),
      FOREIGN KEY (member_id) REFERENCES members(id)
    )
  `);

  // ── Seed Demo Data ────────────────────────────────────────
  const bookCount = get('SELECT COUNT(*) as c FROM books').c;

  if (bookCount === 0) {
    console.log('🌱 Seeding demo data...');

    const books = [
      ['The Great Gatsby',        'F. Scott Fitzgerald', '9780743273565', 'Classic',         'Scribner',         1925, 3, 3, '#e11d48'],
      ['To Kill a Mockingbird',   'Harper Lee',          '9780061935466', 'Classic',         'HarperCollins',    1960, 2, 2, '#0891b2'],
      ['1984',                    'George Orwell',       '9780451524935', 'Dystopian',       'Signet Classics',  1949, 4, 3, '#7c3aed'],
      ['The Alchemist',           'Paulo Coelho',        '9780062315007', 'Fiction',         'HarperOne',        1988, 3, 3, '#d97706'],
      ['Sapiens',                 'Yuval Noah Harari',   '9780062316097', 'Non-Fiction',     'Harper',           2011, 2, 2, '#059669'],
      ['Atomic Habits',           'James Clear',         '9780735211292', 'Self-Help',       'Avery',            2018, 5, 4, '#dc2626'],
      ['The Pragmatic Programmer','David Thomas',        '9780135957059', 'Technology',      'Addison-Wesley',   2019, 3, 3, '#1d4ed8'],
      ['Clean Code',              'Robert C. Martin',    '9780132350884', 'Technology',      'Prentice Hall',    2008, 2, 2, '#065f46'],
      ['Dune',                    'Frank Herbert',       '9780441013593', 'Science Fiction', 'Ace',              1965, 2, 2, '#92400e'],
      ['The Hobbit',              'J.R.R. Tolkien',      '9780547928227', 'Fantasy',         'Houghton Mifflin', 1937, 3, 3, '#3730a3'],
      ['Thinking, Fast and Slow', 'Daniel Kahneman',     '9780374533557', 'Psychology',      'Farrar',           2011, 2, 1, '#be185d'],
      ['The Da Vinci Code',       'Dan Brown',           '9780307474278', 'Thriller',        'Anchor',           2003, 4, 4, '#b45309'],
    ];

    for (const b of books) {
      db.run(
        `INSERT INTO books (title,author,isbn,genre,publisher,year,total_copies,available_copies,cover_color)
         VALUES (?,?,?,?,?,?,?,?,?)`, b
      );
    }

    const members = [
      ['Alice Johnson', 'alice@example.com', '555-0101', 'Premium',  'Active',   '2024-01-15'],
      ['Bob Smith',     'bob@example.com',   '555-0102', 'Standard', 'Active',   '2024-02-20'],
      ['Carol White',   'carol@example.com', '555-0103', 'Student',  'Active',   '2024-03-10'],
      ['David Brown',   'david@example.com', '555-0104', 'Standard', 'Active',   '2024-01-05'],
      ['Emma Davis',    'emma@example.com',  '555-0105', 'Premium',  'Active',   '2023-11-22'],
      ['Frank Miller',  'frank@example.com', '555-0106', 'Student',  'Inactive', '2024-04-01'],
    ];

    for (const m of members) {
      db.run(
        `INSERT INTO members (name,email,phone,membership_type,status,joined_date)
         VALUES (?,?,?,?,?,?)`, m
      );
    }

    // Sample transactions
    const today    = new Date().toISOString().slice(0, 10);
    const due14    = new Date(); due14.setDate(due14.getDate() + 14);
    const overdue5 = new Date(); overdue5.setDate(overdue5.getDate() - 5);
    const dueStr   = due14.toISOString().slice(0, 10);
    const overdueStr = overdue5.toISOString().slice(0, 10);

    db.run(`INSERT INTO transactions (book_id,member_id,issue_date,due_date,status) VALUES (3,1,?,?,'Issued')`,  [today, dueStr]);
    db.run(`INSERT INTO transactions (book_id,member_id,issue_date,due_date,status) VALUES (6,2,?,?,'Issued')`,  [today, overdueStr]);
    db.run(`INSERT INTO transactions (book_id,member_id,issue_date,due_date,status) VALUES (11,3,?,?,'Issued')`, [today, dueStr]);

    // Reduce available copies for issued books
    db.run(`UPDATE books SET available_copies = available_copies - 1 WHERE id IN (3,6,11)`);

    saveDb();
    console.log('✅ Demo data seeded successfully');
  }

  return { run, get, all, lastInsertRowid, transaction, saveDb };
}

module.exports = { init };
