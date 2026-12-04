/* ===== Wakasek: progres pengisian ===== */
VIEWS.progres = el => {
  const tg = live('tugas').sort((a, b) => a.guru.localeCompare(b.guru) || sortKelas(a.kelas, b.kelas));
  if (!tg.length) { el.innerHTML = noTugas(); return; }
  const rows = tg.map(t => { const sis = siswaOf(t.kelas, t.mapel), ns = sis.map(s => (S.d.nilai || []).find(n => n.id === nid(t.mapel, t.kelas, s.id))); const ok = ns.filter(lengkap).length, ada = ns.filter(n => n && n.h.some(x => x != null)).length; const ag = live('agenda').filter(a => a.kelas === t.kelas && a.mapel === t.mapel); return { t, n: sis.length, ok, ada, pct: sis.length ? ok / sis.length * 100 : 0, ag: ag.length, last: ag.map(a => a.tanggal).sort().pop() || '' }; });
  const f = LS.get('pgF', 'semua'), shown = rows.filter(r => f === 'semua' || (f === 'belum' ? r.pct < 100 : r.pct >= 100)).sort((a, b) => a.pct - b.pct);
  const tot = rows.reduce((s, r) => s + r.n, 0), ok = rows.reduce((s, r) => s + r.ok, 0);
  const perGuru = Object.values(rows.reduce((o, r) => { const g = o[r.t.guruId] = o[r.t.guruId] || { g: r.t.guru, n: 0, ok: 0 }; g.n += r.n; g.ok += r.ok; return o; }, {})).sort((a, b) => a.ok / (a.n || 1) - b.ok / (b.n || 1));
  el.innerHTML = `<div class="sheet"><span class="pill">Progres pengisian nilai · ${esc(S.d.tp)} ${esc(S.d.sem)}</span>
   <h2 style="margin-bottom:12px">${Math.round(ok / (tot || 1) * 100)}% nilai rapor sudah lengkap (${ok.toLocaleString('id-ID')} dari ${tot.toLocaleString('id-ID')})</h2>
   <div class="grid2"><div><h3>Per guru</h3><div class="bars" style="margin-top:8px">${perGuru.map(g => { const p = g.ok / (g.n || 1) * 100; return `<div class="bar"><span title="${esc(g.g)}">${esc(g.g.length > 20 ? g.g.slice(0, 19) + '…' : g.g)}</span><span class="t"><i class="${p < 100 ? 'lo' : ''}" style="width:${p}%"></i></span><span>${Math.round(p)}%</span></div>`; }).join('')}</div></div>
   <div><div class="row" style="margin-bottom:8px"><div class="chips" id="pgF">${[['semua', 'Semua'], ['belum', 'Belum lengkap'], ['beres', 'Sudah lengkap']].map(([v, t]) => `<button class="chip ${f === v ? 'on' : ''}" data-v="${v}">${t}</button>`).join('')}</div><button class="btn sm" id="pgX">Unduh Excel</button></div>
   <div class="scroll" style="max-height:60vh"><table><thead><tr><th>Guru</th><th>Kelas</th><th>Mapel</th><th class="n">Lengkap</th><th class="n">Ada nilai</th><th class="n">Agenda</th></tr></thead><tbody>${shown.map(r => `<tr><td class="small">${esc(r.t.guru)}</td><td>${esc(r.t.kelas)}</td><td>${esc(r.t.mapel)}</td><td class="n ${r.pct < 100 ? 'lo' : ''}">${r.ok}/${r.n}</td><td class="n">${r.ada}</td><td class="n">${r.ag}${r.last ? `<br><span class="small mut">${esc(tglPendek(r.last))}</span>` : ''}</td></tr>`).join('')}</tbody></table></div></div></div>
   <p class="small mut">Lengkap = sudah ada minimal satu nilai harian, ASTS, dan ASAS.</p></div>`;
  $('#pgF').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { LS.set('pgF', b.dataset.v); render(); } };
  $('#pgX').onclick = () => { const ws = XLSX.utils.json_to_sheet(rows.map(r => ({ Guru: r.t.guru, Kelas: r.t.kelas, Mapel: r.t.mapel, Siswa: r.n, Lengkap: r.ok, 'Ada nilai': r.ada, 'Persen lengkap': Math.round(r.pct), Agenda: r.ag, 'Agenda terakhir': r.last }))); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Progres'); saveFile(`Progres Nilai ${S.d.tp.replace('/', '-')} ${S.d.sem}.xlsx`, new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })])); };
};

/* ===== Wakasek: leger ===== */
VIEWS.leger = el => renderLeger(el, uniq(live('siswa').map(s => s.kelas)).sort(sortKelas), 'lgK');
/** kolom leger: mapel agama digabung jadi satu kolom "Agama" sesuai agama siswa */
function legerKolom(kl) { const mp = uniq(live('tugas').filter(t => t.kelas === kl).map(t => t.mapel)).sort((a, b) => urutMapel(a) - urutMapel(b) || a.localeCompare(b)); const ag = mp.filter(m => agamaMapel(m)); return { ag, cols: (ag.length ? ['Agama'] : []).concat(mp.filter(m => !agamaMapel(m))) }; }
function nilaiLeger(s, kl, col, ag) {
  if (col !== 'Agama') return ((S.d.nilai || []).find(n => n.id === nid(col, kl, s.id)) || {}).rapor ?? null;
  const cand = ag.filter(m => !s.agama || agamaMapel(m) === normAgama(s.agama)).concat(ag);
  for (const m of cand) { const v = ((S.d.nilai || []).find(n => n.id === nid(m, kl, s.id)) || {}).rapor; if (v != null) return v; }
  return null;
}
function renderLeger(el, kelasList, key) {
  let k = LS.get(key, ''); if (!kelasList.includes(k)) k = kelasList[0] || '';
  const { ag, cols } = legerKolom(k);
  const kk = kktpOf(k), sis = live('siswa').filter(s => s.kelas === k).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const rows = sis.map(s => { const v = cols.map(c => nilaiLeger(s, k, c, ag)); const ok = v.filter(x => x != null); return { s, v, sum: ok.reduce((a, b) => a + b, 0), avg: mean(ok) }; });
  const rk = [...rows].filter(r => r.avg != null).sort((a, b) => b.avg - a.avg); rows.forEach(r => r.rank = r.avg == null ? '' : rk.indexOf(r) + 1);
  el.innerHTML = `<div class="sheet"><span class="pill">Leger nilai rapor · ${esc(S.d.tp)} ${esc(S.d.sem)}</span>
   <div class="row" style="margin-bottom:12px"><label class="f">Kelas<select id="lgK">${kelasList.map(x => `<option ${x === k ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><button class="btn sm" id="lgX">Unduh leger kelas ini</button>${kelasList.length > 1 ? '<button class="btn sm" id="lgXa">Unduh leger semua kelas</button>' : ''}</div>
   ${!cols.length ? '<p class="mut">Belum ada pembagian tugas untuk kelas ini.</p>' : `<div class="scroll" style="max-height:70vh"><table><thead><tr><th>No</th><th>Nama</th>${cols.map(m => `<th class="n">${esc(m)}</th>`).join('')}<th class="n">Jumlah</th><th class="n">Rata-rata</th><th class="n">Peringkat</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.s.nama)}${r.s.agama ? ` <span class="small mut">· ${esc(r.s.agama)}</span>` : ''}</td>${r.v.map(v => `<td class="n ${v == null || v < kk ? 'lo' : ''}">${v ?? ''}</td>`).join('')}<td class="n">${r.sum || ''}</td><td class="n">${fmt(r.avg)}</td><td class="n">${r.rank}</td></tr>`).join('')}</tbody></table></div><p class="small mut">Sel merah: kosong atau di bawah KKTP ${kk}. Kolom Agama berisi nilai pendidikan agama sesuai agama masing-masing siswa.</p>`}</div>`;
  $('#lgK').onchange = e => { LS.set(key, e.target.value); render(); };
  const sheetOf = kl => { const L = legerKolom(kl); return live('siswa').filter(s => s.kelas === kl).sort((a, b) => a.nama.localeCompare(b.nama, 'id')).map((s, i) => { const o = { No: i + 1, NIS: s.nis, NISN: s.nisn, Nama: s.nama, 'Agama siswa': s.agama || '' }; const vs = []; L.cols.forEach(c => { const v = nilaiLeger(s, kl, c, L.ag); o[c === 'Agama' ? 'Pendidikan Agama' : c] = v ?? ''; if (v != null) vs.push(v); }); o.Jumlah = vs.reduce((a, b) => a + b, 0); o['Rata-rata'] = vs.length ? +mean(vs).toFixed(2) : ''; return o; }); };
  const dl = ks => { const wb = XLSX.utils.book_new(); ks.forEach(kl => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetOf(kl)), kl.slice(0, 31))); saveFile(`Leger ${ks.length === 1 ? ks[0] : 'Semua Kelas'} ${S.d.tp.replace('/', '-')} ${S.d.sem}.xlsx`, new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })])); };
  $('#lgX').onclick = () => dl([k]); $('#lgXa') && ($('#lgXa').onclick = () => dl(kelasList));
}
const URUT = ['agama', 'pancasila', 'indonesia', 'matematika', 'ipa', 'ips', 'inggris', 'seni', 'pjok', 'prakarya', 'tik', 'informatika', 'sunda', 'mulok'];
const urutMapel = m => { const s = String(m).toLowerCase(), i = URUT.findIndex(u => s.includes(u) || (u === 'agama' && agamaMapel(m))); return i < 0 ? 99 : i; };

/* ===== Wakasek: pengaturan ===== */
VIEWS.atur = el => {
  const F = [['tp', 'Tahun pelajaran aktif', '2026/2027'], ['sem', 'Semester aktif', ''], ['kktp7', 'KKTP kelas 7', '78'], ['kktp8', 'KKTP kelas 8', '80'], ['kktp9', 'KKTP kelas 9', '82'], ['sekolah', 'Nama sekolah', 'SMP Negeri 5 Tangerang'], ['kepsek', 'Kepala sekolah', ''], ['nipKepsek', 'NIP kepala sekolah', ''], ['alamat', 'Alamat sekolah (untuk rapor)', ''], ['kota', 'Kota (tempat tanda tangan rapor)', 'Tangerang'], ['tglRapor', 'Tanggal rapor', 'mis. 19 Desember 2026']];
  el.innerHTML = `<div class="sheet"><span class="pill">Pengaturan</span><p class="small mut">Tersimpan otomatis. Mengganti tahun pelajaran atau semester akan membuka buku nilai yang baru (nilai semester lama tetap tersimpan).</p>
   <div class="grid2">${F.map(([k, l, ph]) => k === 'sem' ? `<label class="f">${l}<select data-c="sem"><option value="">— pilih —</option>${['Ganjil', 'Genap'].map(s => `<option ${cfg('sem') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : `<label class="f">${l}<input data-c="${k}" value="${esc(cfg(k))}" placeholder="${esc(ph)}"></label>`).join('')}</div></div>`;
  el.querySelectorAll('[data-c]').forEach(i => i.onchange = async () => {
    const k = i.dataset.c, v = i.value.trim(); upsertLocal('config', [{ id: k, value: v }], { undoLabel: 'ubah pengaturan' });
    if (k === 'tp' || k === 'sem') { await flush(); try { await doLogin(S.user, S.pin); startApp(); toast(`Buku nilai ${cfg('tp')} ${cfg('sem')} dibuka`); } catch (e) { toast('Gagal memuat ulang: ' + e.message); } }
    else toast('Tersimpan', true);
  });
  const os = document.createElement('div'); os.className = 'sheet'; os.style.marginTop = '18px';
  os.innerHTML = `<span class="pill">Sambungan OSIS LIMATA</span><p class="small mut">Catatan pelanggaran atribut dan keterlambatan dari aplikasi OSIS ditampilkan di menu wali kelas (tab <b>Catatan OSIS</b>), hanya untuk kelas masing-masing dan tidak masuk rapor. Masukkan <b>PIN pembina OSIS</b>; PIN disimpan di server Buku Nilai dan tidak pernah terlihat oleh guru.</p>
   <div class="row"><label class="f">PIN pembina OSIS<input id="osPin" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN pembina"></label><button class="btn pri sm" id="osSave">Simpan & uji</button><button class="btn sm" id="osOff">Putuskan</button></div><p class="small" id="osSt">Memeriksa…</p>`;
  el.appendChild(os);
  const st = t => { const x = $('#osSt'); if (x) x.innerHTML = t; };
  api('cekOsis').then(r => st(r.ok ? (r.aktif ? '✓ Tersambung ke aplikasi OSIS.' : 'Belum tersambung.') : (/aksi tidak dikenal/i.test(r.error) ? '⚠ Server Buku Nilai belum diperbarui (Code.gs versi baru belum diterapkan).' : '⚠ ' + esc(r.error)))).catch(e => st('⚠ ' + esc(e.message)));
  $('#osSave').onclick = async () => { const pin = $('#osPin').value.trim(); if (!pin) { toast('Isi PIN pembina OSIS'); return; } st('Menghubungi aplikasi OSIS…'); try { const r = await api('setOsis', { pin }); if (!r.ok) throw new Error(r.error); $('#osPin').value = ''; OSIS = null; st(`✓ Tersambung. Terbaca ${r.pelanggaran} catatan pelanggaran dan ${r.terlambat} keterlambatan.`); } catch (e) { st('⚠ ' + esc(e.message)); } };
  $('#osOff').onclick = async () => { if (!await ask('Putuskan sambungan OSIS?', 'Tab Catatan OSIS di menu wali kelas tidak akan menampilkan data. Bisa disambungkan lagi kapan saja.', 'Putuskan')) return; try { const r = await api('setOsis', { hapus: true }); if (!r.ok) throw new Error(r.error); OSIS = null; st('Belum tersambung.'); } catch (e) { st('⚠ ' + esc(e.message)); } };
};

/* ===== Wakasek: data sekolah ===== */
VIEWS.data = el => {
  const tab = LS.get('dtTab', 'guru');
  el.innerHTML = `<div class="sheet"><span class="pill">Data sekolah</span><div class="chips" id="dtT" style="margin-bottom:14px">${[['guru', `Guru & PIN (${S.d.users.filter(u => u.aktif !== '0').length})`], ['siswa', `Siswa (${live('siswa').length})`], ['tugas', `Pembagian tugas (${live('tugas').length})`], ['jadwal', `Jadwal (${live('jadwal').length})`], ['wali', `Wali kelas (${live('kelas').filter(k => k.waliId).length})`]].map(([k, t]) => `<button class="chip ${tab === k ? 'on' : ''}" data-t="${k}">${t}</button>`).join('')}</div><div id="dtB"></div></div>`;
  $('#dtT').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { LS.set('dtTab', b.dataset.t); render(); } };
  ({ guru: dGuru, siswa: dSiswa, tugas: dTugas, jadwal: dJadwal, wali: dWali })[tab]($('#dtB'));
};
const TPL = {
  guru: [['Nama', 'NIP'], ['DEVY SYLVYA, S.Pd.', '198001012006042001']],
  siswa: [['NIS', 'NISN', 'Nama', 'L/P', 'Agama', 'Kelas'], ['2425001', '0112233445', 'AHMAD FAUZI', 'L', 'Islam', '7A']],
  tugas: [['Nama Guru', 'Mapel', 'Kelas', 'JP'], ['DEVY SYLVYA, S.Pd.', 'IPA', '9H, 9I, 9J', '5']],
  jadwal: [['Hari', 'Jam Ke', 'Mulai', 'Selesai', 'Kelas', 'Mapel', 'Guru'], ['Selasa', '1', '07.00', '07.40', '9H', 'IPA', 'DEVY SYLVYA, S.Pd.']]
};
function tplBtn(k, label) { return `<button class="btn sm" data-tpl="${k}">Unduh format ${label}</button>`; }
function bindTpl(el) { el.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => { const k = b.dataset.tpl, wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(TPL[k]), 'Data'); saveFile(`Format ${k}.xlsx`, new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })])); }); }
async function readRows(files) {
  const out = [];
  for (const f of files) { const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); for (const sn of wb.SheetNames) { const a = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '' }); const hi = a.findIndex(r => r.some(c => /^nama/.test(normH(c)) || normH(c) === 'hari')); if (hi < 0) continue; const head = a[hi].map(normH); a.slice(hi + 1).forEach(r => { if (!r.some(c => String(c).trim())) return; const o = { __sheet: sn }; head.forEach((h, i) => { if (h) o[h] = String(r[i] ?? '').trim(); }); out.push(o); }); } }
  return out;
}
const pickCol = (o, ...re) => { for (const k of Object.keys(o)) if (k !== '__sheet' && re.some(r => r.test(k))) return o[k]; return ''; };
const baseName = n => normH(String(n).split(',')[0]).replace(/^(drs?|dra|h|hj|ir)\.?\s+/g, '').replace(/[^a-z ]/g, '').trim();
function findGuru(nama) { const b = baseName(nama); return S.d.users.find(u => normH(u.nama) === normH(nama)) || S.d.users.find(u => baseName(u.nama) === b) || null; }
function canonMapel(m) { const s = normH(m); if (/informatika|^tik\b|^inf\b/.test(s)) return 'TIK'; if (/^pai\b|agama islam/.test(s)) return 'PAI'; if (/pancasila|ppkn|^pkn|^pp\b/.test(s)) return 'Pendidikan Pancasila'; if (/b(ahasa|hs)?\.? ?indonesia|^bin\b|^b\.? ?indo/.test(s)) return 'Bahasa Indonesia'; if (/inggris|^big\b|^b\.? ?ing/.test(s)) return 'Bahasa Inggris'; if (/matematika|^mtk|^mat\b/.test(s)) return 'Matematika'; if (/^ipa\b|ilmu pengetahuan alam/.test(s)) return 'IPA'; if (/^ips\b|ilmu pengetahuan sosial/.test(s)) return 'IPS'; if (/pjok|penjas|jasmani/.test(s)) return 'PJOK'; if (/seni|sbd|senbud/.test(s)) return 'Seni Budaya'; if (/prakarya/.test(s)) return 'Prakarya'; if (/sunda|daerah|mulok/.test(s)) return 'Bahasa Sunda'; return String(m).trim(); }
function expandKelas(v) { const out = []; String(v).toUpperCase().split(/[,;/&]|\s+DAN\s+/).map(x => x.trim()).filter(Boolean).forEach(p => { const m = p.match(/^(IX|VIII|VII|7|8|9)\s*[-. ]?\s*([A-Z])\s*[-–]\s*(?:(?:IX|VIII|VII|7|8|9)\s*[-. ]?\s*)?([A-Z])$/); if (m) { const j = normKelas(m[1]); for (let c = m[2].charCodeAt(0); c <= m[3].charCodeAt(0); c++) out.push(jenjangOf(j) + String.fromCharCode(c)); } else out.push(normKelas(p)); }); return uniq(out.filter(Boolean)); }

function dGuru(el) {
  const us = S.d.users.slice().sort((a, b) => a.nama.localeCompare(b.nama));
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><label class="btn pri sm" style="cursor:pointer">Impor guru dari Excel<input type="file" id="gU" accept=".xlsx,.xls,.csv" hidden></label>${tplBtn('guru', 'guru')}<form id="gAdd" class="row"><input id="gN" placeholder="Nama guru + gelar" style="width:240px"><input id="gNip" placeholder="NIP" style="width:180px"><button class="btn sm">Tambah</button></form><button class="btn sm" id="gAllPin" style="margin-left:auto">Buat ulang PIN semua guru</button></div>
   <p class="small mut">Guru baru otomatis mendapat PIN 6 angka. PIN hanya ditampilkan sekali; simpan atau cetak daftar PIN saat muncul. Guru bisa mengganti PIN sendiri di menu Akun.</p>
   <div class="scroll"><table><thead><tr><th>Nama</th><th>NIP</th><th>Peran</th><th>Mengajar</th><th>Status</th><th></th></tr></thead><tbody>${us.map(u => `<tr><td><b>${esc(u.nama)}</b></td><td class="small">${esc(u.nip)}</td><td>${u.peran === 'admin' ? '<span class="tag">wakasek/admin</span>' : 'Guru'}</td><td class="small">${esc(live('tugas').filter(t => t.guruId === u.id).map(t => t.kelas + ' ' + t.mapel).join(', ')) || '–'}</td><td>${u.aktif === '0' ? '<span class="tag no">nonaktif</span>' : '<span class="tag ok">aktif</span>'}</td><td><div class="btns"><button class="btn sm" data-rp="${esc(u.id)}">Buat PIN baru</button><button class="btn sm" data-ak="${esc(u.id)}">${u.aktif === '0' ? 'Aktifkan' : 'Nonaktifkan'}</button><button class="btn sm" data-ad="${esc(u.id)}">${u.peran === 'admin' ? 'Jadikan guru' : 'Jadikan admin'}</button></div></td></tr>`).join('') || '<tr><td colspan="6" class="mut">Belum ada guru.</td></tr>'}</tbody></table></div>`;
  bindTpl(el);
  const kirim = async (list) => { try { const r = await api('simpanGuru', { guru: list }); if (!r.ok) throw new Error(r.error); await reloadData(); if (r.pin.length) tampilPin(r.pin); else toast('Data guru diperbarui'); } catch (e) { toast('Gagal: ' + e.message); } };
  $('#gU').onchange = async e => { const rows = await readRows([...e.target.files]); e.target.value = ''; const list = rows.map(o => ({ nama: pickCol(o, /^nama/), nip: pickCol(o, /^nip/) })).filter(g => g.nama); if (!list.length) { toast('Kolom Nama tidak ditemukan'); return; } if (await ask(`Impor ${list.length} guru?`, 'Guru yang sudah ada hanya diperbarui NIP-nya; PIN lamanya tidak berubah.', 'Impor')) kirim(list); };
  $('#gAdd').onsubmit = e => { e.preventDefault(); const n = $('#gN').value.trim(); if (n) kirim([{ nama: n, nip: $('#gNip').value.trim() }]); };
  el.querySelectorAll('[data-rp]').forEach(b => b.onclick = async () => { const u = S.d.users.find(x => x.id === b.dataset.rp); if (!await ask('Buat PIN baru untuk ' + u.nama + '?', 'PIN lama tidak berlaku lagi.', 'Buat PIN')) return; try { const r = await api('resetPin', { id: u.id }); if (!r.ok) throw new Error(r.error); tampilPin([{ nama: u.nama, pin: r.pin }]); } catch (e) { toast('Gagal: ' + e.message); } });
  $('#gAllPin').onclick = async () => {
    const list = us.filter(u => u.aktif !== '0' && u.peran !== 'admin');
    if (!list.length) { toast('Belum ada data guru.'); return; }
    if (!await ask(`Buat PIN baru untuk ${list.length} guru?`, 'Semua PIN lama tidak berlaku lagi. Daftar PIN baru langsung ditampilkan untuk diunduh atau dibagikan.', 'Buat PIN baru')) return;
    const out = [], gagal = [];
    for (let i = 0; i < list.length; i++) { toast(`Membuat PIN ${i + 1} dari ${list.length}…`); try { const r = await api('resetPin', { id: list[i].id }); if (!r.ok) throw new Error(r.error); out.push({ nama: list[i].nama, pin: r.pin }); } catch (e) { gagal.push(list[i].nama); } }
    if (out.length) tampilPin(out); if (gagal.length) toast('Gagal untuk: ' + gagal.join(', '));
  };
  el.querySelectorAll('[data-ak]').forEach(b => b.onclick = () => { const u = S.d.users.find(x => x.id === b.dataset.ak); kirim([{ nama: u.nama, aktif: u.aktif === '0' ? '1' : '0' }]); });
  el.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => { const u = S.d.users.find(x => x.id === b.dataset.ad); kirim([{ nama: u.nama, peran: u.peran === 'admin' ? 'guru' : 'admin' }]); });
}
function tampilPin(list) {
  const link = location.href.split('#')[0];
  dialog(`<h2>PIN guru</h2><p class="small mut">Simpan atau bagikan sekarang. PIN tidak bisa dilihat lagi setelah jendela ini ditutup (bisa dibuat ulang).</p><div class="scroll" style="max-height:50vh"><table><thead><tr><th>Nama</th><th>PIN</th></tr></thead><tbody>${list.map(p => `<tr><td>${esc(p.nama)}</td><td><b style="font-size:1.2rem;letter-spacing:.1em">${esc(p.pin)}</b></td></tr>`).join('')}</tbody></table></div>
   <div class="btns" style="margin-top:12px"><button class="btn" id="pinX">Unduh daftar PIN (Excel)</button><button class="btn" id="pinC">Salin teks untuk WhatsApp</button><button class="btn pri" id="pinOk">Sudah disimpan</button></div>`, close => {
    $('#pinOk').onclick = close;
    $('#pinX').onclick = () => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.map(p => ({ Nama: p.nama, PIN: p.pin, Link: link }))), 'PIN'); saveFile('PIN Guru Buku Nilai.xlsx', new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })])); };
    $('#pinC').onclick = async () => { const t = list.map(p => `Yth. ${p.nama}\nBuku Nilai SMPN 5 Tangerang: ${link}\nPIN: ${p.pin} (bisa diganti di menu Akun)`).join('\n\n'); try { await navigator.clipboard.writeText(t); toast('Teks disalin'); } catch (e) { toast('Tidak bisa menyalin otomatis'); } };
  });
}
async function reloadData() { await flush(); await doLogin(S.user, S.pin); render(); }
async function replaceTable(t, rows, label) {
  const old = S.d[t].slice();
  const r = await api('replaceTable', { table: t, rows }); if (!r.ok) throw new Error(r.error);
  S.d[t] = rows; render();
  pushUndo(label, async () => { try { const r2 = await api('replaceTable', { table: t, rows: old }); if (!r2.ok) throw new Error(r2.error); S.d[t] = old; render(); } catch (e) { toast('Gagal mengurungkan: ' + e.message); } });
  toast(`${label}: ${rows.length} baris tersimpan`, true);
}

function dSiswa(el) {
  const kl = uniq(live('siswa').map(s => s.kelas)).sort(sortKelas); let k = LS.get('dsK', ''); if (k && !kl.includes(k)) k = '';
  const sis = live('siswa').filter(s => !k || s.kelas === k).sort((a, b) => sortKelas(a.kelas, b.kelas) || a.nama.localeCompare(b.nama));
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><label class="btn pri sm" style="cursor:pointer">Impor siswa dari Excel<input type="file" id="sU" accept=".xlsx,.xls,.csv" hidden multiple></label>${tplBtn('siswa', 'siswa')}<label class="f">Kelas<select id="dsK"><option value="">Semua (${live('siswa').length})</option>${kl.map(x => `<option ${x === k ? 'selected' : ''}>${esc(x)} (${live('siswa').filter(s => s.kelas === x).length})</option>`).join('')}</select></label></div>
   <p class="small mut">Impor mengganti seluruh daftar siswa. Boleh satu file berisi semua kelas, atau beberapa file/lembar per kelas (nama lembar = kelas). Nilai yang sudah ada tetap tersambung lewat NIS/NISN. Kolom Agama dipakai untuk menyaring siswa di mapel agama.</p>
   <div class="scroll" style="max-height:60vh"><table><thead><tr><th>Kelas</th><th>NIS</th><th>NISN</th><th>Nama</th><th>L/P</th><th>Agama</th></tr></thead><tbody>${sis.slice(0, 600).map(s => `<tr><td>${esc(s.kelas)}</td><td>${esc(s.nis)}</td><td>${esc(s.nisn)}</td><td>${esc(s.nama)}</td><td>${esc(s.jk)}</td><td>${esc(s.agama)}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">Belum ada siswa.</td></tr>'}</tbody></table></div>`;
  bindTpl(el); $('#dsK').onchange = e => { LS.set('dsK', e.target.value.replace(/ \(\d+\)$/, '')); render(); };
  $('#sU').onchange = async e => {
    const rows = await readRows([...e.target.files]); e.target.value = '';
    const old = live('siswa'), out = [], seen = new Set();
    rows.forEach(o => { const nama = pickCol(o, /^nama/); if (!nama || /^(jumlah|total|wali)/i.test(nama)) return; const nis = pickCol(o, /^(nis|nipd|no\.? ?induk)\b(?!n)/, /^nis$/), nisn = pickCol(o, /^nisn/).replace(/\D/g, ''), kelas = normKelas(pickCol(o, /^(kelas|rombel)/) || o.__sheet); const id = 's' + (nisn || nis || (kelas + nama).replace(/\W/g, '').toLowerCase()); if (seen.has(id)) return; seen.add(id); const prev = old.find(x => x.id === id); out.push({ id, nis, nisn: nisn.length >= 8 && nisn.length < 10 ? nisn.padStart(10, '0') : nisn, nama, jk: normJK(pickCol(o, /^(l\/p|jk|jenis)/)), agama: normAgama(pickCol(o, /^agama/)) || (prev ? prev.agama : ''), kelas, hapus: '' }); });
    if (!out.length) { toast('Tidak ada siswa terbaca (perlu kolom Nama)'); return; }
    const per = Object.entries(out.reduce((a, s) => (a[s.kelas] = (a[s.kelas] || 0) + 1, a), {})).sort((a, b) => sortKelas(a[0], b[0]));
    if (!await ask(`Ganti daftar siswa dengan ${out.length} siswa?`, `${per.length} kelas: ${per.map(([k, n]) => k + ' (' + n + ')').join(', ')}. Bisa diurungkan.`, 'Simpan')) return;
    try { await replaceTable('siswa', out, 'impor siswa'); } catch (er) { toast('Gagal: ' + er.message); }
  };
}

function dTugas(el) {
  const tg = live('tugas').sort((a, b) => a.guru.localeCompare(b.guru) || a.mapel.localeCompare(b.mapel) || sortKelas(a.kelas, b.kelas));
  const groups = Object.values(tg.reduce((o, t) => { const k = t.guruId + '|' + t.mapel; (o[k] = o[k] || { guru: t.guru, guruId: t.guruId, mapel: t.mapel, kelas: [], jp: t.jp }).kelas.push(t.kelas); return o; }, {}));
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><label class="btn pri sm" style="cursor:pointer">Impor pembagian tugas dari Excel<input type="file" id="tU" accept=".xlsx,.xls,.csv" hidden></label>${tplBtn('tugas', 'pembagian tugas')}</div>
   <form id="tAdd" class="row" style="margin-bottom:10px"><label class="f">Guru<select id="tG">${S.d.users.filter(u => u.aktif !== '0').sort((a, b) => a.nama.localeCompare(b.nama)).map(u => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`).join('')}</select></label><label class="f">Mapel<input id="tM" placeholder="mis. IPA" style="width:160px"></label><label class="f">Kelas<input id="tK" placeholder="mis. 9H, 9I, 9J atau 7A-7J" style="width:200px"></label><button class="btn sm">Tambah</button></form>
   <p class="small mut">Kolom Kelas boleh berisi beberapa kelas: "9H, 9I, 9J" atau rentang "7A-7J". Guru yang belum terdaftar dibuatkan otomatis beserta PIN-nya. Untuk mapel agama selain Islam, tulis nama agamanya, mis. "Pendidikan Agama Buddha".</p>
   <div class="scroll" style="max-height:60vh"><table><thead><tr><th>Guru</th><th>Mapel</th><th>Kelas</th><th class="n">JP</th><th></th></tr></thead><tbody>${groups.map(g => `<tr><td>${esc(g.guru)}</td><td><b>${esc(g.mapel)}</b></td><td class="small">${esc(g.kelas.sort(sortKelas).join(', '))}</td><td class="n">${esc(g.jp)}</td><td><button class="btn sm dan" data-del="${esc(g.guruId + '|' + g.mapel)}">Hapus</button></td></tr>`).join('') || '<tr><td colspan="5" class="mut">Belum ada pembagian tugas.</td></tr>'}</tbody></table></div>`;
  bindTpl(el);
  const mk = (u, mapel, kelas, jp) => ({ id: `${u.id}|${mapel}|${kelas}`, guruId: u.id, guru: u.nama, mapel, kelas, jp: jp || '', hapus: '' });
  $('#tAdd').onsubmit = async e => { e.preventDefault(); const u = S.d.users.find(x => x.id === $('#tG').value), m = canonMapel($('#tM').value), ks = expandKelas($('#tK').value); if (!u || !m || !ks.length) { toast('Lengkapi guru, mapel, dan kelas'); return; } const add = ks.map(k => mk(u, m, k)); const rows = live('tugas').filter(t => !add.some(a => a.id === t.id)).concat(add); try { await replaceTable('tugas', rows, 'tambah tugas'); } catch (er) { toast('Gagal: ' + er.message); } };
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const [gid, ...mm] = b.dataset.del.split('|'), m = mm.join('|'); try { await replaceTable('tugas', live('tugas').filter(t => !(t.guruId === gid && t.mapel === m)), 'hapus tugas'); } catch (er) { toast('Gagal: ' + er.message); } });
  $('#tU').onchange = async e => {
    const rows = await readRows([...e.target.files]); e.target.value = '';
    const items = rows.map(o => ({ guru: pickCol(o, /guru|^nama/), mapel: canonMapel(pickCol(o, /mapel|mata pelajaran|bidang studi/)), kelas: expandKelas(pickCol(o, /kelas|rombel/)), jp: pickCol(o, /^jp|jam/) })).filter(x => x.guru && x.mapel && x.kelas.length);
    if (!items.length) { toast('Perlu kolom Nama Guru, Mapel, Kelas'); return; }
    const baru = uniq(items.filter(x => !findGuru(x.guru)).map(x => x.guru));
    if (!await ask(`Ganti pembagian tugas (${items.reduce((s, x) => s + x.kelas.length, 0)} kelas-mapel)?`, baru.length ? `${baru.length} guru belum terdaftar dan akan dibuatkan PIN: ${baru.slice(0, 8).join(', ')}${baru.length > 8 ? '…' : ''}` : 'Semua guru sudah terdaftar.', 'Simpan')) return;
    try {
      let pins = []; if (baru.length) { const r = await api('simpanGuru', { guru: baru.map(n => ({ nama: n })) }); if (!r.ok) throw new Error(r.error); pins = r.pin; const r2 = await api('getAll'); S.d.users = r2.data.users; }
      const out = []; items.forEach(x => { const u = findGuru(x.guru); if (u) x.kelas.forEach(k => out.push(mk(u, x.mapel, k, x.jp))); });
      await replaceTable('tugas', uniq(out.map(o => o.id)).map(id => out.find(o => o.id === id)), 'impor pembagian tugas'); if (pins.length) tampilPin(pins);
    } catch (er) { toast('Gagal: ' + er.message); }
  };
}

function dJadwal(el) {
  const jd = live('jadwal').sort((a, b) => HARI.indexOf(a.hari) - HARI.indexOf(b.hari) || num(a.jam) - num(b.jam) || sortKelas(a.kelas, b.kelas));
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><label class="btn pri sm" style="cursor:pointer">Impor jadwal dari Excel<input type="file" id="jU" accept=".xlsx,.xls,.csv" hidden></label>${tplBtn('jadwal', 'jadwal')}${jd.length ? '<button class="btn sm dan" id="jDel">Kosongkan jadwal</button>' : ''}</div>
   <p class="small mut">Satu baris = satu jam pelajaran satu kelas. Jika kolom Guru kosong, guru diambil dari pembagian tugas (kelas + mapel).</p>
   <div class="scroll" style="max-height:60vh"><table><thead><tr><th>Hari</th><th>Jam ke</th><th>Waktu</th><th>Kelas</th><th>Mapel</th><th>Guru</th></tr></thead><tbody>${jd.slice(0, 800).map(j => `<tr><td>${esc(j.hari)}</td><td>${esc(j.jam)}</td><td class="small">${esc(j.mulai)}${j.selesai ? '–' + esc(j.selesai) : ''}</td><td>${esc(j.kelas)}</td><td>${esc(j.mapel)}</td><td class="small ${j.guruId ? '' : 'lo'}">${esc(userName(j.guruId) || 'belum cocok')}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">Belum ada jadwal.</td></tr>'}</tbody></table></div>`;
  bindTpl(el);
  $('#jDel')?.addEventListener('click', async () => { if (await ask('Kosongkan jadwal?', 'Bisa diurungkan.', 'Kosongkan')) try { await replaceTable('jadwal', [], 'kosongkan jadwal'); } catch (er) { toast('Gagal: ' + er.message); } });
  $('#jU').onchange = async e => {
    const rows = await readRows([...e.target.files]); e.target.value = ''; const tg = live('tugas');
    const out = []; rows.forEach(o => { const hari = (HARI.find(h => normH(h) === normH(pickCol(o, /^hari/))) || ''); const jam = pickCol(o, /^jam/), kelas = normKelas(pickCol(o, /kelas|rombel/)), mapel = canonMapel(pickCol(o, /mapel|mata pelajaran/)); if (!hari || !jam || !kelas) return; const g = pickCol(o, /^guru|nama guru/); const u = g ? findGuru(g) : null; const t = tg.find(x => x.kelas === kelas && normH(x.mapel) === normH(mapel)); out.push({ id: `${hari}|${jam}|${kelas}`, hari, jam: String(jam), mulai: pickCol(o, /^mulai/).replace(':', '.'), selesai: pickCol(o, /^selesai/).replace(':', '.'), kelas, mapel, guruId: (u && u.id) || (t && t.guruId) || '', hapus: '' }); });
    if (!out.length) { toast('Perlu kolom Hari, Jam Ke, Kelas, Mapel'); return; }
    const miss = out.filter(o => !o.guruId).length;
    if (!await ask(`Ganti jadwal dengan ${out.length} jam pelajaran?`, miss ? `${miss} baris belum cocok dengan guru (periksa nama guru atau pembagian tugas).` : 'Semua baris cocok dengan guru.', 'Simpan')) return;
    try { await replaceTable('jadwal', out, 'impor jadwal'); } catch (er) { toast('Gagal: ' + er.message); }
  };
}

/* ===== Mulai ===== */
(async () => {
  if (API_URL) S.url = API_URL; else if (S.url) $('#iUrl').value = S.url;
  const au = LS.get('auth', {});
  if (S.url && au.user && au.pin) {
    try { await doLogin(au.user, au.pin); startApp(); return; }
    catch (e) { if (/salah/.test(e.message)) LS.set('auth', { user: au.user }); else { const ss = LS.get('sess', null), c = ss && LS.get('cache_' + ss.id, null); if (c) { Object.assign(S, { user: au.user, pin: au.pin }, ss, { d: c }); Q = LS.get(qKey(), {}); startApp(); toast('Sedang offline: menampilkan data terakhir. Isian tetap tersimpan dan dikirim saat online.'); return; } } }
  }
  $('#login').hidden = false; loadGuruList();
})();

/* ===== Wakasek: rekap catatan OSIS semua kelas (hanya dibaca, tidak masuk rapor) ===== */
VIEWS.rekapOsis = async el => {
  const per = LS.get('roP', 'semester'), urut = LS.get('roU', 'kelas');
  const head = `<span class="pill">Rekap catatan OSIS · semua kelas</span>
   <div class="row" style="margin:12px 0 6px"><label class="f">Periode<select id="roP">${[['pekan', '7 hari terakhir'], ['bulan', 'Bulan ini'], ['semester', 'Semester ini'], ['semua', 'Semua']].map(([v, t]) => `<option value="${v}" ${per === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
   <label class="f">Urutkan<select id="roU">${[['kelas', 'Nama kelas'], ['banyak', 'Catatan terbanyak']].map(([v, t]) => `<option value="${v}" ${urut === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
   <button class="btn sm" id="roR">↻ Perbarui</button><button class="btn sm" id="roX">Unduh Excel</button><button class="btn sm" id="roC">Cetak (F4)</button></div>
   <p class="small mut" style="margin-top:0">Data pelanggaran atribut & keterlambatan dari aplikasi OSIS LIMATA. Hanya untuk pembinaan, tidak masuk rapor.</p>`;
  const bind = () => {
    $('#roP').onchange = e => { LS.set('roP', e.target.value); render(); };
    $('#roU').onchange = e => { LS.set('roU', e.target.value); render(); };
    $('#roR').onclick = async () => { $('#roR').disabled = true; $('#roR').textContent = 'Memuat…'; await muatOsis(true); render(); };
  };
  if (!OSIS && !OSIS_ERR) { el.innerHTML = `<div class="sheet">${head}<p class="mut">Memuat catatan OSIS…</p></div>`; bind(); await muatOsis(false); if (cur === 'rekapOsis') render(); return; }
  if (OSIS_ERR) { el.innerHTML = `<div class="sheet">${head}<div class="card c-peach" style="color:var(--ink)">⚠ ${esc(OSIS_ERR)}<br><span class="small">Atur di Pengaturan → Sambungan OSIS LIMATA.</span></div></div>`; bind(); ['#roX', '#roC'].forEach(s => $(s).disabled = true); return; }
  const dari = periodeOsis(per), inP = r => !dari || String(r.tanggal || '') >= dari;
  const pl = OSIS.pelanggaran.filter(inP), tl = OSIS.terlambat.filter(inP);
  const jenis = Object.entries(pl.reduce((o, r) => (o[r.jenis || 'Lainnya'] = (o[r.jenis || 'Lainnya'] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);
  const kelasSemua = uniq(live('siswa').map(s => s.kelas).concat(pl.map(r => r.kelas), tl.map(r => r.kelas))).filter(Boolean);
  const waliOf = k => { const w = live('kelas').find(x => x.id === k); return w ? (w.wali || '') : ''; };
  // per siswa (nama dicocokkan dengan data siswa per kelas)
  const byNm = {}; live('siswa').forEach(s => byNm[s.kelas + '|' + normNm(s.nama)] = s);
  const SIS = {};
  const kunci = r => { const s = byNm[r.kelas + '|' + normNm(r.nama)]; return { k: r.kelas + '|' + (s ? s.nama : String(r.nama || '').trim()), nama: s ? s.nama : String(r.nama || '').trim() }; };
  pl.forEach(r => { const q = kunci(r); (SIS[q.k] = SIS[q.k] || { nama: q.nama, kelas: r.kelas, p: 0, t: 0, j: {} }).p++; SIS[q.k].j[r.jenis || 'Lainnya'] = (SIS[q.k].j[r.jenis || 'Lainnya'] || 0) + 1; });
  tl.forEach(r => { const q = kunci(r); (SIS[q.k] = SIS[q.k] || { nama: q.nama, kelas: r.kelas, p: 0, t: 0, j: {} }).t++; });
  const siswaArr = Object.values(SIS), perlu = siswaArr.filter(s => s.p + s.t >= 3).sort((a, b) => (b.p + b.t) - (a.p + a.t) || sortKelas(a.kelas, b.kelas));
  const K = kelasSemua.map(k => {
    const p = pl.filter(r => r.kelas === k), t = tl.filter(r => r.kelas === k);
    return { k, wali: waliOf(k), p: p.length, t: t.length, j: jenis.map(([j]) => p.filter(r => (r.jenis || 'Lainnya') === j).length), siswa: siswaArr.filter(s => s.kelas === k).length, perlu: perlu.filter(s => s.kelas === k).length };
  }).sort((a, b) => urut === 'banyak' ? (b.p + b.t) - (a.p + a.t) || sortKelas(a.k, b.k) : sortKelas(a.k, b.k));
  const maxJ = Math.max(1, ...jenis.map(x => x[1]));
  const perJenjang = ['7', '8', '9'].map(j => ({ j, p: pl.filter(r => jenjangOf(r.kelas) == j).length, t: tl.filter(r => jenjangOf(r.kelas) == j).length }));
  const totalBaris = `<tr style="font-weight:700"><td>Jumlah</td><td></td>${jenis.map(([, n]) => `<td class="c">${n}</td>`).join('')}<td class="c">${pl.length}</td><td class="c">${tl.length}</td><td class="c">${siswaArr.length}</td><td class="c">${perlu.length}</td></tr>`;
  el.innerHTML = `<div class="sheet">${head}
   <div class="cards" style="margin-bottom:12px"><div class="card c-pink" style="color:var(--ink)"><b style="font-size:1.6rem">${pl.length}</b><br><span class="small">pelanggaran atribut</span></div><div class="card c-peach" style="color:var(--ink)"><b style="font-size:1.6rem">${tl.length}</b><br><span class="small">keterlambatan</span></div><div class="card c-lilac" style="color:var(--ink)"><b style="font-size:1.6rem">${siswaArr.length}</b><br><span class="small">siswa tercatat</span></div><div class="card c-blue" style="color:var(--ink)"><b style="font-size:1.6rem">${perlu.length}</b><br><span class="small">siswa perlu perhatian (≥3 catatan)</span></div></div>
   <div class="grid2"><div><h3>Per jenis pelanggaran</h3><div class="bars" style="margin-top:8px">${jenis.length ? jenis.map(([j, n]) => `<div class="bar"><span title="${esc(j)}">${esc(j.length > 22 ? j.slice(0, 21) + '…' : j)}</span><span class="t"><i style="width:${n / maxJ * 100}%"></i></span><span>${n}</span></div>`).join('') : '<p class="mut small">Belum ada.</p>'}</div></div>
   <div><h3>Per jenjang</h3><table><thead><tr><th>Jenjang</th><th class="c">Pelanggaran</th><th class="c">Terlambat</th></tr></thead><tbody>${perJenjang.map(x => `<tr><td>Kelas ${x.j}</td><td class="c">${x.p}</td><td class="c">${x.t}</td></tr>`).join('')}</tbody></table></div></div>
   <h3 style="margin-top:16px">Rekap per kelas</h3>
   <div class="scroll" style="max-height:60vh"><table><thead><tr><th>Kelas</th><th>Wali kelas</th>${jenis.map(([j]) => `<th class="c small">${esc(j)}</th>`).join('')}<th class="c">Total pelanggaran</th><th class="c">Terlambat</th><th class="c">Siswa tercatat</th><th class="c">Perlu perhatian</th></tr></thead>
   <tbody>${K.map(x => `<tr><td><b>${esc(x.k)}</b></td><td class="small">${esc(x.wali)}</td>${x.j.map(n => `<td class="c">${n || ''}</td>`).join('')}<td class="c">${x.p || ''}</td><td class="c">${x.t || ''}</td><td class="c">${x.siswa || ''}</td><td class="c">${x.perlu ? `<span class="tag wait">${x.perlu}</span>` : ''}</td></tr>`).join('')}${totalBaris}</tbody></table></div>
   <h3 style="margin-top:16px">Siswa perlu perhatian (3 catatan atau lebih)</h3>
   ${perlu.length ? `<div class="scroll" style="max-height:50vh"><table><thead><tr><th>No</th><th>Nama</th><th>Kelas</th><th class="c">Pelanggaran</th><th>Jenis</th><th class="c">Terlambat</th><th class="c">Total</th></tr></thead><tbody>${perlu.map((s, i) => `<tr><td>${i + 1}</td><td><b>${esc(s.nama)}</b></td><td>${esc(s.kelas)}</td><td class="c">${s.p || ''}</td><td class="small">${Object.entries(s.j).map(([j, n]) => esc(j) + (n > 1 ? ' ×' + n : '')).join(', ')}</td><td class="c">${s.t || ''}</td><td class="c"><b>${s.p + s.t}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Tidak ada siswa dengan 3 catatan atau lebih pada periode ini. 🌸</p>'}
   <p class="small mut" style="margin-top:8px">Diperbarui ${new Date(OSIS.waktu).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. Rincian per siswa ada di Leger & Rapor → Catatan OSIS.</p></div>`;
  bind();
  const labelP = { pekan: '7 hari terakhir', bulan: 'bulan ini', semester: 'semester ini', semua: 'semua periode' }[per];
  $('#roX').onclick = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(K.map(x => Object.assign({ Kelas: x.k, 'Wali kelas': x.wali }, Object.fromEntries(jenis.map(([j], i) => [j, x.j[i]])), { 'Total pelanggaran': x.p, Terlambat: x.t, 'Siswa tercatat': x.siswa, 'Perlu perhatian': x.perlu }))), 'Per kelas');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(siswaArr.sort((a, b) => sortKelas(a.kelas, b.kelas) || a.nama.localeCompare(b.nama, 'id')).map(s => ({ Nama: s.nama, Kelas: s.kelas, Pelanggaran: s.p, Jenis: Object.entries(s.j).map(([j, n]) => j + (n > 1 ? ' x' + n : '')).join(', '), Terlambat: s.t, Total: s.p + s.t }))), 'Per siswa');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pl.map(r => ({ Tanggal: r.tanggal, Nama: r.nama, Kelas: r.kelas, Jenis: r.jenis, Keterangan: r.ket })).concat(tl.map(r => ({ Tanggal: r.tanggal, Nama: r.nama, Kelas: r.kelas, Jenis: 'Terlambat' + (r.jam ? ' ' + r.jam : ''), Keterangan: r.alasan })))), 'Rincian');
    saveFile(`Rekap OSIS ${labelP}.xlsx`, new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })]));
  };
  $('#roC').onclick = () => {
    const th = 'border:1px solid #000;padding:2pt 3pt;vertical-align:middle;text-align:center;height:0.7cm;font-size:10pt', td = 'border:1px solid #000;padding:1pt 3pt;vertical-align:middle;line-height:1', tc = td + ';text-align:center';
    const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    $('#printArea').innerHTML = `<div class="rp-page"><div style="text-align:center;font-weight:bold;line-height:1.3">REKAP CATATAN PELANGGARAN ATRIBUT DAN KETERLAMBATAN SISWA<br>${esc((cfg('sekolah') || 'SMP Negeri 5 Tangerang').toUpperCase())}<br>TAHUN PELAJARAN ${esc(S.d.tp)} · ${esc(labelP.toUpperCase())}</div>
      <p style="margin:10pt 0 4pt">A. Rekap per kelas</p>
      <table style="border-collapse:collapse;width:100%;font-size:11pt"><tr><th style="${th};width:0.8cm">No</th><th style="${th}">Kelas</th><th style="${th}">Wali Kelas</th>${jenis.map(([j]) => `<th style="${th};font-size:8.5pt">${esc(j)}</th>`).join('')}<th style="${th}">Jumlah</th><th style="${th}">Terlambat</th><th style="${th}">Perlu Perhatian</th></tr>
      ${K.map((x, i) => `<tr><td style="${tc}">${i + 1}</td><td style="${tc}">${esc(x.k)}</td><td style="${td};font-size:10pt">${esc(x.wali)}</td>${x.j.map(n => `<td style="${tc}">${n || ''}</td>`).join('')}<td style="${tc}">${x.p || ''}</td><td style="${tc}">${x.t || ''}</td><td style="${tc}">${x.perlu || ''}</td></tr>`).join('')}
      <tr><td colspan="3" style="${tc};font-weight:bold">Jumlah</td>${jenis.map(([, n]) => `<td style="${tc};font-weight:bold">${n}</td>`).join('')}<td style="${tc};font-weight:bold">${pl.length}</td><td style="${tc};font-weight:bold">${tl.length}</td><td style="${tc};font-weight:bold">${perlu.length}</td></tr></table>
      <p style="margin:12pt 0 4pt">B. Siswa perlu perhatian (3 catatan atau lebih)</p>
      ${perlu.length ? `<table style="border-collapse:collapse;width:100%;font-size:11pt"><tr><th style="${th};width:0.8cm">No</th><th style="${th}">Nama Siswa</th><th style="${th}">Kelas</th><th style="${th}">Pelanggaran</th><th style="${th}">Terlambat</th><th style="${th}">Total</th></tr>${perlu.map((s, i) => `<tr><td style="${tc}">${i + 1}</td><td style="${td}">${esc(s.nama)}</td><td style="${tc}">${esc(s.kelas)}</td><td style="${tc}">${s.p || ''}</td><td style="${tc}">${s.t || ''}</td><td style="${tc}">${s.p + s.t}</td></tr>`).join('')}</table>` : '<p>Tidak ada.</p>'}
      <div style="display:flex;justify-content:space-between;margin-top:22pt;line-height:1.3;page-break-inside:avoid"><div>Mengetahui,<br>Kepala Sekolah<div style="height:60pt"></div>${esc(cfg('kepsek') || '............................................')}<br>NIP. ${esc(cfg('nipKepsek') || '-')}</div>
      <div>${esc(cfg('kota') || 'Tangerang')}, ${tgl}<br>Wakasek Kurikulum<div style="height:60pt"></div>${esc(S.nama)}<br>NIP. ${esc((S.d.users.find(u => u.id === S.id) || {}).nip || '-')}</div></div></div>`;
    document.body.classList.add('pr'); setTimeout(() => { window.print(); setTimeout(() => { document.body.classList.remove('pr'); $('#printArea').innerHTML = ''; }, 500); }, 100);
  };
};
