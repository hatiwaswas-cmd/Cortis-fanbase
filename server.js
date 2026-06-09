const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'cortis_secret_key_2025';

// ============= KONFIGURASI CORS untuk Production =============
const allowedOrigins = process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',') 
    : ['http://localhost:3000', 'http://localhost:5173'];

app.use(cors({
    origin: function(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            console.log('Blocked origin:', origin);
            callback(null, true);
        }
    },
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// ============= KONFIGURASI FOLDER =============
// Gunakan persistent disk jika di production (Render.com)
const dataDir = process.env.DATABASE_PATH ? path.dirname(process.env.DATABASE_PATH) : './data';
const uploadsDir = process.env.UPLOADS_PATH || './uploads';

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(path.join(uploadsDir, 'music'))) fs.mkdirSync(path.join(uploadsDir, 'music'), { recursive: true });
if (!fs.existsSync(path.join(uploadsDir, 'background'))) fs.mkdirSync(path.join(uploadsDir, 'background'), { recursive: true });
if (!fs.existsSync(path.join(uploadsDir, 'gallery'))) fs.mkdirSync(path.join(uploadsDir, 'gallery'), { recursive: true });

// Serve static files
app.use('/uploads', express.static(uploadsDir));
app.use(express.static('public'));

// Database path
const dbPath = process.env.DATABASE_PATH || path.join(dataDir, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Setup multer untuk upload file
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (file.fieldname === 'music') {
            cb(null, path.join(uploadsDir, 'music'));
        } else if (file.fieldname === 'background') {
            cb(null, path.join(uploadsDir, 'background'));
        } else if (file.fieldname === 'gallery') {
            cb(null, path.join(uploadsDir, 'gallery'));
        } else {
            cb(null, uploadsDir);
        }
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, unique + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

console.log('✅ Server starting...');
console.log(`📁 Database path: ${dbPath}`);
console.log(`📁 Uploads path: ${uploadsDir}`);

// ============= DATABASE SETUP =============
db.serialize(() => {
    // Tabel users
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        banned INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Tabel forum_posts
    db.run(`CREATE TABLE IF NOT EXISTS forum_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        username TEXT NOT NULL,
        message TEXT NOT NULL,
        parent_id INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Tabel news
    db.run(`CREATE TABLE IF NOT EXISTS news (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        date DATE DEFAULT CURRENT_DATE
    )`);
    
    // Tabel gallery
    db.run(`CREATE TABLE IF NOT EXISTS gallery (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        filename TEXT NOT NULL,
        caption TEXT,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Tabel members
    db.run(`CREATE TABLE IF NOT EXISTS members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        bio TEXT,
        photo TEXT
    )`);
    
    // Tabel social_media
    db.run(`CREATE TABLE IF NOT EXISTS social_media (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        platform TEXT NOT NULL,
        url TEXT NOT NULL,
        embed_code TEXT,
        caption TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Tabel music_playlist
    db.run(`CREATE TABLE IF NOT EXISTS music_playlist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        filename TEXT NOT NULL,
        filepath TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Tabel background settings
    db.run(`CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Buat Super Admin
    db.get("SELECT COUNT(*) as count FROM users WHERE role = 'super_admin'", (err, row) => {
        if (row.count === 0) {
            const salt = bcrypt.genSaltSync(10);
            db.run("INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)", 
                ['superadmin', 'superadmin@cortis.com', bcrypt.hashSync('super123', salt), 'super_admin']);
            console.log('✅ Super Admin: superadmin / super123');
        }
    });
    
    // Buat Admin biasa
    db.get("SELECT COUNT(*) as count FROM users WHERE role = 'admin'", (err, row) => {
        if (row.count === 0) {
            const salt = bcrypt.genSaltSync(10);
            db.run("INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)", 
                ['admin', 'admin@cortis.com', bcrypt.hashSync('admin123', salt), 'admin']);
            console.log('✅ Admin: admin / admin123');
        }
    });
    
    // Data contoh member
    db.get("SELECT COUNT(*) as count FROM members", (err, row) => {
        if (row.count === 0) {
            const members = [
                ['Jinwoo', 'Leader, Main Vocal', 'Sosok karismatik dengan suara emas', 'https://placehold.co/400x500/FFD1DC/2c2c3a?text=Jinwoo'],
                ['Haneul', 'Main Dancer', 'Gerakan tarian yang memukau', 'https://placehold.co/400x500/E0F7FA/2c2c3a?text=Haneul'],
                ['Sion', 'Main Rapper', 'Flow rap yang unik', 'https://placehold.co/400x500/FFF0C0/2c2c3a?text=Sion'],
                ['Yeji', 'Lead Vocal', 'Energi manis dan vokal stabil', 'https://placehold.co/400x500/D8BFD8/2c2c3a?text=Yeji']
            ];
            members.forEach(m => db.run("INSERT INTO members (name, role, bio, photo) VALUES (?, ?, ?, ?)", m));
        }
    });
    
    // Data contoh berita
    db.get("SELECT COUNT(*) as count FROM news", (err, row) => {
        if (row.count === 0) {
            const newsData = [
                ['🎉 CORTIS Comeback "Starlight"', 'Single terbaru sudah rilis di semua platform! Streaming sekarang!', '2025-06-01'],
                ['✨ CORTIS Fan Meeting Jakarta', 'Tiket fan meeting akan dijual mulai 15 Juni 2025', '2025-06-05'],
                ['🏆 CORTIS Menang Music Bank', 'Selamat untuk CORTIS atas kemenangan pertama mereka!', '2025-05-28']
            ];
            newsData.forEach(n => db.run("INSERT INTO news (title, content, date) VALUES (?, ?, ?)", n));
        }
    });
    
    // Data contoh sosial media
    db.get("SELECT COUNT(*) as count FROM social_media", (err, row) => {
        if (row.count === 0) {
            db.run("INSERT INTO social_media (platform, url, embed_code, caption) VALUES (?, ?, ?, ?)", 
                ['youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '<iframe width="100%" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ" frameborder="0" allowfullscreen></iframe>', 'CORTIS - Official MV Teaser']);
        }
    });
    
    // Data contoh forum
    db.get("SELECT COUNT(*) as count FROM forum_posts", (err, row) => {
        if (row.count === 0) {
            const forumData = [
                [1, 'superadmin', 'Selamat datang di forum CORTIS! Silakan berdiskusi di sini 💖', 0],
                [2, 'admin', 'CORTIS akan comeback bulan depan! Siapa yang sudah tidak sabar? 🔥', 0]
            ];
            forumData.forEach(f => db.run("INSERT INTO forum_posts (user_id, username, message, parent_id) VALUES (?, ?, ?, ?)", f));
        }
    });
    
    // Set default background
    db.get("SELECT COUNT(*) as count FROM settings WHERE key = 'background'", (err, row) => {
        if (row.count === 0) {
            db.run("INSERT INTO settings (key, value) VALUES (?, ?)", ['background', '/uploads/background/default-bg.jpg']);
        }
    });
});

// ============= MIDDLEWARE =============
function verifyToken(req, res, next) {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (err) {
        res.status(403).json({ error: 'Invalid token' });
    }
}

function isSuperAdmin(req, res, next) {
    if (req.user && req.user.role === 'super_admin') next();
    else res.status(403).json({ error: 'Super Admin access required' });
}

function isAdminOrSuper(req, res, next) {
    if (req.user && (req.user.role === 'admin' || req.user.role === 'super_admin')) next();
    else res.status(403).json({ error: 'Admin access required' });
}

// ============= AUTH API =============
app.post('/api/register', async (req, res) => {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ error: 'Semua field harus diisi' });
    if (password.length < 4) return res.status(400).json({ error: 'Password minimal 4 karakter' });
    
    const hashedPassword = await bcrypt.hash(password, 10);
    db.run("INSERT INTO users (username, email, password) VALUES (?, ?, ?)", [username, email, hashedPassword], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE')) return res.status(400).json({ error: 'Username atau email sudah terdaftar' });
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, message: 'Registrasi berhasil! Silakan login.' });
    });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username dan password wajib diisi' });
    
    db.get("SELECT * FROM users WHERE username = ? OR email = ?", [username, username], async (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(401).json({ error: 'Username atau password salah' });
        
        if (user.banned === 1) {
            return res.status(403).json({ error: 'Akun Anda telah diblokir oleh admin.' });
        }
        
        const valid = await bcrypt.compare(password, user.password);
        if (!valid) return res.status(401).json({ error: 'Username atau password salah' });
        
        const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
        res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
        res.json({ success: true, user: { username: user.username, role: user.role } });
    });
});

app.post('/api/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ success: true });
});

app.get('/api/me', verifyToken, (req, res) => {
    res.json({ user: req.user });
});

// ============= BACKGROUND API =============
app.get('/api/settings/background', (req, res) => {
    db.get("SELECT value FROM settings WHERE key = 'background'", (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ background: row ? row.value : '/uploads/background/default-bg.jpg' });
    });
});

app.post('/api/settings/background', verifyToken, isSuperAdmin, upload.single('background'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const backgroundPath = `/uploads/background/${req.file.filename}`;
    db.run("UPDATE settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = 'background'", [backgroundPath], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, background: backgroundPath });
    });
});

// ============= FORUM API =============
app.get('/api/forum', (req, res) => {
    db.all("SELECT * FROM forum_posts ORDER BY created_at ASC", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.get('/api/forum/search', (req, res) => {
    const { q } = req.query;
    if (!q) {
        return db.all("SELECT * FROM forum_posts ORDER BY created_at ASC", (err, rows) => {
            res.json(rows || []);
        });
    }
    const searchTerm = `%${q}%`;
    db.all("SELECT * FROM forum_posts WHERE message LIKE ? OR username LIKE ? ORDER BY created_at DESC", 
        [searchTerm, searchTerm], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.post('/api/forum', verifyToken, (req, res) => {
    const { message, parent_id } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ error: 'Pesan kosong' });
    const parentId = parent_id || 0;
    db.run("INSERT INTO forum_posts (user_id, username, message, parent_id) VALUES (?, ?, ?, ?)", 
        [req.user.id, req.user.username, message.trim(), parentId], 
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        });
});

app.delete('/api/forum/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'super_admin' && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Hanya admin yang bisa menghapus postingan' });
    }
    db.run("DELETE FROM forum_posts WHERE id = ? OR parent_id = ?", [req.params.id, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ deleted: true });
    });
});

// ============= NEWS API =============
app.get('/api/news', (req, res) => {
    db.all("SELECT * FROM news ORDER BY date DESC", (err, rows) => {
        res.json(rows || []);
    });
});

app.get('/api/news/search', (req, res) => {
    const { q } = req.query;
    if (!q) {
        return db.all("SELECT * FROM news ORDER BY date DESC", (err, rows) => {
            res.json(rows || []);
        });
    }
    const searchTerm = `%${q}%`;
    db.all("SELECT * FROM news WHERE title LIKE ? OR content LIKE ? ORDER BY date DESC", 
        [searchTerm, searchTerm], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.get('/api/news/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.get("SELECT * FROM news WHERE id = ?", req.params.id, (err, row) => {
        if (err || !row) return res.status(404).json({ error: 'Not found' });
        res.json(row);
    });
});

app.post('/api/news', verifyToken, isAdminOrSuper, (req, res) => {
    const { title, content, date } = req.body;
    if (!title || !content) return res.status(400).json({ error: 'Judul dan konten wajib diisi' });
    db.run("INSERT INTO news (title, content, date) VALUES (?, ?, ?)", [title, content, date || new Date().toISOString().split('T')[0]], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID });
    });
});

app.put('/api/news/:id', verifyToken, isAdminOrSuper, (req, res) => {
    const { title, content, date } = req.body;
    if (!title || !content) return res.status(400).json({ error: 'Judul dan konten wajib diisi' });
    db.run("UPDATE news SET title = ?, content = ?, date = ? WHERE id = ?", [title, content, date, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ updated: req.params.id });
    });
});

app.delete('/api/news/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.run("DELETE FROM news WHERE id = ?", req.params.id);
    res.json({ deleted: true });
});

// ============= GALLERY API =============
app.get('/api/gallery', (req, res) => {
    db.all("SELECT * FROM gallery ORDER BY uploaded_at DESC", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.get('/api/gallery/search', (req, res) => {
    const { q } = req.query;
    if (!q) {
        return db.all("SELECT * FROM gallery ORDER BY uploaded_at DESC", (err, rows) => {
            res.json(rows || []);
        });
    }
    const searchTerm = `%${q}%`;
    db.all("SELECT * FROM gallery WHERE title LIKE ? OR caption LIKE ? ORDER BY uploaded_at DESC", 
        [searchTerm, searchTerm], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.get('/api/gallery/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.get("SELECT * FROM gallery WHERE id = ?", req.params.id, (err, row) => {
        if (err || !row) return res.status(404).json({ error: 'Not found' });
        res.json(row);
    });
});

app.post('/api/gallery/upload', verifyToken, isAdminOrSuper, upload.single('gallery'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const { title, caption } = req.body;
    db.run("INSERT INTO gallery (title, filename, caption) VALUES (?, ?, ?)", 
        [title || req.file.filename, req.file.filename, caption || ''], 
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, url: `/uploads/gallery/${req.file.filename}` });
        });
});

app.put('/api/gallery/:id', verifyToken, isAdminOrSuper, (req, res) => {
    const { title, caption } = req.body;
    db.run("UPDATE gallery SET title = ?, caption = ? WHERE id = ?", [title, caption, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ updated: req.params.id });
    });
});

app.delete('/api/gallery/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.get("SELECT filename FROM gallery WHERE id = ?", req.params.id, (err, row) => {
        if (row && row.filename) {
            const filepath = path.join(uploadsDir, 'gallery', row.filename);
            if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
        }
        db.run("DELETE FROM gallery WHERE id = ?", req.params.id);
        res.json({ deleted: true });
    });
});

// ============= MEMBERS API =============
app.get('/api/members', (req, res) => {
    db.all("SELECT * FROM members", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.get('/api/members/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.get("SELECT * FROM members WHERE id = ?", [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Member not found' });
        res.json(row);
    });
});

app.post('/api/members', verifyToken, isAdminOrSuper, (req, res) => {
    const { name, role, bio, photo } = req.body;
    if (!name || !role) return res.status(400).json({ error: 'Nama dan role wajib diisi' });
    const defaultPhoto = 'https://placehold.co/400x500/cccccc/555?text=' + encodeURIComponent(name);
    db.run("INSERT INTO members (name, role, bio, photo) VALUES (?, ?, ?, ?)",
        [name, role, bio || '', photo || defaultPhoto],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        });
});

app.put('/api/members/:id', verifyToken, isAdminOrSuper, (req, res) => {
    const { name, role, bio, photo } = req.body;
    if (!name || !role) return res.status(400).json({ error: 'Nama dan role wajib diisi' });
    db.run("UPDATE members SET name = ?, role = ?, bio = ?, photo = ? WHERE id = ?",
        [name, role, bio || '', photo || '', req.params.id],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ updated: req.params.id });
        });
});

app.delete('/api/members/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.run("DELETE FROM members WHERE id = ?", req.params.id);
    res.json({ deleted: true });
});

// ============= SOCIAL MEDIA API =============
app.get('/api/social', (req, res) => {
    db.all("SELECT * FROM social_media ORDER BY created_at DESC", (err, rows) => {
        res.json(rows || []);
    });
});

app.get('/api/social/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.get("SELECT * FROM social_media WHERE id = ?", req.params.id, (err, row) => {
        if (err || !row) return res.status(404).json({ error: 'Not found' });
        res.json(row);
    });
});

app.post('/api/social', verifyToken, isAdminOrSuper, (req, res) => {
    const { platform, url, embed_code, caption } = req.body;
    if (!platform || !url) return res.status(400).json({ error: 'Platform dan URL wajib diisi' });
    db.run("INSERT INTO social_media (platform, url, embed_code, caption) VALUES (?, ?, ?, ?)", 
        [platform, url, embed_code || '', caption || ''], 
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        });
});

app.put('/api/social/:id', verifyToken, isAdminOrSuper, (req, res) => {
    const { platform, url, embed_code, caption } = req.body;
    db.run("UPDATE social_media SET platform = ?, url = ?, embed_code = ?, caption = ? WHERE id = ?", 
        [platform, url, embed_code || '', caption || '', req.params.id], 
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ updated: req.params.id });
        });
});

app.delete('/api/social/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.run("DELETE FROM social_media WHERE id = ?", req.params.id);
    res.json({ deleted: true });
});

// ============= MUSIC API =============
app.get('/api/music', (req, res) => {
    db.all("SELECT * FROM music_playlist ORDER BY created_at DESC", (err, rows) => {
        res.json(rows || []);
    });
});

app.get('/api/music/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.get("SELECT * FROM music_playlist WHERE id = ?", req.params.id, (err, row) => {
        if (err || !row) return res.status(404).json({ error: 'Not found' });
        res.json(row);
    });
});

app.post('/api/music/upload', verifyToken, isAdminOrSuper, upload.single('music'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const title = req.body.title || req.file.filename.replace('.mp3', '').replace(/_/g, ' ');
    const filepath = `/uploads/music/${req.file.filename}`;
    db.run("INSERT INTO music_playlist (title, filename, filepath) VALUES (?, ?, ?)", 
        [title, req.file.filename, filepath], 
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        });
});

app.put('/api/music/:id', verifyToken, isAdminOrSuper, (req, res) => {
    const { title } = req.body;
    db.run("UPDATE music_playlist SET title = ? WHERE id = ?", [title, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ updated: req.params.id });
    });
});

app.delete('/api/music/:id', verifyToken, isAdminOrSuper, (req, res) => {
    db.get("SELECT filename FROM music_playlist WHERE id = ?", req.params.id, (err, row) => {
        if (row && row.filename) {
            const filepath = path.join(uploadsDir, 'music', row.filename);
            if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
        }
        db.run("DELETE FROM music_playlist WHERE id = ?", req.params.id);
        res.json({ deleted: true });
    });
});

// ============= USER MANAGEMENT API =============
app.get('/api/admin/users', verifyToken, isSuperAdmin, (req, res) => {
    db.all("SELECT id, username, email, role, banned, created_at FROM users ORDER BY id", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.put('/api/admin/users/:id/role', verifyToken, isSuperAdmin, (req, res) => {
    const { role } = req.body;
    if (!role || (role !== 'super_admin' && role !== 'admin' && role !== 'user')) {
        return res.status(400).json({ error: 'Role harus super_admin, admin, atau user' });
    }
    
    db.get("SELECT COUNT(*) as count FROM users WHERE role = 'super_admin'", (err, row) => {
        if (row.count === 1) {
            db.get("SELECT role FROM users WHERE id = ?", [req.params.id], (err, userRow) => {
                if (userRow && userRow.role === 'super_admin' && role !== 'super_admin') {
                    return res.status(400).json({ error: 'Tidak bisa mengubah role super admin terakhir!' });
                }
                updateRole();
            });
        } else {
            updateRole();
        }
    });
    
    function updateRole() {
        db.run("UPDATE users SET role = ? WHERE id = ?", [role, req.params.id], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ error: 'User not found' });
            res.json({ success: true, message: `Role user berhasil diubah menjadi ${role}` });
        });
    }
});

app.put('/api/admin/users/:id/ban', verifyToken, isSuperAdmin, (req, res) => {
    const { banned } = req.body;
    
    db.get("SELECT role FROM users WHERE id = ?", [req.params.id], (err, userRow) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!userRow) return res.status(404).json({ error: 'User not found' });
        
        if (userRow.role === 'super_admin') {
            return res.status(400).json({ error: 'Tidak bisa ban Super Admin!' });
        }
        
        db.run("UPDATE users SET banned = ? WHERE id = ?", [banned ? 1 : 0, req.params.id], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, message: banned ? 'User berhasil di-ban' : 'User berhasil di-unban' });
        });
    });
});

app.delete('/api/admin/users/:id', verifyToken, isSuperAdmin, (req, res) => {
    const userId = req.params.id;
    
    db.get("SELECT role FROM users WHERE id = ?", [userId], (err, userRow) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!userRow) return res.status(404).json({ error: 'User not found' });
        
        if (userRow.role === 'super_admin') {
            return res.status(400).json({ error: 'Tidak bisa menghapus Super Admin!' });
        }
        
        db.run("DELETE FROM forum_posts WHERE user_id = ?", [userId], (err) => {
            if (err) console.error('Error deleting user posts:', err);
        });
        
        db.run("DELETE FROM users WHERE id = ?", [userId], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, message: 'User dan semua postingannya berhasil dihapus' });
        });
    });
});

// ============= STATS API =============
app.get('/api/stats', verifyToken, (req, res) => {
    let stats = {};
    let count = 0;
    const totalItems = 7;
    const done = () => { count++; if (count === totalItems) res.json(stats); };
    
    db.get("SELECT COUNT(*) as c FROM forum_posts WHERE parent_id = 0", (err, row) => { stats.forumPosts = row.c; done(); });
    db.get("SELECT COUNT(*) as c FROM news", (err, row) => { stats.news = row.c; done(); });
    db.get("SELECT COUNT(*) as c FROM gallery", (err, row) => { stats.gallery = row.c; done(); });
    db.get("SELECT COUNT(*) as c FROM members", (err, row) => { stats.members = row.c; done(); });
    db.get("SELECT COUNT(*) as c FROM social_media", (err, row) => { stats.social = row.c; done(); });
    db.get("SELECT COUNT(*) as c FROM music_playlist", (err, row) => { stats.music = row.c; done(); });
    
    if (req.user.role === 'super_admin') {
        db.get("SELECT COUNT(*) as c FROM users", (err, row) => { stats.users = row.c; done(); });
    } else {
        stats.users = '🔒';
        done();
    }
});

// ============= SERVE FRONTEND (Untuk Production) =============
if (process.env.NODE_ENV === 'production') {
    app.get('*', (req, res) => {
        if (!req.path.startsWith('/api')) {
            res.sendFile(path.join(__dirname, 'public', 'index.html'));
        }
    });
}

// ============= START SERVER =============
app.listen(PORT, () => {
    console.log(`\n✅ Server berjalan di http://localhost:${PORT}`);
    console.log(`👑 Super Admin: superadmin / super123`);
    console.log(`🔐 Admin: admin / admin123`);
    console.log(`📁 Upload path: ${uploadsDir}`);
    console.log(`📁 Database path: ${dbPath}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}\n`);
});