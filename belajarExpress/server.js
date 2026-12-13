require("dotenv").config(); // harus baris pertama: memuat isi .env ke process.env
const express = require("express");
const path = require("path");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.static(path.join(__dirname, "public")));

// Middleware Logger
app.use(function (req, res, next) {
    console.log(req.method + " " + req.url);
    next();
});

// Middleware Body Parser JSON
app.use(express.json());

// ==========================================
// 1. RUTE API CATATAN (KODE LAMA ANDA)
// ==========================================
app.get("/api/catatan", async function (req, res, next) {
    try {
        const [rows] = await pool.query("SELECT id, judul, dibuat FROM catatan ORDER BY id");
        res.json(rows);
    } catch (err) {
        next(err);
    }
});

app.get("/api/catatan/:id", async function (req, res, next) {
    try {
        const [rows] = await pool.query(
            "SELECT id, judul, dibuat FROM catatan WHERE id = ?",
            [req.params.id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ error: "Catatan tidak ditemukan" });
        }
        res.json(rows[0]);
    } catch (err) {
        next(err);
    }
});

app.post("/api/catatan", async function (req, res, next) {
    try {
        const judul = req.body && req.body.judul;
        if (!judul) {
            return res.status(400).json({ error: "Field 'judul' wajib diisi" });
        }
        const [hasil] = await pool.query("INSERT INTO catatan (judul) VALUES (?)", [judul]);
        res.status(201).json({ id: hasil.insertId, judul: judul });
    } catch (err) {
        next(err);
    }
});

app.put("/api/catatan/:id", async function (req, res, next) {
    try {
        const judul = req.body && req.body.judul;
        if (!judul) {
            return res.status(400).json({ error: "Field 'judul' wajib diisi" });
        }
        const [hasil] = await pool.query(
            "UPDATE catatan SET judul = ? WHERE id = ?",
            [judul, req.params.id]
        );
        if (hasil.affectedRows === 0) {
            return res.status(404).json({ error: "Catatan tidak ditemukan" });
        }
        res.json({ id: Number(req.params.id), judul: judul });
    } catch (err) {
        next(err);
    }
});

app.delete("/api/catatan/:id", async function (req, res, next) {
    try {
        const [hasil] = await pool.query("DELETE FROM catatan WHERE id = ?", [req.params.id]);
        if (hasil.affectedRows === 0) {
            return res.status(404).json({ error: "Catatan tidak ditemukan" });
        }
        res.status(204).end();
    } catch (err) {
        next(err);
    }
});

function validasi(body, cekNim) {
    const galat = {};
    const bersih = {};
    if (cekNim) {
        if (typeof body.nim !== "string" || body.nim.trim() === "") {
            galat.nim = "NIM wajib diisi";
        } else if (!/^\d{7,15}$/.test(body.nim.trim())) {
            galat.nim = "NIM harus berupa 7 sampai 15 digit angka";
        } else {
            bersih.nim = body.nim.trim();
        }
    }
    if (typeof body.nama !== "string" || body.nama.trim() === "") {
        galat.nama = "Nama wajib diisi";

    } else if (body.nama.trim().length < 3 || body.nama.trim().length > 100) {
        galat.nama = "Nama harus 3 sampai 100 karakter";
    } else {
        bersih.nama = body.nama.trim();
    }
    const prodi = body.prodi === undefined || body.prodi === "" ? "Sains Data" :
        body.prodi;
    if (typeof prodi !== "string" || prodi.trim().length > 50) {
        galat.prodi = "Prodi harus berupa teks, maksimal 50 karakter";
    } else {
        bersih.prodi = prodi.trim();
    }
    return { galat: galat, bersih: bersih };
}
function adaGalat(galat) {
    return Object.keys(galat).length > 0;
}

// ==========================================
// 2. RUTE API MAHASISWA (RUTE BARU B.7)
// ==========================================

// GET /api/mahasiswa (Daftar semua / Filter by prodi)
app.get("/api/mahasiswa", async function (req, res, next) {
    try {
        const prodi = req.query.prodi;
        let rows;
        if (prodi) {
            [rows] = await pool.query(
                "SELECT id, nim, nama, prodi FROM mahasiswa WHERE prodi = ? ORDER BY nim",
                [prodi]
            );
        } else {
            [rows] = await pool.query(
                "SELECT id, nim, nama, prodi FROM mahasiswa ORDER BY nim"
            );
        }
        res.json(rows);
    } catch (err) {
        next(err);
    }
});

// GET /api/mahasiswa/:nim (Ambil 1 data berdasarkan NIM)
app.get("/api/mahasiswa/:nim", async function (req, res, next) {
    try {
        const [rows] = await pool.query(
            "SELECT id, nim, nama, prodi FROM mahasiswa WHERE nim = ?",
            [req.params.nim]
        );
        if (rows.length === 0) {
            return res.status(404).json({ error: "Mahasiswa dengan NIM tersebut tidak ditemukan" });
        }
        res.json(rows[0]);
    } catch (err) {
        next(err);
    }
});

// POST /api/mahasiswa (Tambah data mahasiswa)
app.post("/api/mahasiswa", async function (req, res) {
    const { galat, bersih } = validasi(req.body || {}, true);
    if (adaGalat(galat)) {
        return res.status(400).json({ error: "Data tidak valid", detail: galat });
    }
    try {
        const [hasil] = await pool.query(
            "INSERT INTO mahasiswa (nim, nama, prodi) VALUES (?, ?, ?)",
            [bersih.nim, bersih.nama, bersih.prodi]
        );
        res.status(201).json({
            id: hasil.insertId, nim: bersih.nim, nama: bersih.nama,
            prodi: bersih.prodi
        });
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                error: "NIM sudah terdaftar", detail: {
                    nim: "NIM sudah terdaftar" } });
                }
                throw err;
            }
    });

// PUT /api/mahasiswa/:nim (Ubah nama dan prodi)
app.put("/api/mahasiswa/:nim", async function (req, res, next) {
    const body = req.body || {};
    if (!body.nama) {
        return res.status(400).json({ error: "Field 'nama' wajib diisi" });
    }

    const prodi = body.prodi || "Sains Data";

    try {
        const [hasil] = await pool.query(
            "UPDATE mahasiswa SET nama = ?, prodi = ? WHERE nim = ?",
            [body.nama, prodi, req.params.nim]
        );

        if (hasil.affectedRows === 0) {
            return res.status(404).json({ error: "Mahasiswa dengan NIM tersebut tidak ditemukan" });
        }

        res.json({
            nim: req.params.nim,
            nama: body.nama,
            prodi: prodi
        });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/mahasiswa/:nim (Hapus data mahasiswa)
app.delete("/api/mahasiswa/:nim", async function (req, res, next) {
    try {
        const [hasil] = await pool.query("DELETE FROM mahasiswa WHERE nim = ?", [req.params.nim]);
        if (hasil.affectedRows === 0) {
            return res.status(404).json({ error: "Mahasiswa dengan NIM tersebut tidak ditemukan" });
        }
        res.status(204).end();
    } catch (err) {
        next(err);
    }
});

// ==========================================
// 3. MIDDLEWARE 404 & PENANGKAP GALAT
// ==========================================
app.use(function (req, res) {
    res.status(404).json({
        error: "Rute tidak ditemukan: " + req.method + " " + req.url
    });
});

// Penangkap galat: dikenali dari empat parameter (err, req, res, next)
app.use(function (err, req, res, next) {
    console.error(err);
    const status = err.status || 500;
    const pesan = status === 500 ? "Terjadi kesalahan pada server" : "Request tidak valid";
    res.status(status).json({ error: pesan });
});

// ==========================================
// 4. JALANKAN SERVER
// ==========================================
app.listen(PORT, function () {
    console.log("Server berjalan di http://localhost:" + PORT);
});