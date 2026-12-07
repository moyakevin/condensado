// El estilo, el script de reparto entre hojas y los íconos del condensado v7, tal cual salen de
// condensado/generar.py (el diseño que aprobaste). No los cambies a mano sin cambiar también la prueba.

export const CSS = String.raw`
@page{size:letter;margin:0}
:root{--ink:#111;--ink2:#3a3a3a;--mute:#6b6b6b;--dim:#a8a8a8;--line:#d4d4d4;--fill:#e3e3e3;--fill2:#f1f1f1}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:"Avenir Next Condensed","Arial Narrow",sans-serif;color:var(--ink);font-size:11.5px;line-height:1.25;font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:816px;height:1056px;padding:22px 38px 18px;display:flex;flex-direction:column;gap:8px;overflow:hidden;position:relative}
b{font-weight:700}.ink,.ink b{color:var(--ink)}.dim,.dim b{color:var(--dim)}.mute{color:var(--mute)}
.same,.same b{color:var(--dim)}
.i{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;display:inline-block;vertical-align:-3px}
.pic{width:11px;height:20px;fill:none;stroke:currentColor;stroke-width:1.15;flex:none;display:inline-block;vertical-align:middle}
.cb{display:inline-block;width:12px;height:12px;border:1.5px solid var(--ink);border-radius:2px;flex:none;vertical-align:-2px;background:#fff}
.badge{display:inline-block;font-weight:800;font-size:9px;letter-spacing:.05em;line-height:11px;padding:0 3px;border:1.3px solid var(--ink);border-radius:2px;vertical-align:1px;white-space:nowrap;color:var(--ink)}
.badge.inv{background:var(--ink);color:#fff}
.hb{display:inline-flex;align-items:center;gap:2px;background:var(--ink);color:#fff;font-weight:800;font-size:11px;line-height:14px;padding:0 4px;border-radius:2px;vertical-align:-1px;white-space:nowrap}
.hb .i{width:11px;height:11px;stroke-width:2.2}
.runs .cell .hb.sk{font-size:.84em;line-height:1.25em;padding:0 3px;gap:1px;vertical-align:.5px}
.runs .cell .hb.sk .i{width:1em;height:1em}
/* carrito de foam: etiqueta negra con letra blanca, como los avisos */
.ft{display:inline-block;background:var(--ink);color:#fff;border:1.2px solid var(--ink);font-weight:800;font-size:10.5px;line-height:13px;padding:0 4px;border-radius:2px;white-space:nowrap;letter-spacing:.01em;vertical-align:0}
.ft.same{background:#fff;color:var(--dim);border-color:var(--dim)}
.ft+.ft{margin-left:3px}
.old{color:var(--mute)}
.fm .old{font-size:10px}

.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid var(--ink);padding-bottom:6px;gap:16px}
.top.slim{padding-bottom:5px}
.idl{font-size:10px;font-weight:800;letter-spacing:.16em;color:var(--mute)}
.idl .badge{margin-left:6px;letter-spacing:.08em}
.idr{font-size:30px;font-weight:800;letter-spacing:.02em;line-height:1;margin-top:2px;white-space:nowrap}
.idr.sm{font-size:20px}
.idr .mute{font-weight:600}
.ids{font-size:12px;color:var(--ink2);margin-top:3px}
.diff{text-align:right}
.diff-label{font-size:9.5px;font-weight:700;letter-spacing:.14em;color:var(--mute)}
.diff-row{display:flex;align-items:center;gap:7px;justify-content:flex-end;margin-top:1px}
.diff-n{font-size:30px;font-weight:800;line-height:.9}
.diff-of{font-size:13px;color:var(--mute);margin-left:-5px;align-self:flex-end}
.gauge{display:flex;gap:2px}
.gauge i{width:10px;height:15px;border:1.3px solid var(--ink);border-radius:2px}
.gauge i.on{background:var(--ink)}
.diff-word{font-weight:800;font-size:14px;letter-spacing:.1em}
.diff-why{font-size:10.5px;color:var(--ink2);margin-top:3px}

.box{border:1.4px solid var(--ink);border-radius:6px;padding:6px 10px;min-width:0}
.box.watch{border-width:2.2px}
.bh{display:flex;align-items:center;gap:6px;font-weight:800;font-size:11px;letter-spacing:.1em;margin-bottom:4px;white-space:nowrap}
.wc{display:flex;flex-wrap:wrap;gap:4px 18px}
.w{display:inline-flex;align-items:center;gap:5px;font-size:12px;white-space:nowrap}
.w>.i{width:16px;height:16px}
.w .badge{font-size:10px;line-height:13px}
.w.ok{color:var(--mute)}

.sec-h{display:flex;align-items:center;gap:7px;font-weight:800;font-size:12px;letter-spacing:.1em;margin-top:1px;white-space:nowrap}
.sec-h .i{width:17px;height:17px}
.sec-h .hint{font-weight:500;letter-spacing:0;color:var(--mute);font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sec-h .hint .ft{font-size:9px;line-height:11px}
table.runs{width:100%;border-collapse:collapse;table-layout:fixed}
.runs th{font-size:9.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--ink2);text-align:left;padding:0 4px 3px;border-bottom:2px solid var(--ink);white-space:nowrap;position:relative;vertical-align:bottom}
.runs th.mh{text-align:center;padding-left:0;padding-right:0}
.runs td{padding:1px 4px;height:27px;border-bottom:.8px solid var(--line);vertical-align:middle;white-space:nowrap;overflow:hidden;font-size:11.5px}
.runs td.tk{font-size:13px;font-weight:800;white-space:normal;line-height:1.15;letter-spacing:-.01em}
.runs td.tk.big{font-size:16px}
.sg{white-space:nowrap}
.runs td.dn{font-size:13px;font-weight:800}
.runs .cell{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.runs .cell.xl{font-size:10.5px}
.runs .cell>.pic{margin-right:3px}
.runs .sub{display:block;font-size:9.5px;color:var(--mute);line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.runs .sub.ink{color:var(--ink)}
/* frame codes: debajo de la puerta, en gris y chiquitos */
.runs .sub.fc{font-size:9px;letter-spacing:.05em;padding-left:14px;margin-top:0}
.runs .sub.fc .badge{font-size:7.5px;line-height:9px;padding:0 2px;letter-spacing:.06em;margin-left:2px;vertical-align:0}
/* foam: lo que se usa en el tramo y, abajo, qué traer o cambiar */
.fm .fl,.fm .fa{display:block;white-space:nowrap;overflow:hidden;line-height:1.3}
.fm .fl{font-size:11px}
.fm .fq{display:block;white-space:nowrap;overflow:hidden;font-size:10.5px;line-height:1.3;color:var(--ink2)}
.fm .fq b{color:var(--ink);font-size:1.05em}
.fm .fa{font-size:10.5px;margin-top:1px}
.fm .badge{font-size:.7em;line-height:1.2em;padding:0 2px;margin-left:1px}
.fm .ft{font-size:.955em;line-height:1.18em}
/* MDF de grading: una caja por carga, con su nombre arriba */
.runs td.mb,.runs td.mn{padding:0;text-align:center;position:relative;overflow:visible}
.runs td.mb::before{content:"";position:absolute;left:2px;right:2px;top:-1px;bottom:-1px;border-left:1.6px solid var(--ink);border-right:1.6px solid var(--ink)}
.runs td.mb.b0::before{top:4px;border-top:1.6px solid var(--ink);border-radius:3px 3px 0 0}
.runs td.mb.b1::before{bottom:3px;border-bottom:1.6px solid var(--ink);border-radius:0 0 3px 3px}
.runs td.mb.b0.b1::before{border-radius:3px}
.runs td.mb .gl{position:absolute;top:4px;left:2px;right:2px;height:11px;background:var(--ink);color:#fff;font-size:7px;font-weight:800;letter-spacing:-.1px;line-height:11px;text-align:center;border-radius:3px 3px 0 0;white-space:nowrap;z-index:1}
/* ronda 7: las piezas, una por línea ("10 top"), pegadas a la caja */
.runs td.mb .mq{position:relative;display:block;width:max-content;max-width:calc(100% - 9px);margin:0 auto;text-align:left;font-size:10.5px;line-height:11.5px;padding:1px 0}
.runs td.mb .mp{display:block;white-space:nowrap;overflow:hidden;color:var(--ink2)}
.runs td.mb .mp b{display:inline-block;min-width:11px;text-align:right;color:var(--ink);font-size:11.5px}
.runs td.mb .mp:only-child b{min-width:0}
.runs td.mb.b0 .mq{padding-top:14px}
.runs td.mb.b1 .mq{padding-bottom:5px}
/* línea de cores: casillas por ticket (su pallet) y luego insert, filler o core de flush */
.runs td.cl{white-space:normal}
.clx{display:flex;flex-wrap:wrap;align-items:center;gap:1px 6px}
.clx>span{max-width:100%;overflow:hidden;white-space:nowrap}
.pk{display:inline-flex;align-items:center;gap:2px;font-weight:800;font-size:11.5px}
.pk .cb{width:10px;height:10px}
.ci{font-size:11px;line-height:1.35}
.ci .cb{width:11px;height:11px;margin-right:3px}
/* ronda 7: el core y su filler van juntos en una cajita */
.cg{display:inline-flex;flex-wrap:wrap;align-items:center;gap:0 5px;border:1px solid var(--mute);border-radius:3px;padding:0 4px 0 3px}
.clx>.cg{white-space:normal}
.cg>span{white-space:nowrap;max-width:100%;overflow:hidden}
.runs tr.hi td{background:var(--fill2)}
.runs tr.zone td:first-child{box-shadow:inset 4px 0 0 var(--ink);padding-left:9px}
.runs tr.zh td{height:18px;font-size:9.5px;font-weight:800;letter-spacing:.06em;border-bottom:1.4px solid var(--ink);padding-top:5px;padding-bottom:1px}
.runs tr.zh td.mb,.runs tr.zh td.mn,.runs tr.zh td.zc{border-bottom:.8px solid var(--line)}
.runs tr.zh td .i{width:12px;height:12px;margin-right:4px}

.cont{display:flex;flex-direction:column;gap:5px}
.panel{border:1.4px solid var(--ink);border-radius:6px;padding:8px 10px;display:flex;flex-direction:column;gap:5px;min-width:0}
.ph{display:flex;align-items:center;gap:6px;font-weight:800;font-size:11px;letter-spacing:.1em}
.ph .i{width:17px;height:17px}
.loadnote{display:flex;gap:6px;align-items:center;font-size:10.5px;line-height:1.2;background:var(--fill2);border-radius:4px;padding:4px 6px}
.loadnote .i{width:16px;height:16px;stroke-width:2.2}
.gh{display:flex;flex-direction:column;border-bottom:1.4px solid var(--ink);padding:4px 0 3px;white-space:nowrap;line-height:1.2}
.gh b{font-size:11px;font-weight:800;letter-spacing:.08em}
.gh .mute{font-size:9.5px;font-weight:600;letter-spacing:.02em}
.stackwrap{display:flex;gap:5px}
.loadarrow{position:relative;width:12px;flex:none}
.loadarrow::before{content:"";position:absolute;left:5px;top:4px;bottom:9px;width:2px;background:var(--ink)}
.loadarrow::after{content:"";position:absolute;left:1px;bottom:1px;border-left:5px solid transparent;border-right:5px solid transparent;border-top:9px solid var(--ink)}
.mls{flex:1;display:flex;flex-direction:column;min-width:0}
/* hoja 2 (ronda 7): un grupo por columna; cada renglón, la puerta con sus MDF por panel */
.mgrid{display:grid;gap:8px 14px;align-items:start}
.mg{min-width:0}
.ml{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:.8px solid var(--line)}
.ml>.cb{flex:none}
.dr{flex:none;width:42px;height:77px;overflow:visible}
.dr.tall{height:91px}
.dr .do{fill:none;stroke:var(--ink);stroke-width:.42}
.dr .pn{fill:none;stroke:var(--ink);stroke-width:.3}
.dr .px{fill:none;stroke:var(--ink);stroke-width:.3;stroke-dasharray:.7 .45}
.dr text{font-weight:800;text-anchor:middle;fill:var(--ink)}
.mt{min-width:0;flex:1;display:flex;flex-direction:column;gap:1px}
.mt .lab{font-size:12px;white-space:nowrap}
.mt .lab b{font-size:12.5px}
.mt .ex{font-size:10.5px;font-weight:700;white-space:nowrap}
.mt .tks{font-size:10.5px;color:var(--mute);line-height:1.2}
.list{display:flex;flex-direction:column;gap:3px}
.li{display:block;font-size:11.5px;white-space:nowrap;overflow:hidden}.li>.i{margin-right:4px}
.li .r{float:right;font-weight:800;margin-left:6px}
.li .r.mute{font-weight:600}
.wide .stl3{display:grid;grid-template-columns:repeat(3,1fr);gap:3px 18px}
.wide .stl3 .li .r{float:none;margin-left:10px}

.notes{flex:1 1 0;min-height:64px;overflow:hidden;border:1.4px solid var(--ink);border-radius:6px;padding:7px 10px;display:flex;flex-direction:column;gap:2px}
.notes .lines{flex:1 1 0;min-height:0;overflow:hidden}
.notes .lines i{display:block;height:26px;border-bottom:1px solid var(--line)}
.dense .dr{width:32px;height:58.7px}
.dense .dr.tall{height:69.3px}
.dense .ml{padding:2px 0}
.dense2 .dr{width:26px;height:47.7px}
.dense2 .dr.tall{height:56.3px}
.dense2 .ml{padding:1px 0}
.dense2 .mt .lab b{font-size:11.5px}
.dense .panel{gap:3px;padding:6px 9px}
.dense .runs td{height:24px}

.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;font-size:9.5px;color:var(--mute);border-top:1px solid var(--line);padding-top:5px;gap:10px}
.legend{display:flex;gap:11px;align-items:center;flex-wrap:wrap}
.legend>span{display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.legend b{color:var(--ink)}
.legend .ft{font-size:8.5px;line-height:10px;padding:0 3px}
.legend .badge{font-size:7.5px;line-height:9px;padding:0 2px}
`;

export const FLOW_JS = String.raw`<script>
(function () {
  function fits(p) { return p.scrollHeight <= p.clientHeight + 1; }
  var log = [], shrunk = 0;
  var cells = document.querySelectorAll('.runs .cell, .runs .sub, .runs td.fm .fl, .runs td.fm .fa, .runs td.fm .fq, .runs td.cl .clx > span, .runs td.cl .cg > span, .runs td.mb .mp');
  for (var c = 0; c < cells.length; c++) {
    var el = cells[c], fs = parseFloat(getComputedStyle(el).fontSize), n = 0;
    while (el.scrollWidth > el.clientWidth + 0.5 && fs > 8.5 && n < 12) { fs -= 0.5; el.style.fontSize = fs + 'px'; n++; }
    if (n) shrunk++;
    if (el.scrollWidth > el.clientWidth + 0.5) log.push('CUT ' + el.textContent.replace(/\s+/g, ' ').slice(0, 40));
  }
  log.push('shrunk ' + shrunk);
  var pa = document.getElementById('pA1'), pb = document.getElementById('pA2');
  var ta = pa.querySelector('table.runs tbody'), tb = pb.querySelector('table.runs tbody');
  var moved = 0;
  function closeEnd() {
    var old = document.querySelectorAll('td.mb[data-x]');
    for (var q = 0; q < old.length; q++) { old[q].classList.remove('b1'); old[q].removeAttribute('data-x'); }
    var endA = ta.rows[ta.rows.length - 1].querySelectorAll('td.mb');
    for (var q2 = 0; q2 < endA.length; q2++) {
      if (!endA[q2].classList.contains('b1')) { endA[q2].classList.add('b1'); endA[q2].setAttribute('data-x', '1'); }
    }
  }
  while (!fits(pa) && ta.rows.length > 1) {
    var g = ta.rows[ta.rows.length - 1].getAttribute('data-g'), batch = [];
    while (ta.rows.length && ta.rows[ta.rows.length - 1].getAttribute('data-g') === g) {
      var row = ta.rows[ta.rows.length - 1];
      batch.unshift(row);
      ta.removeChild(row);
    }
    for (var i = batch.length - 1; i >= 0; i--) tb.insertBefore(batch[i], tb.firstChild);
    moved++;
    closeEnd();
  }
  if (moved) {
    pb.querySelector('.cont').style.display = '';
    var first = tb.querySelector('tr[data-carry]');
    if (first) {
      pb.querySelector('.carry').innerHTML = '· ' + first.getAttribute('data-carry');
      var same = first.querySelectorAll('.same');
      for (var j = 0; j < same.length; j++) same[j].classList.remove('same');
    }
    // las cajas del MDF que siguen se vuelven a abrir, con su nombre, en la hoja 2
    var topB = tb.rows[0].querySelectorAll('td.mb');
    for (var q2 = 0; q2 < topB.length; q2++) {
      if (topB[q2].classList.contains('b0')) continue;
      topB[q2].classList.add('b0');
      var gl = document.createElement('span');
      gl.className = 'gl';
      gl.textContent = topB[q2].getAttribute('data-gn');
      topB[q2].insertBefore(gl, topB[q2].firstChild);
    }
  }
  log.push('moved ' + moved);
  var pages = document.querySelectorAll('.page');
  for (var k = 0; k < pages.length; k++) {
    var pg = pages[k], notes = pg.querySelector('.notes');
    if (notes && !fits(pg)) notes.parentNode.removeChild(notes);
    if (!fits(pg)) pg.classList.add('dense');
    if (!fits(pg)) pg.classList.add('dense2');   // las puertas de la guía, más chicas
    if (!fits(pg)) log.push('OVERFLOW ' + (pg.id || k));
  }
  document.body.setAttribute('data-flow', log.join(' '));
})();
</script>`;

export const SPRITE = String.raw`<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>
<symbol id="i-cards" viewBox="0 0 24 24"><rect x="4" y="6" width="12" height="15.5" rx="1"/><path d="M8 6V3.2h10.8a1 1 0 0 1 1 1v13.3a1 1 0 0 1-1 1H16"/><path d="M7 11h6M7 14.5h6M7 18h3.5"/></symbol>
<symbol id="i-mdf" viewBox="0 0 24 24"><path d="M2.5 20h15l4-3.6h-15z"/><path d="M2.5 14.3h15l4-3.6h-15z"/><path d="M2.5 8.6h15l4-3.6h-15z"/></symbol>
<symbol id="i-down" viewBox="0 0 24 24"><path d="M12 3.5v16M6 14l6 6 6-6"/></symbol>
<symbol id="i-stile" viewBox="0 0 24 24"><rect x="9.5" y="2" width="5" height="20" rx=".5"/><path d="M9.5 7.5l2.5 1.6 2.5-1.6M9.5 14.5l2.5 1.6 2.5-1.6"/></symbol>
<symbol id="i-scissors" viewBox="0 0 24 24"><circle cx="6" cy="6" r="2.8"/><circle cx="6" cy="18" r="2.8"/><path d="M8.2 7.8L20 19M8.2 16.2L20 5"/></symbol>
<symbol id="i-warn" viewBox="0 0 24 24"><path d="M12 3.2L2.3 20.3h19.4z"/><path d="M12 9.6v5"/><circle cx="12" cy="17.4" r="1.05" fill="currentColor" stroke="none"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="M4.5 12.5l4.8 4.8L19.5 7"/></symbol>
<symbol id="i-note" viewBox="0 0 24 24"><path d="M6 2.5h8.5L19 7v14.5H6z"/><path d="M14.5 2.5V7H19"/><path d="M9 12h7M9 15.5h7"/></symbol>
<symbol id="p-door" viewBox="0 0 12 22"><rect x=".6" y=".6" width="10.8" height="20.8" rx=".6"/><circle cx="8.9" cy="11.6" r=".8" fill="currentColor" stroke="none"/></symbol>
<symbol id="p-madison" viewBox="0 0 12 22"><rect x=".6" y=".6" width="10.8" height="20.8" rx=".6"/><rect x="2.4" y="1.9" width="7.2" height="17.2" rx=".3"/></symbol>
<symbol id="p-monroe" viewBox="0 0 12 22"><rect x=".6" y=".6" width="10.8" height="20.8" rx=".6"/><rect x="2.4" y="1.9" width="7.2" height="9.3" rx=".3"/><rect x="2.4" y="12.5" width="7.2" height="5.6" rx=".3"/></symbol>
<symbol id="p-birkdale" viewBox="0 0 12 22"><rect x=".6" y=".6" width="10.8" height="20.8" rx=".6"/><rect x="2.4" y="1.9" width="7.2" height="4.9" rx=".3"/><rect x="2.4" y="8" width="7.2" height="4.9" rx=".3"/><rect x="2.4" y="14.1" width="7.2" height="4.9" rx=".3"/></symbol>
<symbol id="p-craftsman" viewBox="0 0 12 22"><rect x=".6" y=".6" width="10.8" height="20.8" rx=".6"/><rect x="2.4" y="1.85" width="7.2" height="4.15" rx=".3"/><rect x="2.4" y="7.2" width="3.2" height="11.9" rx=".3"/><rect x="6.4" y="7.2" width="3.2" height="11.9" rx=".3"/></symbol>
<symbol id="p-conmore" viewBox="0 0 12 22"><rect x=".6" y=".6" width="10.8" height="20.8" rx=".6"/><rect x="2.4" y="1.8" width="7.2" height="2.7" rx=".2"/><rect x="2.4" y="5.5" width="7.2" height="2.7" rx=".2"/><rect x="2.4" y="9.2" width="7.2" height="2.7" rx=".2"/><rect x="2.4" y="12.9" width="7.2" height="2.7" rx=".2"/><rect x="2.4" y="16.6" width="7.2" height="2.7" rx=".2"/></symbol>
</defs></svg>`;
