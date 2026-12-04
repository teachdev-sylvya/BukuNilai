/**
 * BACKEND BUKU NILAI GURU — SMP Negeri 5 Tangerang
 * Tempel seluruh isi file ini di Ekstensi > Apps Script pada Google Sheet.
 * Jalankan fungsi "setup" sekali, lalu Terapkan > Deployment baru > Aplikasi web
 * (Jalankan sebagai: Saya, Yang memiliki akses: Siapa saja).
 * Setelah kode diubah: Terapkan > Kelola deployment > Edit > Versi baru (URL tetap sama).
 */

const JEJAK = ['inputOleh', 'inputPada', 'ubahOleh', 'ubahPada'];
const TABLES = {
  siswa:   ['id', 'nis', 'nisn', 'nama', 'jk', 'agama', 'kelas', 'hapus'],
  tugas:   ['id', 'guruId', 'guru', 'mapel', 'kelas', 'jp', 'hapus'],
  jadwal:  ['id', 'hari', 'jam', 'mulai', 'selesai', 'kelas', 'mapel', 'guruId', 'hapus'],
  nilai:   ['id', 'tp', 'sem', 'mapel', 'kelas', 'siswaId', 'h', 'asts', 'asas', 'rapor', 'desk', 'deskManual', 'hapus'],
  tpLabel: ['id', 'tp', 'sem', 'mapel', 'jenjang', 'labels', 'judul', 'daftar'],
  agenda:  ['id', 'tanggal', 'guruId', 'guru', 'kelas', 'mapel', 'jam', 'materi', 'kegiatan', 'catatan', 'absen', 'hapus'],
  kasus:   ['id', 'tanggal', 'siswaId', 'nama', 'kelas', 'jenis', 'uraian', 'tindak', 'status', 'guruId', 'guru', 'hapus'],
  kelas:   ['id', 'waliId', 'wali', 'hapus'],
  rapor:   ['id', 'tp', 'sem', 'siswaId', 'kelas', 'sakit', 'izin', 'alpa', 'ekskul', 'catatan', 'hapus'],
  config:  ['id', 'value']
};
const USERS = ['id', 'nama', 'nip', 'peran', 'pinHash', 'aktif'];
const TZ = 'Asia/Jakarta';
// ID Google Sheet database. Dipakai bila skrip tidak terpasang langsung di Sheet.
const SHEET_ID = '10OGEDhcwksZ5LXGPL5uZAsoje2TehtvtvEN4QJDLZ6I';
function ss_() { return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID); }
const ADMIN_TABLES_REPLACE = ['siswa', 'tugas', 'jadwal', 'kelas'];

function kolom_(t) { return t === 'users' ? USERS.concat(JEJAK) : TABLES[t].concat(JEJAK); }

/** Jalankan sekali dari editor Apps Script. */
function setup() {
  const ss = ss_();
  Object.keys(TABLES).concat(['users']).forEach(function (name) { sheet_(name); });
  ss.getSheets().forEach(function (sh) { if (sh.getName() === 'Sheet1' && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh); });
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PIN_ADMIN')) props.setProperty('PIN_ADMIN', '123456');
  Logger.log('Setup selesai. PIN wakasek awal: ' + props.getProperty('PIN_ADMIN'));
}

function doGet(e) { return handle_(e.parameter || {}); }
function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Data tidak valid' }); }
  return handle_(p);
}

function handle_(p) {
  try {
    if (p.action === 'daftarGuru') {
      const list = baca_('users').filter(function (u) { return u.aktif !== '0'; }).map(function (u) { return u.nama; }).sort();
      return out_({ ok: true, nama: list });
    }
    const siapa = siapa_(p.user, p.pin);
    if (!siapa) return out_({ ok: false, error: 'Nama atau PIN salah' });
    const admin = siapa.peran === 'admin';
    switch (p.action) {
      case 'login':
        return out_({ ok: true, role: siapa.peran, nama: siapa.nama, id: siapa.id });
      case 'getAll':
        return out_({ ok: true, role: siapa.peran, nama: siapa.nama, id: siapa.id, data: ambil_(siapa, p.tp, p.sem), waktu: new Date().toISOString() });
      case 'getNilai': {
        const izin = izinMapel_(siapa), wali = waliKelas_(siapa);
        const rows = baca_('nilai').filter(function (n) { return (!p.tp || n.tp === p.tp) && (!p.sem || n.sem === p.sem) && (admin || izin[n.mapel + '|' + n.kelas] || wali[n.kelas]); });
        return out_({ ok: true, nilai: rows });
      }
      case 'upsert': {
        cekIzin_(siapa, p.table, p.rows || []);
        const n = withLock_(function () { return upsert_(p.table, p.rows || [], siapa.nama); });
        return out_({ ok: true, n: n });
      }
      case 'replaceTable': {
        if (!admin) throw new Error('Hanya wakasek');
        if (ADMIN_TABLES_REPLACE.indexOf(p.table) < 0) throw new Error('Tabel tidak boleh diganti');
        withLock_(function () { ganti_(p.table, p.rows || [], siapa.nama); });
        return out_({ ok: true });
      }
      case 'simpanGuru': {
        if (!admin) throw new Error('Hanya wakasek');
        const hasil = withLock_(function () { return simpanGuru_(p.guru || [], siapa.nama); });
        return out_({ ok: true, pin: hasil });
      }
      case 'resetPin': {
        if (!admin) throw new Error('Hanya wakasek');
        const pin = withLock_(function () { return resetPin_(p.id, siapa.nama); });
        return out_({ ok: true, pin: pin });
      }
      case 'gantiPin': {
        const baru = String(p.baru || '');
        if (!/^\d{4,8}$/.test(baru)) throw new Error('PIN baru harus 4–8 angka');
        if (siapa.utama) { PropertiesService.getScriptProperties().setProperty('PIN_ADMIN', baru); return out_({ ok: true }); }
        withLock_(function () {
          const u = baca_('users').filter(function (x) { return x.id === siapa.id; })[0];
          u.pinHash = hash_(u.id, baru);
          upsert_('users', [u], siapa.nama);
        });
        return out_({ ok: true });
      }
      case 'osisWali': {
        // Catatan OSIS (pelanggaran & keterlambatan) untuk kelas yang diwalikan — hanya untuk perhatian wali kelas
        const kls = admin ? null : waliKelas_(siapa);
        if (!admin && !Object.keys(kls).length) throw new Error('Anda bukan wali kelas');
        return out_(Object.assign({ ok: true }, osisUntuk_(kls, p.segar === true || p.segar === '1')));
      }
      case 'setOsis': {
        if (!admin) throw new Error('Hanya wakasek');
        const props = PropertiesService.getScriptProperties();
        if (p.hapus) { props.deleteProperty('OSIS_PIN'); CacheService.getScriptCache().remove('osis_v1'); return out_({ ok: true, aktif: false }); }
        if (p.url) props.setProperty('OSIS_URL', String(p.url).trim());
        if (p.pin) props.setProperty('OSIS_PIN', String(p.pin).trim());
        CacheService.getScriptCache().remove('osis_v1');
        const r = osisUntuk_(null, true);
        return out_({ ok: true, aktif: true, pelanggaran: r.pelanggaran.length, terlambat: r.terlambat.length });
      }
      case 'cekOsis': {
        if (!admin) throw new Error('Hanya wakasek');
        return out_({ ok: true, aktif: !!PropertiesService.getScriptProperties().getProperty('OSIS_PIN') });
      }
      default:
        throw new Error('Aksi tidak dikenal');
    }
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  }
}

/* ===== Sambungan ke aplikasi OSIS LIMATA (hanya dibaca) ===== */
const OSIS_URL_BAWAAN = 'https://script.google.com/macros/s/AKfycbwC9DQ9QfAHVDMiMZv7c7HF8WzzanePNgu5obQHIlOKp2KNPYEPdzqHcMjNe7opHR3ldw/exec';
function kelasOsis_(k) {
  if (k == null) return '';
  const s = String(k).toUpperCase().replace(/KELAS|KLS/g, '').trim();
  const m = s.match(/^(IX|VIII|VII|7|8|9)\s*[-./\s]?\s*([A-Z])?(?![A-Z])/);
  if (!m) return s.replace(/\s+/g, '');
  return ({ VII: 7, VIII: 8, IX: 9 }[m[1]] || +m[1]) + (m[2] || '');
}
function ambilOsis_(segar) {
  const props = PropertiesService.getScriptProperties();
  const pin = props.getProperty('OSIS_PIN');
  if (!pin) throw new Error('Sambungan ke aplikasi OSIS belum diatur wakasek (Pengaturan → Sambungan OSIS).');
  const cache = CacheService.getScriptCache();
  if (!segar) { const c = cache.get('osis_v1'); if (c) return JSON.parse(c); }
  const url = props.getProperty('OSIS_URL') || OSIS_URL_BAWAAN;
  const res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, followRedirects: true,
    payload: JSON.stringify({ action: 'getAll', user: 'Buku Nilai Guru', pin: pin }) });
  let j; try { j = JSON.parse(res.getContentText()); } catch (e) { throw new Error('Aplikasi OSIS tidak menjawab dengan benar'); }
  if (!j.ok) throw new Error('Aplikasi OSIS: ' + (j.error || 'gagal'));
  const d = j.data || {};
  const hidup = function (r) { return String(r.hapus || '') !== '1'; };
  const out = {
    pelanggaran: (d.pelanggaran || []).filter(hidup).map(function (r) { return { tanggal: r.tanggal, nama: r.nama, kelas: kelasOsis_(r.kelas), jenis: r.jenis, ket: r.ket }; }),
    terlambat: (d.terlambat || []).filter(hidup).map(function (r) { return { tanggal: r.tanggal, jam: r.jam, nama: r.nama, kelas: kelasOsis_(r.kelas), alasan: r.alasan }; }),
    waktu: new Date().toISOString()
  };
  const txt = JSON.stringify(out);
  if (txt.length < 95000) cache.put('osis_v1', txt, 300);   // simpan 5 menit
  return out;
}
/** kls = objek kelas wali (null = semua kelas, untuk wakasek) */
function osisUntuk_(kls, segar) {
  const o = ambilOsis_(segar);
  const ok = function (r) { return !kls || kls[r.kelas]; };
  return { pelanggaran: o.pelanggaran.filter(ok), terlambat: o.terlambat.filter(ok), waktu: o.waktu };
}
/** Jalankan sekali dari editor setelah kode diperbarui, untuk memberi izin "menghubungi layanan luar". */
function izinkanOsis() { UrlFetchApp.fetch(OSIS_URL_BAWAAN, { muteHttpExceptions: true }); Logger.log('Izin sambungan OSIS sudah aktif.'); }

function norm_(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
function hash_(id, pin) {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'buku-nilai-limata|' + id + '|' + String(pin));
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function pinAcak_() { return String(Math.floor(100000 + Math.random() * 900000)); }

/** Pengguna terdaftar (nama + PIN), atau PIN utama wakasek. */
function siapa_(user, pin) {
  pin = String(pin || '');
  if (!pin) return null;
  const nama = String(user || '').trim();
  const u = baca_('users').filter(function (x) { return x.aktif !== '0' && norm_(x.nama) === norm_(nama) && x.pinHash === hash_(x.id, pin); })[0];
  if (u) return { id: u.id, nama: u.nama, peran: u.peran === 'admin' ? 'admin' : 'guru' };
  if (pin === (PropertiesService.getScriptProperties().getProperty('PIN_ADMIN') || '123456')) return { id: 'admin', nama: nama || 'Wakasek Kurikulum', peran: 'admin', utama: true };
  return null;
}

/** Pasangan mapel|kelas yang diajar seorang guru. */
function izinMapel_(siapa) {
  const o = {};
  baca_('tugas').forEach(function (t) { if (t.hapus !== '1' && t.guruId === siapa.id) o[t.mapel + '|' + t.kelas] = true; });
  return o;
}
/** Kelas yang diwalikan seorang guru. */
function waliKelas_(siswa) {
  const o = {};
  baca_('kelas').forEach(function (k) { if (k.hapus !== '1' && k.waliId === siswa.id) o[k.id] = true; });
  return o;
}
function jenjang_(k) { const m = String(k || '').match(/^(7|8|9)/); return m ? m[1] : ''; }

function cekIzin_(siapa, table, rows) {
  if (!TABLES[table]) throw new Error('Tabel tidak dikenal');
  if (siapa.peran === 'admin') return;
  const izin = izinMapel_(siapa), wali = waliKelas_(siapa);
  const lama = {};
  if (['agenda', 'kasus'].indexOf(table) >= 0) baca_(table).forEach(function (r) { lama[r.id] = r; });
  rows.forEach(function (r) {
    if (table === 'nilai') { if (!izin[r.mapel + '|' + r.kelas]) throw new Error('Anda tidak mengajar ' + r.mapel + ' di ' + r.kelas); }
    else if (table === 'tpLabel') { const ok = Object.keys(izin).some(function (k) { const s = k.split('|'); return s[0] === r.mapel && jenjang_(s[1]) === String(r.jenjang); }); if (!ok) throw new Error('Anda tidak mengajar ' + r.mapel + ' kelas ' + r.jenjang); }
    else if (table === 'rapor') { if (!wali[r.kelas]) throw new Error('Anda bukan wali kelas ' + r.kelas); }
    else if (table === 'agenda' || table === 'kasus') { if (r.guruId !== siapa.id || (lama[r.id] && lama[r.id].guruId !== siapa.id)) throw new Error('Hanya boleh mengubah catatan sendiri'); }
    else throw new Error('Guru tidak boleh mengubah ' + table);
  });
}

/** Data yang dikirim ke aplikasi, disesuaikan peran. */
function ambil_(siapa, tp, sem) {
  const cfg = {}; baca_('config').forEach(function (c) { cfg[c.id] = c.value; });
  tp = tp || cfg.tp || ''; sem = sem || cfg.sem || '';
  const admin = siapa.peran === 'admin', izin = izinMapel_(siapa), wali = waliKelas_(siapa);
  const d = {
    config: baca_('config'),
    siswa: baca_('siswa'),
    tugas: baca_('tugas'),
    jadwal: baca_('jadwal'),
    users: baca_('users').map(function (u) { return { id: u.id, nama: u.nama, nip: u.nip, peran: u.peran, aktif: u.aktif }; }),
    nilai: baca_('nilai').filter(function (n) { return n.tp === tp && n.sem === sem && (admin || izin[n.mapel + '|' + n.kelas] || wali[n.kelas]); }),
    kelas: baca_('kelas'),
    rapor: baca_('rapor').filter(function (r) { return r.tp === tp && r.sem === sem && (admin || wali[r.kelas]); }),
    tpLabel: baca_('tpLabel').filter(function (n) { return n.tp === tp && n.sem === sem; }),
    agenda: baca_('agenda').filter(function (a) { return admin || a.guruId === siapa.id || wali[a.kelas]; }),
    kasus: baca_('kasus').filter(function (a) { return admin || a.guruId === siapa.id; })
  };
  d.tp = tp; d.sem = sem;
  return d;
}

function simpanGuru_(list, oleh) {
  const ada = baca_('users'), pins = [];
  list.forEach(function (g) {
    const nama = String(g.nama || '').trim(); if (!nama) return;
    let u = ada.filter(function (x) { return norm_(x.nama) === norm_(nama); })[0];
    if (u) { u.nip = g.nip != null ? String(g.nip) : u.nip; if (g.peran) u.peran = g.peran; if (g.aktif != null) u.aktif = String(g.aktif); upsert_('users', [u], oleh); return; }
    const id = 'g' + Utilities.getUuid().slice(0, 8), pin = pinAcak_();
    u = { id: id, nama: nama, nip: String(g.nip || ''), peran: g.peran === 'admin' ? 'admin' : 'guru', pinHash: hash_(id, pin), aktif: '1' };
    upsert_('users', [u], oleh); ada.push(u); pins.push({ id: id, nama: nama, pin: pin });
  });
  return pins;
}
function resetPin_(id, oleh) {
  const u = baca_('users').filter(function (x) { return x.id === id; })[0];
  if (!u) throw new Error('Guru tidak ditemukan');
  const pin = pinAcak_(); u.pinHash = hash_(u.id, pin); upsert_('users', [u], oleh);
  return pin;
}

function sheet_(t) {
  const ss = ss_();
  const head = kolom_(t);
  let sh = ss.getSheetByName(t);
  if (!sh) sh = ss.insertSheet(t);
  const now = sh.getLastColumn() ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), head.length)).getDisplayValues()[0] : [];
  if (head.join('|') !== now.slice(0, head.length).join('|')) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@');
  }
  return sh;
}

function baca_(t) {
  const sh = sheet_(t);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const head = kolom_(t);
  const vals = sh.getRange(2, 1, last - 1, head.length).getDisplayValues();
  return vals.filter(function (r) { return r[0]; }).map(function (r) {
    const o = {};
    head.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
}

function keBaris_(t, o) {
  return kolom_(t).map(function (h) {
    const v = o[h];
    if (v === undefined || v === null) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  });
}

function waktu_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }

function upsert_(t, rows, oleh) {
  const sh = sheet_(t);
  const head = kolom_(t);
  const last = sh.getLastRow();
  const lama = last >= 2 ? sh.getRange(2, 1, last - 1, head.length).getDisplayValues() : [];
  const idx = {};
  lama.forEach(function (r, i) { if (r[0]) idx[r[0]] = { baris: i + 2, data: r }; });
  const iIn = head.indexOf('inputOleh');
  const now = waktu_();
  const baru = [];
  rows.forEach(function (o) {
    if (!o || !o.id) return;
    o = Object.assign({}, o);
    const ada = idx[o.id];
    if (ada && ada.baris > 0) {
      o.inputOleh = ada.data[iIn] || oleh; o.inputPada = ada.data[iIn + 1] || now;
      o.ubahOleh = oleh; o.ubahPada = now;
      sh.getRange(ada.baris, 1, 1, head.length).setValues([keBaris_(t, o)]);
    } else if (!ada) {
      o.inputOleh = oleh; o.inputPada = now; o.ubahOleh = ''; o.ubahPada = '';
      baru.push(keBaris_(t, o)); idx[o.id] = { baris: -1 };
    }
  });
  if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, head.length).setValues(baru);
  return rows.length;
}

function ganti_(t, rows, oleh) {
  const sh = sheet_(t);
  const head = kolom_(t);
  const last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, head.length).clearContent();
  const now = waktu_();
  if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows.map(function (o) {
    return keBaris_(t, Object.assign({}, o, { inputOleh: oleh, inputPada: now, ubahOleh: '', ubahPada: '' }));
  }));
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Uji cepat dari editor: menampilkan jumlah baris tiap tabel di Log eksekusi. */
function uji() {
  const pin = PropertiesService.getScriptProperties().getProperty('PIN_ADMIN') || '123456';
  const r = JSON.parse(handle_({ action: 'getAll', pin: pin, user: 'Uji' }).getContent());
  Logger.log(JSON.stringify({ ok: r.ok, error: r.error, tabel: Object.keys(r.data || {}).map(function (k) { return k + ':' + (r.data[k] || []).length; }) }));
}
