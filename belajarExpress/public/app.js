const tabel = document.querySelector("#isi-tabel");
const form = document.querySelector("#form-mhs");
const statusEl = document.querySelector("#status");

const inputNim = document.querySelector("#nim");
const inputNama = document.querySelector("#nama");
const inputProdi = document.querySelector("#prodi");

let nimDiedit = null;

// ---------- Pesan di halaman ----------

function tampilStatus(teks, sukses) {
    statusEl.textContent = teks;
    statusEl.className = "status " + (sukses ? "sukses" : "gagal");
}

function bersihkanGalat() {
    ["nim", "nama", "prodi"].forEach(function (field) {
        document.querySelector("#galat-" + field).textContent = "";
    });
}

function tampilGalat(detail) {
    for (const field in detail) {
        const el = document.querySelector("#galat-" + field);

        if (el) {
            el.textContent = detail[field];
        }
    }
}

// ---------- Fungsi request API ----------

async function kirim(url, method, data) {
    const opsi = {
        method: method,
        headers: {}
    };

    if (data) {
        opsi.headers["Content-Type"] = "application/json";
        opsi.body = JSON.stringify(data);
    }

    let res;

    try {
        res = await fetch(url, opsi);
    } catch (err) {
        return {
            ok: false,
            status: 0,
            isi: {
                error: "Server tidak dapat dihubungi"
            }
        };
    }

    const isi = res.status === 204 ? null : await res.json();

    return {
        ok: res.ok,
        status: res.status,
        isi: isi
    };
}

// ---------- Membuat tabel ----------

function buatSel(teks) {
    const td = document.createElement("td");
    td.textContent = teks;
    return td;
}

function buatTombol(teks, aksi) {
    const btn = document.createElement("button");

    btn.type = "button";
    btn.textContent = teks;
    btn.addEventListener("click", aksi);

    return btn;
}

function buatBaris(m) {
    const tr = document.createElement("tr");

    tr.appendChild(buatSel(m.nim));
    tr.appendChild(buatSel(m.nama));
    tr.appendChild(buatSel(m.prodi));

    const aksi = document.createElement("td");

    aksi.appendChild(
        buatTombol("Ubah", function () {
            mulaiUbah(m);
        })
    );

    aksi.appendChild(
        buatTombol("Hapus", function () {
            hapus(m);
        })
    );

    tr.appendChild(aksi);

    return tr;
}

// ---------- Menampilkan daftar mahasiswa ----------

async function muatDaftar() {
    const hasil = await kirim("/api/mahasiswa", "GET");

    if (!hasil.ok) {
        tampilStatus(hasil.isi.error, false);
        return;
    }

    tabel.replaceChildren();

    hasil.isi.forEach(function (m) {
        tabel.appendChild(buatBaris(m));
    });
}

// ---------- Mode tambah dan ubah ----------

function mulaiUbah(m) {
    bersihkanGalat();

    nimDiedit = m.nim;

    inputNim.value = m.nim;
    inputNim.readOnly = true;

    inputNama.value = m.nama;
    inputProdi.value = m.prodi;

    document.querySelector("#judul-form").textContent = "Ubah Mahasiswa";

    document.querySelector("#btn-simpan").textContent = "Perbarui";

    document.querySelector("#btn-batal").hidden = false;
}

function kembaliModeTambah() {
    nimDiedit = null;

    form.reset();

    inputNim.readOnly = false;

    document.querySelector("#judul-form").textContent = "Tambah Mahasiswa";

    document.querySelector("#btn-simpan").textContent = "Simpan";

    document.querySelector("#btn-batal").hidden = true;
}

// ---------- Tombol batal ----------

document.querySelector("#btn-batal").addEventListener("click", function () {
    bersihkanGalat();
    kembaliModeTambah();
});

// ---------- Simpan dan perbarui ----------

form.addEventListener("submit", async function (event) {
    event.preventDefault();

    bersihkanGalat();

    const data = {
        nim: inputNim.value,
        nama: inputNama.value,
        prodi: inputProdi.value
    };

    let hasil;

    if (nimDiedit === null) {
        // Mode tambah
        hasil = await kirim("/api/mahasiswa", "POST", data);
    } else {
        // Mode ubah
        hasil = await kirim("/api/mahasiswa/" + nimDiedit, "PUT", data);
    }

    if (hasil.ok) {
        tampilStatus(
            nimDiedit === null ? "Data ditambahkan" : "Data diperbarui",
            true
        );

        kembaliModeTambah();

        await muatDaftar();
    } else {
        tampilStatus(hasil.isi.error, false);

        if (hasil.isi.detail) {
            tampilGalat(hasil.isi.detail);
        }
    }
});

// ---------- Hapus mahasiswa ----------

async function hapus(m) {
    if (!confirm("Hapus " + m.nama + " (" + m.nim + ")?")) {
        return;
    }

    const hasil = await kirim("/api/mahasiswa/" + m.nim, "DELETE");

    if (hasil.ok) {
        tampilStatus("Data dihapus", true);

        await muatDaftar();
    } else {
        tampilStatus(hasil.isi.error, false);
    }
}

// ---------- Jalankan saat halaman dibuka ----------

muatDaftar();