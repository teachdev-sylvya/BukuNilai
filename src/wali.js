/* ===== Wali kelas ===== */
function waliSaya() { return live('kelas').filter(k => k.waliId === S.id).map(k => k.id).sort(sortKelas); }
const rid = sid => `${S.d.tp}|${S.d.sem}|${sid}`;
function raporOf(s) { return (S.d.rapor || []).find(r => r.id === rid(s.id)) || { id: rid(s.id), tp: S.d.tp, sem: S.d.sem, siswaId: s.id, kelas: s.kelas, sakit: '', izin: '', alpa: '', ekskul: '', catatan: '' }; }
function mapelKelas(k) { return uniq(live('tugas').filter(t => t.kelas === k).map(t => t.mapel)).sort((a, b) => urutMapel(a) - urutMapel(b) || a.localeCompare(b)); }
const NAMA_RAPOR = [[/^(pai|pendidikan agama islam.*|agama islam)$/i, 'Pendidikan Agama Islam dan Budi Pekerti'], [/^(pp|ppkn|pkn|pancasila|pendidikan pancasila)$/i, 'Pendidikan Pancasila'], [/^(bin|b\.? ?indo(nesia)?|bahasa indonesia)$/i, 'Bahasa Indonesia'], [/^(mtk|mat|mu|matematika)$/i, 'Matematika'], [/^(ipa)$/i, 'Ilmu Pengetahuan Alam (IPA)'], [/^(ips)$/i, 'Ilmu Pengetahuan Sosial (IPS)'], [/^(big|bing|b\.? ?inggris|bahasa inggris)$/i, 'Bahasa Inggris'], [/^(pjok|penjas|pjok)$/i, 'Pendidikan Jasmani, Olahraga, dan Kesehatan'], [/^(tik|informatika)$/i, 'Informatika'], [/^(sbk|sbd|seni|seni budaya|seni rupa)$/i, 'Seni Budaya'], [/^(pkwu|prakarya)$/i, 'Prakarya'], [/^(bsd|b\.? ?sunda|bahasa sunda)$/i, 'Bahasa Sunda']];
function namaRapor(m) { const ag = agamaMapel(m); if (ag && ag !== 'Islam') return 'Pendidikan Agama ' + ag + ' dan Budi Pekerti'; const f = NAMA_RAPOR.find(([r]) => r.test(String(m).trim())); return f ? f[1] : m; }
/** baris rapor satu siswa: mapel agama hanya yang sesuai agamanya (atau yang ada nilainya) */
function barisRapor(s) {
  const out = []; let agamaDone = false;
  mapelKelas(s.kelas).forEach(m => {
    const ag = agamaMapel(m), n = (S.d.nilai || []).find(x => x.id === nid(m, s.kelas, s.id));
    if (ag) { if (agamaDone) return; if (s.agama ? s.agama !== ag : !(n && n.rapor != null)) return; agamaDone = true; }
    out.push({ m, n });
  });
  return out;
}
VIEWS.wali = el => {
  const kl = isAdmin() ? uniq(live('siswa').map(s => s.kelas)).sort(sortKelas) : waliSaya();
  if (!kl.length) { el.innerHTML = `<div class="sheet"><h2>Anda belum ditetapkan sebagai wali kelas</h2><p class="mut">Wakasek menetapkan wali kelas di Data Sekolah → Wali kelas.</p></div>`; return; }
  const tab = LS.get('wlTab', 'leger');
  el.innerHTML = `<div class="sheet"><span class="pill">Wali kelas</span><div class="chips" id="wlT" style="margin-bottom:14px">${[['leger', 'Leger nilai'], ['isian', 'Kehadiran, ekskul & catatan'], ['cetak', 'Cetak rapor']].map(([k, t]) => `<button class="chip ${tab === k ? 'on' : ''}" data-t="${k}">${t}</button>`).join('')}</div><div id="wlB"></div></div>`;
  $('#wlT').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { LS.set('wlTab', b.dataset.t); render(); } };
  const box = $('#wlB');
  if (tab === 'leger') { renderLeger(box, kl, 'wlK'); box.querySelector('.sheet')?.classList.remove('sheet'); return; }
  let k = LS.get('wlK', ''); if (!kl.includes(k)) k = kl[0];
  const sis = live('siswa').filter(s => s.kelas === k).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const kSel = `<label class="f">Kelas<select id="wlK">${kl.map(x => `<option ${x === k ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  if (tab === 'isian') {
    box.innerHTML = `<div class="row" style="margin-bottom:10px">${kSel}<button class="btn sm" id="wlAg">Isi ketidakhadiran dari agenda guru</button></div>
     <p class="small mut">Tersimpan otomatis. Ekstrakurikuler ditulis seperti: <i>Pramuka: Baik; Futsal: Sangat baik</i>.</p>
     <div class="scroll" style="max-height:70vh"><table class="gb" id="wlI"><thead><tr><th>No</th><th class="nm">Nama</th><th class="c">Sakit</th><th class="c">Izin</th><th class="c">Alpa</th><th>Ekstrakurikuler</th><th>Catatan wali kelas</th></tr></thead><tbody>${sis.map((s, i) => { const r = raporOf(s); return `<tr data-sid="${esc(s.id)}"><td>${i + 1}</td><td class="nm">${esc(s.nama)}</td>${['sakit', 'izin', 'alpa'].map(f => `<td class="c"><input class="v" data-f="${f}" inputmode="numeric" value="${esc(r[f])}"></td>`).join('')}<td><input data-f="ekskul" value="${esc(r.ekskul)}" style="width:220px;min-height:34px;font-size:.88rem"></td><td><textarea data-f="catatan">${esc(r.catatan)}</textarea></td></tr>`; }).join('')}</tbody></table></div>`;
    $('#wlK').onchange = e => { LS.set('wlK', e.target.value); render(); };
    $('#wlI').addEventListener('change', e => { const tr = e.target.closest('tr'), f = e.target.dataset.f; if (!tr || !f) return; const s = sis.find(x => x.id === tr.dataset.sid), r = Object.assign({}, raporOf(s)); r[f] = e.target.value.trim(); upsertLocal('rapor', [r], { undoLabel: 'ubah isian rapor ' + s.nama }); });
    $('#wlAg').onclick = async () => {
      const ag = live('agenda').filter(a => a.kelas === k), rows = sis.map(s => { const hari = {}; ag.forEach(a => { const v = (a.absen || {})[s.id]; if (v && !hari[a.tanggal]) hari[a.tanggal] = v; }); const c = { S: 0, I: 0, A: 0 }; Object.values(hari).forEach(v => c[v]++); return { s, c }; });
      if (!await ask('Isi ketidakhadiran dari agenda?', `Dihitung per hari dari absensi ${ag.length} agenda guru di kelas ${k}. Isian sakit/izin/alpa yang sekarang akan diganti. Bisa diurungkan.`, 'Isi')) return;
      upsertLocal('rapor', rows.map(({ s, c }) => Object.assign({}, raporOf(s), { sakit: String(c.S), izin: String(c.I), alpa: String(c.A) })), { undoLabel: 'isi kehadiran dari agenda' }); toast('Ketidakhadiran diisi dari agenda', true); render();
    };
    return;
  }
  // cetak
  let pick = LS.get('wlS', ''); if (pick && !sis.some(s => s.id === pick)) pick = '';
  const kurang = sis.map(s => ({ s, b: barisRapor(s).filter(x => !x.n || x.n.rapor == null).map(x => x.m) })).filter(x => x.b.length);
  box.innerHTML = `<div class="row" style="margin-bottom:10px">${kSel}<label class="f">Siswa<select id="wlS"><option value="">Semua siswa (${sis.length})</option>${sis.map(s => `<option value="${esc(s.id)}" ${s.id === pick ? 'selected' : ''}>${esc(s.nama)}</option>`).join('')}</select></label><button class="btn pri" id="wlP">Cetak / simpan PDF</button></div>
   ${kurang.length ? `<div class="note warn small" style="margin-bottom:10px"><b>${kurang.length} siswa nilainya belum lengkap</b>: ${esc(kurang.slice(0, 5).map(x => x.s.nama + ' (' + x.b.join(', ') + ')').join('; '))}${kurang.length > 5 ? '…' : ''}</div>` : '<div class="note small" style="margin-bottom:10px">Semua nilai mapel sudah masuk.</div>'}
   <p class="small mut">Kertas F4 (21,5 × 33 cm). Di jendela cetak, pilih ukuran kertas F4/Folio atau "Simpan sebagai PDF". Pratinjau siswa ${pick ? 'terpilih' : 'pertama'}:</p>
   <div class="preview">${sis.length ? raporHTML(sis.find(s => s.id === pick) || sis[0]) : '<p>Belum ada siswa.</p>'}</div>`;
  $('#wlK').onchange = e => { LS.set('wlK', e.target.value); LS.set('wlS', ''); render(); };
  $('#wlS').onchange = e => { LS.set('wlS', e.target.value); render(); };
  $('#wlP').onclick = () => { const list = pick ? sis.filter(s => s.id === pick) : sis; $('#printArea').innerHTML = list.map(raporHTML).join(''); document.body.classList.add('pr'); setTimeout(() => { window.print(); setTimeout(() => { document.body.classList.remove('pr'); $('#printArea').innerHTML = ''; }, 500); }, 100); };
};
function raporHTML(s) {
  const r = raporOf(s), rows = barisRapor(s), semN = S.d.sem === 'Genap' ? '2 (Genap)' : '1 (Ganjil)';
  const wali = live('kelas').find(k => k.id === s.kelas), wu = wali && S.d.users.find(u => u.id === wali.waliId);
  const eks = String(r.ekskul || '').split(/;|\n/).map(x => x.trim()).filter(Boolean).map(x => { const [a, ...b] = x.split(':'); return [a.trim(), b.join(':').trim()]; });
  const d0 = v => v === '' || v == null ? '0' : esc(v);
  return `<div class="rp-page">
   <h3>LAPORAN HASIL BELAJAR</h3>
   <table class="id"><tr><td style="width:24%">Nama Peserta Didik</td><td style="width:2%">:</td><td style="width:34%"><b>${esc(s.nama)}</b></td><td style="width:18%">Kelas</td><td style="width:2%">:</td><td>${esc(s.kelas)}</td></tr>
    <tr><td>NISN / NIS</td><td>:</td><td>${esc(s.nisn || '-')} / ${esc(s.nis || '-')}</td><td>Fase</td><td>:</td><td>D</td></tr>
    <tr><td>Nama Sekolah</td><td>:</td><td>${esc(cfg('sekolah') || 'SMP Negeri 5 Tangerang')}</td><td>Semester</td><td>:</td><td>${semN}</td></tr>
    <tr><td>Alamat</td><td>:</td><td>${esc(cfg('alamat') || '-')}</td><td>Tahun Pelajaran</td><td>:</td><td>${esc(S.d.tp)}</td></tr></table>
   <table class="bt" style="margin-top:12px"><thead><tr><th style="width:6%">No</th><th style="width:28%">Mata Pelajaran</th><th style="width:10%">Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead><tbody>${rows.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${esc(namaRapor(x.m))}</td><td class="c">${x.n && x.n.rapor != null ? x.n.rapor : ''}</td><td style="font-size:11pt">${esc(x.n ? x.n.desk : '')}</td></tr>`).join('')}</tbody></table>
   <div class="sec">Ekstrakurikuler</div><table class="bt"><thead><tr><th style="width:6%">No</th><th style="width:40%">Kegiatan Ekstrakurikuler</th><th>Keterangan</th></tr></thead><tbody>${(eks.length ? eks : [['', '']]).map((e, i) => `<tr><td class="c">${eks.length ? i + 1 : ''}</td><td>${esc(e[0])}</td><td>${esc(e[1])}</td></tr>`).join('')}</tbody></table>
   <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:14px">
    <div><div class="sec">Ketidakhadiran</div><table class="bt"><tbody><tr><td>Sakit</td><td class="c" style="width:30%">${d0(r.sakit)} hari</td></tr><tr><td>Izin</td><td class="c">${d0(r.izin)} hari</td></tr><tr><td>Tanpa keterangan</td><td class="c">${d0(r.alpa)} hari</td></tr></tbody></table></div>
    <div><div class="sec">Catatan Wali Kelas</div><div style="border:1px solid #000;min-height:84px;padding:6px 8px">${esc(r.catatan || '')}</div></div></div>
   <div class="ttd"><div>Mengetahui,<br>Orang Tua/Wali<div class="sp"></div>(............................................)</div>
    <div>${esc(cfg('kota') || 'Tangerang')}, ${esc(cfg('tglRapor') || '..............................')}<br>Wali Kelas<div class="sp"></div>${esc(wu ? wu.nama : '............................................')}<br>NIP. ${esc(wu && wu.nip ? wu.nip : '-')}</div>
    <div class="ks">Mengetahui,<br>Kepala Sekolah<div class="sp"></div>${esc(cfg('kepsek') || '............................................')}<br>NIP. ${esc(cfg('nipKepsek') || '-')}</div></div>
  </div>`;
}
function dWali(el) {
  const kl = uniq(live('siswa').map(s => s.kelas)).sort(sortKelas), map = Object.fromEntries(live('kelas').map(k => [k.id, k.waliId])), gs = S.d.users.filter(u => u.aktif !== '0').sort((a, b) => a.nama.localeCompare(b.nama));
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><label class="btn pri sm" style="cursor:pointer">Impor wali kelas dari Excel<input type="file" id="wU" accept=".xlsx,.xls,.csv" hidden></label><button class="btn sm" id="wTpl">Unduh format wali kelas</button></div>
   <p class="small mut">Pilih wali untuk setiap kelas; tersimpan otomatis. Wali kelas otomatis melihat semua nilai mapel di kelasnya, mengisi kehadiran/ekskul/catatan, dan mencetak rapor.</p>
   ${!kl.length ? '<p class="mut">Impor daftar siswa dulu agar daftar kelas muncul.</p>' : `<div class="cards">${kl.map(k => `<label class="card c-lilac f" style="color:var(--ink)"><b style="font-size:1.3rem">${esc(k)}</b><select data-k="${esc(k)}"><option value="">— pilih wali —</option>${gs.map(g => `<option value="${esc(g.id)}" ${map[k] === g.id ? 'selected' : ''}>${esc(g.nama)}</option>`).join('')}</select></label>`).join('')}</div>`}`;
  const simpan = async (m, label) => { const rows = Object.entries(m).filter(([, g]) => g).map(([k, g]) => ({ id: k, waliId: g, wali: userName(g), hapus: '' })); try { await replaceTable('kelas', rows, label); } catch (e) { toast('Gagal: ' + e.message); } };
  el.querySelectorAll('[data-k]').forEach(s => s.onchange = () => { const m = Object.assign({}, map, { [s.dataset.k]: s.value }); simpan(m, 'ubah wali ' + s.dataset.k); });
  $('#wTpl').onclick = () => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Kelas', 'Wali Kelas'], ...kl.map(k => [k, userName(map[k])])]), 'Data'); saveFile('Format wali kelas.xlsx', new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })])); };
  $('#wU').onchange = async e => { const rows = await readRows([...e.target.files]); e.target.value = ''; const m = Object.assign({}, map), miss = []; rows.forEach(o => { const k = normKelas(pickCol(o, /^kelas|rombel/)), g = pickCol(o, /wali|guru|^nama/); if (!k || !g) return; const u = findGuru(g); if (u) m[k] = u.id; else miss.push(g); }); if (await ask('Simpan wali kelas?', miss.length ? `${miss.length} nama tidak ditemukan di daftar guru: ${miss.slice(0, 5).join(', ')}` : 'Semua nama cocok.', 'Simpan')) simpan(m, 'impor wali kelas'); };
}
