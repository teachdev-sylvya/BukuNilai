/* ===== Pengaturan pemasangan ===== */
const API_URL = "https://script.google.com/macros/s/AKfycbxEP3_IxhGSvoLRRalwxd06FKxt6ilSly6Xc1ey0xB58wQmDnbUwfnXQ6dVGkS1Z1ZA/exec"; // tempel URL Apps Script (berakhiran /exec) di sini

/* ===== Utilitas ===== */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 1) => x == null || isNaN(x) ? '–' : Number(x).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const uniq = a => [...new Set(a)];
const uid = p => (p || 'r') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LS = { get(k, d) { try { const v = localStorage.getItem('bn_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('bn_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem('bn_' + k); } catch (e) { } } };
const num = v => { if (v == null || v === '') return null; if (typeof v === 'number') return isFinite(v) ? v : null; const s = String(v).trim().replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : null; };
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const pad = n => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const hariOf = iso => HARI[new Date(iso + 'T00:00:00').getDay()];
const tglID = iso => { if (!iso) return '–'; const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
const tglPendek = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }); };
function normKelas(k) { if (k == null) return ''; let s = String(k).toUpperCase().replace(/KELAS|KLS/g, '').trim(); const m = s.match(/^(IX|VIII|VII|7|8|9)\s*[-./\s]?\s*([A-Z])?(?![A-Z])/); if (!m) return s.replace(/\s+/g, ''); return ({ VII: 7, VIII: 8, IX: 9 }[m[1]] || +m[1]) + (m[2] || ''); }
const jenjangOf = k => { const m = String(k || '').match(/^(7|8|9)/); return m ? +m[1] : null; };
const sortKelas = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
const normH = h => String(h ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
function normJK(v) { const s = String(v ?? '').trim().toUpperCase(); if (/^(L|LK|LAKI)/.test(s)) return 'L'; if (/^(P|PR|PEREMPUAN|W)/.test(s)) return 'P'; return ''; }
function normAgama(v) { const s = String(v ?? '').toLowerCase(); if (/islam/.test(s)) return 'Islam'; if (/katolik|khatolik/.test(s)) return 'Katolik'; if (/kristen|protestan/.test(s)) return 'Kristen'; if (/hindu/.test(s)) return 'Hindu'; if (/buddha|budha/.test(s)) return 'Buddha'; if (/kong ?hu ?cu/.test(s)) return 'Konghucu'; return s ? String(v).trim() : ''; }
/** agama yang diajarkan sebuah mapel (untuk menyaring siswa), atau '' jika bukan mapel agama khusus */
function agamaMapel(m) { const s = String(m).toLowerCase(); if (!/agama|pai|pak|budi pekerti|islam|kristen|katolik|hindu|buddha|budha|konghucu/.test(s)) return ''; if (/katolik/.test(s)) return 'Katolik'; if (/kristen|^pak\b/.test(s)) return 'Kristen'; if (/hindu/.test(s)) return 'Hindu'; if (/buddha|budha/.test(s)) return 'Buddha'; if (/konghucu/.test(s)) return 'Konghucu'; if (/islam|^pai/.test(s)) return 'Islam'; return ''; }

/* ===== Keadaan ===== */
const S = { url: API_URL || LS.get('url', ''), user: '', pin: '', role: '', id: '', nama: '', d: null };
const cfg = k => ((S.d && S.d.config) || []).find(c => c.id === k)?.value ?? '';
const kktpOf = k => { const j = jenjangOf(k); return num(cfg('kktp' + j)) || ({ 7: 78, 8: 80, 9: 82 }[j]) || 75; };
const isAdmin = () => S.role === 'admin';
const live = t => ((S.d && S.d[t]) || []).filter(r => r.hapus !== '1');
const myTugas = () => live('tugas').filter(t => isAdmin() ? true : t.guruId === S.id).sort((a, b) => a.mapel.localeCompare(b.mapel) || sortKelas(a.kelas, b.kelas));
function siswaOf(kelas, mapel) { const ag = agamaMapel(mapel || ''); return live('siswa').filter(s => s.kelas === kelas && (!ag || !s.agama || s.agama === ag)).sort((a, b) => a.nama.localeCompare(b.nama, 'id')); }
const userName = id => (S.d.users.find(u => u.id === id) || {}).nama || '';

/* ===== Server ===== */
async function api(action, body = {}) {
  if (!S.url) throw new Error('Alamat server belum diisi');
  const r = await fetch(S.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, user: S.user, pin: S.pin }, body)), redirect: 'follow' });
  if (!r.ok) throw new Error('Server menjawab ' + r.status);
  return r.json();
}
const MAXH = 40; // batas kolom nilai harian
function parseRow(t, r) {
  const j = (v, d) => { if (v == null || v === '') return d; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return d; } };
  if (t === 'nilai') { r.h = j(r.h, []); while (r.h.length < 10) r.h.push(null); r.h = r.h.slice(0, MAXH).map(num); r.asts = num(r.asts); r.asas = num(r.asas); r.rapor = num(r.rapor); }
  if (t === 'agenda') r.absen = j(r.absen, {});
  if (t === 'tpLabel') { r.labels = j(r.labels, []); while (r.labels.length < 10) r.labels.push(''); r.labels = r.labels.slice(0, MAXH).map(x => x == null ? '' : String(x)); r.judul = j(r.judul, []).slice(0, MAXH).map(x => x == null ? '' : String(x)); r.daftar = j(r.daftar, []).map(String).filter(Boolean); }
  return r;
}
function ingest(data) { ['nilai', 'agenda', 'tpLabel'].forEach(t => (data[t] || []).forEach(r => parseRow(t, r))); return data; }

/* ===== Antrean simpan (tetap aman saat sinyal hilang) ===== */
let Q = {}, flushing = false, flushT = null;
const qKey = () => 'queue_' + (S.id || 'x');
function upsertLocal(t, rows, { undoLabel } = {}) {
  const list = S.d[t] = S.d[t] || [], prev = [];
  rows.forEach(r => { const i = list.findIndex(x => x.id === r.id); if (i >= 0) { prev.push(JSON.parse(JSON.stringify(list[i]))); list[i] = r; } else { prev.push({ id: r.id, __new: true }); list.push(r); } });
  if (undoLabel) pushUndo(undoLabel, () => { const back = prev.map(p => p.__new ? Object.assign({}, rows.find(r => r.id === p.id), { hapus: '1' }) : p); upsertLocal(t, back); });
  Q[t] = Q[t] || {}; rows.forEach(r => Q[t][r.id] = r); LS.set(qKey(), Q); cacheSave(); setSync(); scheduleFlush(600);
}
function scheduleFlush(ms) { clearTimeout(flushT); flushT = setTimeout(flush, ms); }
const pending = () => Object.values(Q).reduce((s, o) => s + Object.keys(o).length, 0);
async function flush() {
  if (flushing) return; const ts = Object.keys(Q).filter(t => Object.keys(Q[t]).length); if (!ts.length) { setSync(); return; }
  flushing = true; setSync('busy');
  try {
    for (const t of ts) {
      const batch = Object.values(Q[t]).slice(0, 150);
      const r = await api('upsert', { table: t, rows: batch });
      if (!r.ok) { toast('Ditolak server: ' + r.error); }
      batch.forEach(b => { if (Q[t][b.id] === b) delete Q[t][b.id]; });
      LS.set(qKey(), Q);
    }
    setSync(); if (pending()) scheduleFlush(300);
  } catch (e) { setSync('err'); scheduleFlush(8000); }
  finally { flushing = false; }
}
function setSync(st) { const el = $('#sync'), n = pending(); if (!el) return; if (st === 'busy') { el.className = 'sync busy'; el.textContent = 'Menyimpan…'; } else if (st === 'err' || (n && !navigator.onLine)) { el.className = 'sync err'; el.textContent = `Belum terkirim (${n}) · akan dicoba lagi`; } else if (n) { el.className = 'sync busy'; el.textContent = `Menunggu kirim (${n})`; } else { el.className = 'sync'; el.textContent = 'Tersimpan ✓'; } }
window.addEventListener('online', () => scheduleFlush(200));
window.addEventListener('beforeunload', e => { if (pending()) { e.preventDefault(); e.returnValue = ''; } });
function cacheSave() { if (!isAdmin()) LS.set('cache_' + S.id, S.d); }

/* ===== Urungkan, notifikasi, dialog ===== */
const UNDO = [];
function pushUndo(label, fn) { UNDO.push({ label, fn }); if (UNDO.length > 50) UNDO.shift(); updUndo(); }
function updUndo() { const b = $('#undoBtn'), u = UNDO[UNDO.length - 1]; b.disabled = !u; b.title = u ? 'Urungkan: ' + u.label : ''; }
function doUndo() { const u = UNDO.pop(); updUndo(); if (!u) return; u.fn(); render(); toast('Dibatalkan: ' + u.label); }
let toastT;
function toast(msg, undo) { $('#toastMsg').textContent = msg; $('#toastBtn').hidden = !undo; $('#toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('show'), undo ? 7000 : 4200); }
function dialog(html, bind) { $('#dlgBody').innerHTML = html; $('#dlg').classList.add('show'); const close = () => $('#dlg').classList.remove('show'); bind && bind(close); return close; }
function ask(title, msg, yes = 'Ya, lanjutkan') { return new Promise(res => dialog(`<h2>${esc(title)}</h2><p class="mut">${esc(msg)}</p><div class="btns" style="justify-content:flex-end"><button class="btn" id="dNo">Batal</button><button class="btn pri" id="dYes">${esc(yes)}</button></div>`, close => { $('#dNo').onclick = () => { close(); res(false); }; $('#dYes').onclick = () => { close(); res(true); }; })); }
async function saveFile(name, blob) {
  try { if (window.claude && claude.use) { const d = await claude.use('downloads'); if (d) { await d.save({ filename: name, data: blob }); toast('Berkas disiapkan: ' + name, true); return; } } }
  catch (e) { if (e && e.code === 'declined') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* tombol Lihat/Sembunyikan PIN */
document.addEventListener('click', e => { const b = e.target.closest('.pw .eye'); if (!b) return; const i = b.parentNode.querySelector('input'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Sembunyikan' : 'Lihat'; b.setAttribute('aria-label', show ? 'Sembunyikan PIN' : 'Tampilkan PIN'); i.focus(); });
/* ===== Masuk ===== */
async function loadGuruList() {
  const sel = $('#iUser'); if (!S.url) { $('#lUrl').hidden = false; sel.innerHTML = '<option value="">Isi alamat server dulu</option>'; return; }
  try { const r = await api('daftarGuru'); const saved = LS.get('auth', {}).user; sel.innerHTML = '<option value="">— pilih nama —</option>' + r.nama.map(n => `<option ${n === saved ? 'selected' : ''}>${esc(n)}</option>`).join('') + `<option value="Wakasek Kurikulum" ${saved === 'Wakasek Kurikulum' ? 'selected' : ''}>Wakasek Kurikulum (PIN utama)</option>`; }
  catch (e) { sel.innerHTML = '<option value="">Server tidak terjangkau</option>'; $('#loginMsg').textContent = 'Tidak bisa terhubung ke server. Periksa internet atau alamat server.'; $('#lUrl').hidden = false; }
}
async function doLogin(user, pin, quiet) {
  S.user = user; S.pin = pin;
  const r = await api('getAll');
  if (!r.ok) throw new Error(r.error);
  Object.assign(S, { role: r.role, id: r.id, nama: r.nama, d: ingest(r.data) });
  Q = LS.get(qKey(), {}); for (const t in Q) for (const id in Q[t]) { const row = Q[t][id], list = S.d[t] = S.d[t] || [], i = list.findIndex(x => x.id === id); if (i >= 0) list[i] = row; else list.push(row); }
  LS.set('sess', { id: S.id, role: S.role, nama: S.nama }); cacheSave(); return r;
}
$('#fLogin').onsubmit = async e => {
  e.preventDefault(); const url = $('#iUrl').value.trim(); if (url) { S.url = url; LS.set('url', url); }
  const user = $('#iUser').value, pin = $('#iPin').value.trim(); $('#loginMsg').textContent = '';
  if (!S.url) { $('#loginMsg').textContent = 'Isi alamat server.'; return; }
  if (!user || !pin) { if (!user && url) await loadGuruList(); $('#loginMsg').textContent = !user ? 'Pilih nama Anda.' : 'Isi PIN.'; return; }
  try { $('#loginMsg').textContent = 'Memuat…'; await doLogin(user, pin); LS.set('auth', $('#iRem').checked ? { user, pin } : { user }); startApp(); }
  catch (er) { $('#loginMsg').textContent = /PIN|Nama/.test(er.message) ? 'Nama atau PIN salah.' : 'Gagal: ' + er.message; }
};
$('#outBtn').onclick = async () => { if (pending() && !await ask('Masih ada data belum terkirim', 'Kalau keluar sekarang, data yang belum terkirim tetap tersimpan di perangkat ini dan akan dikirim saat Anda masuk lagi.', 'Keluar')) return; LS.set('auth', { user: S.user }); location.reload(); };
$('#reloadBtn').onclick = async () => { await flush(); try { await doLogin(S.user, S.pin); render(); toast('Data terbaru dimuat'); } catch (e) { toast('Gagal memuat: ' + e.message); } };
$('#undoBtn').onclick = doUndo; $('#toastBtn').onclick = doUndo;
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') $('#dlg').classList.remove('show'); });
