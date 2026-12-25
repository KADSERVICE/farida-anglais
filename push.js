/* Notifications sur téléphone (push) – espaces élève et professeure */
const PUSH_FONCTION = "swift-function";   // nom de la fonction Supabase qui envoie les notifications
const VAPID_PUBLIC_KEY = "BIQpbfMzZtB00ELbyetfJuNC6NSBWfBZKkqpGhcT3dYopWTC31Vm1lQXrhMXNQDwUR3YZCcvJ0_F-CdJNEYiWes";
const Push = {
  supporte: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  ios: () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  installee: () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  cle(b64) { const p = '='.repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...s].map(c => c.charCodeAt(0))); },
  async abonnement() { if (!Push.supporte()) return null; const r = await navigator.serviceWorker.ready; return r.pushManager.getSubscription(); },
  async etat() {
    if (!Push.supporte()) return Push.ios() && !Push.installee() ? 'ios' : 'non';
    if (Notification.permission === 'denied') return 'refuse';
    return (await Push.abonnement()) ? 'actif' : 'inactif';
  },
  async activer() {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Notifications refusées');
    const r = await navigator.serviceWorker.ready;
    const sub = (await r.pushManager.getSubscription()) || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Push.cle(VAPID_PUBLIC_KEY) });
    const j = sub.toJSON();
    const { error } = await sb.rpc('enregistrer_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    if (error) throw error;
  },
  async desactiver() {
    const sub = await Push.abonnement(); if (!sub) return;
    await sb.rpc('retirer_push', { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  },
  /* cible : 'prof' ou identifiant d'un élève */
  envoyer(cible, titre, message) {
    if (!cible) return;
    sb.functions.invoke(PUSH_FONCTION, { body: { cible, titre, message } }).catch(() => {});
  }
};
