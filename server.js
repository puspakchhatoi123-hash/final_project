const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '2mb' }));

const dataDir = path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'db.json');

function ensureStorage() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dataFile)) {
    const initial = {
      citizens: [],
      problems: [],
      developmentWorks: [],
      schemes: []
    };
    fs.writeFileSync(dataFile, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readDb() {
  ensureStorage();
  const raw = fs.readFileSync(dataFile, 'utf8');
  return JSON.parse(raw);
}

function writeDb(db) {
  ensureStorage();
  fs.writeFileSync(dataFile, JSON.stringify(db, null, 2), 'utf8');
}

function sendOk(res, data = {}) {
  res.json({ ok: true, ...data });
}

function sendError(res, statusCode, message) {
  res.status(statusCode).json({ ok: false, error: message });
}

function nextId(arr) {
  let max = 0;
  for (const x of arr) {
    if (typeof x.id === 'number' && x.id > max) max = x.id;
  }
  return max + 1;
}

function isDuplicateAadhaar(citizens, aadhaar) {
  return citizens.some(c => String(c.aadhaar) === String(aadhaar));
}

// --- Citizens ---
app.post('/api/citizens/register', (req, res) => {
  const { name, aadhaar, password, photo } = req.body || {};

  if (!name || !aadhaar || !password) {
    return sendError(res, 400, 'name, aadhaar and password are required');
  }

  const db = readDb();

  if (isDuplicateAadhaar(db.citizens, aadhaar)) {
    return sendError(res, 409, 'Aadhaar already registered');
  }

  db.citizens.push({
    id: nextId(db.citizens),
    name: String(name),
    aadhaar: String(aadhaar),
    password: String(password),
    photo: photo ? String(photo) : ''
  });

  writeDb(db);
  return sendOk(res, { message: 'Registration successful' });
});

app.post('/api/citizens/login', (req, res) => {
  const { aadhaar, password } = req.body || {};

  if (!aadhaar || !password) {
    return sendError(res, 400, 'aadhaar and password are required');
  }

  const db = readDb();
  const user = db.citizens.find(
    c => String(c.aadhaar) === String(aadhaar) && String(c.password) === String(password)
  );

  if (!user) {
    return sendError(res, 401, 'Invalid Aadhaar or Password');
  }

  return sendOk(res, {
    user: {
      name: user.name,
      aadhaar: user.aadhaar,
      photo: user.photo || ''
    }
  });
});

// --- Problems ---
app.post('/api/problems', (req, res) => {
  const { aadhaar, title, description, status, problemId, submittedAt, verifiedAt } = req.body || {};

  if (!aadhaar || !title || !description || !status || !problemId || !submittedAt) {
    return sendError(res, 400, 'aadhaar,title,description,status,problemId,submittedAt are required');
  }

  const db = readDb();
  db.problems.push({
    id: nextId(db.problems),
    aadhaar: String(aadhaar),
    title: String(title),
    description: String(description),
    status: String(status),
    problemId: String(problemId),
    submittedAt: String(submittedAt),
    verifiedAt: verifiedAt ? String(verifiedAt) : undefined
  });

  writeDb(db);
  return sendOk(res, { message: 'Problem stored' });
});

app.get('/api/problems', (req, res) => {
  const aadhaar = req.query.aadhaar;
  if (!aadhaar) return sendError(res, 400, 'aadhaar is required');

  const db = readDb();
  const rows = db.problems
    .filter(p => String(p.aadhaar) === String(aadhaar))
    .slice()
    .sort((a, b) => (b.id || 0) - (a.id || 0))
    .map(p => ({
      problemId: p.problemId,
      title: p.title,
      description: p.description,
      status: p.status,
      submittedAt: p.submittedAt,
      verifiedAt: p.verifiedAt || null
    }));

  return sendOk(res, { problems: rows });
});

// --- Development Works ---
app.get('/api/development-works', (req, res) => {
  // If later you add per-aadhaar works, this endpoint can be extended.
  const db = readDb();
  return sendOk(res, { works: db.developmentWorks || [] });
});

// --- Schemes ---
app.post('/api/schemes', (req, res) => {
  const { title, desc, date } = req.body || {};
  if (!title || !desc || !date) return sendError(res, 400, 'title, desc, date are required');

  const db = readDb();
  db.schemes.push({
    id: nextId(db.schemes),
    title: String(title),
    desc: String(desc),
    date: String(date)
  });

  writeDb(db);
  return sendOk(res, { message: 'Scheme published' });
});

app.get('/api/schemes', (_req, res) => {
  const db = readDb();
  const schemes = (db.schemes || []).slice().sort((a, b) => (b.id || 0) - (a.id || 0));
  return sendOk(res, { schemes });
});

// --- Health ---
app.get('/api/health', (_req, res) => {
  sendOk(res, { message: 'OK' });
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
app.listen(PORT, () => {
  console.log(`SP Project backend running on http://localhost:${PORT}`);
});

