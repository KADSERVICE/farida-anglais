/* Pages publiques : Résultats, Documents, Réclamation */
(function () {
  if (typeof supabase === 'undefined' || typeof SUPABASE_URL === 'undefined') return;
  const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'kad-public' } });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtD = d => new Date(d).toLocaleDateString('fr-FR');

  /* ----- Résultats ----- */
  const stats = document.getElementById('stats');
  if (stats) client.rpc('statistiques_publiques').then(({ data: s, error }) => {
    if (error || !s) { stats.innerHTML = '<p class="muted">Les résultats seront publiés prochainement.</p>'; return; }
    const carte = (big, lbl, sub = '') => `<div class="stat"><div class="big">${big}</div><div class="lbl">${lbl}</div><div class="sub">${sub}</div></div>`;
    const heures = Math.round(s.heures * 10) / 10;
    const fini = (s.termines || 0) + (s.abandons || 0);
    let html = `<div class="stat-grid">
      ${carte(s.stagiaires, 'stagiaires formés')}
      ${carte(String(heures).replace('.', ',') + ' h', 'de formation dispensées')}
      ${fini ? carte(Math.round(100 * s.abandons / fini) + ' %', 'taux d\'abandon', `sur ${fini} parcours terminés ou interrompus`) : ''}
    </div>`;
    if (s.reponses >= 3) {
      html += `<h3 style="margin-top:28px">Satisfaction des stagiaires</h3><div class="stat-grid">
        ${carte(String(s.satisfaction).replace('.', ',') + ' / 5', 'satisfaction globale', `soit ${Math.round(s.satisfaction / 5 * 100)} %`)}
        ${s.objectifs !== null ? carte(s.objectifs + ' %', 'ont atteint leurs objectifs') : ''}
        ${s.recommandation !== null ? carte(s.recommandation + ' %', 'recommandent la formation') : ''}
      </div>`;
    } else {
      html += `<div class="tool" style="margin-top:24px"><strong>Satisfaction des stagiaires :</strong> notre activité de formation démarre.
        Les premiers taux de satisfaction seront publiés dès que nous aurons recueilli au moins 3 questionnaires de fin de formation
        (${s.reponses} reçu${s.reponses > 1 ? 's' : ''} à ce jour).</div>`;
    }
    html += `<p class="muted small" style="margin-top:14px">${s.debut ? `Données du ${fmtD(s.debut)} au ${fmtD(s.fin)}, sur ${s.stagiaires} stagiaire(s) et ${s.reponses} questionnaire(s) de fin de formation. ` : ''}Mise à jour automatique au ${new Date().toLocaleDateString('fr-FR')}.</p>`;
    stats.innerHTML = html;
  });

  /* ----- Documents ----- */
  const docs = document.getElementById('docsPublics');
  if (docs) client.from('documents').select('*').eq('visibilite', 'public').order('categorie').order('titre').then(({ data, error }) => {
    if (error || !data || !data.length) { docs.innerHTML = '<p class="muted">Les documents seront bientôt disponibles. Vous pouvez aussi nous les demander via la page Contact.</p>'; return; }
    const cats = [...new Set(data.map(d => d.categorie || 'Autres'))];
    docs.innerHTML = cats.map(c => `<h3 style="margin:10px 0 6px">${esc(c)}</h3><ul class="list">${data.filter(d => (d.categorie || 'Autres') === c)
      .map(d => `<li><a href="${esc(d.url)}" target="_blank" rel="noopener">📄 ${esc(d.titre)}</a><span class="muted small">ajouté le ${fmtD(d.created_at)}</span></li>`).join('')}</ul>`).join('');
  });

  /* ----- Réclamation ----- */
  const form = document.getElementById('reclForm');
  if (form) form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = document.getElementById('reclMsg'), btn = form.querySelector('button');
    btn.disabled = true; msg.style.color = ''; msg.textContent = 'Envoi…';
    const { error } = await client.rpc('deposer_reclamation', { p_nom: form.nom.value, p_email: form.email.value, p_objet: form.objet.value, p_message: form.message.value });
    btn.disabled = false;
    if (error) { msg.style.color = '#a33'; msg.textContent = error.message || 'Erreur, merci de réessayer.'; return; }
    if (typeof notifier === 'function') notifier('Nouvelle réclamation : ' + (form.objet.value || 'sans objet'),
      { Nom: form.nom.value, Email: form.email.value, Objet: form.objet.value, Message: form.message.value, replyto: form.email.value });
    form.reset(); msg.style.color = 'var(--ok)'; msg.textContent = 'Merci, votre réclamation a bien été enregistrée. Nous reviendrons vers vous rapidement.';
  });
})();
