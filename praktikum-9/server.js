require("dotenv").config();
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const path = require("path");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(function (req, res, next) {
    console.log(req.method + " " + req.url);
    next();
});

app.use(express.json());

// Session: dipasang tepat setelah express.json(), sebelum static & route
app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: "lax",
            maxAge: 1000 * 60 * 60, // 1 jam
        },
    })
);

app.use(express.static(path.join(__dirname, "public")));

// ==========================================
// VALIDASI PENDAFTARAN & PASSWORD
// ==========================================
function validasiDaftar(body) {
    const galat = {};
    const bersih = {};

    if (typeof body.username !== "string" || body.username.trim() === "") {
        galat.username = "Username wajib diisi";
    } else if (!/^[a-zA-Z0-9_]{3,30}$/.test(body.username.trim())) {
        galat.username = "Username 3 sampai 30 karakter: huruf, angka, atau garis bawah";
    } else {
        bersih.username = body.username.trim();
    }

    // Password TIDAK di-trim karena spasi boleh menjadi bagian dari password
    if (typeof body.password !== "string" || body.password === "") {
        galat.password = "Password wajib diisi";
    } else if (body.password.length < 8 || body.password.length > 72) {
        galat.password = "Password harus 8 sampai 72 karakter";
    } else {
        bersih.password = body.password;
    }

    return { galat: galat, bersih: bersih };
}

function adaGalat(galat) {
    return Object.keys(galat).length > 0;
}

// ==========================================
// ENDPOINT AUTENTIKASI
// ==========================================

// POST /api/register
app.post("/api/register", async function (req, res, next) {
    const { galat, bersih } = validasiDaftar(req.body || {});
    if (adaGalat(galat)) {
        return res.status(400).json({ error: "Data tidak valid", detail: galat });
    }

    try {
        const hash = await bcrypt.hash(bersih.password, 10);
        const [hasil] = await pool.query(
            "INSERT INTO users (username, password_hash) VALUES (?, ?)",
            [bersih.username, hash]
        );
        res.status(201).json({ id: hasil.insertId, username: bersih.username });
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                error: "Username sudah dipakai",
                detail: { username: "Username sudah dipakai" },
            });
        }
        next(err);
    }
});

// POST /api/login
app.post("/api/login", async function (req, res, next) {
    const { username, password } = req.body || {};
    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        username === "" ||
        password === ""
    ) {
        return res.status(400).json({ error: "Username dan password wajib diisi" });
    }

    try {
        const [rows] = await pool.query(
            "SELECT id, username, password_hash FROM users WHERE username = ?",
            [username]
        );

        // Pesan yang sama untuk "username tidak ada" dan "password salah"
        const cocok =
            rows.length > 0 && (await bcrypt.compare(password, rows[0].password_hash));
        if (!cocok) {
            return res.status(401).json({ error: "Username atau password salah" });
        }

        req.session.userId = rows[0].id;
        req.session.username = rows[0].username;
        res.json({ id: rows[0].id, username: rows[0].username });
    } catch (err) {
        next(err);
    }
});

// GET /api/saya
app.get("/api/saya", function (req, res) {
    if (!req.session.userId) {
        return res.status(401).json({ error: "Belum login" });
    }
    res.json({ id: req.session.userId, username: req.session.username });
});

// POST /api/logout
app.post("/api/logout", function (req, res, next) {
    req.session.destroy(function (err) {
        if (err) return next(err);
        res.clearCookie("connect.sid");
        res.status(204).end();
    });
});

// PUT /api/password (Tantangan opsional B.6)
app.put("/api/password", async function (req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: "Belum login" });
    }

    const { passwordLama, passwordBaru } = req.body || {};
    const galat = {};

    if (typeof passwordLama !== "string" || passwordLama === "") {
        galat.passwordLama = "Password lama wajib diisi";
    }
    if (typeof passwordBaru !== "string" || passwordBaru === "") {
        galat.passwordBaru = "Password baru wajib diisi";
    } else if (passwordBaru.length < 8 || passwordBaru.length > 72) {
        galat.passwordBaru = "Password baru harus 8 sampai 72 karakter";
    }

    if (adaGalat(galat)) {
        return res.status(400).json({ error: "Data tidak valid", detail: galat });
    }

    try {
        const [rows] = await pool.query(
            "SELECT password_hash FROM users WHERE id = ?",
            [req.session.userId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ error: "Pengguna tidak ditemukan" });
        }

        const cocok = await bcrypt.compare(passwordLama, rows[0].password_hash);
        if (!cocok) {
            return res.status(401).json({
                error: "Password lama salah",
                detail: { passwordLama: "Password lama salah" },
            });
        }

        const hashBaru = await bcrypt.hash(passwordBaru, 10);
        await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [
            hashBaru,
            req.session.userId,
        ]);

        res.json({ pesan: "Password berhasil diperbarui" });
    } catch (err) {
        next(err);
    }
});

// ==========================================
// MIDDLEWARE 404 & PENANGKAP GALAT
// ==========================================
app.use(function (req, res) {
    res.status(404).json({ error: "Rute tidak ditemukan: " + req.method + " " + req.url });
});

app.use(function (err, req, res, next) {
    console.error(err);
    const status = err.status || 500;
    const pesan = status === 500 ? "Terjadi kesalahan pada server" : "Request tidak valid";
    res.status(status).json({ error: pesan });
});

app.listen(PORT, function () {
    console.log("Server berjalan di http://localhost:" + PORT);
});