// ===== PDF (jsPDF, ritar schemat direkt – ingen utskriftsdialog) =====
function buildPdf(S, DAYS, TIMES, DESCS) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({orientation: 'landscape', unit: 'mm', format: 'a4'});
  const M = 10, W = 277, TW = 16, CW = (W - TW) / 5, HH = 8, RH = 15, PB = 200;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const fill = h => doc.setFillColor(...rgb(h));
  const same = (d, r1, r2) => { const x = S.cells[d+'-'+r1], y = S.cells[d+'-'+r2]; return !!(x && y && x.a && x.a === y.a && x.t === y.t); };
  const box = (x, y, w, h, bg, top, bottom) => {
    if (bg) { fill(bg); doc.rect(x, y, w, h, 'F'); }
    doc.line(x, y, x, y + h); doc.line(x + w, y, x + w, y + h);
    if (top) doc.line(x, y, x + w, y);
    if (bottom) doc.line(x, y + h, x + w, y + h);
  };
  doc.setTextColor(64);
  doc.setFont('helvetica', 'bold').setFontSize(15).text('Aktivitetsplan Schema – Aktivitetskrav – tim', M, M + 5);
  doc.setFontSize(13).text('Månad: ' + S.month + ' ' + S.year, M + W, M + 5, {align: 'right'});
  doc.setDrawColor(...rgb('#92cddc')).setLineWidth(0.6).line(M, M + 8, M + W, M + 8);

  let y = M + 12;
  doc.setLineWidth(0.25).setDrawColor(89);
  box(M, y, TW, HH, '#92cddc', 1, 1);
  doc.setFontSize(10).text('TID', M + 2, y + 5.4);
  DAYS.forEach((d, i) => { box(M + TW + i * CW, y, CW, HH, '#92cddc', 1, 1); doc.text(d, M + TW + i * CW + 2, y + 5.4); });
  y += HH;
  TIMES.forEach((t, r) => {
    box(M, y, TW, RH, '#eef6f8', 1, 1);
    doc.setFont('helvetica', 'bold').setFontSize(9).text(t, M + 2, y + RH / 2 + 1.2);
    DAYS.forEach((_, d) => {
      const x = M + TW + d * CW, c = S.cells[d + '-' + r] || {};
      const a = S.akt.find(q => q.id === c.a);
      const cu = r > 0 && same(d, r - 1, r), cd = r < TIMES.length - 1 && same(d, r, r + 1);
      box(x, y, CW, RH, a ? a.c : null, !cu, !cd);
      if (cu) return;                       // blockets text står bara i första rutan
      let ty = y + 4.6;
      [['Akt:', a && a.n], ['Anm.:', c.t]].forEach(([lab, txt]) => {
        if (!txt) return;                   // saknas val → inget skrivs ut
        doc.setFont('helvetica', 'bold').setFontSize(8.5);
        const lw = doc.getTextWidth(lab + ' ');
        doc.text(lab, x + 2, ty);
        doc.setFont('helvetica', 'normal');
        doc.splitTextToSize(txt, CW - 4 - lw).forEach(line => { doc.text(line, x + 2 + lw, ty); ty += 3.9; });
      });
    });
    y += RH;
  });

  const n = {}; let tot = 0;
  Object.values(S.cells).forEach(c => { const a = S.akt.find(q => q.id === c.a); if (a && a.n.trim() !== '-') { n[a.id] = (n[a.id] || 0) + 1; tot++; } });
  y += 7;
  doc.setFont('helvetica', 'bold').setFontSize(10).text('Totalt ' + tot + ' tim per vecka', M, y);
  y += 3.5; let x = M;
  doc.setFont('helvetica', 'normal').setFontSize(8.5);
  S.akt.filter(a => n[a.id]).forEach(a => {
    const label = a.n + '  ' + n[a.id] + ' tim', w = doc.getTextWidth(label) + 6;
    if (x + w > M + W) { x = M; y += 7; }
    fill(a.c); doc.roundedRect(x, y, w, 5.6, 2.8, 2.8, 'F');
    doc.text(label, x + 3, y + 3.9); x += w + 2;
  });

  // Syftesbeskrivningar under schemat (liten text, flödar vidare till nästa sida vid behov)
  if (DESCS.length) {
    y += 11; if (y > PB - 12) { doc.addPage(); y = M + 4; }
    doc.setFont('helvetica', 'bold').setFontSize(9).text('Syftesbeskrivningar', M, y);
    y += 4.8; doc.setFontSize(7.5);
    const LH = 3.3;
    const words = (s, b) => { const o = []; String(s).split('\n').forEach((ln, i) => { if (i) o.push({nl: 1}); ln.split(/\s+/).filter(Boolean).forEach(w => o.push({t: w, b})); }); return o; };
    DESCS.forEach(ds => {
      const tk = ds.intro.startsWith(ds.title) ? [...words(ds.title, 1), ...words(ds.intro.slice(ds.title.length))] : [...words(ds.title + ':', 1), ...words(ds.intro)];
      ds.opts.forEach(o => { const w = words(o.t); if (w.length) { w[0].box = o.on ? 2 : 1; tk.push(...w); } });
      if (ds.annat) { tk.push({t: 'Annat:', b: 1}); tk.push(...(ds.annatText ? words(ds.annatText) : [{t: '______________________'}])); }
      let cx = M;
      tk.forEach(k => {
        if (k.nl) { cx = M; y += LH; return; }
        doc.setFont('helvetica', k.b ? 'bold' : 'normal');
        const bw = k.box ? 3.6 : 0, w = doc.getTextWidth(k.t) + bw;
        if (cx > M && cx + w > M + W) { cx = M; y += LH; }
        if (y > PB) { doc.addPage(); y = M + 4; }
        if (k.box) {
          doc.setLineWidth(0.2).setDrawColor(64); doc.rect(cx, y - 2.4, 2.6, 2.6);
          if (k.box === 2) { doc.line(cx + .4, y - 2, cx + 2.2, y - .2); doc.line(cx + 2.2, y - 2, cx + .4, y - .2); }
        }
        doc.text(k.t, cx + bw, y); cx += w + 1.1;
      });
      y += LH + 1.8;
    });
  }
  return doc;
}
// ===== /PDF =====

(() => {
const KEY = 'aktivitetsplan-schema-v1';
const DAYS = ['Måndag','Tisdag','Onsdag','Torsdag','Fredag'];
const TIMES = ['08.00','09.00','10.00','11.00','12.00','13.00','14.00','15.00'];
const MONTHS = ['Jan','Feb','Mar','Apr','Maj','Jun','Jul','Aug','Sep','Okt','Nov','Dec'];
const PAL = ['#cfe8f3','#d9ecc8','#fde5b8','#f6d0d8','#e3d6f0','#c9eadf','#fbd9c4','#d6e0f5','#eee6b8','#f3d3ea','#cde7ea','#e4e4e4','#f7e0a8','#d3efd0','#eeeeee'];
const norm = x => x.toLowerCase().replace(/[\s.]/g, '');
// Standard: aktiviteter och syftesbeskrivningar från Pers senaste backupfil (2026-12-01, 13:00). Gäller vid ny installation och "Återställ standardlistor".
const DEF = [
  {"id":"a2","n":"Arbetsmarknadskunskap","c":"#fde5b8","r":"Arbetsmarknadskunskap","intro":"Arbetsmarknadskunskap syftar till att ge deltagarna grundläggande och praktisk kunskap om arbetsmarknaden, dess aktörer och hur man aktivt söker arbete. Genom en strukturerad utbildning bestående av moduler får deltagarna verktyg för att förstå sina rättigheter och skyldigheter, identifiera möjliga vägar till arbete samt utveckla sin förmåga att presentera sig för arbetsgivare.","opts":[],"annat":false},
  {"id":"a13","n":"7-Tjugo","c":"#d3efd0","r":"7-Tjugo","intro":"7-Tjugo syftar till att stärka deltagarens känsla av egenmakt.\nDeltagaren ska efter avslutad insats uppleva ökad förmåga att påverka sin egen livssituation och sina val mot arbete eller studier, ha utökad självinsikt och självkänsla, ha utvecklat större förståelse för sina resurser, styrkor och utvecklingsområden samt känna ökat självförtroende i förändringsprocessen, utveckla ansvarstagande och målfokus, formulera personliga mål och ta aktiva steg mot dessa genom förbättrad struktur, planering och motivation. Förbättra kommunikation och samspel i grupp, ha tränat sin sociala förmåga, vågat uttrycka sig i grupp och uppleva ökad trygghet i sociala sammanhang. Deltagaren ska känna sig motiverad och trygg att gå vidare till fler aktiviteter inom verksamheten efter avslutad insats.","opts":[],"annat":false},
  {"id":"a14","n":"FINSAM","c":"#eeeeee","r":"FINSAM","intro":"FINSAM syftar till att stärka den samordnade rehabiliteringen för personer som riskerar att hamna i utanförskap. Genom att myndigheterna arbetar tillsammans skapas en mer sammanhållen och effektiv stödstruktur där individens behov står i fokus. Finsam bidrar till bättre samarbete mellan myndigheter, ökad kunskap om varandras uppdrag, gemensamma arbetsformer och arbetssätt, tidiga insatser som för individen närmare arbetsmarknaden","opts":[],"annat":false},
  {"id":"a1","n":"Jobbsökargrupp","c":"#d9ecc8","r":"Jobbsökargruppen","intro":"Jobbsökargruppen syftar till att stödja individen i att söka arbete och utbildning, hjälpa till med att skriva och uppdatera CV samt personliga brev, öka individens digitala kompetens, särskilt i kontakt med Arbetsförmedlingen, främja självständighet i aktivitetsrapportering och jobbansökningar.","opts":[],"annat":false},
  {"id":"a0","n":"Coachning/Planering","c":"#cfe8f3","r":"Coachning/Planering","intro":"Syftar till att främja motivation, planera insatser, stötta deltagaren på sin väg mot självförsörjning, arbetsgivarkontakter samt hjälp till med ansökningshandlingar och arbetsgivarontakter","opts":[],"annat":false},
  {"id":"a5","n":"Praktik Kommunal","c":"#c9eadf","r":"Praktik kommunal","intro":"Syftet med praktiken är:","opts":[{"id":"o1","t":"Arbetsträning"},{"id":"o2","t":"Test inför anställning"},{"id":"o3","t":"Att verka rutin främjande"},{"id":"o4","t":"Att främja språkutveckling"},{"id":"o5","t":"Hälsofrämjande"},{"id":"o6","t":"Att få prova på ett yrke"}],"annat":true},
  {"id":"a7","n":"Praktik Privat","c":"#d6e0f5","r":"Praktik","intro":"Syftet med praktiken är:","opts":[{"id":"o1","t":"Arbetsträning"},{"id":"o2","t":"Test inför anställning"},{"id":"o3","t":"Att verka rutin främjande"},{"id":"o4","t":"Att främja språkutveckling"},{"id":"o5","t":"Hälsofrämjande"},{"id":"o6","t":"Att få prova på ett yrke"}],"annat":true},
  {"id":"a6","n":"Praktisk verks. AME","c":"#fbd9c4","r":"Praktisk verksamhet inom AME","intro":"Syftet med praktiken är:","opts":[{"id":"o0","t":"Att öka språkkunskaper"},{"id":"o1","t":"Arbetsträning"},{"id":"o2","t":"Att verka rutin främjande"},{"id":"o3","t":"Hälsofrämjande"}],"annat":true},
  {"id":"a8","n":"Skaparverkstad","c":"#eee6b8","r":"AME Skaparverkstad","intro":"AME Skaparverkstad syftar till","opts":[{"id":"o1","t":"Att verka rutin främjande"},{"id":"o2","t":"Att öka kunskaperna i svenska språket"},{"id":"o3","t":"Social träning"}],"annat":true},
  {"id":"a9","n":"Språk-kraften","c":"#f3d3ea","r":"Språk-kraften","intro":"Syfte: Att öka kunskaper i svenska språket","opts":[{"id":"o1","t":"Att verka rutin främjande"},{"id":"o2","t":"Hälsofrämjande"}],"annat":true},
  {"id":"a11","n":"Studiebeöksgrupp","c":"#e4e4e4","r":"Studiebesöksgrupp","intro":"Syfte: Att ge utökade yrkeskunskaper och ge uppslag till möjliga karriärval.","opts":[],"annat":false},
  {"id":"a12","n":"Eget jobbsökande","c":"#f7e0a8","r":"Eget jobbsökande","intro":"Syfte: Att ge möjlighet till egen jobbsökartid","opts":[],"annat":false},
  {"id":"a1795430974020","n":"UngVux","c":"#cfe8f3","r":"UngVux","intro":"Ung Vux syftar till att erbjuda ett lättillgängligt och tidigt stöd till unga vuxna som står utanför arbetsmarknaden eller riskerar att hamna i passivitet. Programmet ska: Fånga upp unga som inte tidigare fått eller sökt rätt stöd, bryta social isolering och utanförskap, stärka deltagarnas självkänsla, framtidstro och motivation, skapa möjligheter till nätverkande och sociala kontakter med andra i liknande situation, ge kunskap, vägledning och verktyg för att närma sig arbete eller studier, bygga broar mellan unga och kommunens arbetsmarknadsfrämjande aktörer. Ung Vux ska vara en öppen ingång och fungera som en första kontaktyta där unga vuxna får en helhetsbild av vilka möjligheter som finns inom arbete, studier och kompetensutveckling både lokalt och nationellt.","opts":[],"annat":false},
  {"id":"a1796111470009","n":"Gymgrupp/Hälsogrupp","c":"#cfe8f3","r":"Gymgrupp/Hälsogrupp","intro":"Syftet är att stärka deltagarens hälsa och välmående. ","opts":[],"annat":true},
  {"id":"a10","n":"Utbildning/Deltid","c":"#cde7ea","r":"Utbildning deltid","intro":"Syftesbeskrivning ej tillämpligt","opts":[],"annat":false},
  {"id":"a1796111151028","n":"Arbete/Deltid","c":"#eeeeee","r":"","intro":"Syftesbeskrivning ej tillämpligt","opts":[],"annat":false}
];

// En aktivitet har en egen syftesbeskrivning: rubrik (r), text (intro), alternativ att kryssa (opts) och "Annat"-rad
const withDesc = (x, l) => ({...x, r: l ? l.title : '', intro: l ? l.intro : '', opts: l ? l.opts.map(o => ({id: o.id, t: o.t})) : [], annat: l ? !!l.annat : false});
const defFor = n => { const d = DEF.find(x => norm(x.n) === norm(n)); return d && {title: d.r, intro: d.intro, opts: d.opts, annat: d.annat}; };
const defAkt = () => JSON.parse(JSON.stringify(DEF));
const blank = () => ({cells: {}, pick: {}, annat: {}});

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!S || !S.akt) S = {month: MONTHS[new Date().getMonth()], v: 4, akt: defAkt(), draft: blank(), sched: {}};
if (S.v !== 4) {   // uppgradering från äldre version
  if (S.v !== 3) {   // v1/v2: Syfte-lista → anteckning, delat bibliotek → egen beskrivning per aktivitet
    const oldSyf = S.syf || [], lib = S.lib || [], dOf = {};
    (S.akt || []).forEach(x => { dOf[x.id] = x.d; });
    const conv = cs => { const o = {}; Object.entries(cs || {}).forEach(([k, c]) => { const sy = oldSyf.find(x => x.id === c.s), n = {}; if (c.a) n.a = c.a; if (c.t) n.t = c.t; else if (sy && sy.n.trim() !== '-') n.t = sy.n; if (n.a || n.t) o[k] = n; }); return o; };
    S.akt = S.akt.map(x => withDesc({id: x.id, n: x.n, c: x.c}, lib.find(l => l.id === x.d) || defFor(x.n)));
    const up = v => { const p = v.pick || {}, a = v.annat || {}; v.cells = conv(v.cells); v.pick = {}; v.annat = {};
      S.akt.forEach(x => { const k = dOf[x.id]; if (k && p[k]) v.pick[x.id] = p[k]; if (k && a[k]) v.annat[x.id] = a[k]; }); };
    S.draft = S.draft && S.draft.cells ? S.draft : {cells: S.draft || S.cells || {}};
    S.sched = S.sched || {};
    [S.draft, ...Object.values(S.sched)].forEach(up);
    delete S.syf; delete S.lib; delete S.cells;
  }
  // v3 → v4: ett schema per deltagare (kundnummer). Har en deltagare flera månader behålls det nyaste.
  const nyast = {};
  Object.values(S.sched).sort((a, b) => (a.y - b.y) || (MONTHS.indexOf(a.m) - MONTHS.indexOf(b.m))).forEach(v => { nyast[v.kund] = v; });
  if (S.cur) S.cur = S.cur.split('|')[0];
  S.sched = nyast; S.v = 4;
}
S.kund = S.kund || ''; S.year = S.year || new Date().getFullYear();
if (!S.cur || !S.sched[S.cur]) S.cur = null;
const data = () => S.cur ? S.sched[S.cur] : S.draft;
Object.defineProperty(S, 'cells', {get: () => data().cells});   // aktuellt schemas rutor
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
save();   // lagra ev. uppgradering direkt
const allData = () => [S.draft, ...Object.values(S.sched)];
const allCells = () => allData().map(v => v.cells);
const isEmpty = cs => !Object.values(cs).some(c => c.a || c.t);
function clean() {   // ta bort val som pekar på aktiviteter som inte finns längre
  allData().forEach(v => {
    Object.values(v.cells).forEach(c => { if (c.a && !S.akt.some(x => x.id === c.a)) delete c.a; });
    ['pick', 'annat'].forEach(f => Object.keys(v[f]).forEach(k => { if (!S.akt.some(x => x.id === k)) delete v[f][k]; }));
  });
}

const same = (d, r1, r2) => { const x = S.cells[d+'-'+r1], y = S.cells[d+'-'+r2]; return !!(x && y && x.a && x.a === y.a && x.t === y.t); };
const parse = k => k.split('-').map(Number);
const opts = (list, sel, ph) => `<option value="">${ph}</option>` + list.map(x => `<option value="${esc(x.id)}"${x.id === sel ? ' selected' : ''}>${esc(x.n)}</option>`).join('');

function renderGrid() {
  let h = '<thead><tr><th>TID</th>' + DAYS.map((d, i) => `<th>${d}<button class="cpday" data-day="${i}" title="Kopiera ${d} till alla andra dagar">⧉</button><button class="clrday" data-day="${i}" title="Rensa alla aktiviteter på ${d.toLowerCase()}">🗑</button></th>`).join('') + '</tr></thead><tbody>';
  TIMES.forEach((t, r) => {
    h += `<tr><th>${t}</th>`;
    DAYS.forEach((_, d) => {
      const k = d + '-' + r, c = S.cells[k] || {}, a = S.akt.find(x => x.id === c.a);
      h += `<td data-k="${k}"><label${a ? '' : ' class="e"'}><b>Akt:</b><select data-f="a">${opts(S.akt, c.a, 'Välj aktivitet')}</select><span class="pv">${a ? esc(a.n) : ''}</span></label>` +
        `<label${c.t ? '' : ' class="e"'}><b>Anm.:</b><input type="text" data-f="t" value="${esc(c.t || '')}" maxlength="80" placeholder="Anteckning"><span class="pv">${esc(c.t || '')}</span></label>` +
        '<button class="clrcell" title="Töm rutan" aria-label="Töm rutan">🗑</button>' +
        '<i class="fh" title="Dra åt valfritt håll (upp, ned, vänster, höger) för att kopiera rutan. Klicka = +1 timme nedåt">+</i></td>';
    });
    h += '</tr>';
  });
  $('grid').innerHTML = h + '</tbody>';
  refreshBlocks(); renderSummary(); renderDescs();
}
// Färg och sammanhängande block (samma aktivitet + anteckning i rutor under varandra)
function refreshBlocks() {
  $('grid').querySelectorAll('td[data-k]').forEach(td => {
    const k = td.dataset.k, [d, r] = parse(k), a = S.akt.find(x => x.id === (S.cells[k] || {}).a);
    td.className = (S.cells[k] ? 'has ' : '') + (r > 0 && same(d, r - 1, r) ? 'cu ' : '') + (r < TIMES.length - 1 && same(d, r, r + 1) ? 'cd' : '');
    if (a) td.style.setProperty('--c', a.c); else td.style.removeProperty('--c');
  });
}
function renderSummary() {
  const n = {}; let tot = 0;
  Object.values(S.cells).forEach(c => { const a = S.akt.find(x => x.id === c.a); if (a && a.n.trim() !== '-') { n[a.id] = (n[a.id] || 0) + 1; tot++; } });
  $('summary').innerHTML = `<h2>Totalt <b>${tot}</b> tim per vecka</h2><div class="chips">` +
    S.akt.filter(a => n[a.id]).map(a => `<span style="--c:${a.c}">${esc(a.n)} <b>${n[a.id]} tim</b></span>`).join('') + '</div>';
}

// Syftesbeskrivningar för aktiviteterna som används i schemat (varje aktivitet har sin egen)
function usedDescs() {
  const ids = new Set(Object.values(S.cells).map(c => c.a)), dt = data(), out = [];
  S.akt.forEach(a => {
    if (!ids.has(a.id)) return;
    const os = a.opts.filter(o => o.t.trim()); if (!a.intro.trim() && !os.length) return;
    const on = dt.pick[a.id] || [];
    out.push({id: a.id, title: a.r || a.n, intro: a.intro, annat: a.annat, annatText: dt.annat[a.id] || '', opts: os.map(o => ({id: o.id, t: o.t, on: on.includes(o.id)}))});
  });
  return out;
}
function descHTML(d, off) {
  const [b, r] = d.intro.startsWith(d.title) ? [d.title, d.intro.slice(d.title.length)] : [d.title + ':', ' ' + d.intro], dis = off ? ' disabled' : '';
  return `<div class="desc" data-d="${esc(d.id)}"><span class="lead"><b>${esc(b)}</b>${esc(r)}</span>` + (d.opts.length && !off ? '<span class="hintm no-print">(flera val är möjliga)</span>' : '') +
    (d.opts.length ? '<div class="opts">' + d.opts.map(o => `<label class="opt"><input type="checkbox" data-o="${esc(o.id)}"${o.on ? ' checked' : ''}${dis}> ${esc(o.t)}</label>`).join('') + '</div>' : '') +
    (d.annat ? `<label class="annat">Annat: <input type="text" data-an value="${esc(d.annatText)}" maxlength="120"${dis}></label>` : '') + '</div>';
}
function renderDescs() {
  const ds = usedDescs();
  $('descs').innerHTML = ds.length ? '<h2>Syftesbeskrivningar</h2>' + ds.map(d => descHTML(d)).join('') : '';
}
const onPick = e => {
  const t = e.target, box = t.closest('.desc'); if (!box || t.dataset.o === undefined) return;
  const a = data().pick[box.dataset.d] = data().pick[box.dataset.d] || [], i = a.indexOf(t.dataset.o);
  if (t.checked && i < 0) a.push(t.dataset.o); if (!t.checked && i >= 0) a.splice(i, 1);
  save();
};
const onAnnat = e => {
  const box = e.target.closest('.desc'); if (!box || e.target.dataset.an === undefined) return;
  data().annat[box.dataset.d] = e.target.value; save();
};
[$('descs'), $('pickBody')].forEach(el => { el.addEventListener('change', onPick); el.addEventListener('input', onAnnat); });
$('pickDlg').addEventListener('close', () => { $('pickBody').innerHTML = ''; renderDescs(); });
// Visas när en aktivitet med syftesval väljs första gången i schemat (inte vid kopiering)
function askSyfte(id) {
  const d = usedDescs().find(x => x.id === id);
  if (!d || !(d.opts.length || d.annat)) return;
  $('pickBody').innerHTML = '<h2>Välj syfte</h2>' + descHTML(d);
  $('pickDlg').showModal();
}

// Val och anteckningar i rutorna
$('grid').addEventListener('input', e => {
  const el = e.target; if (el.dataset.f !== 't') return;
  const k = el.closest('td').dataset.k, c = S.cells[k] = S.cells[k] || {}, v = el.value.trim();
  if (v) c.t = v; else delete c.t;
  if (!c.a && !c.t) delete S.cells[k];
  el.parentNode.classList.toggle('e', !v); el.nextElementSibling.textContent = v; save();
});
$('grid').addEventListener('change', e => {
  const el = e.target, td = el.closest('td'); if (!td || !el.dataset.f) return;
  if (el.dataset.f === 't') { refreshBlocks(); return; }
  const first = el.value && !Object.values(S.cells).some(x => x.a === el.value);
  const k = td.dataset.k, c = S.cells[k] = S.cells[k] || {};
  if (el.value) c.a = el.value; else delete c.a;
  if (!c.a && !c.t) delete S.cells[k];
  save(); renderGrid();
  if (first) askSyfte(el.value);
});

// Förläng/kopiera aktivitet: dra i handtaget åt valfritt håll (ned/upp = andra timmar, höger/vänster = andra dagar), klick = +1 timme nedåt
let drag = null;
function fillKeys(d, r, td) {
  const out = []; if (!td) return out;
  const [d2, r2] = parse(td.dataset.k);
  if (Math.abs(d2 - d) > Math.abs(r2 - r)) { const st = d2 > d ? 1 : -1; for (let i = d + st; i !== d2 + st; i += st) out.push(i + '-' + r); }       // åt höger/vänster
  else if (r2 !== r) { const st = r2 > r ? 1 : -1; for (let i = r + st; i !== r2 + st; i += st) out.push(d + '-' + i); }                          // nedåt/uppåt
  return out;
}
function mark(keys) {
  $('grid').querySelectorAll('td.fill').forEach(t => t.classList.remove('fill'));
  keys.forEach(k => { const t = $('grid').querySelector(`td[data-k="${k}"]`); if (t) t.classList.add('fill'); });
}
$('grid').addEventListener('pointerdown', e => {
  const h = e.target.closest('.fh'); if (!h) return;
  e.preventDefault();
  const [d, r] = parse(h.closest('td').dataset.k);
  drag = {d, r, x: e.clientX, y: e.clientY, moved: false, keys: []};
  h.setPointerCapture(e.pointerId);
});
$('grid').addEventListener('pointermove', e => {
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  drag.keys = fillKeys(drag.d, drag.r, el && el.closest('td[data-k]'));
  mark(drag.keys);
});
$('grid').addEventListener('pointerup', () => {
  if (!drag) return;
  let keys = drag.keys;
  if (!drag.moved) { const n = drag.r + 1; keys = n < TIMES.length ? [drag.d + '-' + n] : []; }
  const src = S.cells[drag.d + '-' + drag.r] || {};
  if (src.a || src.t) keys.forEach(k => { S.cells[k] = {}; if (src.a) S.cells[k].a = src.a; if (src.t) S.cells[k].t = src.t; });
  drag = null; mark([]); save(); renderGrid();
});
$('grid').addEventListener('pointercancel', () => { drag = null; mark([]); });

// Töm en enskild ruta
$('grid').addEventListener('click', e => {
  const b = e.target.closest('.clrcell'); if (!b) return;
  delete S.cells[b.closest('td').dataset.k]; save(); renderGrid();
});

// Kopiera en hel dag till alla andra dagar
$('grid').addEventListener('click', e => {
  const b = e.target.closest('.cpday'); if (!b) return;
  const d = +b.dataset.day;
  if (!confirm(`Kopiera ${DAYS[d]} till alla andra dagar? Befintligt innehåll ersätts.`)) return;
  TIMES.forEach((_, r) => { for (let i = 0; i < 5; i++) {
    if (i === d) continue;
    const src = S.cells[d + '-' + r];
    if (src) S.cells[i + '-' + r] = {...src}; else delete S.cells[i + '-' + r];
  } });
  save(); renderGrid();
});

// Rensa en veckodag (aktiviteter och anteckningar; övriga dagar och kryssade syften berörs inte)
$('grid').addEventListener('click', e => {
  const b = e.target.closest('.clrday'); if (!b) return;
  const d = +b.dataset.day, keys = TIMES.map((_, r) => d + '-' + r).filter(k => S.cells[k]);
  if (!keys.length) return;
  if (!confirm(`Rensa alla aktiviteter på ${DAYS[d].toLowerCase()}?`)) return;
  keys.forEach(k => delete S.cells[k]);
  save(); renderGrid();
});

// ----- Hantera aktiviteter: lista till vänster, vald aktivitets syftesbeskrivning till höger -----
let selA = null;
const selAkt = () => S.akt.find(x => x.id === selA) || (selA = S.akt[0] ? S.akt[0].id : null, S.akt[0]);
const hasDesc = a => !!(a.intro.trim() || a.opts.some(o => o.t.trim()));
const rowOf = id => [...$('alist').children].find(r => r.dataset.id === id);
function renderList() {
  selAkt();
  $('alist').innerHTML = S.akt.map(x => `<div class="arow${x.id === selA ? ' sel' : ''}" data-id="${esc(x.id)}"><input type="color" value="${x.c}" data-act="color" title="Färg"><input type="text" value="${esc(x.n)}" data-act="name"><span class="mark" title="Saknar syftesbeskrivning"${hasDesc(x) ? ' hidden' : ''}>●</span></div>`).join('');
}
function renderPrev() {
  const a = selAkt(), os = a ? a.opts.filter(o => o.t.trim()) : [];
  $('prev').innerHTML = a && hasDesc(a) ? descHTML({id: a.id, title: a.r || a.n, intro: a.intro, annat: a.annat, annatText: '', opts: os.map(o => ({id: o.id, t: o.t, on: false}))}, true) : '<i>Ingen beskrivning – inget visas under schemat.</i>';
}
function renderRight() {
  const a = selAkt(), R = $('right');
  if (!a) { R.innerHTML = '<p>Det finns inga aktiviteter. Lägg till en till vänster.</p>'; return; }
  R.innerHTML = `<h3>Syftesbeskrivning – <span id="rname">${esc(a.n)}</span></h3>` +
    `<input type="text" data-act="r" value="${esc(a.r)}" placeholder="Rubrik (standard: aktivitetens namn)">` +
    `<textarea data-act="intro" rows="9" placeholder="Beskrivning (rader och stycken bevaras)">${esc(a.intro)}</textarea>` +
    '<p class="sub">Alternativ att kryssa i per schema (valfritt):</p>' +
    a.opts.map((o, j) => `<div class="row" data-j="${j}"><input type="text" value="${esc(o.t)}" data-act="opt"><button data-act="oup"${j ? '' : ' disabled'}>↑</button><button data-act="odown"${j < a.opts.length - 1 ? '' : ' disabled'}>↓</button><button data-act="odel">✕</button></div>`).join('') +
    '<button class="add" data-act="oadd">+ Alternativ</button>' +
    `<label class="chk"><input type="checkbox" data-act="annat"${a.annat ? ' checked' : ''}> Visa raden "Annat: ____"</label>` +
    '<p class="sub">Så visas den under schemat:</p><div id="prev"></div>';
  renderPrev();
}
const selectRow = row => {
  if (!row || row.dataset.id === selA) return;
  selA = row.dataset.id; [...$('alist').children].forEach(r => r.classList.toggle('sel', r === row)); renderRight();
};
$('alist').addEventListener('focusin', e => selectRow(e.target.closest('.arow')));
$('alist').addEventListener('click', e => selectRow(e.target.closest('.arow')));
$('alist').addEventListener('input', e => {
  const t = e.target, a = S.akt.find(x => x.id === t.closest('.arow').dataset.id);
  if (t.dataset.act === 'name') { a.n = t.value; const n = $('rname'); if (n && a.id === selA) { n.textContent = t.value; renderPrev(); } }
  else if (t.dataset.act === 'color') a.c = t.value;
  save(); renderGrid();
});
$('right').addEventListener('input', e => {
  const t = e.target, a = selAkt(), act = t.dataset.act; if (!a || !act) return;
  if (act === 'r') a.r = t.value; else if (act === 'intro') a.intro = t.value; else if (act === 'annat') a.annat = t.checked;
  else if (act === 'opt') a.opts[+t.closest('[data-j]').dataset.j].t = t.value;
  const m = rowOf(a.id).querySelector('.mark'); m.hidden = hasDesc(a);
  save(); renderPrev(); renderGrid();
});
$('right').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const a = selAkt(), act = b.dataset.act, jr = b.closest('[data-j]'), j = jr ? +jr.dataset.j : -1;
  if (act === 'oadd') a.opts.push({id: 'o' + Date.now(), t: ''});
  else if (act === 'oup') [a.opts[j-1], a.opts[j]] = [a.opts[j], a.opts[j-1]];
  else if (act === 'odown') [a.opts[j+1], a.opts[j]] = [a.opts[j], a.opts[j+1]];
  else if (act === 'odel') a.opts.splice(j, 1);
  else return;
  save(); renderRight(); renderList(); renderGrid();
  if (act === 'oadd') { const ins = $('right').querySelectorAll('.row[data-j] input'); ins[ins.length - 1].focus(); }
});
$('atools').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const act = b.dataset.act, i = S.akt.findIndex(x => x.id === selA), a = S.akt[i];
  if (act === 'add') { const n = withDesc({id: 'a' + Date.now(), n: '', c: PAL[S.akt.length % PAL.length]}, null); S.akt.push(n); selA = n.id; }
  else if (!a) return;
  else if (act === 'dup') { const n = {...JSON.parse(JSON.stringify(a)), id: 'a' + Date.now(), n: a.n + ' (kopia)'}; S.akt.splice(i + 1, 0, n); selA = n.id; }
  else if (act === 'up' && i > 0) [S.akt[i-1], S.akt[i]] = [S.akt[i], S.akt[i-1]];
  else if (act === 'down' && i < S.akt.length - 1) [S.akt[i+1], S.akt[i]] = [S.akt[i], S.akt[i+1]];
  else if (act === 'del') {
    const used = allCells().reduce((n, cs) => n + Object.values(cs).filter(c => c.a === a.id).length, 0);
    if (!confirm(`Ta bort aktiviteten "${a.n}" och dess syftesbeskrivning?` + (used ? ` Den används i ${used} ruta(or), även i sparade scheman, som då blir tomma.` : ''))) return;
    S.akt.splice(i, 1); selA = (S.akt[i] || S.akt[i - 1] || {}).id || null; clean();
  }
  save(); renderList(); renderRight(); renderAll();
  if (act === 'add' || act === 'dup') { const r = rowOf(selA); if (r) { const t = r.querySelector('input[type=text]'); t.focus(); t.select(); } }
});
$('btnLists').onclick = () => { renderList(); renderRight(); $('dlg').showModal(); };
$('dlg').addEventListener('close', () => {
  S.akt.forEach(x => { x.n = x.n.trim() || 'Ny aktivitet'; x.opts = x.opts.filter(o => o.t.trim()); });
  save(); renderAll();
});
$('btnReset').onclick = () => {
  if (!confirm('Återställ aktiviteter och syftesbeskrivningar till standard? Egna ändringar och tillägg tas bort.')) return;
  S.akt = defAkt(); selA = null; clean(); save(); renderList(); renderRight(); renderAll();
};
$('btnClear').onclick = () => { if (confirm('Rensa hela schemat?')) { const dt = data(); Object.keys(dt.cells).forEach(k => delete dt.cells[k]); dt.pick = {}; dt.annat = {}; save(); renderGrid(); } };

const fileName = () => ['Aktivitetsplan', S.month, S.year].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]/g, '');
$('btnPdf').onclick = () => {
  if (!window.jspdf) { alert('Filen jspdf.umd.min.js saknas i mappen – öppnar utskrift i stället.'); window.print(); return; }
  buildPdf(S, DAYS, TIMES, usedDescs()).save(fileName() + '.pdf');
};
$('btnPrint').onclick = () => { const old = document.title; document.title = fileName(); window.print(); document.title = old; };

// ----- Deltagare: ett schema per kundnummer -----
const hoursOf = cs => Object.values(cs).filter(c => { const a = S.akt.find(x => x.id === c.a); return a && a.n.trim() !== '-'; }).length;

const findKund = n => Object.keys(S.sched).find(k => k.toLowerCase() === n.toLowerCase());
function openSchedule(kund) {
  const v = S.sched[kund]; if (!v) return renderBar();
  S.cur = S.kund = kund; S.month = v.m; S.year = v.y;
  save(); renderAll();
}
function renderBar() {
  $('kundText').textContent = S.cur ? 'Kund: ' + S.cur : ''; $('year').value = S.year; $('month').value = S.month;
  const ks = Object.keys(S.sched).sort((a, b) => a.localeCompare(b, 'sv', {numeric: true}));
  $('hist').innerHTML = `<option value="">${ks.length ? 'Välj deltagare (' + ks.length + ')' : 'Inga sparade deltagare'}</option>` +
    ks.map(k => { const v = S.sched[k]; return `<option value="${esc(k)}"${k === S.cur ? ' selected' : ''}>${esc(k)} · ${v.m} ${v.y} · ${hoursOf(v.cells)} tim</option>`; }).join('');
  $('hist').disabled = !ks.length;
  $('status').textContent = S.cur ? 'Sparas automatiskt' : '';
  document.body.classList.toggle('noschema', !S.cur);
}
function renderAll() { renderBar(); renderGrid(); }

$('hist').onchange = e => openSchedule(e.target.value);
$('month').onchange = e => { S.month = e.target.value; if (S.cur) S.sched[S.cur].m = S.month; save(); renderBar(); };
$('year').onchange = e => { S.year = Math.min(2100, Math.max(2000, parseInt(e.target.value) || new Date().getFullYear())); if (S.cur) S.sched[S.cur].y = S.year; save(); renderBar(); };
// ----- Popup: nytt schema eller byt kundnummer/benämning -----
let renaming = false;
function checkName() {
  const n = $('newName').value.trim(), k = findKund(n), taken = !!k && !(renaming && k === S.cur);
  $('newMsg').textContent = taken ? `Det finns redan ett schema för ${k}.` : !renaming && !isEmpty(S.draft.cells) ? 'Ditt påbörjade utkast följer med in i schemat.' : '';
  $('newOk').textContent = renaming ? 'Spara' : taken ? 'Öppna schemat' : 'Skapa';
  $('newOk').disabled = !n || (renaming && taken);
}
function askKund(rename) {
  const nu = new Date(); renaming = rename;
  $('newTitle').textContent = rename ? 'Ändra kundnummer eller benämning' : 'Nytt schema';
  $('newName').value = rename ? S.cur : '';
  $('newWhen').hidden = rename;
  $('newM').value = MONTHS[nu.getMonth()]; $('newY').value = nu.getFullYear();
  checkName(); $('newDlg').showModal(); $('newName').select();
}
$('btnNew').onclick = () => askKund(false);
$('btnRename').onclick = () => askKund(true);
$('newName').oninput = checkName;
$('newCancel').onclick = () => $('newDlg').close();
$('newForm').onsubmit = () => {
  const n = $('newName').value.trim(), k = findKund(n);
  if (renaming) {
    const v = S.sched[S.cur]; delete S.sched[S.cur];
    S.sched[n] = {...v, kund: n}; S.cur = S.kund = n;
    save(); renderAll(); return;
  }
  if (!k) {
    S.sched[n] = {kund: n, m: $('newM').value, y: +$('newY').value || new Date().getFullYear(), ...(isEmpty(S.draft.cells) ? blank() : S.draft)};
    S.draft = blank();
  }
  openSchedule(k || n);
};
$('btnDel').onclick = () => {
  if (!S.cur) { alert('Det finns inget sparat schema att ta bort.'); return; }
  if (!confirm(`Ta bort schemat för ${S.cur}?`)) return;
  delete S.sched[S.cur]; S.cur = null; S.kund = ''; save(); renderAll();
};

// ----- Backup av aktiviteter och syftesbeskrivningar (inga kundnummer ingår) -----
$('btnBackup').onclick = () => {
  const data = {typ: 'aktivitetsplan-listor', version: 3, sparad: new Date().toISOString(), akt: S.akt};
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
  a.download = 'Aktivitetsplan backup ' + new Date().toISOString().slice(0, 10) + '.json';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('btnRestore').onclick = () => $('fileRestore').click();
$('fileRestore').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result), id = x => /^[\w-]{1,40}$/.test(x), str = x => typeof x === 'string';
      const okO = l => Array.isArray(l) && l.every(o => o && id(o.id) && str(o.t));
      const okA = l => Array.isArray(l) && l.length && l.every(x => x && id(x.id) && str(x.n) && /^#[0-9a-f]{6}$/i.test(x.c));
      const okL = l => Array.isArray(l) && l.every(x => x && id(x.id) && str(x.title) && str(x.intro) && okO(x.opts));
      const ver = d.version;
      if (d.typ !== 'aktivitetsplan-listor' || !okA(d.akt) || (ver === 2 && !okL(d.lib)) || (ver === 3 && !d.akt.every(x => str(x.r) && str(x.intro) && okO(x.opts)))) throw new Error('format');
      if (!confirm(`Läs in backup med ${d.akt.length} aktiviteter? Nuvarande aktiviteter och syftesbeskrivningar ersätts, och rutor med aktiviteter som saknas i backupen blir tomma.`)) return;
      S.akt = d.akt.map(x => {
        const base = {id: x.id, n: x.n, c: x.c};
        if (ver === 3) return {...base, r: x.r, intro: x.intro, opts: x.opts.map(o => ({id: o.id, t: o.t})), annat: !!x.annat};
        return withDesc(base, (ver === 2 && d.lib.find(l => l.id === x.d)) || defFor(x.n));
      });
      selA = null; clean(); save(); renderList(); renderRight(); renderAll();
    } catch (err) { alert('Filen verkar inte vara en backup av aktiviteter och syftesbeskrivningar.'); }
  };
  r.readAsText(f);
};

$('month').innerHTML = $('newM').innerHTML = MONTHS.map(m => `<option>${m}</option>`).join('');
// Vid start: fyll i innevarande månad och år. En senare månad (förberett schema) behålls.
const nu = new Date();
if (S.year * 12 + MONTHS.indexOf(S.month) < nu.getFullYear() * 12 + nu.getMonth()) {
  S.month = MONTHS[nu.getMonth()]; S.year = nu.getFullYear();
  if (S.cur) Object.assign(S.sched[S.cur], {m: S.month, y: S.year});
  save();
}
renderAll();
})();
