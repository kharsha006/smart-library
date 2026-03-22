// server/routes/books.js
const express = require('express');
const router  = express.Router();

// GET all books — supports ?search= and ?genre=
router.get('/', (req, res) => {
  try {
    const db = req.app.locals.db;
    const { search, genre } = req.query;

    let sql    = 'SELECT * FROM books WHERE 1=1';
    const params = [];

    if (search) {
      sql += ' AND (title LIKE ? OR author LIKE ? OR isbn LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (genre && genre !== 'All') {
      sql += ' AND genre = ?';
      params.push(genre);
    }

    sql += ' ORDER BY created_at DESC';
    const books = db.all(sql, params);
    res.json({ success: true, data: books, count: books.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET distinct genres (must come before /:id)
router.get('/meta/genres', (req, res) => {
  try {
    const db    = req.app.locals.db;
    const rows  = db.all('SELECT DISTINCT genre FROM books WHERE genre IS NOT NULL ORDER BY genre');
    res.json({ success: true, data: rows.map(r => r.genre) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET single book
router.get('/:id', (req, res) => {
  try {
    const db   = req.app.locals.db;
    const book = db.get('SELECT * FROM books WHERE id = ?', [req.params.id]);
    if (!book) return res.status(404).json({ success: false, error: 'Book not found' });
    res.json({ success: true, data: book });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST add new book
router.post('/', (req, res) => {
  try {
    const db = req.app.locals.db;
    const { title, author, isbn, genre, publisher, year, total_copies, cover_color } = req.body;

    if (!title || !author) {
      return res.status(400).json({ success: false, error: 'Title and Author are required' });
    }

    const copies = parseInt(total_copies) || 1;

    db.run(
      `INSERT INTO books (title,author,isbn,genre,publisher,year,total_copies,available_copies,cover_color)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [title, author, isbn||null, genre||'General', publisher||null, year||null, copies, copies, cover_color||'#c9974a']
    );

    const newBook = db.get('SELECT * FROM books WHERE id = ?', [db.lastInsertRowid()]);
    res.status(201).json({ success: true, data: newBook, message: 'Book added successfully' });
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return res.status(400).json({ success: false, error: 'ISBN already exists' });
    }
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT update book
router.put('/:id', (req, res) => {
  try {
    const db   = req.app.locals.db;
    const book = db.get('SELECT * FROM books WHERE id = ?', [req.params.id]);
    if (!book) return res.status(404).json({ success: false, error: 'Book not found' });

    const { title, author, isbn, genre, publisher, year, total_copies, cover_color } = req.body;
    const newTotal    = parseInt(total_copies) || book.total_copies;
    const diff        = newTotal - book.total_copies;
    const newAvail    = Math.max(0, book.available_copies + diff);

    db.run(
      `UPDATE books SET title=?,author=?,isbn=?,genre=?,publisher=?,year=?,
       total_copies=?,available_copies=?,cover_color=? WHERE id=?`,
      [
        title||book.title, author||book.author, isbn!==undefined?isbn:book.isbn,
        genre||book.genre, publisher!==undefined?publisher:book.publisher,
        year!==undefined?year:book.year, newTotal, newAvail,
        cover_color||book.cover_color, req.params.id
      ]
    );

    const updated = db.get('SELECT * FROM books WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: updated, message: 'Book updated successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE book
router.delete('/:id', (req, res) => {
  try {
    const db   = req.app.locals.db;
    const book = db.get('SELECT * FROM books WHERE id = ?', [req.params.id]);
    if (!book) return res.status(404).json({ success: false, error: 'Book not found' });

    const active = db.get(
      `SELECT COUNT(*) as c FROM transactions WHERE book_id=? AND status='Issued'`,
      [req.params.id]
    ).c;

    if (active > 0) {
      return res.status(400).json({ success: false, error: 'Cannot delete — book has active loans' });
    }

    db.run('DELETE FROM books WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Book deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
