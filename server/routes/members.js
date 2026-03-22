// server/routes/members.js
const express = require('express');
const router  = express.Router();

// GET all members — supports ?search= and ?status=
router.get('/', (req, res) => {
  try {
    const db = req.app.locals.db;
    const { search, status } = req.query;

    let sql    = 'SELECT * FROM members WHERE 1=1';
    const params = [];

    if (search) {
      sql += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (status && status !== 'All') {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY created_at DESC';
    const members = db.all(sql, params);

    // Add active loan count per member
    const result = members.map(m => ({
      ...m,
      active_loans: db.get(
        `SELECT COUNT(*) as c FROM transactions WHERE member_id=? AND status='Issued'`,
        [m.id]
      ).c
    }));

    res.json({ success: true, data: result, count: result.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET single member + their transaction history
router.get('/:id', (req, res) => {
  try {
    const db     = req.app.locals.db;
    const member = db.get('SELECT * FROM members WHERE id = ?', [req.params.id]);
    if (!member) return res.status(404).json({ success: false, error: 'Member not found' });

    const transactions = db.all(
      `SELECT t.*, b.title as book_title, b.author as book_author
       FROM transactions t JOIN books b ON t.book_id = b.id
       WHERE t.member_id = ? ORDER BY t.created_at DESC LIMIT 20`,
      [req.params.id]
    );

    res.json({ success: true, data: { ...member, transactions } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST add new member
router.post('/', (req, res) => {
  try {
    const db = req.app.locals.db;
    const { name, email, phone, address, membership_type } = req.body;

    if (!name || !email) {
      return res.status(400).json({ success: false, error: 'Name and Email are required' });
    }

    db.run(
      `INSERT INTO members (name,email,phone,address,membership_type) VALUES (?,?,?,?,?)`,
      [name, email, phone||null, address||null, membership_type||'Standard']
    );

    const newMember = db.get('SELECT * FROM members WHERE id = ?', [db.lastInsertRowid()]);
    res.status(201).json({ success: true, data: newMember, message: 'Member added successfully' });
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return res.status(400).json({ success: false, error: 'Email already registered' });
    }
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT update member
router.put('/:id', (req, res) => {
  try {
    const db     = req.app.locals.db;
    const member = db.get('SELECT * FROM members WHERE id = ?', [req.params.id]);
    if (!member) return res.status(404).json({ success: false, error: 'Member not found' });

    const { name, email, phone, address, membership_type, status } = req.body;

    db.run(
      `UPDATE members SET name=?,email=?,phone=?,address=?,membership_type=?,status=? WHERE id=?`,
      [
        name||member.name, email||member.email,
        phone!==undefined?phone:member.phone,
        address!==undefined?address:member.address,
        membership_type||member.membership_type,
        status||member.status,
        req.params.id
      ]
    );

    const updated = db.get('SELECT * FROM members WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: updated, message: 'Member updated successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE member
router.delete('/:id', (req, res) => {
  try {
    const db     = req.app.locals.db;
    const member = db.get('SELECT * FROM members WHERE id = ?', [req.params.id]);
    if (!member) return res.status(404).json({ success: false, error: 'Member not found' });

    const active = db.get(
      `SELECT COUNT(*) as c FROM transactions WHERE member_id=? AND status='Issued'`,
      [req.params.id]
    ).c;

    if (active > 0) {
      return res.status(400).json({ success: false, error: 'Cannot delete — member has active loans' });
    }

    db.run('DELETE FROM members WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Member deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
