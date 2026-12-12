// ==UserScript==
// @name         Moyennes Auriga IPSA (Aéro 2 - S1)
// @namespace    moyennes-auriga-ipsa
// @version      1.2
// @description  Calcule les moyennes par matière, par UE et la moyenne générale à partir des notes Auriga (maquette AERO 2 2026-2027, semestre 1).
// @match        https://auriga.ipsa.fr/*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Ketan-070707/moyennes-auriga-ipsa/main/moyennes-auriga-ipsa.user.js
// @downloadURL  https://raw.githubusercontent.com/Ketan-070707/moyennes-auriga-ipsa/main/moyennes-auriga-ipsa.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ------------------------------------------------------------------
   * 1. MAQUETTE AERO 2 - S1 (2026-2027)
   *    poids = "Coeff. ECUE (en %)" dans l'UE ; ects = crédits de l'UE
   *    re = expression qui reconnaît la matière dans "Libellé Evaluation"
   * ------------------------------------------------------------------ */
  const UES = [
    { code: 'PSF 21', nom: 'Sciences fondamentales', ects: 7, matieres: [
      { code: 'Ma211', nom: 'Analyse : calcul différentiel', poids: 54, re: /calcul differentiel/ },
      { code: 'Ma212', nom: 'Analyse : intégrales multiples et curvilignes', poids: 46, re: /integrales? multiples|curviligne/ },
    ]},
    { code: 'PSI 21', nom: "Sciences de l'ingénieur 1", ects: 6, matieres: [
      { code: 'Phv211', nom: 'Thermodynamique 1', poids: 28, re: /thermodynamique/ },
      { code: 'Mé213', nom: 'Résistance des matériaux 1', poids: 33, re: /resistance des materiaux|\brdm\b/ },
      { code: 'Mé212', nom: 'Mécanique du solide 1', poids: 30, re: /mecanique du solide/ },
      { code: 'Mé211', nom: 'CAO 1', poids: 9, re: /conception mecanique|\bcao\b/ },
    ]},
    { code: 'PSI 22', nom: "Sciences de l'ingénieur 2", ects: 7, matieres: [
      { code: 'Phs213', nom: 'Électromagnétisme 1', poids: 26, re: /electromagnetisme/ },
      { code: 'Phv212', nom: 'Physique des ondes 1', poids: 32, re: /physique des ondes|ondes mecaniques/ },
      { code: 'El211', nom: 'Électronique 1', poids: 26, re: /electronique/ },
      { code: 'In211', nom: 'Programmation Python 1', poids: 16, re: /pratique de la programmation|python/ },
    ]},
    { code: 'PAS 21', nom: 'Aéronautique et spatial', ects: 7, matieres: [
      { code: 'Aé211', nom: 'Aéronautique 1', poids: 23, re: /aeronautique/ },
      { code: 'Gp211', nom: 'Grand projet programmation', poids: 20, re: /grand projet/ },
      { code: 'PHV213', nom: "Physique de l'Univers", poids: 24, re: /physique de l.?univers/ },
      { code: 'Gp212', nom: 'Projet ROVER', poids: 33, re: /rover/ },
    ]},
    { code: 'PSHL 21', nom: 'Sciences humaines et langues', ects: 3, matieres: [
      { code: 'Sh211', nom: "Éthique de l'ingénieur / Badges TEDS", poids: 30, re: /ethique|teds/ },
      { code: 'Mi211', nom: 'Gestion de projet', poids: 10, re: /gestion de projet/ },
      { code: 'Sh212', nom: 'Enseignement Voltaire', poids: 0, re: /voltaire/ },
      { code: 'La211', nom: 'Business English (TOEIC)', poids: 60, re: /business english|toeic/ },
    ]},
  ];
  // Ordre de test : les libellés les plus spécifiques d'abord
  const ORDRE = ['Gp211', 'Gp212', 'In211', 'Ma211', 'Ma212', 'Phv211', 'Mé213', 'Mé212', 'Mé211',
    'Phs213', 'Phv212', 'El211', 'Aé211', 'PHV213', 'Sh211', 'Mi211', 'Sh212', 'La211'];

  /* ------------------------------------------------------------------
   * 2. POIDS PAR TYPE D'ÉPREUVE (modifiables dans le panneau)
   * ------------------------------------------------------------------ */
  const POIDS_DEFAUT = { 'Partiel': 3, 'Devoir sur table': 2, 'TP': 1, 'Contrôle continu': 1, 'Projet': 1, 'Colle': 1, 'Autre': 1 };
  const TYPES = [
    ['Partiel', /partiel/],
    ['Devoir sur table', /devoir sur table|\bds\b/],
    ['TP', /\btp\b|travaux pratiques/],
    ['Contrôle continu', /controle continu|\bcc\b/],
    ['Projet', /projet/],
    ['Colle', /colle/],
  ];

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const num = (s) => { const m = String(s ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
  const typeDe = (t) => { const n = norm(t); for (const [k, re] of TYPES) if (re.test(n)) return k; return 'Autre'; };

  const MAT = {}; UES.forEach(ue => ue.matieres.forEach(m => { MAT[m.code] = m; m.ue = ue; }));

  // Rattache un libellé à une matière du S1. Rejette les "... 2" / "... II" (semestre 2).
  function matiereDe(libelle) {
    const n = norm(libelle);
    for (const code of ORDRE) {
      const m = MAT[code];
      const hit = n.match(m.re);
      if (!hit) continue;
      const apres = n.slice(hit.index + hit[0].length);
      if (/^\s*(-\s*)?(2|ii)\b/.test(apres)) return null;
      return m;
    }
    return null;
  }

  /* ------------------------------------------------------------------
   * 3. CALCUL
   * ------------------------------------------------------------------ */
  function calculer(notes, poidsTypes) {
    const parMat = {}; const nonRattachees = [];
    for (const n of notes) {
      const m = matiereDe(n.libelle);
      if (!m) { nonRattachees.push(n); continue; }
      (parMat[m.code] = parMat[m.code] || []).push(n);
    }
    const res = { ues: [], nonRattachees, generale: null };
    let sG = 0, pG = 0;
    for (const ue of UES) {
      const r = { ...ue, matieres: [], moyenne: null, complete: true };
      let s = 0, p = 0;
      for (const m of ue.matieres) {
        const ns = parMat[m.code] || [];
        let sm = 0, pm = 0;
        for (const n of ns) { const w = poidsTypes[n.type] ?? 1; sm += n.note * w; pm += w; }
        const moy = pm ? sm / pm : null;
        r.matieres.push({ ...m, notes: ns, moyenne: moy });
        if (moy === null) { if (m.poids > 0) r.complete = false; continue; }
        if (m.poids > 0) { s += moy * m.poids; p += m.poids; }
      }
      r.moyenne = p ? s / p : null;
      if (r.moyenne !== null) { sG += r.moyenne * ue.ects; pG += ue.ects; }
      res.ues.push(r);
    }
    res.generale = pG ? sG / pG : null;
    res.ectsPris = pG;
    return res;
  }

  /* ------------------------------------------------------------------
   * 4. LECTURE DES NOTES
   *    a) dans le tableau affiché (colonnes "Libellé Evaluation", "Type d'examen", "Mes notes")
   *    b) sinon dans la réponse JSON de searchResult (capturée au passage)
   * ------------------------------------------------------------------ */
  const capture = { url: null, json: null, total: null };

  function hook() {
    const w = window;
    const surveiller = (url, txt) => {
      if (!/searchResult/i.test(url)) return;
      try { capture.url = url; capture.json = JSON.parse(txt); capture.total = chercherTotal(capture.json); planifier(); } catch (e) { /* ignore */ }
    };
    const f = w.fetch;
    if (f) w.fetch = function (...a) {
      const url = typeof a[0] === 'string' ? a[0] : (a[0] && a[0].url) || '';
      return f.apply(this, a).then(r => { if (/searchResult/i.test(url)) r.clone().text().then(t => surveiller(url, t)).catch(() => {}); return r; });
    };
    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, url, ...rest) {
      this.addEventListener('load', () => { try { if (this.responseType === '' || this.responseType === 'text') surveiller(String(url), this.responseText); else if (this.responseType === 'json') surveiller(String(url), JSON.stringify(this.response)); } catch (e) {} });
      return open.call(this, m, url, ...rest);
    };
  }
  function chercherTotal(o, d = 0) {
    if (!o || typeof o !== 'object' || d > 4) return null;
    for (const k of ['totalElements', 'total', 'totalCount', 'count']) if (typeof o[k] === 'number') return o[k];
    for (const v of Object.values(o)) { const t = chercherTotal(v, d + 1); if (t !== null) return t; }
    return null;
  }

  function texte(el) { return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim(); }

  function lireTableau() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let hdr = null;
    while (walker.nextNode()) { if (/Libell[ée] [ÉE]valuation/i.test(walker.currentNode.nodeValue)) { hdr = walker.currentNode.parentElement; break; } }
    if (!hdr) return null;
    // remonter jusqu'à la ligne d'en-tête (contient aussi "Mes notes")
    let row = hdr;
    while (row && !(row.children.length >= 5 && /Mes notes/i.test(texte(row)))) row = row.parentElement;
    if (!row) return null;
    const cells = [...row.children];
    const idx = (re) => cells.findIndex(c => re.test(texte(c)));
    const iLib = idx(/Libell/i), iType = idx(/Type d/i), iNote = idx(/Mes notes/i);
    if (iLib < 0 || iNote < 0) return null;
    const n = cells.length;
    const cand = new Set([...document.querySelectorAll('tr, [role="row"], mat-row, ' + row.tagName.toLowerCase())]);
    const notes = [];
    for (const r of cand) {
      if (r === row || r.children.length !== n || r.contains(row)) continue;
      const c = r.children;
      const note = num(texte(c[iNote]));
      const lib = texte(c[iLib]);
      if (!lib || isNaN(note)) continue;
      notes.push({ libelle: (c[iLib].getAttribute('title') || c[iLib].textContent || lib).trim(), type: typeDe(iType >= 0 ? texte(c[iType]) : ''), typeBrut: iType >= 0 ? texte(c[iType]) : '', note });
    }
    return notes;
  }

  // Lecture générique du JSON : lignes = tableaux (ou objets) contenant un libellé reconnu + un type d'épreuve
  function lireJSON(o) {
    if (!o) return null;
    const lignes = [];
    (function parcourir(x, d) {
      if (!x || typeof x !== 'object' || d > 6) return;
      if (Array.isArray(x) && x.length && x.every(e => e && typeof e === 'object')) {
        const ok = x.filter(e => Object.values(e).some(v => typeof v === 'string' && matiereDe(v)));
        if (ok.length) { lignes.push(...x); return; }
      }
      Object.values(x).forEach(v => parcourir(v, d + 1));
    })(o, 0);
    const notes = [];
    for (const l of lignes) {
      const vals = Array.isArray(l) ? l : Object.values(l);
      const iLib = vals.findIndex(v => typeof v === 'string' && matiereDe(v));
      const iType = vals.findIndex(v => typeof v === 'string' && typeDe(v) !== 'Autre' && !matiereDe(v));
      if (iLib < 0) continue;
      const depart = Math.max(iLib, iType) + 1;
      let note = NaN;
      for (let i = depart; i < vals.length; i++) { const v = typeof vals[i] === 'number' ? vals[i] : (/^\s*\d+([.,]\d+)?\s*$/.test(String(vals[i])) ? num(vals[i]) : NaN); if (!isNaN(v) && v >= 0 && v <= 20) { note = v; break; } }
      if (isNaN(note)) continue;
      notes.push({ libelle: vals[iLib], type: typeDe(iType >= 0 ? vals[iType] : ''), typeBrut: iType >= 0 ? vals[iType] : '', note });
    }
    return notes;
  }

  /* ------------------------------------------------------------------
   * 5. PANNEAU
   * ------------------------------------------------------------------ */
  const LS = 'moyennesAurigaPoids';
  function chargerPoids() { try { return { ...POIDS_DEFAUT, ...JSON.parse(localStorage.getItem(LS) || '{}') }; } catch (e) { return { ...POIDS_DEFAUT }; } }
  function sauverPoids(p) { try { localStorage.setItem(LS, JSON.stringify(p)); } catch (e) {} }

  const f2 = (x) => x === null || x === undefined ? '—' : x.toFixed(2).replace('.', ',');
  const couleur = (x) => x === null ? '#8a8fa3' : x >= 10 ? '#1f9d55' : '#d64545';

  let ouvert = false, timer = null, dernier = null;
  function planifier() { clearTimeout(timer); timer = setTimeout(rendre, 400); }

  function css() {
    const s = document.createElement('style');
    s.textContent = `
      #mya-btn{position:fixed;right:20px;bottom:20px;z-index:99999;background:#2f3a8f;color:#fff;border:0;border-radius:24px;padding:10px 16px;font:600 14px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer}
      #mya-btn b{margin-left:6px}
      #mya-p{position:fixed;right:20px;bottom:70px;z-index:99999;width:420px;max-height:75vh;overflow:auto;background:#fff;color:#1d2140;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.3);font:13px system-ui,sans-serif;display:none}
      #mya-p.on{display:block}
      #mya-p header{position:sticky;top:0;background:#2f3a8f;color:#fff;padding:14px 16px;border-radius:14px 14px 0 0}
      #mya-p header .g{font-size:28px;font-weight:700}
      #mya-p header small{opacity:.8}
      #mya-p details{border-bottom:1px solid #eceef5}
      #mya-p summary{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;cursor:pointer;font-weight:600;list-style:none}
      #mya-p summary::-webkit-details-marker{display:none}
      #mya-p .m{padding:6px 16px 6px 28px;display:flex;justify-content:space-between;gap:8px}
      #mya-p .m span:first-child{flex:1}
      #mya-p .n{padding:0 16px 6px 40px;color:#5b6080;font-size:12px}
      #mya-p .tag{font-size:11px;color:#8a8fa3;font-weight:400;margin-left:6px}
      #mya-p .warn{background:#fff6e0;color:#7a5600;padding:8px 16px;font-size:12px}
      #mya-p .sec{padding:10px 16px}
      #mya-p .sec h4{margin:0 0 6px;font-size:12px;text-transform:uppercase;color:#5b6080}
      #mya-p .poids{display:grid;grid-template-columns:1fr 60px;gap:4px 8px;align-items:center}
      #mya-p input{width:56px;padding:3px;border:1px solid #ccd;border-radius:6px}
      #mya-p button.l{background:none;border:1px solid #ccd;border-radius:8px;padding:5px 10px;cursor:pointer;margin:4px 4px 0 0;font-size:12px}
    `;
    document.head.appendChild(s);
  }

  function ui() {
    css();
    const b = document.createElement('button'); b.id = 'mya-btn'; b.innerHTML = '📊 Moyennes<b id="mya-g"></b>';
    const p = document.createElement('div'); p.id = 'mya-p';
    b.onclick = () => { ouvert = !ouvert; p.classList.toggle('on', ouvert); rendre(); };
    document.body.append(b, p);
    new MutationObserver((muts) => { if (muts.some(m => !(m.target.closest && m.target.closest('#mya-p,#mya-btn')))) planifier(); })
      .observe(document.body, { childList: true, subtree: true });
    planifier();
  }

  function rendre() {
    const p = document.getElementById('mya-p'); if (!p) return;
    let notes = lireTableau(), source = 'tableau';
    if (!notes || !notes.length) { notes = lireJSON(capture.json); source = 'données Auriga'; }
    if (!notes || !notes.length) {
      if (!dernier) { document.getElementById('mya-g').textContent = ''; p.innerHTML = '<div class="sec">Ouvre la page de tes notes sur Auriga : le calcul se fera tout seul.</div>'; return; }
      notes = dernier; source = 'dernière lecture';
    } else dernier = notes;

    const poids = chargerPoids();
    const r = calculer(notes, poids);
    document.getElementById('mya-g').textContent = r.generale === null ? '' : f2(r.generale);
    if (!ouvert) return;

    let h = `<header><div class="g" style="color:#fff">${f2(r.generale)}<span style="font-size:14px;opacity:.8"> /20</span></div>
      <small>Moyenne générale S1 · ${notes.length} notes lues (${source}) · UE notées : ${r.ectsPris}/30 ECTS</small></header>`;
    if ((capture.total || 0) > 100 || notes.length >= 100) h += `<div class="warn">Plus de 100 notes : certaines sont peut-être sur une autre page du tableau Auriga.</div>`;
    if (r.ectsPris < 30) h += `<div class="warn">Moyennes provisoires : calculées uniquement sur ce qui est déjà noté.</div>`;

    for (const ue of r.ues) {
      h += `<details><summary><span>UE ${ue.code} <span class="tag">${ue.nom} · ${ue.ects} ECTS${ue.complete ? '' : ' · incomplète'}</span></span><span style="color:${couleur(ue.moyenne)}">${f2(ue.moyenne)}</span></summary>`;
      for (const m of ue.matieres) {
        h += `<div class="m"><span>${m.nom} <span class="tag">${m.poids}%</span></span><span style="color:${couleur(m.moyenne)};font-weight:600">${m.moyenne === null ? '<span class="tag">pas encore noté</span>' : f2(m.moyenne)}</span></div>`;
        if (m.notes.length) h += `<div class="n">${m.notes.map(n => `${f2(n.note)} <span class="tag">${n.type} ×${poids[n.type] ?? 1}</span>`).join(' · ')}</div>`;
      }
      h += `</details>`;
    }
    if (r.nonRattachees.length) {
      h += `<div class="sec"><h4>Notes non rattachées (S2 ou libellé inconnu)</h4>${r.nonRattachees.map(n => `<div class="n" style="padding-left:0">${n.libelle} — ${f2(n.note)}</div>`).join('')}</div>`;
    }
    h += `<div class="sec"><h4>Poids des épreuves dans une matière</h4><div class="poids">${Object.keys(POIDS_DEFAUT).map(k => `<label>${k}</label><input type="number" min="0" step="0.5" data-k="${k}" value="${poids[k]}">`).join('')}</div>
      <button class="l" id="mya-reset">Réinitialiser</button><button class="l" id="mya-dbg">Copier les données (debug)</button></div>`;
    const avant = [...p.querySelectorAll('details')].map(d => d.open);
    p.innerHTML = h;
    // UE dépliées par défaut (on garde ce que l'utilisateur a replié)
    p.querySelectorAll('details').forEach((d, i) => { d.open = avant.length ? avant[i] !== false : true; });
    p.querySelectorAll('input[data-k]').forEach(i => i.onchange = () => { const q = chargerPoids(); q[i.dataset.k] = parseFloat(i.value) || 0; sauverPoids(q); rendre(); });
    p.querySelector('#mya-reset').onclick = () => { sauverPoids({}); rendre(); };
    p.querySelector('#mya-dbg').onclick = () => {
      const d = JSON.stringify({ notesLues: notes, urlCapturee: capture.url, total: capture.total, json: capture.json }, null, 1);
      navigator.clipboard.writeText(d).then(() => alert('Copié ! Colle-le à Claude.'), () => console.log(d));
    };
  }

  // export pour les tests hors navigateur
  if (typeof module !== 'undefined' && module.exports) { module.exports = { calculer, matiereDe, typeDe, POIDS_DEFAUT }; return; }

  hook();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
})();
