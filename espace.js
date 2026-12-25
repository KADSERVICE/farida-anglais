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
const horaires = s => s.heure_debut ? `${s.heure_debut.slice(0, 5)} – ${(s.heure_fin || '').slice(0, 5)}` : (s.periode || '');
/* Heures de début et de fin d'une séance à partir d'un créneau (heure locale) */
const heuresCreneau = c => { const d = new Date(c.debut), f = new Date(d.getTime() + c.duree * 3600e3), h = x => String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0');
  return { heure_debut: h(d), heure_fin: h(f) }; };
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

/* ---------- Notifications e-mail à la professeure ---------- */
let _cleW3 = null;
/* Notifications e-mail des actions des élèves dans leur espace (demandes de créneau, réservations,
   annulations, signatures d'émargement et d'évaluation, questionnaires, réclamations, 1re connexion). */
const NOTIFS_ESPACE = false;  // e-mails depuis l espace : seulement la première connexion (le reste passe par les notifications téléphone)
async function notifierProf(sujet, champs, toujours) {
  if (typeof Push !== 'undefined') {
    const detail = [champs.Creneau, champs.Seance, champs.Evaluation, champs.Questionnaire, champs.Objet].filter(Boolean).join(' · ') || champs.Message || '';
    Push.envoyer('prof', sujet, detail);
  }
  if (!NOTIFS_ESPACE && !toujours) return;
  try {
    if (_cleW3 === null) {
      const r = await sb.from('contenu').select('valeur').eq('cle', 'web3forms_key');
      _cleW3 = (r.data && r.data[0] && r.data[0].valeur) || '';
    }
    if (_cleW3 && typeof notifier === 'function') await notifier(sujet, champs, _cleW3);
  } catch (e) { console.warn('Notification non envoyée', e); }
}

function notifierEleve(eleveId, titre, message) { if (typeof Push !== 'undefined') Push.envoyer(eleveId, titre, message); }

/* ---------- Interface « application » des espaces connectés ---------- */
const ICONS = {
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16 5.6a3 3 0 0 1 0 5.8M18 14.8c1.6.7 2.6 2.300 3 4.700"/>',
  sign: '<path d="M4 19.5h16"/><path d="M6 15.5l9.5-9.5a2 2 0 0 1 2.8 2.8L8.800 18.300 5 19l.7-3.800z"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  list: '<rect x="4.500" y="3.500" width="15" height="17" rx="2"/><path d="M8.500 8.500h7M8.500 12h7M8.500 15.500h4"/>',
  alert: '<path d="M12 3.5 21 19.5H3z"/><path d="M12 10v4M12 17h.01"/>',
  file: '<path d="M6.500 3.500h7l4 4v13h-11z"/><path d="M13.500 3.500v4h4"/>',
  edit: '<path d="M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16z"/><path d="M13.500 6.500l4 4"/>',
  book: '<path d="M5 4.500h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
  install: '<rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M12 7v7.500M9 11.500l3 3 3-3"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 20.500a2 2 0 0 0 4 0"/>',
  more: '<circle cx="6" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="18" cy="12" r="1.300"/>'
};
const ico = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.more}</svg>`;

/* defs : [titre, fonction, icône, libellé court pour la barre du bas] */
function tabs(title, defs) {
  const MAX = 4, plus = defs.length > MAX + 1;
  const bas = plus ? defs.slice(0, MAX) : defs;
  app.innerHTML = `<div class="app-shell">
      <aside class="app-side">
        <div class="app-hello">${title}</div>
        <nav class="app-nav" aria-label="Sections">${defs.map((d, i) => `<button class="app-item" data-i="${i}">${ico(d[2])}<span>${d[0]}</span></button>`).join('')}</nav>
        <button class="app-item app-item-install app-item-notif" data-notif>${ico('bell')}<span>Notifications</span></button>
        <button class="app-item app-item-install" data-install hidden>${ico('install')}<span>Installer l'application</span></button>
      </aside>
      <div class="app-main">
        <p class="app-greet">${title}</p>
        <h2 class="app-title"></h2>
        <div id="panel"></div>
      </div>
    </div>
    <nav class="app-bottom" aria-label="Sections" style="grid-template-columns:repeat(${bas.length + (plus ? 1 : 0)},1fr)">
      ${bas.map((d, i) => `<button class="app-item" data-i="${i}">${ico(d[2])}<span>${d[3] || d[0]}</span></button>`).join('')}
      ${plus ? `<button class="app-item" data-more>${ico('more')}<span>Plus</span></button>` : ''}
    </nav>`;
  const show = i => {
    app.querySelectorAll('.app-item[data-i]').forEach(b => b.classList.toggle('active', +b.dataset.i === i));
    const m = app.querySelector('[data-more]'); if (m) m.classList.toggle('active', i >= MAX);
    app.querySelector('.app-title').textContent = defs[i][0];
    const p = document.getElementById('panel');
    p.innerHTML = '<p class="muted">Chargement…</p>';
    window.scrollTo(0, 0);
    defs[i][1](p).catch(e => console.error(e));
  };
  app.querySelectorAll('.app-item[data-i]').forEach(b => b.onclick = () => show(+b.dataset.i));
  const more = app.querySelector('[data-more]');
  if (more) more.onclick = () => {
    const sheet = document.createElement('div');
    sheet.className = 'app-sheet';
    const installable = !document.documentElement.classList.contains('app-mode');
    sheet.innerHTML = `<div class="app-sheet-card">${defs.slice(MAX).map((d, j) => `<button class="app-item" data-j="${MAX + j}">${ico(d[2])}<span>${d[0]}</span></button>`).join('')}
      <button class="app-item app-item-install app-item-notif" data-notif>${ico('bell')}<span>Notifications</span></button>
      ${installable ? `<button class="app-item" data-install>${ico('install')}<span>Installer l'application</span></button>` : ''}</div>`;
    sheet.onclick = e => { if (e.target.closest('[data-notif]')) { sheet.remove(); return ouvrirNotifs(); } const b = e.target.closest('[data-j]'); if (b) show(+b.dataset.j); sheet.remove(); };
    document.body.appendChild(sheet);
  };
  if (!document.documentElement.classList.contains('app-mode')) app.querySelectorAll('[data-install]').forEach(el => el.hidden = false);
  app.querySelectorAll('.app-side [data-notif]').forEach(b => b.onclick = ouvrirNotifs);
  majBoutonNotif();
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
    <table class="suivi"><thead><tr><th>Date</th><th>Horaires</th><th>Durée</th><th>Contenu</th><th>Signature élève</th><th>Signature formatrice</th></tr></thead><tbody>
    ${seances.map(s => `<tr><td>${fmtD(s.date)}</td><td>${esc(horaires(s))}</td><td>${fmtDur(s.duree)}</td><td>${esc(s.contenu)}</td>
      <td>${s.signature_eleve ? `<img class="sig-img" src="${s.signature_eleve}" alt="">` : '<span class="muted">non signée</span>'}</td>
      <td>${s.signature_prof ? `<img class="sig-img" src="${s.signature_prof}" alt="">` : ''}</td></tr>`).join('')}
    </tbody></table>`;
}
function printHtml(html) {
  let d = document.getElementById('doc');
  if (!d) { d = document.createElement('div'); d.id = 'doc'; d.className = 'tool'; d.style.display = 'none'; app.appendChild(d); }
  d.innerHTML = html;
  printPart('doc');
}

/* =================== ESPACE ÉLÈVE =================== */
/* ---------- Questionnaires (Qualiopi) ---------- */
const QUESTIONNAIRES = {
  positionnement: { titre: 'Test de positionnement et analyse du besoin', questions: [
    { k: 'objectif', t: 'Quel est votre objectif principal ?', type: 'choix', options: ['Professionnel', 'Examen / certification', 'Études', 'Voyage', 'Personnel'] },
    { k: 'objectif_detail', t: 'Décrivez vos objectifs : que souhaitez-vous savoir faire en anglais ?', type: 'texte' },
    { k: 'niveau', t: 'À quel niveau pensez-vous être ?', type: 'choix', options: ['Je ne sais pas', 'A1 – débutant', 'A2 – élémentaire', 'B1 – intermédiaire', 'B2 – intermédiaire avancé', 'C1 – avancé', 'C2 – maîtrise'] },
    { k: 'co', t: 'Votre aisance en compréhension orale', type: 'note' },
    { k: 'eo', t: 'Votre aisance en expression orale', type: 'note' },
    { k: 'ce', t: 'Votre aisance en compréhension écrite', type: 'note' },
    { k: 'ee', t: 'Votre aisance en expression écrite', type: 'note' },
    { k: 'experience', t: 'Avez-vous déjà suivi des cours d\'anglais ? Lesquels, quand ?', type: 'texte', facultatif: true },
    { k: 'dispo', t: 'Vos disponibilités (jours, horaires)', type: 'ligne' },
    { k: 'format', t: 'Format souhaité', type: 'choix', options: ['Présentiel', 'À distance', 'Les deux'] },
    { k: 'besoins', t: 'Avez-vous des besoins particuliers (situation de handicap, aménagements) ?', type: 'texte', facultatif: true }] },
  chaud: { titre: 'Questionnaire de satisfaction – fin de formation', questions: [
    { k: 'note_globale', t: 'Votre satisfaction globale', type: 'note', champ: 'note' },
    { k: 'objectifs_atteints', t: 'Avez-vous atteint vos objectifs ?', type: 'note', champ: 'objectifs' },
    { k: 'pedagogie', t: 'Qualité de la pédagogie', type: 'note' },
    { k: 'supports', t: 'Qualité des supports', type: 'note' },
    { k: 'organisation', t: 'Organisation (horaires, lieu, outils)', type: 'note' },
    { k: 'recommande', t: 'Recommanderiez-vous cette formation ?', type: 'ouinon', champ: 'recommande' },
    { k: 'points_forts', t: 'Ce que vous avez le plus apprécié', type: 'texte', facultatif: true },
    { k: 'ameliorations', t: 'Ce qui pourrait être amélioré', type: 'texte', facultatif: true }] },
  froid: { titre: 'Questionnaire de satisfaction – quelques mois après', questions: [
    { k: 'note_globale', t: 'Avec le recul, votre satisfaction globale', type: 'note', champ: 'note' },
    { k: 'utilisation', t: 'Utilisez-vous l\'anglais appris dans votre quotidien ?', type: 'note' },
    { k: 'objectifs_atteints', t: 'Les acquis de la formation vous sont-ils utiles durablement ?', type: 'note', champ: 'objectifs' },
    { k: 'recommande', t: 'Recommanderiez-vous cette formation ?', type: 'ouinon', champ: 'recommande' },
    { k: 'impact', t: 'Qu\'est-ce que la formation a changé pour vous ?', type: 'texte', facultatif: true },
    { k: 'besoin', t: 'Auriez-vous besoin d\'une formation complémentaire ?', type: 'texte', facultatif: true }] }
};
const NOTE_LEGENDE = '1 = pas du tout · 3 = moyennement · 5 = tout à fait';
function qForm(type) {
  return QUESTIONNAIRES[type].questions.map((qq, i) => {
    let input;
    if (qq.type === 'note') input = `<div class="notes">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="q${i}" value="${n}"> ${n}</label>`).join('')}</div>`;
    else if (qq.type === 'ouinon') input = `<div class="notes"><label><input type="radio" name="q${i}" value="oui"> Oui</label><label><input type="radio" name="q${i}" value="non"> Non</label></div>`;
    else if (qq.type === 'choix') input = `<select name="q${i}"><option value="">Choisir…</option>${qq.options.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
    else if (qq.type === 'ligne') input = `<input name="q${i}">`;
    else input = `<textarea name="q${i}"></textarea>`;
    return `<div class="qq"><label>${i + 1}. ${esc(qq.t)}${qq.facultatif ? ' <span class="muted small">(facultatif)</span>' : ''}</label>${input}</div>`;
  }).join('') + `<p class="muted small">Notes : ${NOTE_LEGENDE}</p>`;
}
function qLire(root, type) {
  const out = { reponses: {}, note: null, objectifs: null, recommande: null };
  for (const [i, qq] of QUESTIONNAIRES[type].questions.entries()) {
    const el = qq.type === 'note' || qq.type === 'ouinon' ? root.querySelector(`[name="q${i}"]:checked`) : root.querySelector(`[name="q${i}"]`);
    const v = el ? el.value.trim() : '';
    if (!v && !qq.facultatif) { toast('Merci de répondre à la question ' + (i + 1), true); return null; }
    out.reponses[qq.k] = qq.type === 'note' && v ? +v : v;
    if (qq.champ === 'note' && v) out.note = +v;
    if (qq.champ === 'objectifs' && v) out.objectifs = +v;
    if (qq.champ === 'recommande' && v) out.recommande = v === 'oui';
  }
  return out;
}
function qVoir(qst, nom) {
  const def = QUESTIONNAIRES[qst.type], r = qst.reponses || {};
  return `${docHead(def.titre)}
    <p><strong>Stagiaire :</strong> ${esc(nom)} · <strong>Rempli le :</strong> ${qst.rempli_le ? fmtDT(qst.rempli_le) : '—'}</p>
    <table class="suivi"><tbody>${def.questions.map(qq => `<tr><td style="width:55%"><strong>${esc(qq.t)}</strong></td>
      <td>${qq.type === 'note' && r[qq.k] ? r[qq.k] + ' / 5' : esc(r[qq.k] ?? '—').replace(/\n/g, '<br>')}</td></tr>`).join('')}</tbody></table>`;
}
function docsListe(docs, prof) {
  if (!docs.length) return '<p class="muted">Aucun document pour le moment.</p>';
  const cats = [...new Set(docs.map(d => d.categorie || 'Autres'))];
  return cats.map(c => `<h4 style="margin:16px 0 6px;color:var(--navy)">${esc(c)}</h4><ul class="list">${docs.filter(d => (d.categorie || 'Autres') === c).map(d => `
    <li><a href="${esc(d.url)}" target="_blank" rel="noopener">📄 ${esc(d.titre)}</a>
      <span>${prof ? `<span class="badge ${d.visibilite === 'public' ? 'b-libre' : 'b-confirme'}">${d.visibilite === 'public' ? 'Public' : 'Élèves seulement'}</span> <button class="btn light small" data-deldoc="${d.id}">Supprimer</button>` : ''}</span></li>`).join('')}</ul>`).join('');
}
const Q_LABEL = { positionnement: 'Positionnement', chaud: 'Satisfaction à chaud', froid: 'Satisfaction à froid' };

function attestationHtml(el, seances, f, nda) {
  const dates = seances.map(s => s.date).sort();
  return `${docHead('Attestation de fin de formation')}
    <div style="font-size:1.05rem;line-height:1.8">
    <p>Je soussignée <strong>Farida Kaddour</strong>, représentant KAD SERVICE${nda ? ' (' + esc(nda) + ')' : ''}, atteste que :</p>
    <p style="font-size:1.2rem"><strong>${esc(el.nom)}</strong></p>
    <p>a suivi la formation <strong>« ${esc(f.intitule)} »</strong>
      ${dates.length ? `du <strong>${fmtD(dates[0])}</strong> au <strong>${fmtD(dates[dates.length - 1])}</strong>` : ''},
      pour une durée totale de <strong>${fmtDur(sum(seances, 'duree'))}</strong> (présence attestée par les feuilles d'émargement).</p>
    <p><strong>Objectifs de la formation :</strong><br>${esc(f.objectifs).replace(/\n/g, '<br>')}</p>
    <p><strong>Résultats de l'évaluation des acquis :</strong> ${esc(f.resultat)}${f.niveau ? ` · <strong>Niveau atteint :</strong> ${esc(f.niveau)}` : ''}</p>
    <p>Fait à Mulhouse, le ${new Date().toLocaleDateString('fr-FR')}.</p>
    <p><strong>Signature de la formatrice :</strong><br>${f.signature ? `<img class="sig-img" style="max-height:90px" src="${f.signature}" alt="">` : ''}</p>
    </div>`;
}

/* ---------- Export Excel (audit Qualiopi / sauvegarde) ---------- */
async function exporterDonnees(btn) {
  btn.disabled = true; const txt = btn.textContent; btn.textContent = 'Préparation…';
  try {
    const [el, se, ev, qs, rc, cr] = await Promise.all([
      q(sb.from('eleves').select('*').order('nom')), q(sb.from('seances').select('*').order('date')),
      q(sb.from('evaluations').select('*').order('date')), q(sb.from('questionnaires').select('*').order('envoye_le')),
      q(sb.from('reclamations').select('*').order('created_at')), q(sb.from('creneaux').select('*').order('debut'))]);
    const nom = id => (el.find(e => e.id === id) || {}).nom || '';
    const d = v => v ? new Date(v).toLocaleDateString('fr-FR') : '';
    const dt = v => v ? new Date(v).toLocaleString('fr-FR') : '';
    const STATUT = { en_cours: 'En cours', termine: 'Terminée', abandon: 'Abandon' };
    const feuilles = {
      'Élèves': el.map(e => ({ Nom: e.nom, 'E-mail': e.email, Profil: e.profil, 'Forfait (h)': e.heures_forfait,
        'Heures réalisées': sum(se.filter(s => s.eleve_id === e.id), 'duree'), Formation: STATUT[e.statut_formation] || 'En cours', 'Ajouté le': d(e.created_at) })),
      'Séances et émargement': se.map(s => ({ Élève: nom(s.eleve_id), Date: d(s.date), 'Heure de début': (s.heure_debut || '').slice(0, 5), 'Heure de fin': (s.heure_fin || '').slice(0, 5), 'Durée (h)': s.duree, Contenu: s.contenu || '',
        'Signée par l\'élève': s.signature_eleve ? 'Oui' : 'Non', 'Signée le': dt(s.signee_le), 'Signée par la formatrice': s.signature_prof ? 'Oui' : 'Non' })),
      'Évaluations': ev.map(x => Object.assign({ Élève: nom(x.eleve_id), Date: d(x.date), Type: x.type, Niveau: x.niveau },
        Object.fromEntries(SKILLS.map(s => [s, (x.notes || {})[s] || ''])),
        { 'Points forts': x.points_forts || '', 'Axes de progrès': x.axes || '', Objectifs: x.objectifs || '', 'Signée par l\'élève': x.signature_eleve ? 'Oui' : 'Non' })),
      'Questionnaires': qs.map(x => ({ Élève: nom(x.eleve_id), Questionnaire: Q_LABEL[x.type], 'Envoyé le': d(x.envoye_le), 'Rempli le': d(x.rempli_le),
        'Satisfaction (/5)': x.note_globale ?? '', 'Objectifs atteints (/5)': x.objectifs_atteints ?? '', Recommande: x.recommande === null || x.recommande === undefined ? '' : (x.recommande ? 'Oui' : 'Non'),
        Réponses: x.reponses ? QUESTIONNAIRES[x.type].questions.map(qq => qq.t + ' : ' + (x.reponses[qq.k] ?? '')).join(' | ') : '' })),
      'Réclamations': rc.map(r => ({ 'Reçue le': dt(r.created_at), Nom: r.nom || '', 'E-mail': r.email || '', Objet: r.objet || '', Message: r.message,
        Statut: { recue: 'Reçue', en_cours: 'En cours', traitee: 'Traitée' }[r.statut], 'Réponse et actions': r.traitement || '', 'Traitée le': d(r.traite_le) })),
      'Créneaux': cr.map(c => ({ Début: dt(c.debut), 'Durée (h)': c.duree, Format: c.format, Statut: STATUTS[c.statut] || c.statut, Élève: nom(c.eleve_id),
        'Demandé par': c.origine === 'eleve' ? 'Élève' : 'Professeure' }))
    };
    const nomFichier = 'KAD-SERVICE-export-' + new Date().toISOString().slice(0, 10);
    try {
      const XLSX = await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/xlsx.mjs');
      const wb = XLSX.utils.book_new();
      for (const [n, rows] of Object.entries(feuilles)) {
        const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Information: 'Aucune donnée' }]);
        ws['!cols'] = Object.keys(rows[0] || { Information: '' }).map(k => ({ wch: Math.min(60, Math.max(12, k.length + 2)) }));
        XLSX.utils.book_append_sheet(wb, ws, n.slice(0, 31));
      }
      XLSX.writeFile(wb, nomFichier + '.xlsx');
    } catch (err) {
      /* Secours : un fichier CSV par feuille si la bibliothèque Excel ne se charge pas */
      for (const [n, rows] of Object.entries(feuilles)) {
        if (!rows.length) continue;
        const cols = Object.keys(rows[0]), cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
        const csv = '\ufeff' + [cols.map(cell).join(';'), ...rows.map(r => cols.map(c => cell(r[c])).join(';'))].join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = nomFichier + '-' + n + '.csv'; a.click();
      }
    }
    toast('Export téléchargé');
  } finally { btn.disabled = false; btn.textContent = txt; }
}

/* ---------- Réglage des notifications sur cet appareil ---------- */
async function majBoutonNotif() {
  if (typeof Push === 'undefined') return;
  const e = await Push.etat();
  document.querySelectorAll('[data-notif] span').forEach(s => s.textContent = e === 'actif' ? 'Notifications activées' : 'Activer les notifications');
  document.querySelectorAll('[data-notif]').forEach(b => b.classList.toggle('notif-on', e === 'actif'));
}
async function ouvrirNotifs() {
  const e = typeof Push === 'undefined' ? 'non' : await Push.etat();
  const box = document.createElement('div');
  box.className = 'install-help';
  const txt = {
    actif: `<p>✅ Les notifications sont <b>activées sur cet appareil</b>. Vous serez prévenu(e) des nouveautés, même application fermée.</p><div class="actions"><button class="btn small" data-ok>Fermer</button><button class="btn light small" data-off>Désactiver sur cet appareil</button></div>`,
    inactif: `<p>Recevez une notification sur cet appareil pour chaque nouveauté (demandes, confirmations, signatures…).</p><div class="actions"><button class="btn small" data-on>Activer les notifications</button><button class="btn light small" data-ok>Plus tard</button></div>`,
    refuse: `<p>Les notifications sont <b>bloquées</b> pour ce site. Autorisez-les dans les réglages du navigateur (icône 🔒 à gauche de l'adresse, puis Notifications), puis réessayez.</p><div class="actions"><button class="btn small" data-ok>Compris</button></div>`,
    ios: `<p>Sur iPhone, les notifications fonctionnent uniquement depuis l'<b>application installée</b> (iOS 16.4 ou plus récent).</p><ol><li>Dans Safari, appuyez sur <b>Partager</b> ⬆️ puis <b>« Sur l'écran d'accueil »</b>.</li><li>Ouvrez l'application KAD SERVICE depuis l'écran d'accueil.</li><li>Revenez ici et activez les notifications.</li></ol><div class="actions"><button class="btn small" data-ok>Compris</button></div>`,
    non: `<p>Ce navigateur ne permet pas les notifications. Utilisez <b>Chrome</b> ou <b>Edge</b>, ou l'application installée sur iPhone.</p><div class="actions"><button class="btn small" data-ok>Compris</button></div>`
  }[e];
  box.innerHTML = `<div class="install-help-card" role="dialog" aria-label="Notifications"><strong>🔔 Notifications</strong>${txt}</div>`;
  box.addEventListener('click', async ev => {
    if (ev.target === box || ev.target.closest('[data-ok]')) return box.remove();
    if (ev.target.closest('[data-on]')) {
      try { await Push.activer(); toast('Notifications activées sur cet appareil'); } catch (err) { toast(err.message || 'Activation impossible', true); }
      box.remove(); majBoutonNotif();
    }
    if (ev.target.closest('[data-off]')) { await Push.desactiver(); toast('Notifications désactivées'); box.remove(); majBoutonNotif(); }
  });
  document.body.appendChild(box);
}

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
  if (c.eleve_id) notifierEleve(c.eleve_id, c.statut === 'demande' ? 'Demande de créneau refusée' : 'Cours annulé', fmtLong(c.debut) + ' · ' + fmtDur(c.duree) + '. Choisissez un autre créneau dans votre calendrier.');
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
    sb.rpc('marquer_connexion').then(r => {
      if (r.data === true) notifierProf('Nouvel élève connecté : ' + state.me.nom,
        { Message: `${state.me.nom} (${state.me.email}) vient de se connecter pour la première fois à son espace élève.` }, true);
    });
    tabs(`Bonjour ${esc(state.me.nom)}`, [
      ['Calendrier', Eleve.calendrier, 'cal'], ['Mes réservations', Eleve.reserver, 'clock', 'Réservations'],
      ['Émargement', Eleve.emargement, 'sign'], ['Mon suivi', Eleve.suivi, 'chart', 'Suivi'],
      ['Mes évaluations', Eleve.evaluations, 'book'], ['Questionnaires', Eleve.questionnaires, 'list'],
      ['Documents', Eleve.documents, 'file'], ['Réclamation', Eleve.reclamation, 'alert']]);
  },

  async calendrier(p) {
    const demandeForm = (date, box, refresh) => {
      box.innerHTML = `<strong>Demander un créneau</strong><p class="muted small" style="margin:4px 0 0">Farida recevra votre demande et la validera.</p>${formCreneau(date)}
        <div class="actions"><button class="btn small" data-send>Envoyer la demande</button></div>`;
      box.querySelector('[data-send]').onclick = async () => {
        const d = lireForm(box); if (!d) return;
        await q(sb.rpc('demander_creneau', { p_debut: d.debut, p_duree: d.duree, p_format: d.format }));
        notifierProf('Nouvelle demande de créneau : ' + state.me.nom,
          { Eleve: state.me.nom, Creneau: fmtLong(d.debut), Duree: fmtDur(d.duree), Format: d.format, Message: 'À valider dans votre calendrier.' });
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
          if (x.dataset.a === 'res') {
            await q(sb.rpc('reserver', { p_id: c.id })); toast('Demande envoyée à Farida');
            notifierProf('Nouvelle réservation : ' + state.me.nom, { Eleve: state.me.nom, Creneau: fmtLong(c.debut), Duree: fmtDur(c.duree), Message: 'À valider dans votre calendrier.' });
          }
          else { if (!confirm('Confirmer l\'annulation ?')) return; await q(sb.rpc('annuler_reservation', { p_id: c.id })); toast('Annulé');
            notifierProf('Annulation : ' + state.me.nom, { Eleve: state.me.nom, Creneau: fmtLong(c.debut), Message: c.statut === 'demande' ? 'Demande de créneau annulée par l\'élève.' : 'Cours annulé par l\'élève.' }); }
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
      const cc = libres.find(x => x.id === b.dataset.res);
      if (cc) notifierProf('Nouvelle réservation : ' + state.me.nom, { Eleve: state.me.nom, Creneau: fmtLong(cc.debut), Duree: fmtDur(cc.duree), Message: 'À valider dans votre calendrier.' });
      toast('Demande envoyée à Farida'); Eleve.reserver(p);
    });
    p.querySelectorAll('[data-annuler]').forEach(b => b.onclick = async () => {
      if (!confirm('Annuler cette réservation ?')) return;
      await q(sb.rpc('annuler_reservation', { p_id: b.dataset.annuler }));
      const ca = miens.find(x => x.id === b.dataset.annuler);
      if (ca) notifierProf('Annulation : ' + state.me.nom, { Eleve: state.me.nom, Creneau: fmtLong(ca.debut), Message: 'Réservation annulée par l\'élève.' });
      toast('Réservation annulée'); Eleve.reserver(p);
    });
  },

  async emargement(p) {
    const seances = await q(sb.from('seances').select('*').order('date', { ascending: false }));
    if (!seances.length) { p.innerHTML = '<div class="tool"><p class="muted">Aucune séance enregistrée pour le moment.</p></div>'; return; }
    p.innerHTML = `<div class="tool"><ul class="list">${seances.map(s => `
      <li data-id="${s.id}" style="align-items:flex-start">
        <div><strong>${fmtD(s.date)}</strong>${s.heure_debut ? ' · ' + esc(horaires(s)) : ''} · ${fmtDur(s.duree)}<br><span class="muted">${esc(s.contenu) || ''}</span></div>
        <div style="min-width:260px">${s.signature_eleve
          ? `<img class="sig-img" src="${s.signature_eleve}" alt=""><br><small class="muted">Signé le ${fmtDT(s.signee_le)}</small>`
          : `${sigBox('sig-mini')}<button class="btn small" data-signer style="margin-top:8px">Signer ma présence</button>`}</div>
      </li>`).join('')}</ul></div>`;
    bindSignatures(p);
    p.querySelectorAll('[data-signer]').forEach(b => b.onclick = async () => {
      const li = b.closest('li'), sig = sigData(li.querySelector('.sig-box'));
      if (!sig) return toast('Signez dans le cadre avant de valider', true);
      await q(sb.rpc('signer_seance', { p_id: li.dataset.id, p_signature: sig }));
      const ss = seances.find(x => x.id === li.dataset.id);
      notifierProf('Émargement signé : ' + state.me.nom, { Eleve: state.me.nom, Seance: ss ? fmtD(ss.date) + (ss.heure_debut ? ' · ' + horaires(ss) : '') + ' · ' + fmtDur(ss.duree) : '', Message: 'L\'élève a signé sa présence.' });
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
        notifierProf('Évaluation signée : ' + state.me.nom, { Eleve: state.me.nom, Evaluation: fmtD(ev.date) + ' · ' + (ev.type || '') + ' · niveau ' + (ev.niveau || ''), Message: 'L\'élève a signé son évaluation.' });
        toast('Évaluation signée'); Eleve.evaluations(p);
      };
      v.scrollIntoView({ behavior: 'smooth' });
    });
  },

  async questionnaires(p) {
    const qs = await q(sb.from('questionnaires').select('*').order('envoye_le', { ascending: false }));
    const afaire = qs.filter(x => !x.rempli_le), faits = qs.filter(x => x.rempli_le);
    p.innerHTML = `<div class="tool"><h3>À remplir (${afaire.length})</h3>
        ${afaire.length ? `<ul class="list">${afaire.map(x => `<li><span><strong>${QUESTIONNAIRES[x.type].titre}</strong><br><span class="muted small">Envoyé le ${fmtD(x.envoye_le)}</span></span>
          <button class="btn small" data-rep="${x.id}">Répondre</button></li>`).join('')}</ul>` : '<p class="muted">Aucun questionnaire à remplir. Merci !</p>'}
      </div>
      ${faits.length ? `<div class="tool" style="margin-top:20px"><h3>Déjà remplis</h3><ul class="list">${faits.map(x => `<li><span>${QUESTIONNAIRES[x.type].titre}</span><span class="muted small">le ${fmtD(x.rempli_le)}</span></li>`).join('')}</ul></div>` : ''}
      <div id="qView"></div>`;
    p.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => {
      const x = qs.find(y => y.id === b.dataset.rep), v = p.querySelector('#qView');
      v.innerHTML = `<div class="tool" style="margin-top:20px"><h3>${QUESTIONNAIRES[x.type].titre}</h3>${qForm(x.type)}
        <button class="btn" data-send>Envoyer mes réponses</button></div>`;
      v.querySelector('[data-send]').onclick = async () => {
        const r = qLire(v, x.type); if (!r) return;
        await q(sb.rpc('repondre_questionnaire', { p_id: x.id, p_reponses: r.reponses, p_note: r.note, p_objectifs: r.objectifs, p_recommande: r.recommande }));
        notifierProf('Questionnaire rempli : ' + state.me.nom, { Eleve: state.me.nom, Questionnaire: QUESTIONNAIRES[x.type].titre, Note: r.note ? r.note + ' / 5' : '', Message: 'Réponses disponibles dans l\'onglet Questionnaires.' });
        toast('Merci pour vos réponses !'); Eleve.questionnaires(p);
      };
      v.scrollIntoView({ behavior: 'smooth' });
    });
  },

  async documents(p) {
    const docs = await q(sb.from('documents').select('*').order('categorie').order('titre'));
    p.innerHTML = `<div class="tool"><h3>Documents</h3>${docsListe(docs)}</div>`;
  },

  async reclamation(p) {
    p.innerHTML = `<div class="tool"><h3>Faire une réclamation</h3>
      <p class="muted">Un problème, une insatisfaction ? Décrivez-le ici : votre réclamation sera étudiée et vous recevrez une réponse.</p>
      <div style="margin-bottom:14px"><label>Objet</label><input name="objet" placeholder="Ex. : horaires, contenu, organisation…"></div>
      <div style="margin-bottom:14px"><label>Votre message</label><textarea name="message" rows="5"></textarea></div>
      <button class="btn" data-send>Envoyer</button></div>`;
    p.querySelector('[data-send]').onclick = async () => {
      const objet = p.querySelector('[name=objet]').value, message = p.querySelector('[name=message]').value;
      await q(sb.rpc('deposer_reclamation', { p_nom: state.me.nom, p_email: state.me.email, p_objet: objet, p_message: message }));
      notifierProf('Nouvelle réclamation : ' + (objet || 'sans objet'), { Nom: state.me.nom, Email: state.me.email, Objet: objet, Message: message, replyto: state.me.email });
      toast('Réclamation envoyée'); p.querySelector('[name=objet]').value = ''; p.querySelector('[name=message]').value = '';
    };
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
      ['Calendrier', Prof.calendrier, 'cal'], ['Créneaux & réservations', Prof.creneaux, 'clock', 'Créneaux'],
      ['Élèves', Prof.eleves, 'users'], ['Séances & émargement', Prof.seances, 'sign', 'Séances'],
      ['Évaluations', Prof.evaluations, 'book'], ['Questionnaires', Prof.questionnaires, 'list'],
      ['Réclamations', Prof.reclamations, 'alert'], ['Documents', Prof.documents, 'file'], ['Contenu du site', Prof.contenu, 'edit']]);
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
          if (a === 'ok') { await q(sb.from('creneaux').update({ statut: 'confirme' }).eq('id', c.id)); toast('Cours confirmé');
            notifierEleve(c.eleve_id, 'Cours confirmé ✅', fmtLong(c.debut) + ' · ' + fmtDur(c.duree) + ' · ' + (c.format || '')); }
          if (a === 'libre') await liberer(c);
          if (a === 'del') { if (!confirm('Supprimer ce créneau ?')) return; await q(sb.from('creneaux').delete().eq('id', c.id)); toast('Créneau supprimé'); }
          if (a === 'seance') { await q(sb.from('seances').insert({ eleve_id: c.eleve_id, date: c.debut.slice(0, 10), ...heuresCreneau(c), duree: c.duree, contenu: '' })); toast('Séance créée : l\'élève peut signer');
            notifierEleve(c.eleve_id, 'Émargement à signer', 'Séance du ' + fmtLong(c.debut) + ' : signez votre présence dans votre espace.'); }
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

  async questionnaires(p) {
    const [eleves, qs] = await Promise.all([elevesList(), q(sb.from('questionnaires').select('*').order('envoye_le', { ascending: false }))]);
    const nom = id => (eleves.find(e => e.id === id) || {}).nom || '—';
    const chauds = qs.filter(x => x.type === 'chaud' && x.rempli_le && x.note_globale);
    const moy = chauds.length ? (chauds.reduce((s, x) => s + x.note_globale, 0) / chauds.length).toFixed(1) : '—';
    p.innerHTML = `
      <div class="grid">
        <div class="card"><h3>Satisfaction moyenne</h3><div class="price">${moy}${chauds.length ? ' / 5' : ''}</div><p class="muted small">${chauds.length} réponse(s) à chaud · <a href="resultats.html" target="_blank">voir la page Résultats</a></p></div>
        <div class="card"><h3>En attente de réponse</h3><div class="price">${qs.filter(x => !x.rempli_le).length}</div></div>
      </div>
      <div class="tool" style="margin-top:20px"><h3>Envoyer un questionnaire</h3>
        <div class="row"><div><label>Élève</label>${eleveSelect(eleves, state.sel)}</div>
          <div><label>Questionnaire</label><select name="qtype">${Object.entries(Q_LABEL).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div></div>
        <button class="btn" data-envoyer>Envoyer à l'élève</button>
        <p class="note">L'élève le retrouve dans son espace, onglet « Questionnaires ».</p>
      </div>
      <div class="tool" style="margin-top:20px"><h3>Tous les questionnaires</h3>
        ${qs.length ? `<table class="suivi"><thead><tr><th>Élève</th><th>Questionnaire</th><th>Envoyé</th><th>Statut</th><th></th></tr></thead><tbody>
        ${qs.map(x => `<tr><td>${esc(nom(x.eleve_id))}</td><td>${Q_LABEL[x.type]}</td><td>${fmtD(x.envoye_le)}</td>
          <td>${x.rempli_le ? `<span class="badge b-libre">Rempli${x.note_globale ? ' · ' + x.note_globale + '/5' : ''}</span>` : '<span class="badge b-demande">En attente</span>'}</td>
          <td>${x.rempli_le ? `<button class="btn light small" data-voir="${x.id}">Voir / PDF</button>` : ''} <button class="x" data-del="${x.id}" title="Supprimer">✕</button></td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">Aucun questionnaire envoyé.</p>'}
      </div>`;
    p.querySelector('[data-envoyer]').onclick = async () => {
      const id = p.querySelector('[data-eleve]').value, type = p.querySelector('[name=qtype]').value;
      if (!id) return toast('Choisissez un élève', true);
      state.sel = id;
      await q(sb.from('questionnaires').insert({ eleve_id: id, type }));
      notifierEleve(id, 'Questionnaire à remplir', QUESTIONNAIRES[type].titre + ' : quelques minutes suffisent, merci !');
      toast('Questionnaire envoyé'); Prof.questionnaires(p);
    };
    p.querySelectorAll('[data-voir]').forEach(b => b.onclick = () => { const x = qs.find(y => y.id === b.dataset.voir); printHtml(qVoir(x, nom(x.eleve_id))); });
    p.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Supprimer ce questionnaire ?')) return;
      await q(sb.from('questionnaires').delete().eq('id', b.dataset.del)); Prof.questionnaires(p);
    });
  },

  async reclamations(p) {
    const rs = await q(sb.from('reclamations').select('*').order('created_at', { ascending: false }));
    const ST = { recue: 'Reçue', en_cours: 'En cours de traitement', traitee: 'Traitée' };
    const cls = { recue: 'b-demande', en_cours: 'b-confirme', traitee: 'b-libre' };
    p.innerHTML = `<div class="tool"><h3>Réclamations (${rs.length})</h3>
      <p class="muted small" style="margin-top:0">Les réclamations arrivent depuis la page publique « Réclamation » et depuis l'espace élève. Notez pour chacune la réponse apportée et les actions menées : c'est la preuve demandée par Qualiopi.</p>
      ${rs.length ? rs.map(r => `<div class="recl" data-id="${r.id}">
        <div class="recl-head"><strong>${esc(r.objet || 'Sans objet')}</strong> <span class="badge ${cls[r.statut]}">${ST[r.statut]}</span>
          <span class="muted small">· ${fmtDT(r.created_at)} · ${esc(r.nom || '')} ${r.email ? '&lt;' + esc(r.email) + '&gt;' : ''}</span></div>
        <p style="white-space:pre-wrap;margin:8px 0">${esc(r.message)}</p>
        <div class="row"><div><label>Statut</label><select name="statut">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${r.statut === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
        <label>Réponse apportée et actions menées</label><textarea name="traitement">${esc(r.traitement || '')}</textarea>
        <div class="actions"><button class="btn small" data-save>Enregistrer</button>${r.traite_le ? `<span class="muted small">Traitée le ${fmtD(r.traite_le)}</span>` : ''}</div>
      </div>`).join('') : '<p class="muted">Aucune réclamation. 👍</p>'}
    </div>`;
    p.querySelectorAll('.recl').forEach(box => box.querySelector('[data-save]').onclick = async () => {
      const statut = box.querySelector('[name=statut]').value;
      await q(sb.from('reclamations').update({ statut, traitement: box.querySelector('[name=traitement]').value,
        traite_le: statut === 'traitee' ? new Date().toISOString() : null }).eq('id', box.dataset.id));
      const rr = rs.find(x => x.id === box.dataset.id);
      if (rr && rr.eleve_id && statut === 'traitee' && rr.statut !== 'traitee') notifierEleve(rr.eleve_id, 'Réclamation traitée', 'Votre réclamation « ' + (rr.objet || 'sans objet') + ' » a été traitée.');
      toast('Réclamation mise à jour'); Prof.reclamations(p);
    });
  },

  async documents(p) {
    const docs = await q(sb.from('documents').select('*').order('categorie').order('titre'));
    p.innerHTML = `<form id="docForm"><h3>Déposer un document</h3>
        <div class="row">
          <div><label>Fichier (PDF de préférence, 10 Mo max.)</label><input type="file" name="fichier" required accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"></div>
          <div><label>Titre affiché</label><input name="titre" required placeholder="Ex. : Conditions générales de vente"></div>
          <div><label>Catégorie</label><select name="categorie"><option>Programmes de formation</option><option>Conditions générales de vente</option><option>Règlement intérieur</option><option>Livret d'accueil</option><option>Autres</option></select></div>
          <div><label>Visible par</label><select name="visibilite"><option value="public">Tout le monde (page Documents)</option><option value="eleves">Élèves connectés seulement</option></select></div>
        </div>
        <button class="btn">Déposer</button>
      </form>
      <div class="tool" style="margin-top:20px"><h3>Documents en ligne (${docs.length})</h3>${docsListe(docs, true)}</div>`;
    p.querySelector('#docForm').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, file = f.fichier.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) return toast('Fichier trop lourd (10 Mo maximum)', true);
      const nomFichier = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
      const chemin = Date.now() + '-' + nomFichier;
      const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Envoi…';
      try {
        await q(sb.storage.from('documents').upload(chemin, file, { contentType: file.type || 'application/octet-stream' }));
        const url = sb.storage.from('documents').getPublicUrl(chemin).data.publicUrl;
        await q(sb.from('documents').insert({ titre: f.titre.value, categorie: f.categorie.value, visibilite: f.visibilite.value, chemin, url }));
        toast('Document déposé'); Prof.documents(p);
      } catch (err) { btn.disabled = false; btn.textContent = 'Déposer'; }
    };
    p.querySelectorAll('[data-deldoc]').forEach(b => b.onclick = async () => {
      const d = docs.find(x => x.id === b.dataset.deldoc);
      if (!confirm(`Supprimer « ${d.titre} » ?`)) return;
      await sb.storage.from('documents').remove([d.chemin]);
      await q(sb.from('documents').delete().eq('id', d.id)); toast('Document supprimé'); Prof.documents(p);
    });
  },

  async contenu(p) {
    const PAGES = [['index.html', 'Accueil'], ['cours.html', 'Formations et tarifs'], ['financement.html', 'Financement'],
      ['accessibilite.html', 'Accessibilité'], ['contact.html', 'Contact'], ['rendez-vous.html', 'Rendez-vous'], ['resultats.html', 'Résultats'],
      ['documents.html', 'Documents'], ['reclamation.html', 'Réclamation'], ['mentions-legales.html', 'Mentions légales'], ['coord', 'Coordonnées']];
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
          { k: 'contact_tel', label: 'Téléphone', type: 'text', def: CONFIG.telephone },
          { k: 'web3forms_key', label: 'Clé Web3Forms pour recevoir les notifications par e-mail (créée sur web3forms.com)', type: 'text', def: '' }];
      } else {
        const html = await (await fetch(file, { cache: 'no-store' })).text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        fields = [...doc.querySelectorAll('[data-cms]')].map(el => ({
          k: el.dataset.cms, label: el.dataset.cmsLabel || el.dataset.cms, type: el.dataset.cmsType || 'text', def: CMS.read(el) }));
      }
      const val = f => Object.prototype.hasOwnProperty.call(map, f.k) ? map[f.k] : f.def;
      body.innerHTML = fields.map(f => {
        if (f.type === 'image') {
          const v = val(f);
          return `<div style="margin-bottom:16px" class="img-field"><label>${CMS.esc(f.label)}</label>
            <div class="img-prev">${v ? `<img src="${CMS.esc(v)}" alt="">` : '<span class="muted small">Aucune photo</span>'}</div>
            <input type="hidden" data-k="${f.k}" value="${CMS.esc(v)}">
            <div class="actions" style="margin-top:8px"><label class="btn light small" style="margin:0">Choisir une photo<input type="file" accept="image/*" data-img="${f.k}" hidden></label>
            ${v ? `<button type="button" class="btn light small" data-noimg="${f.k}">Retirer la photo</button>` : ''}</div>
            <p class="muted small" style="margin:6px 0 0">JPG ou PNG, 5 Mo maximum. Cliquez ensuite sur « Enregistrer ».</p></div>`;
        }
        const v = val(f), multi = f.type === 'list' || f.type === 'paras' || v.length > 90 || v.includes('\n');
        const n = Math.max(3, v.split('\n').reduce((s, l) => s + Math.ceil((l.length + 1) / 95), 0) + 1);
        return `<div style="margin-bottom:16px"><label>${CMS.esc(f.label)}</label>
          ${multi ? `<textarea data-k="${f.k}" rows="${n}">${CMS.esc(v)}</textarea>` : `<input data-k="${f.k}" value="${CMS.esc(v)}">`}</div>`;
      }).join('') + `<div class="actions"><button class="btn" data-save>Enregistrer</button>
        ${file !== 'coord' ? `<a class="btn light" href="${file}" target="_blank">Voir la page</a>` : ''}</div>`;
      body.querySelectorAll('[data-img]').forEach(inp => inp.onchange = async () => {
        const file = inp.files[0]; if (!file) return;
        if (file.size > 5 * 1024 * 1024) return toast('Photo trop lourde (5 Mo maximum)', true);
        const box = inp.closest('.img-field'), chemin = 'site/photo-' + Date.now() + '.' + (file.name.split('.').pop() || 'jpg').toLowerCase();
        toast('Envoi de la photo…');
        await q(sb.storage.from('documents').upload(chemin, file, { contentType: file.type }));
        const url = sb.storage.from('documents').getPublicUrl(chemin).data.publicUrl;
        box.querySelector('[data-k]').value = url;
        box.querySelector('.img-prev').innerHTML = `<img src="${url}" alt="">`;
        toast('Photo prête : cliquez sur « Enregistrer »');
      });
      body.querySelectorAll('[data-noimg]').forEach(b => b.onclick = () => {
        const box = b.closest('.img-field'); box.querySelector('[data-k]').value = '';
        box.querySelector('.img-prev').innerHTML = '<span class="muted small">Aucune photo (cliquez sur « Enregistrer »)</span>';
      });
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
    act('[data-ok]', c => q(sb.from('creneaux').update({ statut: 'confirme' }).eq('id', c.id)).then(() => {
      toast('Réservation acceptée'); notifierEleve(c.eleve_id, 'Cours confirmé ✅', fmtLong(c.debut) + ' · ' + fmtDur(c.duree) + ' · ' + (c.format || '')); }));
    act('[data-refus]', c => liberer(c));
    act('[data-del]', c => confirm('Supprimer ce créneau ?') ? q(sb.from('creneaux').delete().eq('id', c.id)) : null);
    act('[data-seance]', c => q(sb.from('seances').insert({ eleve_id: c.eleve_id, date: c.debut.slice(0, 10), ...heuresCreneau(c), duree: c.duree, contenu: '' }))
      .then(() => { toast('Séance créée : l\'élève peut maintenant signer');
        notifierEleve(c.eleve_id, 'Émargement à signer', 'Séance du ' + fmtLong(c.debut) + ' : signez votre présence dans votre espace.'); }));
  },

  async eleves(p) {
    const [eleves, seances] = await Promise.all([elevesList(), q(sb.from('seances').select('eleve_id, duree'))]);
    const fait = id => sum(seances.filter(s => s.eleve_id === id), 'duree');
    p.innerHTML = `
      <div class="tool export-box"><div><strong>Exporter toutes les données (Excel)</strong>
        <p class="muted small" style="margin:4px 0 0">Élèves, séances et émargements, évaluations, questionnaires, réclamations, créneaux : un fichier pour l'audit Qualiopi et pour vos sauvegardes.</p></div>
        <button class="btn" data-export>Télécharger l'export</button></div>
      <div style="height:20px"></div>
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
        ${eleves.length ? `<table class="suivi"><thead><tr><th>Nom</th><th>E-mail</th><th>Profil</th><th>Heures</th><th>Formation</th><th></th></tr></thead><tbody>
        ${eleves.map(e => `<tr><td>${esc(e.nom)}</td><td>${esc(e.email)}</td><td>${esc(e.profil)}</td>
          <td>${fait(e.id)} / ${e.heures_forfait || 0} h</td>
          <td><select data-statut="${e.id}" style="padding:6px">${[['en_cours', 'En cours'], ['termine', 'Terminée'], ['abandon', 'Abandon']].map(([v, l]) => `<option value="${v}" ${(e.statut_formation || 'en_cours') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <td><button class="btn light small" data-forfait="${e.id}">Forfait</button> <button class="btn light small" data-del="${e.id}">Supprimer</button></td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">Aucun élève pour le moment.</p>'}</div>`;
    p.querySelector('[data-export]').onclick = e => exporterDonnees(e.target);
    p.querySelector('#elForm').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.email = f.email.trim().toLowerCase(); f.heures_forfait = parseFloat(f.heures_forfait) || 0;
      await q(sb.from('eleves').insert(f));
      toast(f.nom + ' est ajouté(e)'); Prof.eleves(p);
    };
    p.querySelectorAll('[data-statut]').forEach(s => s.onchange = async () => {
      await q(sb.from('eleves').update({ statut_formation: s.value }).eq('id', s.dataset.statut));
      toast('Statut de formation mis à jour');
    });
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
            <div><label>Heure de début</label><input type="time" name="heure_debut" value="17:00" required></div>
            <div><label>Heure de fin</label><input type="time" name="heure_fin" value="18:00" required></div>
          </div>
          <div style="margin-bottom:16px"><label>Contenu de la séance</label><textarea name="contenu"></textarea></div>
          <div style="margin-bottom:16px;max-width:420px"><label>Ma signature (formatrice)</label>${sigBox()}</div>
          <button class="btn">Enregistrer</button>
        </form>
        <div class="tool" style="margin-top:20px"><h3>Séances de ${esc(el.nom)} · ${sum(seances, 'duree')} / ${el.heures_forfait || 0} h</h3>
          ${seances.length ? `<table class="suivi"><thead><tr><th>Date</th><th>Horaires</th><th>Durée</th><th>Contenu</th><th>Signature élève</th><th></th></tr></thead><tbody>
          ${seances.map(s => `<tr><td>${fmtD(s.date)}</td><td>${esc(horaires(s))}</td><td>${fmtDur(s.duree)}</td><td>${esc(s.contenu)}</td>
            <td>${s.signature_eleve ? `<img class="sig-img" src="${s.signature_eleve}" alt="">` : '<span class="badge b-demande">En attente</span>'}</td>
            <td><button class="x" data-del="${s.id}" title="Supprimer">✕</button></td></tr>`).join('')}</tbody></table>`
            : '<p class="muted">Aucune séance.</p>'}
          <div class="actions"><button class="btn" data-pdf>Fiche d'émargement (PDF)</button> <button class="btn light" data-att>Attestation de fin de formation</button></div>
        </div>
        <div id="attView"></div>`;
      bindSignatures(v);
      v.querySelector('#seForm').onsubmit = async e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        const [h1, m1] = f.heure_debut.split(':').map(Number), [h2, m2] = f.heure_fin.split(':').map(Number);
        const duree = Math.round(((h2 * 60 + m2) - (h1 * 60 + m1)) / 60 * 100) / 100;
        if (!(duree > 0)) return toast('L\'heure de fin doit être après l\'heure de début', true);
        await q(sb.from('seances').insert({ eleve_id: el.id, date: f.date, heure_debut: f.heure_debut, heure_fin: f.heure_fin, duree, contenu: f.contenu,
          signature_prof: sigData(e.target.querySelector('.sig-box')) }));
        toast('Séance enregistrée'); load();
        notifierEleve(el.id, 'Émargement à signer', 'Séance du ' + fmtD(f.date) + ' (' + f.heure_debut + ' – ' + f.heure_fin + ') : signez votre présence dans votre espace.');
      };
      v.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!confirm('Supprimer cette séance ?')) return;
        await q(sb.from('seances').delete().eq('id', b.dataset.del)); load();
      });
      v.querySelector('[data-pdf]').onclick = () => printHtml(emargementHtml(el, seances));
      v.querySelector('[data-att]').onclick = async () => {
        const [evs, nd] = await Promise.all([
          q(sb.from('evaluations').select('niveau, date').eq('eleve_id', el.id).order('date', { ascending: false })),
          sb.from('contenu').select('valeur').eq('cle', 'ml_nda').then(r => (r.data && r.data[0] && r.data[0].valeur) || '')]);
        const a = v.querySelector('#attView');
        a.innerHTML = `<div class="tool" style="margin-top:20px"><h3>Attestation de fin de formation</h3>
          <div class="row"><div><label>Intitulé de la formation</label><input name="intitule" value="Anglais général"></div>
            <div><label>Niveau atteint</label><input name="niveau" value="${esc(evs[0] ? evs[0].niveau : '')}"></div>
            <div><label>Résultat</label><select name="resultat"><option>Objectifs atteints</option><option>Objectifs partiellement atteints</option><option>Objectifs non atteints</option></select></div></div>
          <div style="margin-bottom:14px"><label>Objectifs de la formation</label><textarea name="objectifs">Progresser à l'oral et à l'écrit en anglais.</textarea></div>
          <div style="max-width:420px"><label>Ma signature</label>${sigBox()}</div>
          <div class="actions"><button class="btn" data-gen>Générer l'attestation (PDF)</button></div></div>`;
        bindSignatures(a);
        a.querySelector('[data-gen]').onclick = () => {
          const g = n => a.querySelector(`[name="${n}"]`).value;
          printHtml(attestationHtml(el, seances, { intitule: g('intitule'), niveau: g('niveau'), resultat: g('resultat'), objectifs: g('objectifs'), signature: sigData(a.querySelector('.sig-box')) }, nd));
        };
        a.scrollIntoView({ behavior: 'smooth' });
      };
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
        notifierEleve(el.id, 'Nouvelle évaluation', (f.type || 'Évaluation') + ' du ' + fmtD(f.date) + ' : consultez-la et signez-la dans votre espace.');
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
