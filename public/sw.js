/* BudgetBase — la web app è chiusa (il Servizio è solo l'app).
 * Chi l'aveva aperta o installata ha ancora il vecchio service worker, che
 * servirebbe le pagine dalla cache: il browser scarica questa versione al
 * primo controllo, che toglie le cache, toglie se stessa e ricarica le pagine,
 * così arriva il redirect del server. Nell'app nativa lo toglie già layout.tsx.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((ks) =>
        Promise.all(ks.filter((k) => /^fv-(static|runtime)-/.test(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((cs) => cs.forEach((c) => c.navigate(c.url)))
  );
});
