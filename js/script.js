// ===== ÜLEANDMISEL MUUDA AINULT SEDA: Kris'i Apps Scripti veebirakenduse aadress (/exec) =====
var SW_WEBHOOK = 'https://script.google.com/macros/s/AKfycbzTkE8jZAKPdz4fv7yiFJgTKnUoikwBsBe3t7f6H0kmCmsgzCSRK5ULSqbpSsgd8MM/exec';

// Header: läbipaistev hero peal, muutub kerides tumedaks
(function () {
  var header = document.getElementById('siteHeader');
  if (!header) return;
  function onScroll() {
    header.classList.toggle('is-solid', window.scrollY > 60);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
})();

// Mobiilimenüü: hamburgeri lüliti
(function () {
  var toggle = document.getElementById('navToggle');
  var nav = document.querySelector('.header__nav');
  if (!toggle || !nav) return;
  function close() {
    nav.classList.remove('open');
    toggle.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    toggle.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  nav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') close();
  });
})();

// Tellimisvorm: kohandatud vorm -> Google Form (või testina e-postile)
(function () {
  var form = document.getElementById('orderForm');
  if (!form) return;
  var statusEl = document.getElementById('ofStatus');

  // ---- SEADISTUS -------------------------------------------------------
  // Tellimus läheb Apps Scripti (Google) kaudu: logib "SaareWeis tellimused"
  // tabelisse, vähendab laoseisu ja saadab teavituse. Muud backendi pole.
  var STOCK_WEBHOOK = SW_WEBHOOK;
  // ----------------------------------------------------------------------

  function val(n) { var el = form.elements[n]; return el ? String(el.value).trim() : ''; }
  function num(n) { return parseInt(val(n), 10) || 0; }
  function boxCount() { return num('hakklihakast') + num('perekast') + num('grillkast') + num('hakkliha500') + num('ribeyekombo') + num('tbonekombo') + num('veiseribi') + num('lambaliha'); }
  function kustKuulsidValue() {
    var v = val('kustkuulsid');
    if (v === 'Muu') { return val('kustkuulsidmuu') || 'Muu'; }
    return v;
  }
  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.classList.remove('is-error', 'is-warn', 'is-ok');
    if (kind) statusEl.classList.add('is-' + kind);
  }

  // "Kust sa meist kuulsid?" - näita vabateksti välja ainult valiku "Muu" korral
  (function () {
    var select = form.elements['kustkuulsid'];
    var muuField = document.getElementById('kustkuulsidMuuField');
    if (!select || !muuField) return;
    function toggle() { muuField.hidden = select.value !== 'Muu'; }
    select.addEventListener('change', toggle);
    toggle();
  })();

  // Carry the chosen box into the form: "Telli kast" buttons pre-select that product
  function pickBox(name) {
    var fld = form.elements[name];
    if (!fld) return;
    if ((parseInt(fld.value, 10) || 0) < 1) fld.value = 1;
    var row = fld.closest('.qty');
    if (row) { row.classList.add('qty--picked'); setTimeout(function () { row.classList.remove('qty--picked'); }, 1400); }
  }
  document.querySelectorAll('.box__cta[data-box]').forEach(function (btn) {
    btn.addEventListener('click', function () { pickBox(btn.getAttribute('data-box')); });
  });
  var qbox = new URLSearchParams(location.search).get('box');
  if (qbox) pickBox(qbox);

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (val('website')) { return; } // spämmilõks: bot täitis peidetud välja -> katkesta vaikselt
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (boxCount() === 0) { setStatus('Vali vähemalt üks toode (kogus üle 0).', 'warn'); return; }

    var btn = form.querySelector('.orderform__submit');
    btn.disabled = true;
    setStatus('Saadan…');
    submitOrder(btn);
  });

  function onOk(btn) {
    form.reset();
    if (form.elements['kustkuulsid']) { form.elements['kustkuulsid'].dispatchEvent(new Event('change')); }
    btn.disabled = false;
    setStatus('Aitäh! Tellimus on saadetud. Vötame sinuga peagi ühendust.', 'ok');
  }
  function onFail(btn) {
    btn.disabled = false;
    setStatus('Midagi läks valesti. Proovi uuesti vöi kirjuta saareweis@gmail.com.', 'error');
  }

  // Saada tellimus Apps Scriptile (logib + vähendab ladu + teavitab e-postiga)
  function submitOrder(btn) {
    var order = {
      token: 'sw7Qx2Lp9mVt4Kd',
      nimi: val('nimi'), epost: val('epost'), tel: val('tel'),
      kattesaamine: val('kattesaamine'), aadress: val('aadress'),
      hakklihakast: num('hakklihakast'), perekast: num('perekast'),
      grillkast: num('grillkast'), hakkliha500: num('hakkliha500'),
      ribeyekombo: num('ribeyekombo'), tbonekombo: num('tbonekombo'), veiseribi: num('veiseribi'),
      lambaliha: num('lambaliha'),
      kustkuulsid: kustKuulsidValue(),
      markused: val('markused')
    };
    var settled = false;
    function finish(ok) { if (settled) return; settled = true; ok ? onOk(btn) : onFail(btn); }
    // no-cors: vastust ei saa lugeda, aga päring jõuab kohale; kinnitame lõpetamisel
    fetch(STOCK_WEBHOOK, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(order)
    }).then(function () { finish(true); }).catch(function () { finish(false); });
    // varuvariant, kui vastust ei tule
    setTimeout(function () { finish(true); }, 4500);
  }
})();

// Ladu: loeb "kaste jäänud" numbrid Google Sheetist ja näitab neid kastidel
(function () {
  var stockEls = document.querySelectorAll('.box__stock[data-stock]');
  if (!stockEls.length) return;

  // ---- SEADISTUS -------------------------------------------------------
 var SHEET_ID = '1Gdtgx8fbUw8wpmIDYZWQrzGdqrlUOxWKu170MlKR4xw'; // "SaareWeis ladu", veerg "jaanud"
  // Kuidas silt käitub, kui laos > 0. Kui laos <= 0 -> "Otsas sel ringil".
  //  {low:N} -> näita AINULT siis, kui tegelik <= N (ehk siis, kui laoseis on päriselt madal)
  //  {always:true, unit:'...'} -> näita ALATI tegelikku kogust, nt "Alles 4 tk"
  var STOCK = {
    hakklihakast: { low: 5 },
    perekast:     { low: 5 },
    grillkast:    { low: 3 },
    ribeyekombo:  { always: true, unit: 'tk' },
    tbonekombo:   { always: true, unit: 'tk' },
    lambaliha:    { always: true, unit: 'tk' }
  };
  // ----------------------------------------------------------------------

  var url = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json&gid=0';
  fetch(url)
    .then(function (r) { return r.text(); })
    .then(function (t) {
      var json = JSON.parse(t.substring(t.indexOf('(') + 1, t.lastIndexOf(')')));
      var cols = json.table.cols.map(function (c) { return (c.label || '').toString().toLowerCase(); });
      var ki = cols.indexOf('key'), ri = cols.indexOf('jaanud');
      if (ki < 0 || ri < 0) return;
      var map = {};
      json.table.rows.forEach(function (row) {
        var k = row.c[ki] && row.c[ki].v;
        var v = row.c[ri] && row.c[ri].v;
        if (k != null) map[String(k)] = Number(v);
      });
      applyStock(map);
    })
    .catch(function () { /* sheet pole veel jagatud vöi kättesaamatu: jäta vahele */ });

  function applyStock(map) {
    // Aus mudel: broneering = koht sel ringil, kinnitad maksega. Kui selle ringi
    // kastid on otsas (jaanud<=0), siis seda kasti sel ringil tellida ei saa ->
    // näita "Otsas sel ringil" + suuna "Teata mulle" (järgmise ringi list).
    var isHome = document.body.classList.contains('home');
    stockEls.forEach(function (el) {
      var k = el.getAttribute('data-stock');
      if (!(k in map)) return;
      var n = map[k];
      var cfg = STOCK[k];
      var card = el.closest('.box');
      var cta = card && card.querySelector('.box__cta');
      el.classList.remove('is-low', 'is-out');
      if (n <= 0) {
        el.textContent = (k === 'hakkliha500') ? 'Tulemas' : 'Otsas sel ringil'; el.classList.add('is-out');
        if (card) card.classList.add('box--out');
        if (cta) {
          cta.textContent = 'Teata mulle →';
          cta.setAttribute('href', isHome ? 'tellimine.html#teata' : '#teata');
          cta.removeAttribute('data-box');
          cta.classList.add('box__cta--out');
        }
        var row = document.querySelector('.qty[data-box="' + k + '"]');
        if (row) { var inp = row.querySelector('input'); if (inp) { inp.value = 0; inp.disabled = true; } row.classList.add('qty--out'); }
        // Tõsta otsas olev toode oma rühmas (kaardid vöi tellimisvormi read) järjekorras viimaseks.
        // Kuna leht laeb laoseisu värskelt iga avamise/värskendamise korral algsest HTML-
        // järjekorrast, liigub toode uuesti tavakohale niipea, kui laoseis on jälle üle 0.
        if (card && card.parentNode) { card.parentNode.appendChild(card); }
        else if (row && row.parentNode) { row.parentNode.appendChild(row); }
      } else if (cfg && cfg.always) {
        el.textContent = 'Alles ' + n + ' ' + (cfg.unit || 'tk'); el.classList.add('is-low');
      } else if (cfg && cfg.low != null && n <= cfg.low) {
        el.textContent = 'Viimased ' + n + ' kasti'; el.classList.add('is-low');
      } else {
        el.textContent = '';
      }
    });

    // Avalehe lihakastide eelvaade: näita alati 3 toodet. Kui mönel neist on
    // laoseis otsas, peida see kaart täielikult ja tösta nähtavale järgmine
    // saadaolev toode sellest samast prioriteedijärjekorrast.
    if (isHome) {
      var PREVIEW_ORDER = ['hakklihakast', 'perekast', 'grillkast', 'ribeyekombo', 'tbonekombo'];
      var grid = document.querySelector('#lihakastid .boxes');
      if (grid) {
        var shown = 0;
        PREVIEW_ORDER.forEach(function (key) {
          var stockEl = grid.querySelector('.box__stock[data-stock="' + key + '"]');
          var previewCard = stockEl && stockEl.closest('.box');
          if (!previewCard) return;
          var outOfStock = (key in map) && map[key] <= 0;
          if (!outOfStock && shown < 3) { previewCard.hidden = false; shown++; }
          else { previewCard.hidden = true; }
        });
      }
    }
  }
})();

// "Teata mulle" — järgmise ringi ootelist (0-kastiline broneering samasse tabelisse)
(function () {
  var nf = document.getElementById('notifyForm');
  if (!nf) return;
  var st = document.getElementById('notifyStatus');
  var WEBHOOK = SW_WEBHOOK;

  nf.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (!nf.checkValidity()) { nf.reportValidity(); return; }
    var btn = nf.querySelector('button');
    btn.disabled = true;
    st.textContent = 'Saadan…'; st.className = 'notify__status';
    var payload = {
      token: 'sw7Qx2Lp9mVt4Kd',
      nimi: '', epost: nf.elements['epost'].value.trim(), tel: '',
      kattesaamine: '', aadress: '',
      hakklihakast: 0, perekast: 0, grillkast: 0, hakkliha500: 0,
      ribeyekombo: 0, tbonekombo: 0, veiseribi: 0, lambaliha: 0,
      markused: 'OOTELIST - soovib teadet jargmisest ringist'
    };
    var settled = false;
    function done(ok) {
      if (settled) return; settled = true; btn.disabled = false;
      if (ok) { nf.reset(); st.textContent = 'Aitäh! Anname teada, kui järgmine ring avaneb.'; st.classList.add('is-ok'); }
      else { st.textContent = 'Midagi läks valesti. Proovi uuesti.'; st.classList.add('is-error'); }
    }
    fetch(WEBHOOK, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })
      .then(function () { done(true); }).catch(function () { done(false); });
    setTimeout(function () { done(true); }, 4500);
  });
})();

// Kinkekaardi ostuvorm
(function () {
  var form = document.getElementById('giftForm');
  if (!form) return;
  var statusEl = document.getElementById('gfStatus');

  function val(n) { var el = form.elements[n]; return el ? String(el.value).trim() : ''; }
  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.classList.remove('is-error', 'is-warn', 'is-ok');
    if (kind) statusEl.classList.add('is-' + kind);
  }

  // "Vali ise summa" - näita numbrilist sisendit ainult selle valiku korral
  var muuField = document.getElementById('summaMuuField');
  var summaMuuInput = form.elements['summamuu'];
  function toggleMuu() {
    var isMuu = val('summavalik') === 'muu';
    muuField.hidden = !isMuu;
    if (summaMuuInput) summaMuuInput.required = isMuu;
  }
  form.querySelectorAll('input[name="summavalik"]').forEach(function (r) {
    r.addEventListener('change', toggleMuu);
  });
  toggleMuu();

  function summa() {
    if (val('summavalik') === 'muu') { return parseInt(val('summamuu'), 10) || 0; }
    return parseInt(val('summavalik'), 10) || 0;
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (val('website')) { return; } // spämmilõks
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var n = summa();
    if (n < 50 || n > 250) { setStatus('Summa peab olema vahemikus 50–250 €.', 'warn'); return; }

    var btn = form.querySelector('.orderform__submit');
    btn.disabled = true;
    setStatus('Saadan…');
    submitGift(btn, n);
  });

  function submitGift(btn, n) {
    var payload = {
      token: 'sw7Qx2Lp9mVt4Kd',
      kinkekaart: n,
      nimi: val('nimi'), epost: val('epost'), tel: val('tel'),
      kinkekaarditekst: val('kinkekaarditekst')
    };
    var settled = false;
    function finish(ok) {
      if (settled) return; settled = true;
      btn.disabled = false;
      if (ok) {
        form.reset(); toggleMuu();
        setStatus('Aitäh! Kinkekaardi soov on saadetud. Vötame sinuga peagi ühendust.', 'ok');
      } else {
        setStatus('Midagi läks valesti. Proovi uuesti vöi kirjuta saareweis@gmail.com.', 'error');
      }
    }
    fetch(SW_WEBHOOK, {
      method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function () { finish(true); }).catch(function () { finish(false); });
    setTimeout(function () { finish(true); }, 4500);
  }
})();

// Tellimise tähtaja taimer: päevad, tunnid, minutid. Pärast tähtaega kiri, vorm jääb avatuks.
(function () {
  var el = document.getElementById('countdown');
  if (!el) return;
  var end = new Date(el.getAttribute('data-deadline')).getTime();
  if (isNaN(end)) return;
  el.hidden = false;
  var d = el.querySelector('[data-cd="d"]'), h = el.querySelector('[data-cd="h"]'), m = el.querySelector('[data-cd="m"]');
  function tick() {
    var left = end - Date.now();
    if (left <= 0) {
      el.classList.add('is-closed');
      el.querySelector('.countdown__label').textContent = 'Tellimine 16.12 tarneks on suletud';
      el.querySelector('.countdown__note').textContent = 'Järgmise tarne kuupäeva anname peagi teada.';
      return;
    }
    var mins = Math.floor(left / 60000);
    d.textContent = Math.floor(mins / 1440);
    h.textContent = Math.floor((mins % 1440) / 60);
    m.textContent = mins % 60;
    setTimeout(tick, 15000);
  }
  tick();
})();
