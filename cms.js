/* Contenu du site modifiable par la professeure (onglet « Contenu du site » de son espace).
   Les textes enregistrés dans Supabase remplacent ceux écrits dans les pages. */
const CMS = {
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  lines: v => String(v ?? '').split('\n').map(s => s.trim()).filter(Boolean),

  /* Écrit une valeur dans un élément selon son type */
  render(el, v) {
    const type = el.dataset.cmsType || 'text';
    if (type === 'list') el.innerHTML = CMS.lines(v).map(s => `<li>${CMS.esc(s)}</li>`).join('');
    else if (type === 'paras') el.innerHTML = CMS.lines(v).map(s => `<p>${CMS.esc(s)}</p>`).join('');
    else if (type === 'image') { el.innerHTML = String(v).trim() ? `<img src="${CMS.esc(v)}" alt="${CMS.esc(el.dataset.cmsAlt || '')}">` : el.dataset.cmsVide || ''; el.classList.toggle('has-img', !!String(v).trim()); }
    else if (type === 'badge') { el.textContent = v; el.style.display = String(v).trim() ? '' : 'none'; }
    else el.innerHTML = CMS.esc(v).replace(/\n/g, '<br>');
  },

  /* Lit le texte actuel d'un élément (sert de valeur par défaut dans l'éditeur) */
  read(el) {
    const type = el.dataset.cmsType || 'text';
    const clean = s => s.replace(/\s+/g, ' ').trim();
    if (type === 'image') { const i = el.querySelector('img'); return i ? i.getAttribute('src') : ''; }
    if (type === 'list') return [...el.querySelectorAll('li')].map(li => clean(li.textContent)).join('\n');
    if (type === 'paras') return [...el.querySelectorAll('p')].map(p => clean(p.textContent)).join('\n');
    const c = el.cloneNode(true);
    c.querySelectorAll('br').forEach(br => br.replaceWith('\u0001'));
    return clean(c.textContent).replace(/ ?\u0001 ?/g, '\n');
  },

  apply(map, root = document) {
    root.querySelectorAll('[data-cms]').forEach(el => {
      if (Object.prototype.hasOwnProperty.call(map, el.dataset.cms)) CMS.render(el, map[el.dataset.cms]);
    });
    if (typeof CONFIG !== 'undefined') {
      if (map.contact_email) CONFIG.email = map.contact_email;
      if (map.contact_tel) CONFIG.telephone = map.contact_tel;
      const m = document.getElementById('mailLink'), t = document.getElementById('telLink');
      if (m && map.contact_email) { m.textContent = map.contact_email; m.href = 'mailto:' + map.contact_email; }
      if (t && map.contact_tel) { t.textContent = map.contact_tel; t.href = 'tel:' + map.contact_tel.replace(/\s/g, ''); }
    }
  },

  async load() {
    const pret = () => document.documentElement.classList.remove('cms-wait');
    /* 1. Affichage immédiat des textes déjà connus (mémorisés lors de la visite précédente) */
    try {
      const memo = JSON.parse(localStorage.getItem('kad_contenu') || 'null');
      if (memo) { window.KAD_CONTENU = Object.assign(window.KAD_CONTENU || {}, memo); CMS.apply(memo); pret(); }
    } catch (e) {}
    if (typeof supabase === 'undefined' || typeof SUPABASE_URL === 'undefined') return pret();
    try {
      const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      /* Déjà connecté : le bouton « Connexion » devient « Mon espace » */
      client.auth.getSession().then(({ data }) => {
        if (!data.session) return;
        document.querySelectorAll('a[href="connexion.html"].nav-btn').forEach(a => { a.textContent = 'Mon espace'; a.href = 'espace.html'; });
      });
      const { data, error } = await client.from('contenu').select('cle, valeur');
      if (error || !data) return pret();
      const map = Object.fromEntries(data.map(r => [r.cle, r.valeur]));
      window.KAD_CONTENU = Object.assign(window.KAD_CONTENU || {}, map);
      CMS.apply(map);
      try { localStorage.setItem('kad_contenu', JSON.stringify(map)); } catch (e) {}
    } catch (e) { console.warn('Contenu non chargé', e); }
    pret();
  }
};
if (!document.getElementById('app')) CMS.load();
