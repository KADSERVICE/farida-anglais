/* ========== À PERSONNALISER ========== */
const CONFIG = {
  email: "contact@kad-service.fr",   // e-mail de KAD SERVICE (reçoit les demandes)
  telephone: "06 00 00 00 00"    // téléphone affiché
};
/* ===================================== */

document.getElementById('year').textContent = new Date().getFullYear();
const mailLink = document.getElementById('mailLink');
if (mailLink) { mailLink.textContent = CONFIG.email; mailLink.href = 'mailto:' + CONFIG.email; }
const telLink = document.getElementById('telLink');
if (telLink) { telLink.textContent = CONFIG.telephone; telLink.href = 'tel:' + CONFIG.telephone.replace(/\s/g,''); }
document.querySelectorAll('.today').forEach(i => i.valueAsDate = new Date());
const $ = id => document.getElementById(id);

/* ===== Notifications e-mail (Web3Forms) =====
   La clé est saisie par la professeure dans « Contenu du site > Coordonnées ». */
window.KAD_CONTENU = window.KAD_CONTENU || {};
async function notifier(sujet, champs, cle) {
  cle = cle || window.KAD_CONTENU.web3forms_key;
  if (!cle) return false;
  try {
    const r = await fetch('https://api.web3forms.com/submit', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: cle.trim(), subject: sujet, from_name: 'Site KAD SERVICE', ...champs })
    });
    return (await r.json()).success === true;
  } catch (e) { return false; }
}

/* Formulaires Contact et Rendez-vous : envoi direct, sinon ouverture de la messagerie */
async function envoyerFormulaire(form, sujet) {
  const data = Object.fromEntries(new FormData(form));
  delete data.consentement;
  const champs = {};
  for (const [k, v] of Object.entries(data)) champs[k.charAt(0).toUpperCase() + k.slice(1)] = v;
  if (data.email) champs.replyto = data.email;
  const btn = form.querySelector('button[type=submit],button:not([type])');
  let msg = form.querySelector('.form-msg');
  if (!msg) { msg = document.createElement('p'); msg.className = 'form-msg'; form.appendChild(msg); }
  btn.disabled = true; msg.style.color = ''; msg.textContent = 'Envoi…';
  const ok = await notifier(sujet, champs);
  btn.disabled = false;
  if (ok) { form.reset(); msg.style.color = 'var(--ok)'; msg.textContent = 'Merci, votre demande a bien été envoyée. Nous vous répondons rapidement.'; return; }
  msg.textContent = '';
  let body = '';
  for (const [k, v] of Object.entries(data)) body += k.charAt(0).toUpperCase() + k.slice(1) + ' : ' + v + '\n';
  location.href = 'mailto:' + CONFIG.email + '?subject=' + encodeURIComponent(sujet) + '&body=' + encodeURIComponent(body);
}
$('rdvForm') && $('rdvForm').addEventListener('submit', e => { e.preventDefault(); envoyerFormulaire(e.target, 'Demande de rendez-vous – cours d\'anglais'); });
$('contactForm') && $('contactForm').addEventListener('submit', e => { e.preventDefault(); envoyerFormulaire(e.target, 'Message depuis le site'); });

/* Pavé de signature (souris, doigt ou stylet) */
function initSignature(box){
  const canvas = box.querySelector('canvas');
  if (canvas.dataset.ready) return; canvas.dataset.ready = 1;
  const ctx = canvas.getContext('2d');
  function resize(){
    const r = canvas.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
    const img = canvas.width ? canvas.toDataURL() : null;
    canvas.width = r.width * ratio; canvas.height = r.height * ratio;
    ctx.scale(ratio, ratio); ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.strokeStyle = '#1d2b4f';
    if (img && canvas.dataset.signed) { const i = new Image(); i.onload = () => ctx.drawImage(i,0,0,r.width,r.height); i.src = img; }
  }
  resize(); window.addEventListener('resize', resize);
  let drawing = false;
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => { drawing = true; canvas.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); });
  canvas.addEventListener('pointermove', e => { if (!drawing) return; ctx.lineTo(...pos(e)); ctx.stroke(); canvas.dataset.signed = 1; });
  ['pointerup','pointerleave','pointercancel'].forEach(t => canvas.addEventListener(t, () => drawing = false));
  box.querySelector('.clear').addEventListener('click', () => { ctx.clearRect(0,0,canvas.width,canvas.height); delete canvas.dataset.signed; });
}
document.querySelectorAll('.sig-box').forEach(initSignature);

/* Grille de compétences */
const skills = ['Compréhension orale','Expression orale','Compréhension écrite','Expression écrite','Grammaire','Vocabulaire','Prononciation','Participation / motivation'];
if ($('skillRows')) $('skillRows').innerHTML = skills.map((s,i) =>
  `<tr><td>${s}</td>${[1,2,3,4,5].map(n => `<td><input type="radio" name="sk${i}" value="${n}" aria-label="${s} ${n}"></td>`).join('')}</tr>`).join('');

/* Suivi de formation */
function addSession(){
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><input type="date"></td>
    <td><input type="number" class="duree" min="0" step="0.5" value="1"></td>
    <td><textarea rows="2" placeholder="Thèmes, exercices…"></textarea></td>
    <td><div class="sig-box sig-mini"><canvas></canvas><button class="clear" type="button">×</button></div></td>
    <td class="del no-print"><button class="x" title="Supprimer">✕</button></td>`;
  document.getElementById('suiviRows').appendChild(tr);
  tr.querySelector('input[type=date]').valueAsDate = new Date();
  tr.querySelector('.x').onclick = () => { tr.remove(); updateTotals(); };
  tr.querySelector('.duree').oninput = updateTotals;
  initSignature(tr.querySelector('.sig-box'));
  updateTotals();
}
function updateTotals(){
  const done = [...document.querySelectorAll('.duree')].reduce((s,i) => s + (parseFloat(i.value) || 0), 0);
  const prev = parseFloat(document.getElementById('hPrevues').value);
  document.getElementById('totals').textContent = 'Total réalisé : ' + done + ' h' + (prev ? ' sur ' + prev + ' h prévues (reste ' + Math.max(prev - done, 0) + ' h)' : '');
}
if ($('suiviRows')) { $('hPrevues').oninput = updateTotals; addSession(); }

/* Impression / PDF d'une seule fiche */
function printPart(id){
  const el = document.getElementById(id);
  // on copie les signatures en images pour un rendu fiable à l'impression
  const imgs = [];
  el.querySelectorAll('canvas').forEach(c => {
    const img = new Image(); img.src = c.toDataURL(); img.style.width = '100%'; img.style.height = c.style.height || getComputedStyle(c).height;
    c.style.display = 'none'; c.after(img); imgs.push([c, img]);
  });
  // déplacer l'élément à la racine pour l'impression
  const parent = el.parentNode, next = el.nextSibling;
  document.body.appendChild(el); el.classList.add('print-target'); document.body.classList.add('printing');
  setTimeout(() => {
    window.print();
    document.body.classList.remove('printing'); el.classList.remove('print-target');
    parent.insertBefore(el, next);
    imgs.forEach(([c, img]) => { img.remove(); c.style.display = ''; });
  }, 100);
}
function resetPart(id){
  const el = document.getElementById(id);
  el.querySelectorAll('input:not([type=radio]),textarea').forEach(i => i.value = '');
  el.querySelectorAll('input[type=radio]').forEach(i => i.checked = false);
  el.querySelectorAll('.sig-box .clear').forEach(b => b.click());
  el.querySelectorAll('.today').forEach(i => i.valueAsDate = new Date());
}

/* Lien actif dans le menu */
const page = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('nav a').forEach(a => {
  if (a.getAttribute('href') === page) { a.classList.add('active'); const s = a.closest('.has-sub'); if (s) s.querySelector('.sub-toggle').classList.add('active'); }
});
/* Sous-menu « Infos pratiques » */
document.querySelectorAll('.sub-toggle').forEach(btn => btn.addEventListener('click', e => {
  e.stopPropagation();
  const li = btn.closest('.has-sub'), open = !li.classList.contains('open');
  document.querySelectorAll('.has-sub.open').forEach(x => { x.classList.remove('open'); x.querySelector('.sub-toggle').setAttribute('aria-expanded', 'false'); });
  if (open) { li.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
}));
document.addEventListener('click', e => { if (!e.target.closest('.has-sub')) document.querySelectorAll('.has-sub.open').forEach(x => { x.classList.remove('open'); x.querySelector('.sub-toggle').setAttribute('aria-expanded', 'false'); }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.has-sub.open').forEach(x => x.classList.remove('open')); });

/* ===== Application installable (PWA) ===== */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
(function () {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) { document.documentElement.classList.add('app-mode'); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let promptEvt = null;
  const show = () => document.querySelectorAll('[data-install], [data-install-card]').forEach(el => el.hidden = false);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvt = e; show(); });
  window.addEventListener('appinstalled', () => document.querySelectorAll('[data-install], [data-install-card]').forEach(el => el.hidden = true));
  /* L'icône est toujours visible (sauf application déjà ouverte) : si le navigateur ne propose pas
     l'installation directe, un clic affiche la marche à suivre. */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-install]')) return;
    if (promptEvt) { promptEvt.prompt(); await promptEvt.userChoice; promptEvt = null; return; }
    const box = document.createElement('div');
    box.className = 'install-help';
    box.innerHTML = `<div class="install-help-card" role="dialog" aria-label="Installer l'application">
      <strong>Installer sur ${ios ? 'iPhone / iPad' : 'votre appareil'}</strong>
      ${ios ? `<ol><li>Ouvrez ce site dans <b>Safari</b>.</li><li>Appuyez sur le bouton <b>Partager</b> (carré avec une flèche ⬆️).</li><li>Choisissez <b>« Sur l'écran d'accueil »</b>, puis <b>Ajouter</b>.</li></ol>`
            : /firefox/i.test(navigator.userAgent) ? `<p>Firefox ne permet pas d'installer l'application. Ouvrez ce site dans <b>Chrome</b> ou <b>Edge</b>.</p>`
            : `<p>Cliquez sur l'icône d'installation <b>⊕</b> dans la barre d'adresse, en haut à droite, ou ouvrez le menu <b>⋮</b> puis <b>« Installer KAD SERVICE »</b>.</p>`}
      <button type="button" class="btn small">J'ai compris</button></div>`;
    box.addEventListener('click', ev => { if (ev.target === box || ev.target.tagName === 'BUTTON') box.remove(); });
    document.body.appendChild(box);
  });
})();
