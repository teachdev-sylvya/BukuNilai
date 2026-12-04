/* ===== Menu ===== */
const MENU_GURU = [['beranda', 'Beranda'], ['jadwal', 'Jadwal'], ['agenda', 'Agenda Mengajar'], ['nilai', 'Buku Nilai'], ['hadir', 'Kehadiran'], ['analisis', 'Analisis Kelas'], ['kasus', 'Catatan Kasus'], ['akun', 'Akun & PIN']];
const MENU_ADMIN = [['progres', 'Progres Pengisian'], ['leger', 'Leger Kelas'], ['rekapOsis', 'Rekap OSIS'], ['data', 'Data Sekolah'], ['atur', 'Pengaturan']];
const VIEWS = {};
let cur = 'beranda';
function startApp() {
  $('#login').hidden = true; $('#app').hidden = false;
  $('#nav').innerHTML = MENU_GURU.map(([k, t]) => `<a href="#${k}" data-k="${k}">${t}</a>`).join('') + (waliSaya().length || isAdmin() ? '<div class="sep">Wali kelas</div><a href="#wali" data-k="wali">Leger & Rapor' + (waliSaya().length && !isAdmin() ? ' ' + esc(waliSaya().join(', ')) : '') + '</a>' : '') + (isAdmin() ? '<div class="sep">Wakasek</div>' + MENU_ADMIN.map(([k, t]) => `<a href="#${k}" data-k="${k}">${t}</a>`).join('') : '');
  $('#who').innerHTML = `<b>${esc(S.nama)}</b><br><span class="mut">${isAdmin() ? 'Wakasek / admin' : 'Guru'} · TP ${esc(S.d.tp || '–')} ${esc(S.d.sem || '')}</span>`;
  setSync(); updUndo(); render(); if (pending()) scheduleFlush(500);
}
let RENDERING = false;
function render() {
  if (RENDERING) return; RENDERING = true;
  try {
  // lepaskan fokus dulu supaya isian yang sedang diketik tersimpan sebelum tampilan diganti
  const fa = document.activeElement; if (fa && fa !== document.body && $('#view').contains(fa)) fa.blur();
  cur = location.hash.slice(1) || 'beranda'; if (!VIEWS[cur] || (MENU_ADMIN.some(m => m[0] === cur) && !isAdmin())) cur = 'beranda';
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.k === cur));
  const h = new Date().getHours(), salam = h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam';
  $('#hello').innerHTML = `Selamat ${salam}, <span class="name">${esc(S.nama)}</span>`;
  $('#sub').textContent = `Tahun pelajaran ${S.d.tp || '(belum diatur)'} · Semester ${S.d.sem || '–'} · ${tglID(todayISO())}`;
  try { VIEWS[cur]($('#view')); } catch (e) { console.error(e); $('#view').innerHTML = `<div class="sheet"><h2>Terjadi kesalahan</h2><p class="mut">${esc(e.message)}</p></div>`; }
  } finally { RENDERING = false; }
}
window.addEventListener('hashchange', () => S.d && render());
const tKey = t => t.mapel + '|' + t.kelas;
const tLbl = t => `${t.kelas} · ${t.mapel}`;
const urutTugas = (a, b) => String(a.kelas).localeCompare(String(b.kelas), 'id', { numeric: true }) || String(a.mapel).localeCompare(String(b.mapel), 'id');
function pickTugas(stateKey) { const list = myTugas(); let k = LS.get(stateKey, ''); if (!list.some(t => tKey(t) === k)) k = list[0] ? tKey(list[0]) : ''; return { list, k, t: list.find(t => tKey(t) === k), stateKey }; }
/** pilih guru dulu (bila daftar berisi lebih dari satu guru), baru kelas & mapel yang diajarnya */
function tugasSelect(id, list, k, stateKey) {
  const cur = list.find(t => tKey(t) === k) || list[0], gid = t => t.guruId || t.guru || '';
  const guru = uniq(list.map(gid)).map(g => ({ g, nama: (list.find(t => gid(t) === g) || {}).guru || g })).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const mine = guru.length > 1 && cur ? list.filter(t => gid(t) === gid(cur)) : list;
  const guruSel = guru.length > 1 ? `<label class="f">Guru<select data-gk="${esc(stateKey || '')}" data-sel="${esc(id)}">${guru.map(x => `<option value="${esc(x.g)}" ${cur && gid(cur) === x.g ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select></label>` : '';
  return `${guruSel}<label class="f">Kelas & mapel<select id="${id}">${[...mine].sort(urutTugas).map(t => `<option value="${esc(tKey(t))}" ${tKey(t) === k ? 'selected' : ''}>${esc(tLbl(t))}</option>`).join('')}</select></label>`;
}
document.addEventListener('change', e => { const g = e.target.closest('select[data-gk]'); if (!g) return; const key = g.dataset.gk, gid = t => t.guruId || t.guru || ''; const first = myTugas().filter(t => gid(t) === g.value).sort(urutTugas)[0]; if (first && key) { LS.set(key, tKey(first)); render(); } });
const noTugas = () => `<div class="sheet"><h2>Belum ada pembagian tugas</h2><p class="mut">${isAdmin() ? 'Isi dulu data guru, siswa, dan pembagian tugas di menu Data Sekolah.' : 'Wakasek belum memasukkan kelas dan mapel yang Bapak/Ibu ajar. Hubungi wakasek kurikulum.'}</p>${isAdmin() ? '<a class="btn pri" href="#data">Buka Data Sekolah</a>' : ''}</div>`;

/* ===== Nilai: rumus & deskripsi ===== */
const nid = (mapel, kelas, sid) => `${S.d.tp}|${S.d.sem}|${mapel}|${kelas}|${sid}`;
const lid = (mapel, kelas) => `${S.d.tp}|${S.d.sem}|${mapel}|${jenjangOf(kelas)}`;
function nilaiOf(mapel, kelas, sid) { return (S.d.nilai || []).find(n => n.id === nid(mapel, kelas, sid)) || { id: nid(mapel, kelas, sid), tp: S.d.tp, sem: S.d.sem, mapel, kelas, siswaId: sid, h: Array(10).fill(null), asts: null, asas: null, rapor: null, desk: '', deskManual: '' }; }
function labRow(mapel, kelas) { const r = (S.d.tpLabel || []).find(l => l.id === lid(mapel, kelas)); return r ? JSON.parse(JSON.stringify(r)) : { id: lid(mapel, kelas), tp: S.d.tp, sem: S.d.sem, mapel, jenjang: String(jenjangOf(kelas)), labels: Array(10).fill(''), judul: [], daftar: [] }; }
function daftarTP(row) { return uniq((row.daftar || []).concat((row.labels || []).map(l => String(l || '').trim())).filter(Boolean)); }
/** simpan perubahan judul/TP lalu hitung ulang rapor & deskripsi semua kelas sejenjang */
function simpanLab(t, ubah, label) { const row = labRow(t.mapel, t.kelas); row.judul = row.judul || []; row.daftar = daftarTP(row); ubah(row); row.daftar = uniq(row.daftar.filter(Boolean)); upsertLocal('tpLabel', [row], { undoLabel: label }); myTugas().filter(x => x.mapel === t.mapel && jenjangOf(x.kelas) === jenjangOf(t.kelas)).forEach(regenDesk); render(); }
function labelsOf(mapel, kelas) { return ((S.d.tpLabel || []).find(l => l.id === lid(mapel, kelas)) || {}).labels || Array(10).fill(''); }
/** kelompokkan nilai harian per tujuan pembelajaran: kolom dengan TP sama dirata-rata dulu */
const tpKey = l => String(l || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '');
function kelompokTP(h, labels) {
  const g = new Map();
  (h || []).forEach((v, i) => { if (v == null) return; const l = String((labels || [])[i] || '').trim(), key = l ? tpKey(l) : '#' + i; if (!g.has(key)) g.set(key, { l: l || 'H' + (i + 1), cols: [], vs: [], named: !!l }); const x = g.get(key); x.cols.push(i); x.vs.push(v); });
  return [...g.values()].map(x => Object.assign(x, { v: mean(x.vs) }));
}
function rataHarian(n, labels) { const g = kelompokTP(n.h, labels); return g.length ? mean(g.map(x => x.v)) : null; }
function hitungRapor(n, labels) { const a = rataHarian(n, labels || labelsOf(n.mapel, n.kelas)); const parts = []; if (a != null) parts.push([a, 2]); if (n.asts != null) parts.push([n.asts, 1]); if (n.asas != null) parts.push([n.asas, 1]); if (!parts.length) return null; return Math.round(parts.reduce((s, [v, w]) => s + v * w, 0) / parts.reduce((s, [, w]) => s + w, 0)); }
function buatDesk(n, labels, kktp) {
  const items = kelompokTP(n.h, labels).filter(x => x.named).map(x => ({ v: x.v, l: x.l }));
  if (n.rapor == null) return '';
  if (!items.length) return n.rapor >= kktp ? 'Menunjukkan penguasaan yang ' + (n.rapor >= 90 ? 'sangat baik' : 'baik') + ' terhadap seluruh tujuan pembelajaran semester ini.' : 'Perlu bimbingan untuk mencapai tujuan pembelajaran semester ini.';
  const hi = items.reduce((a, b) => b.v > a.v ? b : a), lo = items.reduce((a, b) => b.v < a.v ? b : a);
  let s = n.rapor >= kktp ? `Menunjukkan penguasaan yang ${n.rapor >= 90 ? 'sangat baik' : 'baik'} dalam ${hi.l.replace(/\.$/, '')}.` : `Mulai menunjukkan pemahaman dalam ${hi.l.replace(/\.$/, '')}.`;
  if (lo !== hi) s += ` ${lo.v < kktp ? 'Perlu bimbingan' : 'Perlu peningkatan'} dalam ${lo.l.replace(/\.$/, '')}.`;
  return s;
}
function lengkap(n) { return n && n.h.some(x => x != null) && n.asts != null && n.asas != null; }

/* ===== Beranda ===== */
VIEWS.beranda = el => {
  const tg = myTugas(), today = todayISO(), hari = hariOf(today);
  const slots = live('jadwal').filter(j => j.hari === hari && (isAdmin() ? false : j.guruId === S.id)).sort((a, b) => num(a.jam) - num(b.jam));
  const ag = live('agenda').filter(a => a.tanggal === today);
  const nSiswa = uniq(tg.flatMap(t => siswaOf(t.kelas, t.mapel).map(s => s.id + t.mapel))).length;
  let tot = 0, ok = 0; tg.forEach(t => siswaOf(t.kelas, t.mapel).forEach(s => { tot++; if (lengkap((S.d.nilai || []).find(n => n.id === nid(t.mapel, t.kelas, s.id)))) ok++; }));
  const kasus = live('kasus').filter(k => k.status !== 'Selesai').length;
  el.innerHTML = `<div class="sheet"><span class="pill">Hari ini · ${esc(hari)}</span>
   ${!tg.length ? noTugas() : `<div class="cards" style="margin-bottom:18px"><div class="card c-lilac"><small>Kelas & mapel ${isAdmin() ? 'di sekolah' : 'diajar'}</small><b>${tg.length}</b></div><div class="card c-blue"><small>Siswa</small><b>${nSiswa.toLocaleString('id-ID')}</b></div><div class="card c-mint"><small>Nilai rapor lengkap</small><b>${tot ? Math.round(ok / tot * 100) : 0}%</b><small>${ok} dari ${tot}</small></div><div class="card c-pink"><small>Catatan kasus belum selesai</small><b>${kasus}</b></div></div>`}
   ${isAdmin() ? '<p class="mut">Pantau guru yang belum mengisi nilai di menu <a href="#progres">Progres Pengisian</a>.</p>' : `<h3 style="margin:6px 0 10px">Jadwal mengajar hari ini</h3>${slots.length ? `<div class="scroll"><table><thead><tr><th>Jam ke</th><th>Waktu</th><th>Kelas</th><th>Mapel</th><th>Agenda</th><th></th></tr></thead><tbody>${slots.map(j => { const done = ag.some(a => a.kelas === j.kelas && a.mapel === j.mapel && String(a.jam) === String(j.jam)); return `<tr><td>${esc(j.jam)}</td><td>${esc(j.mulai)}${j.selesai ? '–' + esc(j.selesai) : ''}</td><td><b>${esc(j.kelas)}</b></td><td>${esc(j.mapel)}</td><td>${done ? '<span class="tag ok">sudah diisi</span>' : '<span class="tag wait">belum</span>'}</td><td>${done ? '' : `<button class="btn sm" data-slot="${esc(j.id)}">Isi agenda & absen</button>`}</td></tr>`; }).join('')}</tbody></table></div>` : `<p class="mut">Tidak ada jadwal mengajar hari ${esc(hari)}${live('jadwal').length ? '' : ' (jadwal belum diisi wakasek)'}.</p>`}`}
  </div>`;
  el.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => agendaForm(null, live('jadwal').find(j => j.id === b.dataset.slot)));
};

/* ===== Jadwal ===== */
VIEWS.jadwal = el => {
  const all = live('jadwal'); const mode = LS.get('jmode', isAdmin() ? 'kelas' : 'saya');
  const kelasList = uniq(all.map(j => j.kelas)).sort(sortKelas), guruList = S.d.users.filter(u => u.aktif !== '0');
  let pick = LS.get('jpick', ''), rows;
  if (!isAdmin() || mode === 'saya') rows = all.filter(j => j.guruId === S.id);
  else if (mode === 'kelas') { if (!kelasList.includes(pick)) pick = kelasList[0] || ''; rows = all.filter(j => j.kelas === pick); }
  else { if (!guruList.some(g => g.id === pick)) pick = guruList[0]?.id || ''; rows = all.filter(j => j.guruId === pick); }
  const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].filter(d => d !== 'Sabtu' || all.some(j => j.hari === 'Sabtu'));
  const jams = uniq(all.map(j => j.jam)).sort((a, b) => num(a) - num(b));
  const waktu = jm => { const j = all.find(x => x.jam === jm && x.mulai); return j ? `${j.mulai}${j.selesai ? '–' + j.selesai : ''}` : ''; };
  const jp = rows.length;
  el.innerHTML = `<div class="sheet"><span class="pill">Jadwal pelajaran</span>
   ${isAdmin() ? `<div class="row" style="margin-bottom:12px"><div class="chips" id="jm">${[['kelas', 'Per kelas'], ['guru', 'Per guru'], ['saya', 'Jadwal saya']].map(([k, t]) => `<button class="chip ${mode === k ? 'on' : ''}" data-m="${k}">${t}</button>`).join('')}</div>${mode === 'kelas' ? `<label class="f">Kelas<select id="jp">${kelasList.map(k => `<option ${k === pick ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>` : mode === 'guru' ? `<label class="f">Guru<select id="jp">${guruList.map(g => `<option value="${esc(g.id)}" ${g.id === pick ? 'selected' : ''}>${esc(g.nama)}</option>`).join('')}</select></label>` : ''}<a class="btn sm" href="#data" style="margin-left:auto">Ubah jadwal di Data Sekolah</a></div>` : ''}
   ${!all.length ? '<p class="mut">Jadwal belum diisi wakasek.</p>' : `<p class="small mut" style="margin:0 0 8px">${jp} jam pelajaran per minggu.</p><div class="scroll"><table><thead><tr><th>Jam ke</th>${days.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>${jams.map(jm => `<tr><td><b>${esc(jm)}</b><br><span class="small mut">${esc(waktu(jm))}</span></td>${days.map(d => { const c = rows.filter(j => j.hari === d && j.jam === jm); return `<td>${c.map(j => `<div class="slot"><b>${esc(mode === 'kelas' && isAdmin() ? j.mapel : j.kelas)}</b>${esc(mode === 'kelas' && isAdmin() ? userName(j.guruId) : j.mapel)}</div>`).join('')}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`}</div>`;
  $('#jm')?.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { LS.set('jmode', b.dataset.m); render(); } });
  $('#jp')?.addEventListener('change', e => { LS.set('jpick', e.target.value); render(); });
};

/* ===== Agenda mengajar ===== */
VIEWS.agenda = el => {
  const gid = t => t.guruId || t.guru || '';
  // wakasek: pilih guru dulu; guru: hanya agendanya sendiri
  let gSel = '', guruOpt = '';
  if (isAdmin()) {
    const gl = uniq(myTugas().map(gid).concat(live('agenda').map(a => a.guruId)).filter(Boolean)).map(g => ({ g, nama: ((myTugas().find(t => gid(t) === g)) || live('agenda').find(a => a.guruId === g) || {}).guru || g })).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    gSel = LS.get('agG', ''); if (!gl.some(x => x.g === gSel)) gSel = gl[0] ? gl[0].g : '';
    guruOpt = gl.length ? `<label class="f">Guru<select id="agG">${gl.map(x => `<option value="${esc(x.g)}" ${x.g === gSel ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select></label>` : '';
  }
  const pemilik = isAdmin() ? gSel : S.id;
  const list = live('agenda').filter(a => a.guruId === pemilik).sort((a, b) => b.tanggal.localeCompare(a.tanggal) || String(b.jam).localeCompare(String(a.jam)));
  const opts = uniq(myTugas().filter(t => !isAdmin() || gid(t) === pemilik).sort(urutTugas).map(t => t.kelas + '|' + t.mapel).concat(list.map(a => a.kelas + '|' + a.mapel)));
  let f = LS.get('agf', ''); if (f && !opts.includes(f)) f = '';
  const shown = list.filter(a => !f || a.kelas + '|' + a.mapel === f).slice(0, 200);
  el.innerHTML = `<div class="sheet"><span class="pill">Agenda mengajar</span>
   <div class="row" style="margin-bottom:12px"><button class="btn pri" id="agNew">+ Isi agenda & absensi</button>${guruOpt}<label class="f">Kelas & mapel<select id="agF"><option value="">Semua kelas & mapel</option>${opts.map(o => `<option value="${esc(o)}" ${o === f ? 'selected' : ''}>${esc(o.replace('|', ' · '))}</option>`).join('')}</select></label><button class="btn sm" id="agX">Unduh Excel</button></div>
   ${shown.length ? `<div class="scroll"><table><thead><tr><th>Tanggal</th><th>Jam</th><th>Kelas</th><th>Mapel</th><th>Materi / tujuan pembelajaran</th><th>Tidak hadir</th>${isAdmin() ? '<th>Guru</th>' : ''}<th></th></tr></thead><tbody>${shown.map(a => { const ab = Object.entries(a.absen || {}); return `<tr><td>${esc(tglPendek(a.tanggal))}<br><span class="small mut">${esc(hariOf(a.tanggal))}</span></td><td>${esc(a.jam)}</td><td><b>${esc(a.kelas)}</b></td><td>${esc(a.mapel)}</td><td>${esc(a.materi)}${a.catatan ? `<br><span class="small mut">${esc(a.catatan)}</span>` : ''}</td><td class="small">${ab.length ? ab.map(([sid, v]) => esc((live('siswa').find(s => s.id === sid) || {}).nama || '?') + ' (' + v + ')').join(', ') : '<span class="tag ok">hadir semua</span>'}</td>${isAdmin() ? `<td class="small">${esc(a.guru)}</td>` : ''}<td><div class="btns">${a.guruId === S.id || isAdmin() ? `<button class="btn sm" data-ed="${esc(a.id)}">Ubah</button><button class="btn sm dan" data-del="${esc(a.id)}">Hapus</button>` : ''}</div></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="mut">Belum ada agenda. Klik "Isi agenda & absensi" setelah mengajar.</p>'}</div>`;
  $('#agNew').onclick = () => agendaForm();
  $('#agF').onchange = e => { LS.set('agf', e.target.value); render(); };
  $('#agG') && ($('#agG').onchange = e => { LS.set('agG', e.target.value); LS.set('agf', ''); render(); });
  $('#agX').onclick = () => { const ws = XLSX.utils.json_to_sheet(shown.map(a => ({ Tanggal: a.tanggal, Hari: hariOf(a.tanggal), 'Jam ke': a.jam, Kelas: a.kelas, Mapel: a.mapel, Materi: a.materi, Kegiatan: a.kegiatan, Catatan: a.catatan, 'Tidak hadir': Object.entries(a.absen || {}).map(([sid, v]) => ((live('siswa').find(s => s.id === sid) || {}).nama || '?') + ' (' + v + ')').join(', '), Guru: a.guru }))); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Agenda'); saveFile('Agenda Mengajar.xlsx', new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })])); };
  el.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => agendaForm(live('agenda').find(a => a.id === b.dataset.ed)));
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const a = live('agenda').find(x => x.id === b.dataset.del); upsertLocal('agenda', [Object.assign({}, a, { hapus: '1' })], { undoLabel: 'hapus agenda' }); toast('Agenda dihapus', true); render(); });
};
function agendaForm(a, slot) {
  let tg = myTugas(), gPilih = S.id, gNama = S.nama;
  if (isAdmin()) { const g0 = a ? a.guruId : LS.get('agG', ''), f = tg.filter(t => (t.guruId || t.guru) === g0); if (f.length) { tg = f; gPilih = g0; gNama = f[0].guru || g0; } }
  tg = [...tg].sort(urutTugas);
  if (!tg.length && !a) { toast('Belum ada pembagian tugas.'); return; }
  const st = a ? JSON.parse(JSON.stringify(a)) : { id: uid('a'), tanggal: todayISO(), guruId: gPilih, guru: gNama, kelas: slot?.kelas || '', mapel: slot?.mapel || '', jam: slot?.jam || '', materi: '', kegiatan: '', catatan: '', absen: {} };
  if (!st.kelas && tg[0]) { st.kelas = tg[0].kelas; st.mapel = tg[0].mapel; }
  const draw = () => {
    const slots = live('jadwal').filter(j => j.guruId === st.guruId && j.hari === hariOf(st.tanggal)).sort((x, y) => num(x.jam) - num(y.jam));
    const sis = siswaOf(st.kelas, st.mapel), cnt = v => Object.values(st.absen).filter(x => x === v).length;
    dialog(`<h2>${a ? 'Ubah' : 'Isi'} agenda mengajar</h2>
     <div class="row" style="margin:10px 0"><label class="f">Tanggal<input type="date" id="fT" value="${esc(st.tanggal)}"></label>
     ${slots.length ? `<label class="f">Dari jadwal ${esc(hariOf(st.tanggal))}<select id="fSl"><option value="">— pilih —</option>${slots.map(j => `<option value="${esc(j.id)}" ${j.kelas === st.kelas && j.mapel === st.mapel && String(j.jam) === String(st.jam) ? 'selected' : ''}>Jam ${esc(j.jam)} · ${esc(j.kelas)} ${esc(j.mapel)}</option>`).join('')}</select></label>` : ''}
     <label class="f">Kelas & mapel<select id="fKM">${tg.map(t => `<option value="${esc(tKey(t))}" ${t.kelas === st.kelas && t.mapel === st.mapel ? 'selected' : ''}>${esc(t.kelas + ' · ' + t.mapel)}</option>`).join('')}</select></label>
     <label class="f">Jam ke<input id="fJ" value="${esc(st.jam)}" placeholder="mis. 3-4" style="width:96px"></label></div>
     <label class="f">Materi / tujuan pembelajaran<input id="fM" value="${esc(st.materi)}" placeholder="mis. Sistem reproduksi manusia"></label>
     <label class="f" style="margin-top:8px">Kegiatan pembelajaran<textarea id="fK" placeholder="opsional">${esc(st.kegiatan)}</textarea></label>
     <label class="f" style="margin-top:8px">Catatan<input id="fC" value="${esc(st.catatan)}" placeholder="opsional"></label>
     <h3 style="margin:14px 0 6px">Absensi (${sis.length} siswa)</h3><p class="small mut" style="margin:0 0 6px">Semua dianggap hadir. Ubah hanya yang tidak hadir. Hadir ${sis.length - Object.keys(st.absen).length} · S ${cnt('S')} · I ${cnt('I')} · A ${cnt('A')}</p>
     <div class="absen" id="fAb">${sis.map(s => `<div class="s"><span class="small">${esc(s.nama)}</span><span class="seg" data-sid="${esc(s.id)}">${['H', 'S', 'I', 'A'].map(v => `<button type="button" data-v="${v}" class="${(st.absen[s.id] || 'H') === v ? 'on' : ''}">${v}</button>`).join('')}</span></div>`).join('') || '<p class="mut">Belum ada data siswa di kelas ini.</p>'}</div>
     <div class="btns" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="fNo">Batal</button><button class="btn pri" id="fOk">Simpan agenda</button></div>`, close => {
      const keep = () => { st.tanggal = $('#fT').value; st.jam = $('#fJ').value.trim(); st.materi = $('#fM').value.trim(); st.kegiatan = $('#fK').value.trim(); st.catatan = $('#fC').value.trim(); };
      $('#fT').onchange = () => { keep(); draw(); };
      $('#fSl')?.addEventListener('change', e => { keep(); const j = live('jadwal').find(x => x.id === e.target.value); if (j) { if (j.kelas !== st.kelas || j.mapel !== st.mapel) st.absen = {}; st.kelas = j.kelas; st.mapel = j.mapel; st.jam = j.jam; } draw(); });
      $('#fKM').onchange = e => { keep(); const [m, k] = e.target.value.split('|'); if (k !== st.kelas || m !== st.mapel) st.absen = {}; st.mapel = m; st.kelas = k; draw(); };
      $('#fAb').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; keep(); const sid = b.parentElement.dataset.sid; if (b.dataset.v === 'H') delete st.absen[sid]; else st.absen[sid] = b.dataset.v; draw(); };
      $('#fNo').onclick = close;
      $('#fOk').onclick = () => { keep(); if (!st.materi) { toast('Isi materi yang diajarkan.'); $('#fM').focus(); return; } upsertLocal('agenda', [st], { undoLabel: a ? 'ubah agenda' : 'isi agenda' }); close(); toast('Agenda tersimpan', true); render(); };
    });
  };
  draw();
}

/* ===== Buku nilai ===== */
VIEWS.nilai = el => {
  const { list, k, t } = pickTugas('bnKey'); if (!t) { el.innerHTML = noTugas(); return; }
  const sis = siswaOf(t.kelas, t.mapel), labels = labelsOf(t.mapel, t.kelas), kk = kktpOf(t.kelas);
  const rows = sis.map(s => ({ s, n: nilaiOf(t.mapel, t.kelas, s.id) }));
  const usedH = Math.max(3, ...rows.map(r => { let m = 0; r.n.h.forEach((v, i) => { if (v != null) m = i + 1; }); return m; }), labels.reduce((m, l, i) => l ? i + 1 : m, 0));
  const tambah = LS.get('hcol_' + k, 0), nCol = Math.min(MAXH, Math.max(usedH + 1, tambah));
  const lab = labRow(t.mapel, t.kelas), judul = lab.judul || [], tpList = daftarTP(lab);
  const grupTP = kelompokTP(labels.map((l, i) => String(l || '').trim() ? 1 : null), labels).filter(x => x.cols.length > 1);
  const done = rows.filter(r => lengkap(r.n)).length, under = rows.filter(r => r.n.rapor != null && r.n.rapor < kk).length;
  el.innerHTML = `<div class="sheet"><span class="pill">Buku nilai</span>
   <div class="row" style="margin-bottom:10px">${tugasSelect('bnSel', list, k, 'bnKey')}<div class="btns" style="margin-left:auto"><button class="btn sm pri" id="bnAuto">Isi otomatis</button><button class="btn sm" id="bnX">Unduh Excel</button><button class="btn sm" id="bnXa">Unduh semua kelas saya</button><label class="btn sm" style="cursor:pointer">Unggah Excel<input type="file" id="bnU" accept=".xlsx,.xls" hidden multiple></label></div></div>
   <div class="chips small" style="margin-bottom:10px"><span class="tag">${sis.length} siswa</span><span class="tag ${done === sis.length && sis.length ? 'ok' : 'wait'}">lengkap ${done}/${sis.length}</span><span class="tag ${under ? 'no' : 'ok'}">di bawah KKTP ${kk}: ${under}</span><span class="tag">Rapor = (2 × rata-rata harian + ASTS + ASAS) ÷ 4</span></div>
   ${grupTP.length ? `<div class="note small" style="margin-bottom:10px">TP yang sama dirata-rata dulu sebelum masuk rata-rata harian: ${grupTP.map(g => `<b>${esc(g.l)}</b> (${g.cols.map(i => 'H' + (i + 1)).join(', ')})`).join('; ')}.</div>` : ''}
   ${!sis.length ? '<p class="mut">Belum ada siswa di kelas ini. Wakasek perlu mengimpor daftar siswa.</p>' : `<div class="scroll" style="max-height:72vh"><table class="gb" id="gb"><thead>
    <tr><th class="nm">Judul nilai →</th>${Array.from({ length: nCol }, (_, i) => `<th><input class="lbl jdl" data-j="${i}" value="${esc(judul[i] || '')}" placeholder="H${i + 1}" title="Judul nilai harian ${i + 1}, mis. Tugas 1, UH Bab 2, Praktikum"></th>`).join('')}<th class="c">${nCol < MAXH ? '<button class="btn sm" id="hAdd" title="Tambah kolom nilai harian" style="min-height:30px;padding:0 10px;white-space:nowrap">+ Kolom</button>' : ''}</th><th colspan="4"></th></tr>
    <tr><th class="nm">Tujuan pembelajaran →<br><button class="btn sm" id="tpKelola" style="min-height:26px;padding:0 8px;font-size:.75rem;margin-top:4px">Kelola daftar TP</button></th>${Array.from({ length: nCol }, (_, i) => { const cur = String(labels[i] || '').trim(); return `<th><select class="lbl tpSel" data-l="${i}" title="${esc(cur || 'Pilih tujuan pembelajaran untuk kolom ini')}"><option value="">— TP —</option>${tpList.map(l => `<option ${l === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}<option value="__baru">+ TP baru…</option></select></th>`; }).join('')}<th></th><th colspan="4"></th></tr>
    <tr><th class="nm">Nama siswa</th>${Array.from({ length: nCol }, (_, i) => `<th class="c small">H${i + 1}</th>`).join('')}<th class="c" title="Rata-rata harian (TP sama dirata-rata dulu)">Rata H</th><th class="c">ASTS</th><th class="c">ASAS</th><th class="c">Rapor</th><th>Deskripsi capaian</th></tr></thead>
    <tbody>${rows.map((r, ri) => `<tr data-sid="${esc(r.s.id)}"><td class="nm"><b>${ri + 1}.</b> ${esc(r.s.nama)}<br><span class="small mut">${esc(r.s.nis || '')}</span></td>
     ${Array.from({ length: nCol }, (_, i) => cellIn(r.n.h[i], 'h' + i, ri)).join('')}<td class="c rh small">${fmt(rataHarian(r.n, labels)) || '–'}</td>${cellIn(r.n.asts, 'asts', ri, true)}${cellIn(r.n.asas, 'asas', ri, true)}
     <td class="rp ${r.n.rapor != null && r.n.rapor < kk ? 'lo' : ''}">${r.n.rapor ?? '–'}</td>
     <td><textarea data-desk="1" placeholder="otomatis">${esc(r.n.desk || '')}</textarea>${r.n.deskManual === '1' ? '<br><button class="btn sm" data-auto="1" style="min-height:26px;padding:0 8px;font-size:.75rem">kembali otomatis</button>' : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="small mut" style="margin:8px 0 0">Tekan Enter untuk pindah ke baris berikutnya. Kolom H bertambah otomatis; klik "+ Kolom" untuk menambah sendiri (sampai H${MAXH}). Judul nilai bebas diisi; TP dipilih dari daftar (klik "Kelola daftar TP" untuk menambah, mengganti nama, atau menghapus TP). Kolom dengan TP sama dirata-rata dulu per TP. Deskripsi dibuat otomatis dari nilai tertinggi & terendah per tujuan pembelajaran; jika diketik sendiri, tidak akan ditimpa.</p>`}</div>`;
  $('#bnSel').onchange = e => { LS.set('bnKey', e.target.value); render(); };
  $('#hAdd') && ($('#hAdd').onclick = () => { LS.set('hcol_' + k, Math.min(MAXH, nCol + 1)); render(); setTimeout(() => { const x = $(`input.jdl[data-j="${nCol}"]`); x && x.focus(); }, 30); });
  $('#bnAuto').onclick = () => isiOtomatis(t, nCol);
  $('#tpKelola') && ($('#tpKelola').onclick = () => kelolaTP(t));
  $('#bnX').onclick = () => exportBN([t]); $('#bnXa').onclick = () => exportBN(myTugas());
  $('#bnU').onchange = e => { importBN([...e.target.files]); e.target.value = ''; };
  const gb = $('#gb'); if (!gb) return;
  gb.addEventListener('keydown', e => { const inp = e.target.closest('input.v'); if (!inp) return; if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const ri = +inp.dataset.r + (e.key === 'ArrowUp' ? -1 : 1); const nx = gb.querySelector(`input.v[data-f="${inp.dataset.f}"][data-r="${ri}"]`); if (nx) { nx.focus(); nx.select(); } } });
  gb.addEventListener('change', e => {
    const tgt = e.target, tr = tgt.closest('tr');
    if (tgt.classList.contains('jdl')) { const i = +tgt.dataset.j, v = tgt.value.trim(); simpanLab(t, r => { while (r.judul.length <= i) r.judul.push(''); r.judul[i] = v; }, 'ubah judul nilai'); return; }
    if (tgt.classList.contains('tpSel')) { const i = +tgt.dataset.l;
      const pasang = v => simpanLab(t, r => { while (r.labels.length <= i) r.labels.push(''); r.labels[i] = v; if (v && !r.daftar.includes(v)) r.daftar.push(v); }, 'pilih TP');
      if (tgt.value === '__baru') { tgt.value = String(labels[i] || ''); tpBaru(nama => pasang(nama)); } else pasang(tgt.value); return; }
    if (!tr || !tr.dataset.sid) return;
    const n = JSON.parse(JSON.stringify(nilaiOf(t.mapel, t.kelas, tr.dataset.sid)));
    if (tgt.dataset.desk) { n.desk = tgt.value.trim(); n.deskManual = n.desk ? '1' : ''; if (!n.desk) n.desk = buatDesk(n, labelsOf(t.mapel, t.kelas), kk); upsertLocal('nilai', [n], { undoLabel: 'ubah deskripsi' }); render(); return; }
    const f = tgt.dataset.f, raw = tgt.value.trim(), v = num(raw);
    if (raw && v == null) { toast('Isi angka 0–100.'); tgt.classList.add('bad'); return; }
    if (v != null && (v < 0 || v > 100)) { toast(`Nilai ${v} di luar 0–100. Periksa kembali.`); tgt.classList.add('bad'); }
    if (f[0] === 'h') n.h[+f.slice(1)] = v; else n[f] = v;
    n.rapor = hitungRapor(n, labelsOf(t.mapel, t.kelas)); if (n.deskManual !== '1') n.desk = buatDesk(n, labelsOf(t.mapel, t.kelas), kk);
    upsertLocal('nilai', [n], { undoLabel: 'ubah nilai ' + (live('siswa').find(s => s.id === n.siswaId) || {}).nama });
    tr.querySelector('.rh').textContent = fmt(rataHarian(n, labelsOf(t.mapel, t.kelas))) || '–';
    const td = tr.querySelector('.rp'); td.textContent = n.rapor ?? '–'; td.classList.toggle('lo', n.rapor != null && n.rapor < kk);
    const ta = tr.querySelector('[data-desk]'); if (n.deskManual !== '1') ta.value = n.desk;
    tgt.classList.toggle('emp', v == null); if (v != null && v <= 100 && v >= 0) tgt.classList.remove('bad');
    if (f === 'h' + (nCol - 1) && nCol < MAXH && v != null) { const a = document.activeElement; render(); }
  });
  gb.addEventListener('click', e => { const b = e.target.closest('[data-auto]'); if (!b) return; const n = JSON.parse(JSON.stringify(nilaiOf(t.mapel, t.kelas, b.closest('tr').dataset.sid))); n.deskManual = ''; n.desk = buatDesk(n, labelsOf(t.mapel, t.kelas), kk); upsertLocal('nilai', [n], { undoLabel: 'deskripsi otomatis' }); render(); });
};
/* ===== Daftar TP ===== */
function tpBaru(cb) {
  dialog(`<h2>Tujuan pembelajaran baru</h2><label class="f">Nama TP<input id="tpN" placeholder="mis. Menjelaskan sistem reproduksi manusia"></label><div class="btns" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="tpNo">Batal</button><button class="btn pri" id="tpOk">Tambah</button></div>`, close => {
    setTimeout(() => $('#tpN').focus(), 20); const ok = () => { const v = $('#tpN').value.trim().replace(/\s+/g, ' '); if (!v) { $('#tpN').focus(); return; } close(); cb(v); };
    $('#tpNo').onclick = close; $('#tpOk').onclick = ok; $('#tpN').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } };
  });
}
function kelolaTP(t) {
  const draw = () => {
    const row = labRow(t.mapel, t.kelas), list = daftarTP(row), pakai = l => (row.labels || []).filter(x => String(x || '').trim() === l).length;
    dialog(`<h2>Daftar tujuan pembelajaran</h2><p class="small mut" style="margin-top:-4px">${esc(t.mapel)} kelas ${esc(String(jenjangOf(t.kelas)))} · berlaku untuk semua kelas ${esc(String(jenjangOf(t.kelas)))} yang Anda ajar. Mengganti nama TP otomatis mengganti di semua kolom yang memakainya.</p>
     ${list.length ? `<div class="scroll"><table><tbody id="tpT">${list.map((l, i) => `<tr><td style="width:28px">${i + 1}.</td><td><input data-i="${i}" value="${esc(l)}" style="width:100%"></td><td class="small mut" style="white-space:nowrap">${pakai(l) ? pakai(l) + ' kolom' : 'belum dipakai'}</td><td><button class="btn sm dan" data-del="${i}">Hapus</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Belum ada TP.</p>'}
     <div class="row" style="margin-top:12px"><input id="tpAdd" placeholder="Tambah TP baru…" style="flex:1"><button class="btn" id="tpAddB">Tambah</button></div>
     <div class="btns" style="justify-content:flex-end;margin-top:14px"><button class="btn pri" id="tpDone">Selesai</button></div>`, close => {
      const add = () => { const v = $('#tpAdd').value.trim().replace(/\s+/g, ' '); if (!v) return; if (list.includes(v)) { toast('TP itu sudah ada.'); return; } simpanLab(t, r => { r.daftar.push(v); }, 'tambah TP'); draw(); setTimeout(() => $('#tpAdd')?.focus(), 20); };
      $('#tpAddB').onclick = add; $('#tpAdd').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
      $('#tpT')?.addEventListener('change', e => { const inp = e.target.closest('input[data-i]'); if (!inp) return; const lama = list[+inp.dataset.i], baru = inp.value.trim().replace(/\s+/g, ' '); if (!baru || baru === lama) { inp.value = lama; return; } simpanLab(t, r => { r.daftar = r.daftar.map(x => x === lama ? baru : x); r.labels = r.labels.map(x => String(x || '').trim() === lama ? baru : x); }, 'ganti nama TP'); draw(); });
      $('#tpT')?.addEventListener('click', async e => { const b = e.target.closest('[data-del]'); if (!b) return; const l = list[+b.dataset.del], n = pakai(l); const go = () => simpanLab(t, r => { r.daftar = r.daftar.filter(x => x !== l); r.labels = r.labels.map(x => String(x || '').trim() === l ? '' : x); }, 'hapus TP');
        if (n) { close(); if (await ask('Hapus TP ini?', `"${l}" dipakai di ${n} kolom. Kolom tersebut akan menjadi tanpa TP. Bisa dibatalkan dengan Urungkan.`, 'Hapus')) go(); kelolaTP(t); } else { go(); draw(); } });
      $('#tpDone').onclick = close;
    });
  };
  draw();
}
/* ===== Isi otomatis: nilai kosong / di bawah KKTP ===== */
function isiOtomatis(t, nCol) {
  const kk = kktpOf(t.kelas), L = labelsOf(t.mapel, t.kelas), J = labRow(t.mapel, t.kelas).judul || [];
  const st = Object.assign({ pakai: 'kktp', lain: '', cols: ['asts', 'asas'], mode: 'kosong', cak: 'kelas' }, LS.get('autoCfg', {}));
  st.cols = st.cols.filter(c => !/^h\d+$/.test(c) || +c.slice(1) < nCol);
  const sama = myTugas().filter(x => x.mapel === t.mapel);
  const hitung = () => {
    const nilai = st.pakai === 'kktp' ? null : num(st.lain), targets = st.cak === 'semua' ? sama : [t], ch = []; let kosong = 0, naik = 0;
    targets.forEach(x => { const KK = kktpOf(x.kelas), v = nilai ?? KK, LL = labelsOf(x.mapel, x.kelas); siswaOf(x.kelas, x.mapel).forEach(s => {
      const n = JSON.parse(JSON.stringify(nilaiOf(x.mapel, x.kelas, s.id))); let ub = false;
      st.cols.forEach(c => { const get = () => c[0] === 'h' ? n.h[+c.slice(1)] : n[c], set = val => { if (c[0] === 'h') { while (n.h.length <= +c.slice(1)) n.h.push(null); n.h[+c.slice(1)] = val; } else n[c] = val; };
        const cur = get();
        if (cur == null && st.mode !== 'bawah') { set(v); kosong++; ub = true; }
        else if (cur != null && st.mode !== 'kosong' && cur < KK && v > cur) { set(v); naik++; ub = true; } });
      if (ub) { n.rapor = hitungRapor(n, LL); if (n.deskManual !== '1') n.desk = buatDesk(n, LL, KK); ch.push(n); } }); });
    return { ch, kosong, naik, nilai, targets };
  };
  const draw = () => {
    const h = hitung(), vTxt = st.pakai === 'kktp' ? (st.cak === 'semua' ? 'KKTP masing-masing jenjang' : 'KKTP ' + kk) : (num(st.lain) ?? '…');
    dialog(`<h2>Isi nilai otomatis</h2><p class="small mut" style="margin-top:-4px">${esc(st.cak === 'semua' ? 'Semua kelas ' + t.mapel + ' yang Anda ajar' : t.kelas + ' · ' + t.mapel)}. Nilai yang sudah ada tidak pernah diturunkan. Bisa dibatalkan dengan Urungkan.</p>
     <h3 style="margin:12px 0 6px">Nilai pengisi</h3><div class="chips" id="aV"><button type="button" class="chip ${st.pakai === 'kktp' ? 'on' : ''}" data-v="kktp">KKTP (${kk})</button><button type="button" class="chip ${st.pakai === 'lain' ? 'on' : ''}" data-v="lain">Nilai lain</button>${st.pakai === 'lain' ? `<input id="aL" inputmode="decimal" value="${esc(st.lain)}" placeholder="mis. 85" style="width:90px;min-height:36px">` : ''}</div>
     <h3 style="margin:14px 0 6px">Yang diisi</h3><div class="chips" id="aM">${[['kosong', 'Nilai kosong saja'], ['bawah', 'Naikkan yang di bawah KKTP saja'], ['keduanya', 'Kosong + di bawah KKTP']].map(([k2, tx]) => `<button type="button" class="chip ${st.mode === k2 ? 'on' : ''}" data-v="${k2}">${tx}</button>`).join('')}</div>
     <h3 style="margin:14px 0 6px">Kolom</h3><div class="chips" id="aC"><button type="button" class="chip" data-all="1">Semua harian</button>${Array.from({ length: nCol }, (_, i) => `<button type="button" class="chip ${st.cols.includes('h' + i) ? 'on' : ''}" data-v="h${i}" title="${esc(L[i] ? 'TP: ' + L[i] : '')}">${esc(J[i] || 'H' + (i + 1))}${L[i] ? ' · ' + esc(String(L[i]).slice(0, 14)) : ''}</button>`).join('')}<button type="button" class="chip ${st.cols.includes('asts') ? 'on' : ''}" data-v="asts">ASTS</button><button type="button" class="chip ${st.cols.includes('asas') ? 'on' : ''}" data-v="asas">ASAS</button></div>
     <h3 style="margin:14px 0 6px">Cakupan</h3><div class="chips" id="aK"><button type="button" class="chip ${st.cak === 'kelas' ? 'on' : ''}" data-v="kelas">Kelas ${esc(t.kelas)} saja</button>${sama.length > 1 ? `<button type="button" class="chip ${st.cak === 'semua' ? 'on' : ''}" data-v="semua">Semua kelas ${esc(t.mapel)} saya (${sama.map(x => esc(x.kelas)).join(', ')})</button>` : ''}</div>
     <div class="note small" style="margin-top:14px" id="aP">${!st.cols.length ? 'Pilih minimal satu kolom.' : st.pakai === 'lain' && num(st.lain) == null ? 'Isi angka nilai pengisi.' : `Diisi dengan <b>${esc(String(vTxt))}</b>: ${h.kosong} sel kosong terisi${st.mode !== 'kosong' ? `, ${h.naik} nilai di bawah KKTP dinaikkan` : ''}, pada ${h.ch.length} siswa.`}</div>
     <div class="btns" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="aNo">Batal</button><button class="btn pri" id="aOk" ${h.ch.length ? '' : 'disabled'}>Terapkan</button></div>`, close => {
      $('#aV').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { st.pakai = b.dataset.v; draw(); if (st.pakai === 'lain') setTimeout(() => $('#aL')?.focus(), 20); } };
      $('#aL')?.addEventListener('input', e => { st.lain = e.target.value; const h2 = hitung(); $('#aP').innerHTML = num(st.lain) == null ? 'Isi angka nilai pengisi.' : `Diisi dengan <b>${esc(st.lain)}</b>: ${h2.kosong} sel kosong terisi${st.mode !== 'kosong' ? `, ${h2.naik} nilai di bawah KKTP dinaikkan` : ''}, pada ${h2.ch.length} siswa.`; $('#aOk').disabled = !h2.ch.length || (num(st.lain) ?? 0) > 100; });
      $('#aM').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { st.mode = b.dataset.v; draw(); } };
      $('#aK').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { st.cak = b.dataset.v; draw(); } };
      $('#aC').onclick = e => { const b = e.target.closest('[data-v],[data-all]'); if (!b) return; if (b.dataset.all) { const hs = Array.from({ length: nCol }, (_, i) => 'h' + i), all = hs.every(c => st.cols.includes(c)); st.cols = all ? st.cols.filter(c => !hs.includes(c)) : uniq(st.cols.concat(hs)); } else { const c = b.dataset.v; st.cols = st.cols.includes(c) ? st.cols.filter(x => x !== c) : st.cols.concat(c); } draw(); };
      $('#aNo').onclick = close;
      $('#aOk').onclick = () => { const h2 = hitung(); if (st.pakai === 'lain' && ((num(st.lain) ?? -1) < 0 || num(st.lain) > 100)) { toast('Nilai pengisi harus 0–100.'); return; } if (!h2.ch.length) return; LS.set('autoCfg', st); upsertLocal('nilai', h2.ch, { undoLabel: 'isi nilai otomatis' }); close(); toast(`${h2.kosong + h2.naik} nilai diisi otomatis pada ${h2.ch.length} siswa`, true); render(); };
    });
  };
  draw();
}
function cellIn(v, f, r, must) { return `<td class="c"><input class="v ${v == null && must ? 'emp' : ''} ${v != null && (v < 0 || v > 100) ? 'bad' : ''}" inputmode="decimal" data-f="${f}" data-r="${r}" value="${v ?? ''}" aria-label="${f}"></td>`; }
function regenDesk(t) { const L = labelsOf(t.mapel, t.kelas), kk = kktpOf(t.kelas), ch = []; siswaOf(t.kelas, t.mapel).forEach(s => { const n = (S.d.nilai || []).find(x => x.id === nid(t.mapel, t.kelas, s.id)); if (n) { const c = JSON.parse(JSON.stringify(n)); c.rapor = hitungRapor(c, L); if (c.deskManual !== '1') c.desk = buatDesk(c, L, kk); if (c.desk !== n.desk || c.rapor !== n.rapor) ch.push(c); } }); if (ch.length) upsertLocal('nilai', ch); }
function exportBN(tugas) {
  const wb = XLSX.utils.book_new(), used = new Set();
  tugas.forEach(t => {
    const sis = siswaOf(t.kelas, t.mapel), L = labelsOf(t.mapel, t.kelas);
    const nH = Math.max(10, ...sis.map(s => { let m = 0; nilaiOf(t.mapel, t.kelas, s.id).h.forEach((v, i) => { if (v != null) m = i + 1; }); return m; }), L.reduce((m, l, i) => String(l || '').trim() ? i + 1 : m, 0));
    const Hh = Array.from({ length: nH }, (_, i) => 'H' + (i + 1)), JJ = labRow(t.mapel, t.kelas).judul || [];
    const aoa = [['Mapel', t.mapel, 'Kelas', t.kelas, 'Tahun', S.d.tp, 'Semester', S.d.sem, 'Guru', t.guru || S.nama], ['Judul nilai →', '', '', ...Array.from({ length: nH }, (_, i) => JJ[i] || '')], ['Tujuan pembelajaran →', '', '', ...Array.from({ length: nH }, (_, i) => L[i] || ''), '', '', 'TP sama dirata-rata dulu; rapor dihitung ulang aplikasi saat diunggah'], ['No', 'NIS', 'Nama', ...Hh, 'ASTS', 'ASAS', 'Rapor', 'Deskripsi']];
    sis.forEach((s, i) => { const n = nilaiOf(t.mapel, t.kelas, s.id); aoa.push([i + 1, s.nis, s.nama, ...Array.from({ length: nH }, (_, j) => n.h[j] ?? ''), n.asts ?? '', n.asas ?? '', n.rapor ?? '', n.desk || '']); });
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 4 }, { wch: 11 }, { wch: 30 }, ...Array(nH + 2).fill({ wch: 6 }), { wch: 7 }, { wch: 60 }];
    let nm = (t.kelas + ' ' + t.mapel).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31); while (used.has(nm)) nm = nm.slice(0, 28) + used.size; used.add(nm);
    XLSX.utils.book_append_sheet(wb, ws, nm);
  });
  saveFile(`Buku Nilai ${tugas.length === 1 ? tugas[0].kelas + ' ' + tugas[0].mapel : S.nama} ${S.d.tp.replace('/', '-')} ${S.d.sem}.xlsx`, new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })]));
}
async function importBN(files) {
  const mine = myTugas(), ch = [], labs = [], info = [], skip = [];
  for (const f of files) {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    for (const sn of wb.SheetNames) {
      const a = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: null });
      const r1 = (a[0] || []).map(x => x == null ? '' : String(x).trim()); const mi = r1.indexOf('Mapel'), ki = r1.indexOf('Kelas');
      let t = mi >= 0 && ki >= 0 ? mine.find(x => x.mapel === r1[mi + 1] && x.kelas === normKelas(r1[ki + 1])) : null;
      if (!t) { const cur = pickTugas('bnKey').t; if (mi < 0 && cur) t = cur; }
      if (!t) { skip.push(`${sn} (kelas/mapel tidak termasuk tugas Anda)`); continue; }
      const hi = a.findIndex(r => (r || []).some(c => normH(c) === 'nama')); if (hi < 0) { skip.push(sn + ' (kolom Nama tidak ada)'); continue; }
      const head = a[hi].map(normH), col = k => head.indexOf(k), iN = col('nis'), iNm = col('nama');
      const lr = a.slice(0, hi).find(r => normH(r && r[0]).startsWith('tujuan pembelajaran'));
      const jr = a.slice(0, hi).find(r => normH(r && r[0]).startsWith('judul nilai'));
      if (lr || jr) { const row = labRow(t.mapel, t.kelas); row.judul = row.judul || []; row.daftar = daftarTP(row);
        for (let i = 0; i < MAXH; i++) { const c = col('h' + (i + 1)); if (c < 0) continue;
          const v = lr ? lr[c] : null; if (v != null && String(v).trim()) { while (row.labels.length <= i) row.labels.push(''); row.labels[i] = String(v).trim().replace(/\s+/g, ' '); if (!row.daftar.includes(row.labels[i])) row.daftar.push(row.labels[i]); }
          const jv = jr ? jr[c] : null; if (jv != null && String(jv).trim()) { while (row.judul.length <= i) row.judul.push(''); row.judul[i] = String(jv).trim(); } }
        const dup = labs.findIndex(x => x.id === row.id); if (dup >= 0) labs[dup] = row; else labs.push(row); }
      const sis = siswaOf(t.kelas, t.mapel); let n0 = 0;
      a.slice(hi + 1).forEach(r => {
        if (!r) return; const nis = iN >= 0 && r[iN] != null ? String(r[iN]).trim() : '', nm = iNm >= 0 ? normH(r[iNm]) : '';
        const s = (nis && sis.find(x => x.nis === nis)) || (nm && sis.find(x => normH(x.nama) === nm)); if (!s) return;
        const n = JSON.parse(JSON.stringify(nilaiOf(t.mapel, t.kelas, s.id))); let any = false;
        for (let i = 0; i < MAXH; i++) { const c = col('h' + (i + 1)); if (c >= 0 && num(r[c]) != null) { while (n.h.length <= i) n.h.push(null); n.h[i] = num(r[c]); any = true; } }
        ['asts', 'asas'].forEach(k => { const c = col(k); if (c >= 0 && num(r[c]) != null) { n[k] = num(r[c]); any = true; } });
        const dc = col('deskripsi'); if (dc >= 0 && r[dc] && String(r[dc]).trim() && String(r[dc]).trim() !== (n.desk || '')) { n.desk = String(r[dc]).trim(); n.deskManual = '1'; any = true; }
        if (!any) return; ch.push(n); n0++;
      });
      info.push(`${t.kelas} ${t.mapel}: ${n0} siswa`);
    }
  }
  if (!ch.length && !labs.length) { toast('Tidak ada nilai yang bisa dibaca.' + (skip.length ? ' Dilewati: ' + skip.join('; ') : '')); return; }
  if (!await ask('Masukkan nilai dari Excel?', `${info.join(' · ')}${skip.length ? ' · Dilewati: ' + skip.join('; ') : ''}. Nilai di aplikasi untuk sel yang terisi akan diganti.`, 'Masukkan')) return;
  if (labs.length) upsertLocal('tpLabel', labs);
  ch.forEach(n => { const L = labelsOf(n.mapel, n.kelas); n.rapor = hitungRapor(n, L); if (n.deskManual !== '1') n.desk = buatDesk(n, L, kktpOf(n.kelas)); });
  upsertLocal('nilai', ch, { undoLabel: 'unggah Excel nilai' }); toast(`${ch.length} nilai siswa dimasukkan`, true); render();
}

/* ===== Kehadiran ===== */
VIEWS.hadir = el => {
  const { list, k, t } = pickTugas('hdKey'); if (!t) { el.innerHTML = noTugas(); return; }
  const ag = live('agenda').filter(a => a.kelas === t.kelas && a.mapel === t.mapel).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const sis = siswaOf(t.kelas, t.mapel), P = ag.length;
  const rows = sis.map(s => { const c = { S: 0, I: 0, A: 0 }; ag.forEach(a => { const v = (a.absen || {})[s.id]; if (v) c[v]++; }); return { s, c, pct: P ? (P - c.S - c.I - c.A) / P * 100 : null }; });
  el.innerHTML = `<div class="sheet"><span class="pill">Kehadiran siswa</span><div class="row" style="margin-bottom:12px">${tugasSelect('hdSel', list, k, 'hdKey')}<button class="btn sm" id="hdX" style="margin-left:auto">Unduh Excel</button></div>
   <p class="small mut">Dihitung dari absensi di Agenda Mengajar · ${P} pertemuan${P ? ` (${tglPendek(ag[0].tanggal)} – ${tglPendek(ag[P - 1].tanggal)})` : ''}.</p>
   ${!P ? '<p class="mut">Belum ada agenda untuk kelas ini.</p>' : `<div class="scroll"><table><thead><tr><th>No</th><th>Nama</th><th class="n">Sakit</th><th class="n">Izin</th><th class="n">Alpa</th><th class="n">% hadir</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.s.nama)}</td><td class="n">${r.c.S || ''}</td><td class="n">${r.c.I || ''}</td><td class="n ${r.c.A >= 3 ? 'lo' : ''}">${r.c.A || ''}</td><td class="n ${r.pct < 80 ? 'lo' : ''}">${fmt(r.pct, 0)}%</td></tr>`).join('')}</tbody></table></div>`}</div>`;
  $('#hdSel').onchange = e => { LS.set('hdKey', e.target.value); render(); };
  $('#hdX').onclick = () => { const ws = XLSX.utils.json_to_sheet(rows.map((r, i) => ({ No: i + 1, NIS: r.s.nis, Nama: r.s.nama, Sakit: r.c.S, Izin: r.c.I, Alpa: r.c.A, 'Persen hadir': r.pct == null ? '' : Math.round(r.pct) }))); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Kehadiran'); saveFile(`Kehadiran ${t.kelas} ${t.mapel}.xlsx`, new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })])); };
};

/* ===== Analisis kelas ===== */
VIEWS.analisis = el => {
  const { list, k, t } = pickTugas('anKey'); if (!t) { el.innerHTML = noTugas(); return; }
  const sis = siswaOf(t.kelas, t.mapel), kk = kktpOf(t.kelas), L = labelsOf(t.mapel, t.kelas);
  const ns = sis.map(s => ({ s, n: nilaiOf(t.mapel, t.kelas, s.id) })), rp = ns.map(x => x.n.rapor).filter(v => v != null);
  const avg = mean(rp), under = ns.filter(x => x.n.rapor != null && x.n.rapor < kk).sort((a, b) => a.n.rapor - b.n.rapor);
  const tpMap = new Map(); ns.forEach(x => kelompokTP(x.n.h, L).forEach(g => { const key = g.named ? tpKey(g.l) : g.l; if (!tpMap.has(key)) tpMap.set(key, { l: g.l, vs: [] }); tpMap.get(key).vs.push(g.v); }));
  const perH = [...tpMap.values()].map(x => ({ l: x.l, v: mean(x.vs), n: x.vs.length }));
  const lowH = perH.length ? perH.reduce((a, b) => b.v < a.v ? b : a) : null;
  const bins = [[0, 60], [60, 70], [70, kk], [kk, 85], [85, 90], [90, 101]], bc = bins.map(([a, b]) => rp.filter(v => v >= a && v < b).length), mx = Math.max(1, ...bc);
  const same = myTugas().filter(x => x.mapel === t.mapel).map(x => { const r = siswaOf(x.kelas, x.mapel).map(s => nilaiOf(x.mapel, x.kelas, s.id).rapor).filter(v => v != null); return { k: x.kelas, v: mean(r) }; }).filter(x => x.v != null).sort((a, b) => b.v - a.v);
  el.innerHTML = `<div class="sheet"><span class="pill">Analisis kelas</span><div class="row" style="margin-bottom:12px">${tugasSelect('anSel', list, k, 'anKey')}</div>
   ${!rp.length ? '<p class="mut">Belum ada nilai rapor yang terhitung untuk kelas ini.</p>' : `<h2 style="margin-bottom:12px">${under.length ? `${under.length} siswa di bawah KKTP ${kk}` : 'Semua siswa mencapai KKTP ' + kk}${lowH ? `; tujuan pembelajaran terlemah: ${esc(lowH.l)} (${fmt(lowH.v)})` : ''}</h2>
   <div class="cards" style="margin-bottom:18px"><div class="card c-lilac"><small>Rata-rata rapor</small><b>${fmt(avg)}</b></div><div class="card c-mint"><small>Tertinggi</small><b>${Math.max(...rp)}</b></div><div class="card c-peach"><small>Terendah</small><b>${Math.min(...rp)}</b></div><div class="card c-blue"><small>Tuntas</small><b>${Math.round((rp.length - under.length) / rp.length * 100)}%</b><small>${rp.length - under.length} dari ${rp.length}</small></div></div>
   <div class="grid2"><div><h3>Sebaran nilai rapor</h3><div class="hist">${bins.map(([a, b], i) => `<div><span>${bc[i]}</span><i class="${b <= kk ? 'lo' : ''}" style="height:${bc[i] / mx * 120}px"></i><span class="small mut">${a}–${b > 100 ? 100 : b - 1}</span></div>`).join('')}</div></div>
   <div><h3>Rata-rata per tujuan pembelajaran</h3><div class="bars" style="margin-top:10px">${perH.map(x => `<div class="bar"><span title="${esc(x.l)}">${esc(x.l.length > 22 ? x.l.slice(0, 21) + '…' : x.l)}</span><span class="t"><i class="${x.v < kk ? 'lo' : ''}" style="width:${Math.max(0, Math.min(100, x.v))}%"></i></span><span>${fmt(x.v)}</span></div>`).join('')}</div></div></div>
   ${same.length > 1 ? `<h3 style="margin:18px 0 8px">Perbandingan kelas ${esc(t.mapel)} yang ${isAdmin() ? 'ada' : 'Anda ajar'}</h3><div class="bars">${same.map(x => `<div class="bar"><span>${esc(x.k)}</span><span class="t"><i class="${x.v < kk ? 'lo' : ''}" style="width:${x.v}%"></i></span><span>${fmt(x.v)}</span></div>`).join('')}</div>` : ''}
   ${under.length ? `<h3 style="margin:18px 0 8px">Siswa perlu remedial / pendampingan</h3><div class="scroll"><table><thead><tr><th>Nama</th><th class="n">Rapor</th><th>TP di bawah KKTP</th></tr></thead><tbody>${under.map(x => `<tr><td>${esc(x.s.nama)}</td><td class="n lo">${x.n.rapor}</td><td class="small">${kelompokTP(x.n.h, L).filter(g => g.v < kk).map(g => esc(g.l) + ' (' + fmt(g.v) + ')').join(', ') || '–'}</td></tr>`).join('')}</tbody></table></div>` : ''}`}</div>`;
  $('#anSel').onchange = e => { LS.set('anKey', e.target.value); render(); };
};

/* ===== Catatan kasus ===== */
const JENIS = ['Kedisiplinan', 'Akademik', 'Sikap/perilaku', 'Sosial', 'Kesehatan', 'Kehadiran', 'Lainnya'];
VIEWS.kasus = el => {
  const fs = LS.get('ksF', ''), all = live('kasus').filter(k => isAdmin() || k.guruId === S.id).sort((a, b) => b.tanggal.localeCompare(a.tanggal)), shown = all.filter(k => !fs || k.status === fs);
  el.innerHTML = `<div class="sheet"><span class="pill">Catatan kasus siswa</span><div class="row" style="margin-bottom:12px"><button class="btn pri" id="ksNew">+ Catat kasus</button><div class="chips" id="ksF">${[['', 'Semua'], ['Proses', 'Masih proses'], ['Selesai', 'Selesai']].map(([v, t]) => `<button class="chip ${fs === v ? 'on' : ''}" data-v="${v}">${t}</button>`).join('')}</div></div>
   <p class="small mut">Catatan hanya terlihat oleh Bapak/Ibu dan wakasek.</p>
   ${shown.length ? `<div class="scroll"><table><thead><tr><th>Tanggal</th><th>Siswa</th><th>Jenis</th><th>Uraian</th><th>Tindak lanjut</th><th>Status</th>${isAdmin() ? '<th>Guru</th>' : ''}<th></th></tr></thead><tbody>${shown.map(k => `<tr><td>${esc(tglPendek(k.tanggal))}</td><td><b>${esc(k.nama)}</b><br><span class="small mut">${esc(k.kelas)}</span></td><td>${esc(k.jenis)}</td><td class="small">${esc(k.uraian)}</td><td class="small">${esc(k.tindak)}</td><td><span class="tag ${k.status === 'Selesai' ? 'ok' : 'wait'}">${esc(k.status || 'Proses')}</span></td>${isAdmin() ? `<td class="small">${esc(k.guru)}</td>` : ''}<td><div class="btns"><button class="btn sm" data-ed="${esc(k.id)}">Ubah</button><button class="btn sm dan" data-del="${esc(k.id)}">Hapus</button></div></td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Belum ada catatan.</p>'}</div>`;
  $('#ksNew').onclick = () => kasusForm();
  $('#ksF').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { LS.set('ksF', b.dataset.v); render(); } };
  el.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => kasusForm(live('kasus').find(x => x.id === b.dataset.ed)));
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const k = live('kasus').find(x => x.id === b.dataset.del); upsertLocal('kasus', [Object.assign({}, k, { hapus: '1' })], { undoLabel: 'hapus catatan kasus' }); toast('Catatan dihapus', true); render(); });
};
function kasusForm(k) {
  const kelasList = uniq((isAdmin() ? live('siswa') : live('siswa')).map(s => s.kelas)).sort(sortKelas), mineK = uniq(myTugas().map(t => t.kelas));
  const st = k ? Object.assign({}, k) : { id: uid('k'), tanggal: todayISO(), siswaId: '', nama: '', kelas: mineK[0] || kelasList[0] || '', jenis: 'Kedisiplinan', uraian: '', tindak: '', status: 'Proses', guruId: S.id, guru: S.nama };
  const draw = () => dialog(`<h2>${k ? 'Ubah' : 'Catat'} kasus siswa</h2>
    <div class="row" style="margin:10px 0"><label class="f">Tanggal<input type="date" id="kT" value="${esc(st.tanggal)}"></label><label class="f">Kelas<select id="kK">${kelasList.map(x => `<option ${x === st.kelas ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <label class="f" style="flex:1 1 200px">Siswa<select id="kS"><option value="">— pilih —</option>${live('siswa').filter(s => s.kelas === st.kelas).sort((a, b) => a.nama.localeCompare(b.nama)).map(s => `<option value="${esc(s.id)}" ${s.id === st.siswaId ? 'selected' : ''}>${esc(s.nama)}</option>`).join('')}</select></label></div>
    <div class="row"><label class="f">Jenis<select id="kJ">${JENIS.map(j => `<option ${j === st.jenis ? 'selected' : ''}>${j}</option>`).join('')}</select></label><label class="f">Status<select id="kSt">${['Proses', 'Selesai'].map(j => `<option ${j === st.status ? 'selected' : ''}>${j}</option>`).join('')}</select></label></div>
    <label class="f" style="margin-top:8px">Uraian kejadian<textarea id="kU">${esc(st.uraian)}</textarea></label>
    <label class="f" style="margin-top:8px">Tindak lanjut<textarea id="kTL" placeholder="mis. pembinaan, panggilan orang tua, rujuk BK">${esc(st.tindak)}</textarea></label>
    <div class="btns" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="kNo">Batal</button><button class="btn pri" id="kOk">Simpan</button></div>`, close => {
    const keep = () => { st.tanggal = $('#kT').value; st.siswaId = $('#kS').value; st.jenis = $('#kJ').value; st.status = $('#kSt').value; st.uraian = $('#kU').value.trim(); st.tindak = $('#kTL').value.trim(); };
    $('#kK').onchange = e => { keep(); st.kelas = e.target.value; st.siswaId = ''; draw(); };
    $('#kNo').onclick = close;
    $('#kOk').onclick = () => { keep(); const s = live('siswa').find(x => x.id === st.siswaId); if (!s) { toast('Pilih siswa.'); return; } if (!st.uraian) { toast('Isi uraian.'); return; } st.nama = s.nama; st.kelas = s.kelas; upsertLocal('kasus', [st], { undoLabel: k ? 'ubah catatan kasus' : 'catat kasus' }); close(); toast('Catatan tersimpan', true); render(); };
  });
  draw();
}

/* ===== Akun ===== */
VIEWS.akun = el => {
  el.innerHTML = `<div class="sheet"><span class="pill">Akun & PIN</span><p><b>${esc(S.nama)}</b> · ${isAdmin() ? 'Wakasek / admin' : 'Guru'}</p>
   <form id="pinF" class="row"><label class="f">PIN baru (4–8 angka)<span class="pw"><input id="p1" type="password" inputmode="numeric"><button type="button" class="eye" aria-label="Tampilkan PIN">Lihat</button></span></label><label class="f">Ulangi PIN baru<span class="pw"><input id="p2" type="password" inputmode="numeric"><button type="button" class="eye" aria-label="Tampilkan PIN">Lihat</button></span></label><button class="btn pri">Ganti PIN</button></form>
   <h3 style="margin:22px 0 6px">Kelas & mapel yang diajar</h3><div class="chips">${myTugas().filter(t => t.guruId === S.id).map(t => `<span class="tag">${esc(t.kelas + ' · ' + t.mapel)}</span>`).join('') || '<span class="mut">–</span>'}</div></div>`;
  $('#pinF').onsubmit = async e => { e.preventDefault(); const a = $('#p1').value.trim(), b = $('#p2').value.trim(); if (!/^\d{4,8}$/.test(a)) { toast('PIN harus 4–8 angka'); return; } if (a !== b) { toast('PIN tidak sama'); return; } try { const r = await api('gantiPin', { baru: a }); if (!r.ok) throw new Error(r.error); S.pin = a; const au = LS.get('auth', {}); if (au.pin) LS.set('auth', { user: S.user, pin: a }); toast('PIN berhasil diganti'); render(); } catch (er) { toast('Gagal: ' + er.message); } };
};
