const express = require("express");
const app = express();
const PORT = 3000;

app.use(function (req, res, next) { 
    const jam = new Date().toLocaleTimeString("id-ID"); 
    console.log(jam + "  " + req.method + "  " + req.url);
    next();
});

app.use(express.json()); 

let catatan = [{ id: 1, judul: "Belajar Express" }];
let idBerikutnya = 2; 

app.get("/api/catatan", function (req, res) {
    res.json(catatan);
}); 
app.get("/api/catatan/:id", function (req, res) { 
     const id = parseInt(req.params.id);
     const item = catatan.find(function (c) {
         return c.id === id;
        });
         if (!item) {
             return res.status(404).json({ error: "Catatan tidak ditemukan" });
            }
            res.json(item);
        }); 

app.post("/api/catatan", function (req, res) { 
    const judul = req.body && req.body.judul;
    if (!judul) {
        return res.status(400).json({ error: "Field 'judul' wajib diisi" });
    }
    const baru = { id: idBerikutnya++, judul: judul }; 
    catatan.push(baru);
    res.status(201).json(baru);
});

app.get("/", function (req, res) {
    res.send("Halo dari Express!");
});

app.get("/api/salam", function (req, res) {
    res.json({
        pesan: "Halo dari API",
        waktu: new Date().toISOString()
    });
});

app.get("/api/salam/:nama", function (req, res) {
    res.json({
        pesan: `Halo, ${req.params.nama}!`,
    });
});
app.get("/api/hitung", function (req, res) {
    const a = parseFloat(req.query.a);
    const b = parseFloat(req.query.b);
    if (isNaN(a) || isNaN(b)) {
        res.status(400).json({ error: "Parameter a dan b harus berupa angka." });
    }
    res.json({ a: a, b: b, hasil: a + b });
});

app.listen(PORT, function () {
    console.log("Server berjalan di http://localhost:" + PORT);
});
