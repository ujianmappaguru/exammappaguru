"use strict";
// =====================================================================
//  ABSEN UJIAN (admin)  -  "Cetak Hadir Versi 2" di menu Cetak Hadir & BA
//
//  Satu berkas absen LANDSCAPE untuk BANYAK hari ujian (hemat kertas).
//  Kolom: No. | Nama / NISN | Kelas | TTD MAPEL (1, 2, 3, ... n)
//  Judul tiap kolom TTD MAPEL berisi nama mapel + tanggal, DIISI MANUAL oleh admin.
//  Jumlah kolom mapel diatur admin (1 sampai 12). Tanpa TTD pengawas.
//
//  Hanya frontend: memakai data kelas/siswa, kop sekolah, dan pratinjau cetak
//  yang sudah ada di cetak.js (tidak ada SQL baru).
//  Isian terakhir diingat di perangkat ini (localStorage).
// =====================================================================

const AU_KUNCI = "au_isian";
const AU_MAKS_KOLOM = 12;

(function pasangGayaAbsen() {
  if (document.getElementById("gaya-absen-ujian")) return;
  const st = document.createElement("style");
  st.id = "gaya-absen-ujian";
  st.textContent = `
.cetak-kertas.land{width:297mm}
.cetak-hal.au{min-height:210mm}
.cetak-hal.au .cetak-judul{margin-bottom:1.5mm}
.cetak-hal.au .cetak-sub{margin:0 0 3mm}
.cetak-hal.au .kop{margin-bottom:3mm}
.cetak-hal .cetak-tabel.au-t{table-layout:fixed;width:100%}
.cetak-hal .cetak-tabel.au-t thead{display:table-header-group}
.cetak-hal .cetak-tabel.au-t tr{break-inside:avoid;page-break-inside:avoid}
.cetak-hal .cetak-tabel.au-t th{padding:1mm 1.2mm!important;font-size:10pt!important;line-height:1.25!important;vertical-align:middle!important}
.cetak-hal .cetak-tabel.au-t th.au-mp{font-size:var(--au-fs,9pt)!important;height:13mm;font-weight:400!important}
.cetak-hal .au-m{display:block;font-weight:700}
.cetak-hal .au-tg{display:block;font-size:.95em}
.cetak-hal .au-tt{display:block;border-bottom:1px dotted #000;height:1em;margin:1.2mm 1.5mm 0}
.cetak-hal .cetak-tabel.au-t td{height:9.5mm;padding:.6mm 1.8mm!important;font-size:10pt!important;vertical-align:middle!important}
.cetak-hal .cetak-tabel.au-t td.nm{text-align:left!important;overflow-wrap:anywhere}
.cetak-hal .cetak-tabel.au-t td.nm .au-nisn{display:block;font-size:8.5pt!important;color:#000!important;line-height:1.2!important}
.au-baris{display:grid;grid-template-columns:5.5rem minmax(0,1fr) 11.5rem auto;gap:.5rem;align-items:center;margin-bottom:.5rem}
.au-baris .au-no{font-weight:700}
@media (max-width:700px){.au-baris{grid-template-columns:1fr 1fr;}.au-baris .au-no{grid-column:1/-1}}
/* HP / layar sempit: halaman pratinjau tetap selebar kertas landscape dan bisa digeser ke samping (hasil cetak tidak berubah) */
@media screen and (max-width:900px){
  .cetak-kertas.land{width:auto;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}
  .cetak-hal.au{width:297mm;flex:none;box-sizing:border-box;min-height:0}
}
@media print{.cetak-hal.au{width:auto!important}}
`;
  document.head.appendChild(st);
})();

function auDefault() {
  return { judul: "ABSEN UJIAN", sub: null, kop: true, kolom: Array.from({ length: 5 }, () => ({ mapel: "", tgl: "" })) };
}

function auMuat() {
  const d = auDefault();
  try {
    const o = JSON.parse(localStorage.getItem(AU_KUNCI) || "null");
    if (!o || typeof o !== "object") return d;
    if (typeof o.judul === "string") d.judul = o.judul;
    if (typeof o.sub === "string") d.sub = o.sub;
    if (typeof o.kop === "boolean") d.kop = o.kop;
    if (Array.isArray(o.kolom) && o.kolom.length) {
      d.kolom = o.kolom.slice(0, AU_MAKS_KOLOM).map((k) => ({
        mapel: String((k && k.mapel) || "").slice(0, 80),
        tgl: /^\d{4}-\d{2}-\d{2}$/.test(String((k && k.tgl) || "")) ? k.tgl : "",
      }));
    }
  } catch (_) { /* abaikan */ }
  return d;
}

function auSimpan(o) {
  try { localStorage.setItem(AU_KUNCI, JSON.stringify(o)); } catch (_) { /* penyimpanan tidak tersedia */ }
}

const auTglTeks = (v) => (v
  ? fmtWITA(new Date(v + "T12:00:00+08:00"), { day: "numeric", month: "short", year: "numeric" })   // contoh: 7 Des 2026
  : "");

function auRender(P) {
  const A = P.au, n = A.kolom.length;
  const fs = n <= 6 ? "9.5pt" : n <= 9 ? "8.5pt" : "7.5pt";
  const kepala = A.kolom.map((k) => {
    const m = k.mapel.trim();
    const t = auTglTeks(k.tgl);
    return `<th class="au-mp">${m ? `<span class="au-m">${esc(m)}</span>` : '<span class="au-tt"></span>'}${t ? `<span class="au-tg">${esc(t)}</span>` : '<span class="au-tt"></span>'}</th>`;
  }).join("");
  const sel = '<td class="tt"></td>'.repeat(n);
  const sub = String(A.sub == null ? (typeof periodeAktifTeks === "function" ? periodeAktifTeks() : "") : A.sub).trim();
  return P.sections.map((sc) => `<section class="cetak-hal au">
    ${A.kop ? kopHtml(P.pg, P.urlKiri, P.urlKanan) : ""}
    ${A.judul.trim() ? `<h2 class="cetak-judul">${esc(A.judul.trim())}</h2>` : ""}
    ${sub ? `<div class="cetak-sub">${esc(sub)}</div>` : ""}
    <table class="cetak-tabel au-t" style="--au-fs:${fs}">
      <colgroup><col style="width:9mm"><col style="width:64mm"><col style="width:17mm">${'<col>'.repeat(n)}</colgroup>
      <thead>
        <tr><th rowspan="2">No.</th><th rowspan="2">Nama / NISN</th><th rowspan="2">Kelas</th><th colspan="${n}">TTD MAPEL</th></tr>
        <tr>${kepala}</tr>
      </thead>
      <tbody>${sc.rows.map((s, i) => `<tr>
        <td class="c">${i + 1}</td>
        <td class="nm">${esc(s.nama)}<span class="au-nisn">${esc(s.username)}</span></td>
        <td class="c">${esc(sc.kelasNama)}</td>${sel}</tr>`).join("")}</tbody>
    </table>
  </section>`).join("");
}

async function rAbsenUjianV2(wadah) {
  const W = wadah || konten();
  await Promise.all([muatKelas(), muatMapel(), muatSiswa()]);
  const kelas = [...S.kelas].sort((a, b) => urut(a.nama, b.nama));
  if (!kelas.length) { W.innerHTML = kosong("Belum ada kelas", "Absen mengambil siswa dari data kelas. Tambahkan kelas dan siswa di menu Data."); return; }

  const A = auMuat();
  if (A.sub === null) A.sub = typeof periodeAktifTeks === "function" ? periodeAktifTeks() : "";

  W.innerHTML = `
    <div class="catatan"><b>Satu berkas untuk banyak hari.</b> Isi nama mapel dan tanggal di setiap kolom TTD MAPEL. Siswa menandatangani kolom sesuai mapel yang ia ikuti. Kertas A4 <b>landscape</b>, satu kelas per halaman (bila siswa banyak, lanjut ke halaman berikutnya dengan judul kolom yang diulang).</div>

    <div class="panel-mewah" style="max-width:880px;margin-bottom:1.2rem">
      <div class="panel-kepala"><h3>Pengaturan absen</h3></div>
      <div class="baris2">
        <label class="f">Judul<input class="input" id="au-judul" maxlength="120" autocomplete="off"></label>
        <label class="f">Keterangan di bawah judul <small class="ket">(boleh kosong)</small><input class="input" id="au-sub" maxlength="160" autocomplete="off" placeholder="mis. PAS Ganjil · Tahun Ajaran 2026/2027"></label>
      </div>
      <div class="baris2">
        <label class="f">Kelas<select class="pilih" id="au-kelas"><option value="*">Semua kelas</option>${kelas.map((k) => `<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></label>
        <label class="f" style="justify-content:flex-end"><span style="display:flex;gap:.5rem;align-items:center;margin-top:1.6rem"><input type="checkbox" id="au-kop"> Pakai kop sekolah</span></label>
      </div>
    </div>

    <div class="panel-mewah" style="max-width:880px">
      <div class="panel-kepala"><h3>Kolom TTD MAPEL <small class="ket">(maksimal ${AU_MAKS_KOLOM}; kosongkan bila mau ditulis tangan)</small></h3></div>
      <datalist id="au-mapel-l">${S.mapel.map((m) => `<option value="${esc(m.nama)}"></option>`).join("")}</datalist>
      <div id="au-kolom"></div>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.4rem">
        <button class="btn" type="button" id="au-tambah">+ Tambah kolom</button>
        <button class="btn btn-primary" type="button" id="au-cetak">Pratinjau &amp; cetak absen</button>
      </div>
    </div>`;

  const q = (s) => W.querySelector(s);
  q("#au-judul").value = A.judul;
  q("#au-sub").value = A.sub;
  q("#au-kop").checked = A.kop;

  const gambarKolom = () => {
    q("#au-kolom").innerHTML = A.kolom.map((k, i) => `<div class="au-baris" data-i="${i}">
      <span class="au-no">Mapel ${i + 1}</span>
      <input class="input" list="au-mapel-l" data-f="mapel" maxlength="80" autocomplete="off" placeholder="Nama mata pelajaran" value="${esc(k.mapel)}">
      <input class="input" type="date" data-f="tgl" value="${esc(k.tgl)}">
      <button class="btn btn-kecil" type="button" data-hapus ${A.kolom.length <= 1 ? "disabled" : ""}>Hapus</button></div>`).join("");
    q("#au-tambah").disabled = A.kolom.length >= AU_MAKS_KOLOM;
  };
  gambarKolom();

  q("#au-kolom").addEventListener("input", (e) => {
    const baris = e.target.closest("[data-i]"), f = e.target.dataset && e.target.dataset.f;
    if (!baris || !f) return;
    A.kolom[+baris.dataset.i][f] = e.target.value;
  });
  q("#au-kolom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-hapus]");
    if (!b || A.kolom.length <= 1) return;
    A.kolom.splice(+b.closest("[data-i]").dataset.i, 1);
    gambarKolom();
  });
  q("#au-tambah").onclick = () => {
    if (A.kolom.length >= AU_MAKS_KOLOM) return;
    A.kolom.push({ mapel: "", tgl: "" });
    gambarKolom();
  };

  q("#au-cetak").onclick = async () => {
    try {
      A.judul = q("#au-judul").value;
      A.sub = q("#au-sub").value;
      A.kop = q("#au-kop").checked;
      auSimpan(A);
      const kid = q("#au-kelas").value;
      const sections = kelas
        .filter((k) => kid === "*" || k.id === kid)
        .map((k) => ({ kelasNama: k.nama, rows: S.siswa.filter((s) => s.aktif !== false && s.kelas_id === k.id).sort((a, b) => urut(a.nama, b.nama)) }))
        .filter((sc) => sc.rows.length);
      if (!sections.length) throw new Error("Tidak ada siswa pada pilihan ini.");
      const pg = await ctPengaturan();
      ctPratinjau({
        pg, urlKiri: pgUrlLogo(pg.logo_kiri), urlKanan: pgUrlLogo(pg.logo_kanan),
        tgl: witaKeInput(null).slice(0, 10), mode: "absen", orient: "landscape", tanpaTgl: true,
        au: { judul: A.judul, sub: A.sub, kop: A.kop, kolom: A.kolom.map((k) => ({ ...k })) },
        sections, render: auRender,
        ringkas: `Absen ujian · ${sections.map((sc) => sc.kelasNama).join(", ")} · ${sections.reduce((n, sc) => n + sc.rows.length, 0)} siswa · ${A.kolom.length} kolom mapel`,
      });
    } catch (e) { toast(e.message || String(e), "error"); }
  };
}

// ---------------------------------------------------------------------
//  Menu "Cetak Hadir & BA": dua pilihan di atas
//    Versi 1 = daftar hadir per hari (+ berita acara & token)   -> rCetakUjianV1 (cetak.js)
//    Versi 2 = absen landscape satu berkas untuk banyak hari   -> rAbsenUjianV2
//  Kedua isian tetap tersimpan saat berpindah tab (hanya disembunyikan).
// ---------------------------------------------------------------------
let AU_TAB = "v1";

async function rCetakUjian() {
  konten().innerHTML = `
    <div class="au-tab" style="display:flex;gap:.6rem;flex-wrap:wrap;margin-bottom:1.1rem">
      <button class="btn" type="button" data-tab="v1">Cetak Hadir Versi 1<small class="ket" style="display:block;font-weight:400">Per hari, berita acara &amp; token</small></button>
      <button class="btn" type="button" data-tab="v2">Cetak Hadir Versi 2<small class="ket" style="display:block;font-weight:400">Absen landscape, banyak hari 1 berkas</small></button>
    </div>
    <div id="ct-v1"></div>
    <div id="ct-v2" hidden></div>`;
  const wadah = { v1: konten().querySelector("#ct-v1"), v2: konten().querySelector("#ct-v2") };
  const siap = { v1: false, v2: false };
  const gambar = { v1: rCetakUjianV1, v2: rAbsenUjianV2 };
  const tampil = async (t) => {
    AU_TAB = t;
    konten().querySelectorAll(".au-tab [data-tab]").forEach((b) => b.classList.toggle("btn-primary", b.dataset.tab === t));
    wadah.v1.hidden = t !== "v1";
    wadah.v2.hidden = t !== "v2";
    if (!siap[t]) { siap[t] = true; await gambar[t](wadah[t]); }
  };
  konten().querySelector(".au-tab").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) tampil(b.dataset.tab);
  });
  await tampil(AU_TAB);
}
