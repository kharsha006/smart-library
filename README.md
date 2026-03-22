# 📚 LibraNet — Smart Library Management System

A full-stack, real-time Library Management System built with:
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend**: Node.js + Express.js
- **Database**: SQLite (via better-sqlite3)

---

## 🚀 Quick Start in VSCode

### 1. Prerequisites
Make sure you have **Node.js** (v16+) installed. Check with:
```bash
node --version
npm --version
```
Download from: https://nodejs.org

### 2. Install Dependencies
Open VSCode terminal (`Ctrl + `` ` ``) and run:
```bash
npm install
```

### 3. Start the Server
```bash
npm run dev
```
You'll see:
```
  ╔═══════════════════════════════════════════════════════╗
  ║    📚  Smart Library System  Running                  ║
  ║    🌐  http://localhost:3000                          ║
  ╚═══════════════════════════════════════════════════════╝
```

### 4. Open Browser
Go to: **http://localhost:3000**

---

## 📁 Project Structure

```
smart-library/
├── server/
│   ├── server.js           ← Express app entry point
│   ├── database.js         ← SQLite setup + seed data
│   └── routes/
│       ├── books.js        ← Books API
│       ├── members.js      ← Members API
│       └── transactions.js ← Issue/Return API
├── public/
│   ├── index.html          ← Main UI
│   ├── style.css           ← Styling
│   └── app.js              ← Frontend logic
├── library.db              ← SQLite database (auto-created)
└── package.json
```

---

## 🔌 API Reference

### Books
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | /api/books | List all books |
| GET    | /api/books?search=xyz | Search books |
| GET    | /api/books/:id | Get single book |
| POST   | /api/books | Add new book |
| PUT    | /api/books/:id | Update book |
| DELETE | /api/books/:id | Delete book |
| GET    | /api/books/meta/genres | Get all genres |

### Members
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | /api/members | List all members |
| GET    | /api/members/:id | Get member + history |
| POST   | /api/members | Add new member |
| PUT    | /api/members/:id | Update member |
| DELETE | /api/members/:id | Delete member |

### Transactions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | /api/transactions | List transactions |
| POST   | /api/transactions/issue | Issue a book |
| POST   | /api/transactions/return/:id | Return a book |
| GET    | /api/transactions/stats/dashboard | Dashboard stats |

---

## ✨ Features

- 📊 **Live Dashboard** — real-time stats (books, members, issued, overdue)
- 📚 **Book Catalog** — add, edit, delete, search, filter by genre
- 👥 **Member Management** — add members, track loan history
- 🔄 **Issue & Return** — issue books with due dates, return with auto fine calculation
- ⚠️ **Overdue Tracking** — visual highlights and fine calculation ($1/day)
- 🔍 **Real-time Search** — search books and members instantly
- 📱 **Responsive** — works on mobile and desktop

---

## 🛠 Tech Stack Details

| Layer | Technology |
|-------|-----------|
| Server | Express.js 4.x |
| Database | SQLite (better-sqlite3) |
| ORM | Raw SQL (no ORM — full control) |
| Frontend | Vanilla JS (no framework) |
| Fonts | Playfair Display + DM Sans |
| Dev Tool | Nodemon (auto-reload) |

---

## 💡 Extending the System

**Add authentication:**
```bash
npm install bcrypt jsonwebtoken
```

**Use MySQL instead of SQLite:**
```bash
npm install mysql2
```
Replace `better-sqlite3` calls with `mysql2/promise` in `database.js`.

**Deploy to production:**
```bash
npm start
```
Or use PM2: `npm install -g pm2 && pm2 start server/server.js`
