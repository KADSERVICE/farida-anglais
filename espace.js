/* Espace élèves / professeure – KAD SERVICE */
let isRecovery = location.hash.includes('type=recovery');
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const app = document.getElementById('app');
const state = {};

const SKILLS = ['Compréhension orale','Expression orale','Compréhension écrite','Expression écrite','Grammaire','Vocabulaire','Prononciation','Participation / motivation'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDT = d => new Date(d).toLocaleString('fr-FR', {weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const fmtD = d => new Date(d).toLocaleDateString('fr-FR');
const today = () => new Date().toISOString().slice(0, 10);
const STATUTS = {libre:'Libre', demande:'Demande en attente', confirme:'Confirmé'};
const badge = s => `<span class="badge b-${s}">${STATUTS[s] || s}</span>`;
const sigBox = (cls = '') => `<div class="sig-box ${cls}"><canvas></canvas><button class="clear" type="button">Effacer</button></div>`;
const sigData = box => box.querySelector('canvas').dataset.signed ? box.querySelector('canvas').toDataURL('image/png') : null;
const fmtDur = h => { h = parseFloat(h) || 0; const H = Math.floor(h), M = Math.round((h - H) * 60); return H ? `${H}h${M ? String(M).padStart(2, '0') : ''}` : `${M} min`; };
const DUREES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];
const dureeSelect = (name = 'duree', val = 1) => `<select name="${name}">${DUREES.map(d => `<option value="${d}" ${d == val ? 'selected' : ''}>${fmtDur(d)}</option>`).join('')}</select>`;
const sum = (arr, k) => arr.reduce((s, x) => s + (parseFloat(x[k]) || 0), 0);
const docHead = t => `<div class="print-head"><h2>${t}</h2><div>KAD SERVICE · Formations en anglais · Mulhouse</div></div>`;

function toast(msg, err) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
}
async function q(promise) {
  const { data, error } = await promise;
  if (error) { toast(error.message, true); throw error; }
  return data;
}
function bindSignatures(root) { root.querySelectorAll('.sig-box').forEach(initSignature); }

function tabs(title, defs) {
  app.innerHTML = `<h2>${title}</h2>
    <div class="tabs">${defs.map((d, i) => `<button class="tab" data-i="${i}">${d[0]}</button>`).join('')}</div>
    <div id="panel"></div>`;
  const btns = app.querySelectorAll('.tab');
  const show = i => {
    btns.forEach(b => b.classList.toggle('active', b.dataset.i == i));
    const p = document.getElementById('panel');
    p.innerHTML = '<p class="muted">Chargement…</p>';
    defs[i][1](p).catch(e => console.error(e));
  };
  btns.forEach(b => b.onclick = () => show(b.dataset.i));
  show(0);
}

/* ---------- Documents imprimables ---------- */
function evalHtml(ev, nom) {
  const n = ev.notes || {};
  return `${docHead("Fiche d'évaluation – Cours d'anglais")}
    <p><strong>Élève :</strong> ${esc(nom)} · <strong>Date :</strong> ${fmtD(ev.date)} · <strong>Type :</strong> ${esc(ev.type)} · <strong>Niveau :</strong> ${esc(ev.niveau)}</p>
    <table class="skills"><thead><tr><th>Compétence</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>
    ${SKILLS.map(s => `<tr><td>${s}</td>${[1,2,3,4,5].map(k => `<td>${n[s] == k ? '●' : '○'}</td>`).join('')}</tr>`).join('')}
    </tbody></table>
    <p class="legend">1 = à travailler · 3 = satisfaisant · 5 = excellent</p>
    <p><strong>Points forts :</strong><br>${esc(ev.points_forts).replace(/\n/g,'<br>') || '—'}</p>
    <p><strong>Axes de progrès :</strong><br>${esc(ev.axes).replace(/\n/g,'<br>') || '—'}</p>
    <p><strong>Objectifs :</strong><br>${esc(ev.objectifs).replace(/\n/g,'<br>') || '—'}</p>
    <div class="row">
      <div><label>Signature de la professeure</label>${ev.signature_prof ? `<img class="sig-img" src="${ev.signature_prof}" alt="">` : '<p class="muted">—</p>'}</div>
      <div><label>Signature de l'élève</label>${ev.signature_eleve ? `<img class="sig-img" src="${ev.signature_eleve}" alt=""><br><small class="muted">Signé le ${fmtDT(ev.signee_le)}</small>` : '<p class="muted">Non signée</p>'}</div>
    </div>`;
}
function emargementHtml(eleve, seances) {
  const fait = sum(seances, 'duree');
  return `${docHead('Fiche de suivi de formation – émargement')}
    <p><strong>Élève :</strong> ${esc(eleve.nom)} · <strong>Forfait :</strong> ${eleve.heures_forfait || 0} h · <strong>Réalisé :</strong> ${fait} h</p>
    <table class="suivi"><thead><tr><th>Date</th><th>Durée</th><th>Contenu</th><th>Signature élève</th></tr></thead><tbody>
    ${seances.map(s => `<tr><td>${fmtD(s.date)}</td><td>${fmtDur(s.duree)}</td><td>${esc(s.contenu)}</td>
      <td>${s.signature_eleve ? `<img class="sig-img" src="${s.signature_eleve}" alt="">` : '<span class="muted">non signée</span>'}</td></tr>`).join('')}
    </tbody></table>`;
}
function printHtml(html) {
  let d = document.getElementById('doc');
  if (!d) { d = document.createElement('div'); d.id = 'doc'; d.className = 'tool'; d.style.display = 'none'; app.appendChild(d); }
  d.innerHTML = html;
  printPart('doc');
}

/* =================== ESPACE ÉLÈVE =================== */
/* ---------- Calendrier commun (prof et élève) ---------- */
const fmtLong = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const pad = n => String(n).padStart(2, '0');
function formCreneau(date) {
  const d = new Date(date);
  return `<div class="row" style="margin-top:12px">
    <div><label>Date</label><input type="date" name="date" value="${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}"></div>
    <div><label>Heure de début</label><input type="time" name="heure" step="1800" value="${pad(d.getHours())}:${pad(d.getMinutes())}"></div>
    <div><label>Durée</label>${dureeSelect()}</div>
    <div><label>Format</label><select name="format"><option>Présentiel</option><option>En ligne</option></select></div>
  </div>`;
}
function lireForm(root) {
  const v = n => root.querySelector(`[name="${n}"]`).value;
  if (!v('date') || !v('heure')) { toast('Choisissez une date et une heure', true); return null; }
  const debut = new Date(`${v('date')}T${v('heure')}`);
  return { debut: debut.toISOString(), duree: parseFloat(v('duree')), format: v('format') };
}
async function liberer(c) {
  if (c.origine === 'eleve') { await q(sb.from('creneaux').delete().eq('id', c.id)); toast('Demande refusée'); }
  else { await q(sb.from('creneaux').update({ statut: 'libre', eleve_id: null }).eq('id', c.id)); toast('Créneau libéré'); }
}

async function calendrier(p, cfg) {
  const H0 = 7, H1 = 22, ROW = 44;
  const st = state.cal = state.cal || { vue: 'semaine', date: new Date(), libres: true };
  const lundi = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const memeJour = (a, b) => a.toDateString() === b.toDateString();
  const hm = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  const render = async () => {
    const ref = new Date(st.date), vue = st.vue;
    let debut, fin, titre;
    if (vue === 'semaine') {
      debut = lundi(ref); fin = new Date(debut); fin.setDate(fin.getDate() + 7);
      const der = new Date(fin); der.setDate(der.getDate() - 1);
      titre = `${debut.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${der.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    } else {
      const premier = new Date(ref.getFullYear(), ref.getMonth(), 1);
      debut = lundi(premier); fin = new Date(debut); fin.setDate(fin.getDate() + 42);
      titre = premier.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    }
    let evs = await cfg.charger(debut, fin);
    if (cfg.libresToggle && !st.libres) evs = evs.filter(c => c.cls !== 'libre');
    const nb = s => evs.filter(c => c.cls === s).length;
    const ev = (c, style = '') => `<button class="cal-ev ev-${c.cls}" data-id="${c.id}" style="${style}" title="${hm(new Date(c.debut))} · ${fmtDur(c.duree)} · ${c.label}">
        <b>${hm(new Date(c.debut))}</b> ${c.label}</button>`;
    let grille;
    if (vue === 'semaine') {
      const jours = [...Array(7)].map((_, i) => { const d = new Date(debut); d.setDate(d.getDate() + i); return d; });
      grille = `<div class="cal-scroll"><div class="cal-week" style="--row:${ROW}px">
        <div class="cal-corner"></div>
        ${jours.map((d, i) => `<div class="cal-dayhead ${memeJour(d, new Date()) ? 'today' : ''}">${JOURS[i]} <span>${d.getDate()}</span></div>`).join('')}
        <div class="cal-hours">${[...Array(H1 - H0)].map((_, i) => `<div style="height:${ROW}px">${H0 + i}h</div>`).join('')}</div>
        ${jours.map(d => `<div class="cal-col ${cfg.vide ? 'clickable' : ''}" data-day="${d.toISOString()}" style="height:${(H1 - H0) * ROW}px">${evs.filter(c => memeJour(new Date(c.debut), d)).map(c => {
          const t = new Date(c.debut), top = Math.max(0, (t.getHours() + t.getMinutes() / 60 - H0) * ROW);
          return ev(c, `top:${top}px;height:${Math.max(22, c.duree * ROW - 2)}px`);
        }).join('')}</div>`).join('')}
      </div></div>`;
    } else {
      const cases = [...Array(42)].map((_, i) => { const d = new Date(debut); d.setDate(d.getDate() + i); return d; });
      grille = `<div class="cal-scroll"><div class="cal-month">
        ${JOURS.map(j => `<div class="cal-dayhead">${j}</div>`).join('')}
        ${cases.map(d => `<div class="cal-cell ${cfg.vide ? 'clickable' : ''} ${d.getMonth() !== ref.getMonth() ? 'other' : ''} ${memeJour(d, new Date()) ? 'today' : ''}" data-day="${d.toISOString()}">
          <div class="cal-num">${d.getDate()}</div>${evs.filter(c => memeJour(new Date(c.debut), d)).map(c => ev(c)).join('')}</div>`).join('')}
      </div></div>`;
    }
    p.innerHTML = `<div class="tool">
      <div class="cal-bar">
        <div><button class="btn light small" data-nav="-1">‹</button> <button class="btn light small" data-nav="0">Aujourd'hui</button> <button class="btn light small" data-nav="1">›</button></div>
        <h3 style="margin:0;text-transform:capitalize">${titre}</h3>
        <div><button class="tab ${vue === 'semaine' ? 'active' : ''}" data-vue="semaine">Semaine</button> <button class="tab ${vue === 'mois' ? 'active' : ''}" data-vue="mois">Mois</button></div>
      </div>
      ${cfg.aide ? `<p class="muted small" style="margin:0 0 8px">💡 ${cfg.aide}</p>` : ''}
      <div class="cal-legend">
        ${cfg.legende.map(([k, t]) => `<span><i class="ev-${k}"></i> ${t} (${nb(k)})</span>`).join('')}
        ${cfg.libresToggle ? `<label style="display:inline;font-weight:400"><input type="checkbox" data-libres ${st.libres ? 'checked' : ''} style="width:auto"> afficher les créneaux libres</label>` : ''}
      </div>
      ${cfg.entete || ''}
      ${grille}
      <div id="calDetail"></div>
    </div>`;
    const det = p.querySelector('#calDetail');
    const ouvrir = fn => { det.innerHTML = '<div class="tool cal-detail"></div>'; fn(det.firstChild); det.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
    p.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => {
      const n = +b.dataset.nav, d = new Date(st.date);
      if (n === 0) st.date = new Date();
      else { vue === 'semaine' ? d.setDate(d.getDate() + 7 * n) : d.setMonth(d.getMonth() + n, 1); st.date = d; }
      render();
    });
    p.querySelectorAll('[data-vue]').forEach(b => b.onclick = () => { st.vue = b.dataset.vue; render(); });
    const lib = p.querySelector('[data-libres]'); if (lib) lib.onchange = e => { st.libres = e.target.checked; render(); };
    p.querySelectorAll('.cal-ev').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const c = evs.find(x => String(x.id) === b.dataset.id);
      if (c && cfg.detail) ouvrir(box => cfg.detail(c, box, render));
    });
    if (cfg.vide) p.querySelectorAll('[data-day]').forEach(col => col.onclick = e => {
      if (e.target.closest('.cal-ev')) return;
      const d = new Date(col.dataset.day);
      if (col.classList.contains('cal-col')) {
        const y = e.clientY - col.getBoundingClientRect().top;
        const h = H0 + Math.floor(y / ROW * 2) / 2;
        d.setHours(Math.floor(h), (h % 1) * 60, 0, 0);
      } else d.setHours(17, 0, 0, 0);
      if (d < new Date() && !cfg.passeOk) return toast('Choisissez une date à venir', true);
      ouvrir(box => cfg.vide(d, box, render));
    });
    if (cfg.apres) cfg.apres(p, ouvrir, render);
  };
  await render();
}

const Eleve = {
  async init() {
    const rows = await q(sb.from('eleves').select('*'));
    state.me = rows[0];
    if (!state.me) { app.innerHTML = `<div class="tool"><p>Votre compte n'est pas encore relié à une fiche élève. Contactez Farida.</p></div>`; return; }
    tabs(`Bonjour ${esc(state.me.nom)}`, [
      ['Calendrier', Eleve.calendrier], ['Mes réservations', Eleve.reserver], ['Émargement', Eleve.emargement],
      ['Mes évaluations', Eleve.evaluations], ['Mon suivi', Eleve.suivi]]);
  },

  async calendrier(p) {
    const demandeForm = (date, box, refresh) => {
      box.innerHTML = `<strong>Demander un créneau</strong><p class="muted small" style="margin:4px 0 0">Farida recevra votre demande et la validera.</p>${formCreneau(date)}
        <div class="actions"><button class="btn small" data-send>Envoyer la demande</button></div>`;
      box.querySelector('[data-send]').onclick = async () => {
        const d = lireForm(box); if (!d) return;
        await q(sb.rpc('demander_creneau', { p_debut: d.debut, p_duree: d.duree, p_format: d.format }));
        toast('Demande envoyée à Farida'); refresh();
      };
    };
    await calendrier(p, {
      aide: 'Cliquez sur un créneau vert pour le réserver, ou sur une case vide pour demander l\'horaire qui vous convient.',
      async charger(debut, fin) {
        const [cr, occ] = await Promise.all([
          q(sb.from('creneaux').select('*').gte('debut', debut.toISOString()).lt('debut', fin.toISOString()).order('debut')),
          sb.rpc('creneaux_occupes', { p_debut: debut.toISOString(), p_fin: fin.toISOString() }).then(r => r.data || [])]);
        return [
          ...cr.map(c => ({ ...c, cls: c.statut, label: c.statut === 'libre' ? 'Libre' : (c.statut === 'demande' ? 'Ma demande' : 'Mon cours') })),
          ...occ.map((o, i) => ({ id: 'occ' + i, debut: o.debut, duree: o.duree, cls: 'occupe', label: 'Occupé' }))];
      },
      legende: [['confirme', 'Mes cours'], ['demande', 'Mes demandes'], ['libre', 'Libre'], ['occupe', 'Occupé']],
      entete: `<div style="margin-bottom:12px"><button class="btn small" data-new>+ Demander un créneau</button></div>`,
      detail(c, box, refresh) {
        if (c.cls === 'occupe') { box.innerHTML = 'Ce créneau est déjà pris. Choisissez un autre horaire.'; return; }
        const futur = new Date(c.debut) > new Date();
        box.innerHTML = `<strong>${fmtLong(c.debut)} · ${fmtDur(c.duree)} · ${esc(c.format)}</strong><br>${badge(c.statut)}
          <div class="actions">
            ${c.statut === 'libre' && futur ? `<button class="btn small" data-a="res">Réserver ce créneau</button>` : ''}
            ${c.statut !== 'libre' && futur ? `<button class="btn light small" data-a="ann">${c.statut === 'demande' ? 'Annuler ma demande' : 'Annuler ce cours'}</button>` : ''}
          </div>`;
        box.querySelectorAll('[data-a]').forEach(x => x.onclick = async () => {
          if (x.dataset.a === 'res') { await q(sb.rpc('reserver', { p_id: c.id })); toast('Demande envoyée à Farida'); }
          else { if (!confirm('Confirmer l\'annulation ?')) return; await q(sb.rpc('annuler_reservation', { p_id: c.id })); toast('Annulé'); }
          refresh();
        });
      },
      vide: demandeForm,
      apres(p, ouvrir, refresh) {
        p.querySelector('[data-new]').onclick = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(17, 0, 0, 0); ouvrir(box => demandeForm(d, box, refresh)); };
      }
    });
  },

  async reserver(p) {
    const all = await q(sb.from('creneaux').select('*').gte('debut', new Date().toISOString()).order('debut'));
    const miens = all.filter(c => c.eleve_id === state.me.id);
    const libres = all.filter(c => c.statut === 'libre');
    p.innerHTML = `
      <div class="tool"><h3>Mes réservations</h3>
        ${miens.length ? `<ul class="list">${miens.map(c => `<li><span>${fmtDT(c.debut)} · ${fmtDur(c.duree)} · ${esc(c.format)}</span>
          <span>${badge(c.statut)} <button class="btn light small" data-annuler="${c.id}">Annuler</button></span></li>`).join('')}</ul>`
          : '<p class="muted">Aucune réservation à venir.</p>'}
      </div>
      <div class="tool" style="margin-top:20px"><h3>Créneaux disponibles</h3>
        ${libres.length ? `<ul class="list">${libres.map(c => `<li><span>${fmtDT(c.debut)} · ${fmtDur(c.duree)} · ${esc(c.format)}</span>
          <button class="btn small" data-res="${c.id}">Réserver</button></li>`).join('')}</ul>`
          : '<p class="muted">Aucun créneau disponible pour le moment.</p>'}
      </div>`;
    p.querySelectorAll('[data-res]').forEach(b => b.onclick = async () => {
      await q(sb.rpc('reserver', { p_id: b.dataset.res }));
      toast('Demande envoyée à Farida'); Eleve.reserver(p);
    });
    p.querySelectorAll('[data-annuler]').forEach(b => b.onclick = async () => {
      if (!confirm('Annuler cette réservation ?')) return;
      await q(sb.rpc('annuler_reservation', { p_id: b.dataset.annuler }));
      toast('Réservation annulée'); Eleve.reserver(p);
    });
  },

  async emargement(p) {
    const seances = await q(sb.from('seances').select('*').order('date', { ascending: false }));
    if (!seances.length) { p.innerHTML = '<div class="tool"><p class="muted">Aucune séance enregistrée pour le moment.</p></div>'; return; }
    p.innerHTML = `<div class="tool"><ul class="list">${seances.map(s => `
      <li data-id="${s.id}" style="align-items:flex-start">
        <div><strong>${fmtD(s.date)}</strong> · ${fmtDur(s.duree)}<br><span class="muted">${esc(s.contenu) || ''}</span></div>
        <div style="min-width:260px">${s.signature_eleve
          ? `<img class="sig-img" src="${s.signature_eleve}" alt=""><br><small class="muted">Signé le ${fmtDT(s.signee_le)}</small>`
          : `${sigBox('sig-mini')}<button class="btn small" data-signer style="margin-top:8px">Signer ma présence</button>`}</div>
      </li>`).join('')}</ul></div>`;
    bindSignatures(p);
    p.querySelectorAll('[data-signer]').forEach(b => b.onclick = async () => {
      const li = b.closest('li'), sig = sigData(li.querySelector('.sig-box'));
      if (!sig) return toast('Signez dans le cadre avant de valider', true);
      await q(sb.rpc('signer_seance', { p_id: li.dataset.id, p_signature: sig }));
      toast('Présence signée'); Eleve.emargement(p);
    });
  },

  async evaluations(p) {
    const evs = await q(sb.from('evaluations').select('*').order('date', { ascending: false }));
    if (!evs.length) { p.innerHTML = '<div class="tool"><p class="muted">Aucune évaluation pour le moment.</p></div>'; return; }
    p.innerHTML = `<div class="tool"><ul class="list">${evs.map(e => `<li><span><strong>${fmtD(e.date)}</strong> · ${esc(e.type)} · niveau ${esc(e.niveau)}
      ${e.signature_eleve ? '' : ' <span class="badge b-demande">À signer</span>'}</span>
      <button class="btn light small" data-voir="${e.id}">Voir</button></li>`).join('')}</ul></div><div id="evView"></div>`;
    p.querySelectorAll('[data-voir]').forEach(b => b.onclick = () => {
      const ev = evs.find(e => e.id === b.dataset.voir), v = p.querySelector('#evView');
      v.innerHTML = `<div class="tool" style="margin-top:20px"><div id="evDoc">${evalHtml(ev, state.me.nom)}</div>
        ${ev.signature_eleve ? '' : `<label style="margin-top:16px">Ma signature</label>${sigBox()}<button class="btn" data-sign style="margin-top:10px">Signer l'évaluation</button>`}
        <div class="actions"><button class="btn light" data-pdf>Enregistrer en PDF</button></div></div>`;
      bindSignatures(v);
      v.querySelector('[data-pdf]').onclick = () => printHtml(evalHtml(ev, state.me.nom));
      const s = v.querySelector('[data-sign]');
      if (s) s.onclick = async () => {
        const sig = sigData(v.querySelector('.sig-box'));
        if (!sig) return toast('Signez dans le cadre avant de valider', true);
        await q(sb.rpc('signer_evaluation', { p_id: ev.id, p_signature: sig }));
        toast('Évaluation signée'); Eleve.evaluations(p);
      };
      v.scrollIntoView({ behavior: 'smooth' });
    });
  },

  async suivi(p) {
    const seances = await q(sb.from('seances').select('*').order('date'));
    const fait = sum(seances, 'duree'), forfait = parseFloat(state.me.heures_forfait) || 0;
    const pct = forfait ? Math.min(100, Math.round(fait / forfait * 100)) : 0;
    p.innerHTML = `<div class="grid">
        <div class="card"><h3>Heures réalisées</h3><div class="price">${fait} h</div></div>
        <div class="card"><h3>Forfait</h3><div class="price">${forfait} h</div></div>
        <div class="card"><h3>Reste</h3><div class="price">${Math.max(forfait - fait, 0)} h</div></div>
      </div>
      ${forfait ? `<div class="progress" style="margin:24px 0"><div style="width:${pct}%"></div></div>` : ''}
      <button class="btn light" data-pdf>Télécharger ma fiche de suivi (PDF)</button>`;
    p.querySelector('[data-pdf]').onclick = () => printHtml(emargementHtml(state.me, seances));
  }
};

/* =================== ESPACE PROFESSEURE =================== */
async function elevesList() { return q(sb.from('eleves').select('*').order('nom')); }
function eleveSelect(eleves, sel) {
  return `<select data-eleve><option value="">Choisir un élève…</option>${eleves.map(e =>
    `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.nom)}</option>`).join('')}</select>`;
}

const Prof = {
  init() {
    tabs('Espace professeure', [
      ['Calendrier', Prof.calendrier], ['Créneaux & réservations', Prof.creneaux], ['Élèves', Prof.eleves],
      ['Séances & émargement', Prof.seances], ['Évaluations', Prof.evaluations], ['Contenu du site', Prof.contenu]]);
  },

  async calendrier(p) {
    await calendrier(p, {
      aide: 'Cliquez sur une case vide pour ajouter un créneau libre, ou sur un cours pour le gérer.',
      libresToggle: true,
      async charger(debut, fin) {
        const cr = await q(sb.from('creneaux').select('*, eleves(nom)').gte('debut', debut.toISOString()).lt('debut', fin.toISOString()).order('debut'));
        return cr.map(c => ({ ...c, cls: c.statut, label: c.eleves ? esc(c.eleves.nom) + (c.origine === 'eleve' && c.statut === 'demande' ? ' (demande)' : '') : 'Libre' }));
      },
      legende: [['confirme', 'Confirmé'], ['demande', 'Demande en attente'], ['libre', 'Libre']],
      detail(c, det, refresh) {
        det.innerHTML = `<strong>${fmtLong(c.debut)} · ${fmtDur(c.duree)} · ${esc(c.format)}</strong><br>
          ${c.eleves ? 'Élève : <strong>' + esc(c.eleves.nom) + '</strong>' : 'Créneau libre'} · ${badge(c.statut)}
          ${c.origine === 'eleve' ? ' <span class="muted small">· demandé par l\'élève</span>' : ''}
          <div class="actions">
            ${c.statut === 'demande' ? `<button class="btn small" data-a="ok">Accepter</button><button class="btn light small" data-a="libre">Refuser</button>` : ''}
            ${c.statut === 'confirme' ? `<button class="btn small" data-a="seance">Créer la séance</button><button class="btn light small" data-a="libre">${c.origine === 'eleve' ? 'Annuler le cours' : 'Libérer le créneau'}</button>` : ''}
            ${c.statut === 'libre' ? `<button class="btn light small" data-a="del">Supprimer</button>` : ''}
          </div>`;
        det.querySelectorAll('[data-a]').forEach(x => x.onclick = async () => {
          const a = x.dataset.a;
          if (a === 'ok') { await q(sb.from('creneaux').update({ statut: 'confirme' }).eq('id', c.id)); toast('Cours confirmé'); }
          if (a === 'libre') await liberer(c);
          if (a === 'del') { if (!confirm('Supprimer ce créneau ?')) return; await q(sb.from('creneaux').delete().eq('id', c.id)); toast('Créneau supprimé'); }
          if (a === 'seance') { await q(sb.from('seances').insert({ eleve_id: c.eleve_id, date: c.debut.slice(0, 10), duree: c.duree, contenu: '' })); toast('Séance créée : l\'élève peut signer'); }
          refresh();
        });
      },
      vide(date, det, refresh) {
        det.innerHTML = `<strong>Ajouter un créneau libre</strong>${formCreneau(date)}
          <div class="actions"><button class="btn small" data-add>Ajouter</button></div>`;
        det.querySelector('[data-add]').onclick = async () => {
          const d = lireForm(det); if (!d) return;
          await q(sb.from('creneaux').insert({ debut: d.debut, duree: d.duree, format: d.format }));
          toast('Créneau ajouté'); refresh();
        };
      }
    });
  },

  async contenu(p) {
    const PAGES = [['index.html', 'Accueil'], ['cours.html', 'Formations et tarifs'], ['financement.html', 'Financement'],
      ['accessibilite.html', 'Accessibilité'], ['contact.html', 'Contact'], ['rendez-vous.html', 'Rendez-vous'], ['coord', 'Coordonnées']];
    const rows = await q(sb.from('contenu').select('cle, valeur'));
    const map = Object.fromEntries(rows.map(r => [r.cle, r.valeur]));
    p.innerHTML = `<div class="tool">
      <p class="muted" style="margin-top:0">Choisissez une page, modifiez les textes, puis cliquez sur « Enregistrer ». Le site est mis à jour immédiatement.<br>
      Pour les listes : un point par ligne. Pour retirer un badge ou une note : videz le champ.</p>
      <div class="tabs">${PAGES.map((x, i) => `<button class="tab" data-i="${i}">${x[1]}</button>`).join('')}</div>
      <div id="cmsBody"></div></div>`;
    const body = p.querySelector('#cmsBody'), btns = p.querySelectorAll('.tool .tab');
    const show = async i => {
      btns.forEach(b => b.classList.toggle('active', b.dataset.i == i));
      body.innerHTML = '<p class="muted">Chargement…</p>';
      const [file] = PAGES[i];
      let fields;
      if (file === 'coord') {
        fields = [
          { k: 'contact_email', label: 'E-mail (affiché sur le site, reçoit les demandes)', type: 'text', def: CONFIG.email },
          { k: 'contact_tel', label: 'Téléphone', type: 'text', def: CONFIG.telephone }];
      } else {
        const html = await (await fetch(file, { cache: 'no-store' })).text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        fields = [...doc.querySelectorAll('[data-cms]')].map(el => ({
          k: el.dataset.cms, label: el.dataset.cmsLabel || el.dataset.cms, type: el.dataset.cmsType || 'text', def: CMS.read(el) }));
      }
      const val = f => Object.prototype.hasOwnProperty.call(map, f.k) ? map[f.k] : f.def;
      body.innerHTML = fields.map(f => {
        const v = val(f), multi = f.type === 'list' || f.type === 'paras' || v.length > 90 || v.includes('\n');
        const n = Math.max(3, v.split('\n').reduce((s, l) => s + Math.ceil((l.length + 1) / 95), 0) + 1);
        return `<div style="margin-bottom:16px"><label>${CMS.esc(f.label)}</label>
          ${multi ? `<textarea data-k="${f.k}" rows="${n}">${CMS.esc(v)}</textarea>` : `<input data-k="${f.k}" value="${CMS.esc(v)}">`}</div>`;
      }).join('') + `<div class="actions"><button class="btn" data-save>Enregistrer</button>
        ${file !== 'coord' ? `<a class="btn light" href="${file}" target="_blank">Voir la page</a>` : ''}</div>`;
      body.querySelector('[data-save]').onclick = async () => {
        const changes = fields.map(f => ({ f, v: body.querySelector(`[data-k="${f.k}"]`).value }))
          .filter(({ f, v }) => v !== val(f))
          .map(({ f, v }) => ({ cle: f.k, valeur: v, updated_at: new Date().toISOString() }));
        if (!changes.length) return toast('Aucune modification');
        await q(sb.from('contenu').upsert(changes));
        changes.forEach(c => map[c.cle] = c.valeur);
        toast(changes.length + ' texte(s) enregistré(s) – le site est à jour');
      };
    };
    btns.forEach(b => b.onclick = () => show(+b.dataset.i));
    show(0);
  },

  async creneaux(p) {
    const depuis = new Date(Date.now() - 7 * 864e5).toISOString();
    const cr = await q(sb.from('creneaux').select('*, eleves(nom)').gte('debut', depuis).order('debut'));
    const demandes = cr.filter(c => c.statut === 'demande');
    const ligne = c => `<li><span>${fmtDT(c.debut)} · ${fmtDur(c.duree)} · ${esc(c.format)}${c.eleves ? ' · <strong>' + esc(c.eleves.nom) + '</strong>' : ''}</span>
      <span>${badge(c.statut)}
        ${c.statut === 'demande' ? `<button class="btn small" data-ok="${c.id}">Accepter</button> <button class="btn light small" data-refus="${c.id}">Refuser</button>` : ''}
        ${c.statut === 'confirme' ? `<button class="btn light small" data-seance="${c.id}">Créer la séance</button> <button class="btn light small" data-refus="${c.id}">Libérer</button>` : ''}
        ${c.statut === 'libre' ? `<button class="btn light small" data-del="${c.id}">Supprimer</button>` : ''}
      </span></li>`;
    p.innerHTML = `
      <form id="crForm"><h3>Ajouter des créneaux</h3>
        <div class="row">
          <div><label>Date</label><input type="date" name="date" required value="${today()}"></div>
          <div><label>Heure</label><input type="time" name="heure" required value="17:00"></div>
          <div><label>Durée</label>${dureeSelect()}</div>
          <div><label>Format</label><select name="format"><option>Présentiel</option><option>En ligne</option></select></div>
          <div><label>Répéter (semaines)</label><input type="number" name="rep" min="1" max="20" value="1"></div>
        </div>
        <button class="btn">Ajouter</button>
      </form>
      ${demandes.length ? `<div class="tool" style="margin-top:20px;border-color:#e8c766"><h3>Demandes à traiter (${demandes.length})</h3><ul class="list">${demandes.map(ligne).join('')}</ul></div>` : ''}
      <div class="tool" style="margin-top:20px"><h3>Planning</h3>
        ${cr.length ? `<ul class="list">${cr.map(ligne).join('')}</ul>` : '<p class="muted">Aucun créneau.</p>'}</div>`;
    p.querySelector('#crForm').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const rows = [];
      for (let i = 0; i < (parseInt(f.rep) || 1); i++) {
        const d = new Date(`${f.date}T${f.heure}`); d.setDate(d.getDate() + 7 * i);
        rows.push({ debut: d.toISOString(), duree: parseFloat(f.duree) || 1, format: f.format });
      }
      await q(sb.from('creneaux').insert(rows));
      toast(rows.length + ' créneau(x) ajouté(s)'); Prof.creneaux(p);
    };
    const act = (sel, fn) => p.querySelectorAll(sel).forEach(b => b.onclick = async () => { await fn(cr.find(c => c.id === Object.values(b.dataset)[0])); Prof.creneaux(p); });
    act('[data-ok]', c => q(sb.from('creneaux').update({ statut: 'confirme' }).eq('id', c.id)).then(() => toast('Réservation acceptée')));
    act('[data-refus]', c => liberer(c));
    act('[data-del]', c => confirm('Supprimer ce créneau ?') ? q(sb.from('creneaux').delete().eq('id', c.id)) : null);
    act('[data-seance]', c => q(sb.from('seances').insert({ eleve_id: c.eleve_id, date: c.debut.slice(0, 10), duree: c.duree, contenu: '' }))
      .then(() => toast('Séance créée : l\'élève peut maintenant signer')));
  },

  async eleves(p) {
    const [eleves, seances] = await Promise.all([elevesList(), q(sb.from('seances').select('eleve_id, duree'))]);
    const fait = id => sum(seances.filter(s => s.eleve_id === id), 'duree');
    p.innerHTML = `
      <form id="elForm"><h3>Inviter un élève</h3>
        <div class="row">
          <div><label>Nom et prénom</label><input name="nom" required></div>
          <div><label>E-mail</label><input name="email" type="email" required></div>
          <div><label>Profil</label><select name="profil"><option>Enfant / collégien</option><option>Lycéen / étudiant</option><option>Adulte / professionnel</option></select></div>
          <div><label>Forfait (heures)</label><input name="heures_forfait" type="number" min="0" step="0.5" value="10"></div>
        </div>
        <button class="btn">Ajouter l'élève</button>
        <p class="note">L'élève va ensuite sur la page « Espace élève », onglet « Première connexion », avec cette adresse e-mail.</p>
      </form>
      <div class="tool" style="margin-top:20px"><h3>Mes élèves (${eleves.length})</h3>
        ${eleves.length ? `<table class="suivi"><thead><tr><th>Nom</th><th>E-mail</th><th>Profil</th><th>Heures</th><th></th></tr></thead><tbody>
        ${eleves.map(e => `<tr><td>${esc(e.nom)}</td><td>${esc(e.email)}</td><td>${esc(e.profil)}</td>
          <td>${fait(e.id)} / ${e.heures_forfait || 0} h</td>
          <td><button class="btn light small" data-forfait="${e.id}">Forfait</button> <button class="btn light small" data-del="${e.id}">Supprimer</button></td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">Aucun élève pour le moment.</p>'}</div>`;
    p.querySelector('#elForm').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.email = f.email.trim().toLowerCase(); f.heures_forfait = parseFloat(f.heures_forfait) || 0;
      await q(sb.from('eleves').insert(f));
      toast(f.nom + ' est ajouté(e)'); Prof.eleves(p);
    };
    p.querySelectorAll('[data-forfait]').forEach(b => b.onclick = async () => {
      const el = eleves.find(e => e.id === b.dataset.forfait);
      const v = prompt('Nombre d\'heures du forfait de ' + el.nom, el.heures_forfait);
      if (v === null) return;
      await q(sb.from('eleves').update({ heures_forfait: parseFloat(v) || 0 }).eq('id', el.id)); Prof.eleves(p);
    });
    p.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const el = eleves.find(e => e.id === b.dataset.del);
      if (!confirm(`Supprimer ${el.nom} ? Ses séances et évaluations seront aussi supprimées.`)) return;
      await q(sb.from('eleves').delete().eq('id', el.id)); Prof.eleves(p);
    });
  },

  async seances(p) {
    const eleves = await elevesList();
    p.innerHTML = `<div class="tool"><label>Élève</label>${eleveSelect(eleves, state.sel)}</div><div id="seView"></div>`;
    const sel = p.querySelector('[data-eleve]');
    const load = async () => {
      state.sel = sel.value; const v = p.querySelector('#seView');
      if (!sel.value) { v.innerHTML = ''; return; }
      const el = eleves.find(e => e.id === sel.value);
      const seances = await q(sb.from('seances').select('*').eq('eleve_id', el.id).order('date'));
      v.innerHTML = `
        <form id="seForm" style="margin-top:20px"><h3>Ajouter une séance</h3>
          <div class="row">
            <div><label>Date</label><input type="date" name="date" value="${today()}" required></div>
            <div><label>Durée</label>${dureeSelect()}</div>
          </div>
          <div style="margin-bottom:16px"><label>Contenu de la séance</label><textarea name="contenu"></textarea></div>
          <button class="btn">Enregistrer</button>
        </form>
        <div class="tool" style="margin-top:20px"><h3>Séances de ${esc(el.nom)} · ${sum(seances, 'duree')} / ${el.heures_forfait || 0} h</h3>
          ${seances.length ? `<table class="suivi"><thead><tr><th>Date</th><th>Durée</th><th>Contenu</th><th>Signature</th><th></th></tr></thead><tbody>
          ${seances.map(s => `<tr><td>${fmtD(s.date)}</td><td>${fmtDur(s.duree)}</td><td>${esc(s.contenu)}</td>
            <td>${s.signature_eleve ? `<img class="sig-img" src="${s.signature_eleve}" alt="">` : '<span class="badge b-demande">En attente</span>'}</td>
            <td><button class="x" data-del="${s.id}" title="Supprimer">✕</button></td></tr>`).join('')}</tbody></table>`
            : '<p class="muted">Aucune séance.</p>'}
          <div class="actions"><button class="btn" data-pdf>Fiche d'émargement (PDF)</button></div>
        </div>`;
      v.querySelector('#seForm').onsubmit = async e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        await q(sb.from('seances').insert({ eleve_id: el.id, date: f.date, duree: parseFloat(f.duree) || 1, contenu: f.contenu }));
        toast('Séance enregistrée'); load();
      };
      v.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!confirm('Supprimer cette séance ?')) return;
        await q(sb.from('seances').delete().eq('id', b.dataset.del)); load();
      });
      v.querySelector('[data-pdf]').onclick = () => printHtml(emargementHtml(el, seances));
    };
    sel.onchange = load; load();
  },

  async evaluations(p) {
    const eleves = await elevesList();
    p.innerHTML = `<div class="tool"><label>Élève</label>${eleveSelect(eleves, state.sel)}</div><div id="evView"></div>`;
    const sel = p.querySelector('[data-eleve]');
    const load = async () => {
      state.sel = sel.value; const v = p.querySelector('#evView');
      if (!sel.value) { v.innerHTML = ''; return; }
      const el = eleves.find(e => e.id === sel.value);
      const evs = await q(sb.from('evaluations').select('*').eq('eleve_id', el.id).order('date', { ascending: false }));
      v.innerHTML = `
        <div class="tool" style="margin-top:20px"><h3>Évaluations de ${esc(el.nom)}</h3>
          ${evs.length ? `<ul class="list">${evs.map(e => `<li><span><strong>${fmtD(e.date)}</strong> · ${esc(e.type)} · ${esc(e.niveau)}
            ${e.signature_eleve ? ' <span class="badge b-libre">Signée par l\'élève</span>' : ' <span class="badge b-demande">Non signée</span>'}</span>
            <span><button class="btn light small" data-pdf="${e.id}">PDF</button> <button class="btn light small" data-del="${e.id}">Supprimer</button></span></li>`).join('')}</ul>`
            : '<p class="muted">Aucune évaluation.</p>'}
        </div>
        <form id="evForm" style="margin-top:20px"><h3>Nouvelle évaluation</h3>
          <div class="row">
            <div><label>Date</label><input type="date" name="date" value="${today()}"></div>
            <div><label>Type</label><select name="type"><option>Bilan initial</option><option>Évaluation intermédiaire</option><option>Bilan final</option></select></div>
            <div><label>Niveau (CECRL)</label><select name="niveau"><option>A1</option><option>A2</option><option>B1</option><option>B2</option><option>C1</option><option>C2</option></select></div>
          </div>
          <table class="skills"><thead><tr><th>Compétence</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>
            ${SKILLS.map((s, i) => `<tr><td>${s}</td>${[1,2,3,4,5].map(n => `<td><input type="radio" name="sk${i}" value="${n}"></td>`).join('')}</tr>`).join('')}
          </tbody></table>
          <div class="row"><div><label>Points forts</label><textarea name="points_forts"></textarea></div>
            <div><label>Axes de progrès</label><textarea name="axes"></textarea></div></div>
          <div style="margin-bottom:16px"><label>Objectifs</label><textarea name="objectifs"></textarea></div>
          <label>Ma signature</label>${sigBox()}
          <button class="btn" style="margin-top:14px">Enregistrer (l'élève pourra la voir et la signer)</button>
        </form>`;
      bindSignatures(v);
      v.querySelector('#evForm').onsubmit = async e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target)), notes = {};
        SKILLS.forEach((s, i) => { if (f['sk' + i]) notes[s] = parseInt(f['sk' + i]); });
        await q(sb.from('evaluations').insert({
          eleve_id: el.id, date: f.date, type: f.type, niveau: f.niveau, notes,
          points_forts: f.points_forts, axes: f.axes, objectifs: f.objectifs,
          signature_prof: sigData(e.target.querySelector('.sig-box'))
        }));
        toast('Évaluation enregistrée'); load();
      };
      v.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => printHtml(evalHtml(evs.find(x => x.id === b.dataset.pdf), el.nom)));
      v.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!confirm('Supprimer cette évaluation ?')) return;
        await q(sb.from('evaluations').delete().eq('id', b.dataset.del)); load();
      });
    };
    sel.onchange = load; load();
  }
};

/* =================== Démarrage =================== */
function showReset() {
  app.innerHTML = `<form id="pwForm" class="auth"><h2>Nouveau mot de passe</h2>
    <label>Mot de passe (8 caractères minimum)</label><input type="password" name="pw" minlength="8" required autocomplete="new-password">
    <button class="btn" style="margin-top:16px">Enregistrer</button></form>`;
  document.getElementById('pwForm').onsubmit = async e => {
    e.preventDefault();
    await q(sb.auth.updateUser({ password: e.target.pw.value }));
    toast('Mot de passe modifié'); history.replaceState(null, '', location.pathname); start();
  };
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.href = 'connexion.html'; return; }
  document.getElementById('logout').onclick = async () => { await sb.auth.signOut(); location.href = 'connexion.html'; };
  if (isRecovery) { isRecovery = false; return showReset(); }
  const prof = await q(sb.rpc('est_prof'));
  prof ? Prof.init() : Eleve.init();
}
start();
