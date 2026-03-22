// server/routes/transactions.js
const express    = require('express');
const router     = express.Router();

const FINE_PER_DAY = 1.00;  // $1 per overdue day
const LOAN_DAYS    = 14;    // default loan period

// GET all transactions — supports ?status=
router.get('/', (req, res) => {
  try {
    const db     = req.app.locals.db;
    const { status } = req.query;

    let sql    = `
      SELECT t.*, b.title as book_title, b.author as book_author,
             m.name as member_name, m.email as member_email
      FROM transactions t
      JOIN books   b ON t.book_id   = b.id
      JOIN members m ON t.member_id = m.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'All') {
      sql += ' AND t.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY t.created_at DESC';
    const rows  = db.all(sql, params);
    const today = new Date().toISOString().slice(0, 10);

    const result = rows.map(tx => {
      let computed_fine = Number(tx.fine_amount) || 0;
      let is_overdue    = false;
      if (tx.status === 'Issued' && tx.due_date < today) {
        const days    = Math.ceil((new Date(today) - new Date(tx.due_date)) / 86400000);
        computed_fine = days * FINE_PER_DAY;
        is_overdue    = true;
      }
      return { ...tx, computed_fine, is_overdue };
    });

    res.json({ success: true, data: result, count: result.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST issue a book
router.post('/issue', (req, res) => {
  try {
    const db = req.app.locals.db;
    const { book_id, member_id, due_days } = req.body;

    if (!book_id || !member_id) {
      return res.status(400).json({ success: false, error: 'book_id and member_id are required' });
    }

    // Check book exists and has copies
    const book = db.get('SELECT * FROM books WHERE id = ?', [book_id]);
    if (!book)                    return res.status(404).json({ success: false, error: 'Book not found' });
    if (book.available_copies < 1) return res.status(400).json({ success: false, error: 'No copies available' });

    // Check member exists and is active
    const member = db.get('SELECT * FROM members WHERE id = ?', [member_id]);
    if (!member)                  return res.status(404).json({ success: false, error: 'Member not found' });
    if (member.status !== 'Active') return res.status(400).json({ success: false, error: 'Member account is not active' });

    // Check not already issued to this member
    const existing = db.get(
      `SELECT id FROM transactions WHERE book_id=? AND member_id=? AND status='Issued'`,
      [book_id, member_id]
    );
    if (existing) return res.status(400).json({ success: false, error: 'Member already has this book issued' });

    const today   = new Date().toISOString().slice(0, 10);
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (parseInt(due_days) || LOAN_DAYS));
    const due = dueDate.toISOString().slice(0, 10);

    // Run as transaction (atomic)
    db.transaction(() => {
      db.run(
        `INSERT INTO transactions (book_id,member_id,issue_date,due_date,status) VALUES (?,?,?,?,'Issued')`,
        [book_id, member_id, today, due]
      );
      db.run(
        `UPDATE books SET available_copies = available_copies - 1 WHERE id = ?`,
        [book_id]
      );
    });

    const txId = db.lastInsertRowid();
    const tx   = db.get(
      `SELECT t.*, b.title as book_title, m.name as member_name
       FROM transactions t JOIN books b ON t.book_id=b.id JOIN members m ON t.member_id=m.id
       WHERE t.id=?`,
      [txId]
    );

    res.status(201).json({
      success: true,
      data: tx,
      message: `Book issued successfully. Due back: ${due}`
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST return a book
router.post('/return/:id', (req, res) => {
  try {
    const db = req.app.locals.db;
    const tx = db.get('SELECT * FROM transactions WHERE id = ?', [req.params.id]);

    if (!tx)                    return res.status(404).json({ success: false, error: 'Transaction not found' });
    if (tx.status !== 'Issued') return res.status(400).json({ success: false, error: 'Book already returned' });

    const today = new Date().toISOString().slice(0, 10);
    let fine    = 0;

    if (today > tx.due_date) {
      const days = Math.ceil((new Date(today) - new Date(tx.due_date)) / 86400000);
      fine = days * FINE_PER_DAY;
    }

    db.transaction(() => {
      db.run(
        `UPDATE transactions SET return_date=?, status='Returned', fine_amount=? WHERE id=?`,
        [today, fine, req.params.id]
      );
      db.run(
        `UPDATE books SET available_copies = available_copies + 1 WHERE id = ?`,
        [tx.book_id]
      );
    });

    const updated = db.get(
      `SELECT t.*, b.title as book_title, m.name as member_name
       FROM transactions t JOIN books b ON t.book_id=b.id JOIN members m ON t.member_id=m.id
       WHERE t.id=?`,
      [req.params.id]
    );

    res.json({
      success: true,
      data: updated,
      message: fine > 0
        ? `Book returned. Fine charged: $${fine.toFixed(2)}`
        : 'Book returned successfully. No fine.'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET dashboard stats
router.get('/stats/dashboard', (req, res) => {
  try {
    const db    = req.app.locals.db;
    const today = new Date().toISOString().slice(0, 10);

    const totalBooks   = db.get('SELECT COALESCE(SUM(total_copies),0) as n FROM books').n;
    const totalMembers = db.get(`SELECT COUNT(*) as n FROM members WHERE status='Active'`).n;
    const issuedBooks  = db.get(`SELECT COUNT(*) as n FROM transactions WHERE status='Issued'`).n;
    const overdueBooks = db.get(`SELECT COUNT(*) as n FROM transactions WHERE status='Issued' AND due_date < ?`, [today]).n;
    const totalFines   = db.get(`SELECT COALESCE(SUM(fine_amount),0) as n FROM transactions WHERE status='Returned'`).n;

    const recentActivity = db.all(
      `SELECT t.*, b.title as book_title, m.name as member_name
       FROM transactions t JOIN books b ON t.book_id=b.id JOIN members m ON t.member_id=m.id
       ORDER BY t.created_at DESC LIMIT 6`
    );

    const topBooks = db.all(
      `SELECT b.title, b.author, COUNT(t.id) as issue_count
       FROM transactions t JOIN books b ON t.book_id=b.id
       GROUP BY b.id ORDER BY issue_count DESC LIMIT 5`
    );

    res.json({
      success: true,
      data: { totalBooks, totalMembers, issuedBooks, overdueBooks, totalFines, recentActivity, topBooks }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
