// Administration de ClutchX (clutchx.fr/admin) : application d'une page, sans dépendance.
// Licences et clients, publication des versions, annonces, contenu du site, dépôt et services.
// Connexion par l'API REST de Supabase Auth (mot de passe puis code TOTP), session gardée dans
// sessionStorage (effacée à la fermeture de l'onglet). Toutes les données passent par la fonction
// Edge « console », qui vérifie le compte staff à chaque appel et écrit chaque action au journal.
// Le jeton GitHub reste côté serveur : le navigateur ne parle qu'à Supabase.
"use strict";
(() => {
  const CFG = window.CLUTCHX_CONSOLE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
  const CLE_SESSION = "clutchx-admin-session";

  // ── Libellés ──────────────────────────────────────────────────────────────
  const RESULTATS = {
    valid: "Validée", rebind: "Changement de carte mère", invalid: "Refusée : clé invalide",
    other_pc: "Refusée : autre PC", unavailable: "Indécis : Polar ou base injoignable", bad_request: "Requête invalide",
    blocked: "Refusée : révoquée par le staff", polar_404: "Indécis : Polar ne connaît plus cette clé",
    link: "Liée à un compte client", link_refused: "Liaison refusée (autre compte ou preuve manquante)",
    moved: "Déplacée par le client (ancien PC désactivé)",
  };
  const ACTIONS = {
    chercher: "Recherche", dossier: "Consultation", revoquer: "Révocation", reactiver: "Réactivation",
    autoriser_changement: "Changement de carte mère autorisé", annuler_changement: "Changement annulé",
    renvoyer_cle: "Clé renvoyée par e-mail", lancer_tache: "Tâche lancée", refus_acces: "Accès refusé",
    staff_ajoute: "Compte staff ajouté", publier: "Publication lancée", approuver: "Publication approuvée",
    abandonner: "Publication abandonnée", retirer: "Retrait de version", fusionner: "Demande fusionnée",
    annonce: "Annonce", contenu_ecrire: "Contenu du site modifié", liste_attente_export: "Liste d'attente exportée",
    cle_essai_creer: "Clé d'essai créée", cle_essai_prolonger: "Clé d'essai prolongée", cle_essai_revoquer: "Clé d'essai révoquée",
  };
  const SERVICES = { licence: "Serveur de licences", site: "Site ClutchX", achat: "Lien d'achat Polar", release: "Dernière version publiée", bot: "Bot Discord" };
  const TACHES = { surveillance: "Surveillance du service", sync: "Synchronisation Polar", controle: "Contrôle des ventes", relances: "Relances par e-mail", rapport: "Rapport hebdomadaire" };
  const STATUTS = {
    "active": "ok", "révoquée": "al", "remboursée": "am", "sans clé": "al", "refusée par Polar": "am",
  };

  // ── Formats ───────────────────────────────────────────────────────────────
  const TZ = { timeZone: "Europe/Paris" };
  const fmtDate = (iso) => iso ? new Date(iso).toLocaleString("fr-FR", { ...TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
  const fmtJour = (iso) => iso ? new Date(iso).toLocaleDateString("fr-FR", { ...TZ, day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
  const fmtMontant = (c, devise = "eur") => {
    const n = (Number(c) || 0) / 100;
    return n.toLocaleString("fr-FR", { style: "currency", currency: (devise || "eur").toUpperCase() });
  };
  const court = (s, n = 10) => s ? String(s).slice(0, n) : "—";
  const chipStatut = (s) => `<span class="chip ${STATUTS[s] ?? "nu"}">${esc(s)}</span>`;
  const chipEtat = (e) => e === "ok" ? `<span class="chip ok">En ligne</span>` : e === "warn"
    ? `<span class="chip am">À surveiller</span>` : e === "down" ? `<span class="chip al">En panne</span>` : `<span class="chip nu">Pas encore contrôlé</span>`;
  const oui = (v, texteOui = "Réglé", texteNon = "À régler") => v ? `<span class="chip ok">${texteOui}</span>` : `<span class="chip am">${texteNon}</span>`;

  function resume(detail) {
    if (!detail || typeof detail !== "object") return "";
    return Object.entries(detail).map(([k, v]) => {
      const val = Array.isArray(v) ? v.join(", ") : typeof v === "object" && v ? JSON.stringify(v) : String(v);
      return `${k} : ${val}`;
    }).join(" · ");
  }

  // ── Notifications ─────────────────────────────────────────────────────────
  let minuteurToast;
  function toast(texte, alerte = false) {
    const t = $("#toast");
    t.textContent = texte;
    t.className = "toast" + (alerte ? " al" : "");
    t.hidden = false;
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(() => (t.hidden = true), 5000);
  }

  // ── Session ───────────────────────────────────────────────────────────────
  let session = null;
  let moi = null;

  const maintenant = () => Math.floor(Date.now() / 1000);
  function lireSession() {
    try { return JSON.parse(sessionStorage.getItem(CLE_SESSION) || "null"); } catch { return null; }
  }
  function garder(s) {
    session = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at ?? maintenant() + (s.expires_in || 3600) };
    sessionStorage.setItem(CLE_SESSION, JSON.stringify(session));
  }
  function oublier() {
    session = null;
    moi = null;
    sessionStorage.removeItem(CLE_SESSION);
  }

  function messageAuth(j, statut) {
    const code = j.error_code || j.code || j.error || "";
    const texte = String(j.msg || j.message || j.error_description || "");
    if (code === "invalid_credentials" || /invalid login/i.test(texte)) return "Adresse ou mot de passe incorrect.";
    if (code === "mfa_verification_failed" || /invalid totp|code/i.test(texte) && statut === 422) return "Code incorrect ou expiré.";
    if (code === "over_request_rate_limit" || statut === 429) return "Trop d'essais : attends quelques minutes.";
    if (code === "email_not_confirmed") return "Adresse e-mail pas encore confirmée.";
    return `Connexion impossible (${texte || statut}).`;
  }

  async function auth(chemin, { methode = "POST", corps, jeton } = {}) {
    const r = await fetch(`${CFG.supabaseUrl}/auth/v1/${chemin}`, {
      method: methode,
      headers: { apikey: CFG.publishableKey, "content-type": "application/json", ...(jeton ? { authorization: `Bearer ${jeton}` } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(messageAuth(j, r.status));
    return j;
  }

  let rafraichissement = null;
  async function jetonFrais() {
    if (!session) throw new Error("Connexion requise.");
    if (session.expires_at - 60 > maintenant()) return session.access_token;
    rafraichissement ??= auth("token?grant_type=refresh_token", { corps: { refresh_token: session.refresh_token } })
      .then(garder).finally(() => (rafraichissement = null));
    await rafraichissement;
    return session.access_token;
  }

  class ErreurApi extends Error {
    constructor(message, code, statut) { super(message); this.code = code; this.statut = statut; }
  }

  const appel = (jeton, action, donnees) => fetch(`${CFG.supabaseUrl}/functions/v1/console`, {
    method: "POST",
    headers: { authorization: `Bearer ${jeton}`, apikey: CFG.publishableKey, "content-type": "application/json" },
    body: JSON.stringify({ action, ...donnees }),
  });

  async function api(action, donnees = {}) {
    let jeton;
    try { jeton = await jetonFrais(); } catch { return finSession("Ta session a expiré : reconnecte-toi."); }
    let r;
    try {
      r = await appel(jeton, action, donnees);
    } catch {
      // La passerelle répond 401 sans en-têtes CORS quand le jeton est refusé : le navigateur
      // n'y voit qu'une erreur réseau. On force un rafraîchissement et on réessaie une fois.
      try {
        session.expires_at = 0;
        r = await appel(await jetonFrais(), action, donnees);
      } catch {
        throw new ErreurApi("Serveur injoignable : vérifie ta connexion, puis recharge la page.", "reseau", 0);
      }
    }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && j.error === "mfa_requise") { etapeMfa(); throw new ErreurApi(j.message, j.error, 401); }
    if (r.status === 401) return finSession("Ta session a expiré : reconnecte-toi.");
    if (!r.ok) throw new ErreurApi(j.message || `Erreur ${r.status}.`, j.error, r.status);
    return j;
  }

  function finSession(message) {
    oublier();
    afficherConnexion(message);
    throw new ErreurApi(message, "session", 401);
  }

  // ── Écrans de connexion ───────────────────────────────────────────────────
  function messageConnexion(texte, info = false) {
    const m = $("#auth-msg");
    m.textContent = texte || "";
    m.className = "msg" + (info ? " info" : "");
    m.hidden = !texte;
  }

  const TITRES_AUTH = { "#f-connexion": "Connexion du staff", "#f-mfa": "Double authentification", "#f-inscription-mfa": "Active la double authentification" };
  function formulaire(id) {
    for (const f of ["#f-connexion", "#f-mfa", "#f-inscription-mfa"]) $(f).hidden = f !== id;
    $("#auth-titre").textContent = TITRES_AUTH[id];
  }

  function afficherConnexion(message) {
    $("#ecran-console").hidden = true;
    $("#ecran-connexion").hidden = false;
    formulaire("#f-connexion");
    messageConnexion(message);
    $("#c-email").focus();
  }

  let facteurEnCours = null;

  async function etapeMfa() {
    $("#ecran-console").hidden = true;
    $("#ecran-connexion").hidden = false;
    messageConnexion("");
    try {
      const jeton = await jetonFrais();
      const user = await auth("user", { methode: "GET", jeton });
      const totp = (user.factors || []).filter((f) => f.factor_type === "totp");
      const verifie = totp.find((f) => f.status === "verified");
      if (verifie) {
        facteurEnCours = verifie.id;
        formulaire("#f-mfa");
        $("#m-code").value = "";
        $("#m-code").focus();
        return;
      }
      // Inscriptions abandonnées : on les retire avant d'en créer une nouvelle.
      for (const f of totp) await auth(`factors/${f.id}`, { methode: "DELETE", jeton }).catch(() => {});
      const e = await auth("factors", { jeton, corps: { factor_type: "totp", friendly_name: `Console ClutchX ${new Date().toISOString().slice(0, 16)}`, issuer: "ClutchX" } });
      facteurEnCours = e.id;
      $("#i-qr").src = imageQr(e.totp.qr_code);
      $("#i-secret").textContent = e.totp.secret;
      formulaire("#f-inscription-mfa");
      $("#i-code").value = "";
      $("#i-code").focus();
    } catch (e) {
      messageConnexion(e.message);
    }
  }

  // Supabase renvoie « data:image/svg+xml;utf-8,<svg…> » sans encodage : le « # » des couleurs
  // coupe l'adresse et l'image ne s'affiche pas. On ré-encode le SVG proprement.
  function imageQr(q) {
    if (!q) return "";
    let svg = q;
    if (q.startsWith("data:")) {
      svg = q.slice(q.indexOf(",") + 1);
      if (!svg.trimStart().startsWith("<")) { try { svg = decodeURIComponent(svg); } catch { return q; } }
    }
    if (!svg.trimStart().startsWith("<")) return q;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  async function validerCode(code) {
    if (!/^\d{6}$/.test(code)) { messageConnexion("Le code fait 6 chiffres."); return; }
    try {
      const jeton = await jetonFrais();
      const ch = await auth(`factors/${facteurEnCours}/challenge`, { jeton });
      const res = await auth(`factors/${facteurEnCours}/verify`, { jeton, corps: { challenge_id: ch.id, code } });
      garder(res);
      await demarrer();
    } catch (e) {
      messageConnexion(e.message);
    }
  }

  $("#f-connexion").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const email = $("#c-email").value.trim();
    const mdp = $("#c-mdp").value;
    if (!email || !mdp) { messageConnexion("Saisis ton adresse et ton mot de passe."); return; }
    const bouton = ev.submitter;
    if (bouton) bouton.disabled = true;
    try {
      garder(await auth("token?grant_type=password", { corps: { email, password: mdp } }));
      $("#c-mdp").value = "";
      await demarrer();
    } catch (e) {
      if (e.code !== "session") messageConnexion(e.message);
    } finally {
      if (bouton) bouton.disabled = false;
    }
  });
  $("#f-mfa").addEventListener("submit", (ev) => { ev.preventDefault(); validerCode($("#m-code").value.trim()); });
  $("#f-inscription-mfa").addEventListener("submit", (ev) => { ev.preventDefault(); validerCode($("#i-code").value.trim()); });

  async function deconnexion() {
    const jeton = session?.access_token;
    oublier();
    if (jeton) auth("logout", { jeton }).catch(() => {});
    afficherConnexion("Tu es déconnecté.");
  }

  async function demarrer() {
    try {
      moi = await api("moi");
    } catch (e) {
      if (e.code === "non_staff" || e.code === "inactif") {
        const jeton = session?.access_token;
        oublier();
        if (jeton) auth("logout", { jeton }).catch(() => {});
        afficherConnexion(e.message);
      } else if (e.code !== "session") {
        afficherConnexion(e.message);
      }
      return;
    }
    if (!moi.pret) return etapeMfa();
    $("#ecran-connexion").hidden = true;
    $("#ecran-console").hidden = false;
    $("#u-email").textContent = moi.email;
    $("#u-role").textContent = moi.role === "admin" ? "Administrateur" : "Staff";
    route();
  }

  // ── Navigation ────────────────────────────────────────────────────────────
  const VUES = {
    tableau: vueTableau, licences: vueLicences, essais: vueClesEssai, anomalies: vueAnomalies, attente: vueAttente, taches: vueTaches, journal: vueJournal,
    publier: vuePublier, annonces: vueAnnonces, contenu: vueContenu, depot: vueDepot, services: vueServices,
  };
  let minuteurVue = null; // suivi en direct : arrêté à chaque changement d'écran
  let generation = 0;

  function route() {
    if (!moi?.pret) return;
    clearTimeout(minuteurVue);
    generation++;
    const [nom, arg] = (location.hash.slice(1) || "tableau").split("/");
    const vue = VUES[nom] ? nom : "tableau";
    for (const a of $$(".it")) {
      a.classList.toggle("on", a.dataset.vue === vue);
      a.toggleAttribute("aria-current", a.dataset.vue === vue);
    }
    const ct = $("#contenu");
    ct.innerHTML = `<p class="charge">Chargement…</p>`;
    VUES[vue](ct, arg ? decodeURIComponent(arg) : null).catch((e) => {
      if (e.code === "session" || e.code === "mfa_requise") return;
      ct.innerHTML = `<p class="msg">${esc(e.message)}</p>`;
    });
  }
  window.addEventListener("hashchange", route);

  function entete(titre, sousTitre, droite = "") {
    return `<div class="entete"><div class="col"><h1 class="h1">${esc(titre)}</h1>${sousTitre ? `<p class="mut">${esc(sousTitre)}</p>` : ""}</div><span class="sp"></span>${droite}</div>`;
  }

  function majCompteurAnomalies(n) {
    const b = $("#nb-anomalies");
    b.textContent = n ? String(n) : "";
    b.className = "n" + (n ? " al" : "");
  }

  // ── Tableau de bord ───────────────────────────────────────────────────────
  async function vueTableau(ct) {
    const d = await api("tableau", { jours: 30 });
    const jours = d.jours || [];
    const t = d.totaux || {};
    const somme = (k) => jours.reduce((s, j) => s + (Number(j[k]) || 0), 0);
    const cfg = d.config || {};
    majCompteurAnomalies(t.anomalies);

    const req = d.requetes_24h || {};
    const lignesReq = Object.keys(req).length
      ? Object.entries(req).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div class="kv"><span>${esc(RESULTATS[k] ?? k)}</span><b>${esc(n)}</b></div>`).join("")
      : `<p class="vide">Aucune requête de licence sur 24 h.</p>`;

    const services = ["licence", "site", "achat", "release"].map((id) => {
      const s = (d.services || []).find((x) => x.check_id === id);
      return `<div class="ligne"><div class="col"><b>${esc(SERVICES[id])}</b><span class="mut3">${esc(s?.detail ?? "Pas encore contrôlé : la surveillance démarre quand les tâches planifiées sont activées.")}</span></div>${chipEtat(s?.state)}</div>`;
    }).join("");

    ct.innerHTML = `
      ${entete("Tableau de bord", "30 derniers jours, heure de Paris.")}
      ${cfg.polar_relie ? "" : `<p class="msg info">Polar n'est pas encore relié (secret POLAR_ACCESS_TOKEN) : ventes et clés non activées restent à zéro. Les activations, refus et la surveillance fonctionnent déjà.</p>`}
      <div class="g4">
        <div class="c kpi"><span class="lbl">Ventes</span><span class="big">${somme("ventes")}</span><span class="sous">${esc(fmtMontant(somme("chiffre")))} net des remboursements</span></div>
        <div class="c kpi"><span class="lbl">Activations</span><span class="big">${somme("activations")}</span><span class="sous">${esc(t.licences ?? 0)} licences liées au total, ${esc(t.changements ?? 0)} changement(s) de carte</span></div>
        <div class="c kpi"><span class="lbl">Clés non activées</span><span class="big">${esc(t.non_activees ?? 0)}</span><span class="sous">commandes payées sans activation</span></div>
        <div class="c kpi"><span class="lbl">Anomalies ouvertes</span><span class="big">${esc(t.anomalies ?? 0)}</span><span class="sous"><a href="#anomalies" class="mut">Voir le contrôle des ventes</a></span></div>
      </div>
      <div class="g2">
        <section class="c col gap">
          <div class="row"><h2 class="h2">Par jour</h2><span class="sp"></span>
            <div class="seg" role="tablist"><button type="button" class="on" data-serie="ventes">Ventes</button><button type="button" data-serie="activations">Activations</button><button type="button" data-serie="refus">Refus autre PC</button></div></div>
          <div class="barres" id="barres"></div>
        </section>
        <section class="c col gap"><h2 class="h2">Service</h2><div class="liste">${services}</div></section>
      </div>
      <div class="g2e">
        <section class="c col gap"><h2 class="h2">Requêtes de licence, 24 h</h2><div>${lignesReq}</div></section>
        <section class="c col gap"><h2 class="h2">Réglages du SAV</h2><div>
          <div class="kv"><span>Polar relié (ventes, clés)</span>${oui(cfg.polar_relie)}</div>
          <div class="kv"><span>Mode Polar</span><b>${cfg.polar_bac_a_sable ? "Bac à sable" : "Production"}</b></div>
          <div class="kv"><span>Envoi d'e-mails</span>${oui(cfg.email_pret)}</div>
          <div class="kv"><span>Relances automatiques</span>${oui(cfg.relances_actives, "Actives", "Désactivées")}</div>
          <div class="kv"><span>Webhook des alertes</span>${oui(cfg.webhook_alertes)}</div>
          <div class="kv"><span>Webhook du rapport</span>${oui(cfg.webhook_rapport)}</div>
        </div></section>
      </div>`;

    const dessiner = (serie) => {
      const max = Math.max(1, ...jours.map((j) => Number(j[serie]) || 0));
      const zone = $("#barres", ct);
      zone.innerHTML = jours.map((j, i) => {
        const v = Number(j[serie]) || 0;
        const etiquette = i % 5 === 0 || i === jours.length - 1 ? fmtJour(j.jour).slice(0, 5) : "";
        return `<div class="b${v ? " v" : ""}" title="${esc(fmtJour(j.jour))} : ${v}">${v ? `<em>${v}</em>` : ""}<i data-h="${Math.round((v / max) * 100)}"></i><span>${esc(etiquette)}</span></div>`;
      }).join("");
      for (const b of $$("i[data-h]", zone)) b.style.height = `calc(${b.dataset.h}% - 30px)`;
    };
    dessiner("ventes");
    for (const b of $$(".seg button", ct)) {
      b.addEventListener("click", () => {
        for (const x of $$(".seg button", ct)) x.classList.toggle("on", x === b);
        dessiner(b.dataset.serie);
      });
    }
  }

  // ── Licences ──────────────────────────────────────────────────────────────
  let derniereRecherche = "";

  async function vueLicences(ct, cle) {
    ct.innerHTML = `
      ${entete("Licences", "Cherche par e-mail, clé de licence, commande Polar ou empreinte de clé.")}
      <form class="recherche" id="f-recherche" role="search">
        <svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input id="q" autocomplete="off" spellcheck="false" placeholder="jean@exemple.fr, CLUTCHX-…, identifiant de commande, empreinte" aria-label="Recherche">
        <button class="btn pri pt" type="submit">Chercher</button>
      </form>
      <section class="c" id="resultats" hidden></section>
      <div id="dossier"></div>`;
    $("#q", ct).value = derniereRecherche;
    $("#f-recherche", ct).addEventListener("submit", (ev) => { ev.preventDefault(); chercher(ct); });
    if (cle) await ouvrirDossier(ct, /^[0-9a-f]{64}$/.test(cle) ? { key_hash: cle } : { order_id: cle });
    else if (derniereRecherche) await chercher(ct);
    else $("#q", ct).focus();
  }

  async function chercher(ct) {
    const q = $("#q", ct).value.trim();
    derniereRecherche = /@|^[0-9a-f-]+$/i.test(q) ? q : ""; // jamais garder une clé en clair en mémoire
    const zone = $("#resultats", ct);
    zone.hidden = false;
    zone.innerHTML = `<p class="charge">Recherche…</p>`;
    $("#dossier", ct).innerHTML = "";
    try {
      const r = await api("chercher", { q });
      if (!r.resultats.length) { zone.innerHTML = `<p class="vide">Aucun résultat.</p>`; return; }
      zone.innerHTML = `<div class="liste">${r.resultats.map((x, i) => `
        <div class="ligne clic" data-i="${i}" tabindex="0" role="button">
          <div class="col"><b>${esc(x.email ?? (x.essai ? "Clé d'essai du staff" : "E-mail inconnu"))}</b>
            <span class="mut3">${x.order_id ? `Commande ${esc(court(x.order_id, 8))} · ` : ""}${x.key_hash ? `Clé ${esc(court(x.key_hash, 12))}` : "Sans clé"} · ${esc(fmtJour(x.date))}</span></div>
          ${chipStatut(x.statut)}
        </div>`).join("")}</div>`;
      for (const l of $$(".ligne.clic", zone)) {
        const x = r.resultats[Number(l.dataset.i)];
        const ouvrir = () => {
          for (const y of $$(".ligne.clic", zone)) y.classList.toggle("sel", y === l);
          ouvrirDossier(ct, x.key_hash ? { key_hash: x.key_hash } : { order_id: x.order_id });
        };
        l.addEventListener("click", ouvrir);
        l.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ouvrir(); } });
      }
      if (r.resultats.length === 1) $(".ligne.clic", zone).click();
    } catch (e) {
      if (e.code !== "session") zone.innerHTML = `<p class="msg">${esc(e.message)}</p>`;
    }
  }

  async function ouvrirDossier(ct, cible) {
    const zone = $("#dossier", ct);
    zone.innerHTML = `<p class="charge">Ouverture du dossier…</p>`;
    let d;
    try {
      d = await api("dossier", cible);
    } catch (e) {
      if (e.code !== "session") zone.innerHTML = `<p class="msg">${esc(e.message)}</p>`;
      return;
    }
    const cmd = d.commandes?.[0];
    const lic = d.licence;
    const essai = d.cle_essai;
    const email = cmd?.customer_email ?? lic?.customer_email ?? (essai ? "Clé d'essai du staff" : "E-mail inconnu");
    const statut = d.blocage ? "révoquée" : cmd?.status === "refunded" ? "remboursée" : lic ? (lic.status === "granted" ? "active" : "refusée par Polar") : cmd && !d.key_hash ? "sans clé" : "non activée";
    const admin = moi.role === "admin";

    const blocCommande = d.commandes?.length ? d.commandes.map((c) => `
      <div class="kv"><span>Commande</span><b class="mono">${esc(c.order_id)}</b></div>
      <div class="kv"><span>Date</span><b>${esc(fmtDate(c.created_at))}</b></div>
      <div class="kv"><span>Montant</span><b>${esc(fmtMontant(c.amount, c.currency))}${c.refunded_amount ? ` (remboursé ${esc(fmtMontant(c.refunded_amount, c.currency))})` : ""}</b></div>
      <div class="kv"><span>Statut Polar</span><b>${esc({ paid: "Payée", refunded: "Remboursée", partially_refunded: "Remboursée en partie" }[c.status] ?? c.status)}</b></div>
      <div class="kv"><span>Clé chez Polar</span><b>${esc(c.display_key ?? "—")} · ${esc({ granted: "accordée", revoked: "révoquée", disabled: "désactivée" }[c.key_status] ?? "inconnue")}</b></div>
      ${c.country ? `<div class="kv"><span>Pays</span><b>${esc(c.country)}</b></div>` : ""}`).join("")
      : essai ? `<p class="vide">Clé d'essai du staff : pas de commande Polar.</p>`
      : `<p class="vide">Aucune commande Polar connue pour cette clé${d.key_hash ? " (Polar pas encore relié, ou commande pas encore copiée)" : ""}.</p>`;

    const dep = lic?.deplacement;
    const texteDeplacement = !dep ? "—" : dep.disponible
      ? `disponible${dep.dernier ? ` (dernier le ${fmtJour(dep.dernier)})` : ""}`
      : `utilisé le ${fmtJour(dep.dernier)}, prochain possible le ${fmtJour(dep.prochain)}`;
    const blocEssai = essai ? `
      <div class="kv"><span>Clé d'essai</span><b>${esc(essai.note || "sans note")}</b></div>
      <div class="kv"><span>Échéance de l'essai</span><b>${essai.revoked ? "révoquée dans test_keys" : esc(fmtDate(essai.expires_at))}</b></div>` : "";

    const blocLicence = lic ? `
      <div class="kv"><span>PC lié (empreinte de la carte mère)</span><b class="mono">${esc(lic.board_court)}…</b></div>
      <div class="kv"><span>Première activation</span><b>${esc(fmtDate(lic.created_at))}</b></div>
      <div class="kv"><span>Dernière vérification</span><b>${esc(fmtDate(lic.last_seen_at))}</b></div>
      <div class="kv"><span>Statut Polar vu par le serveur</span><b>${esc(lic.status === "granted" ? "accordée" : "refusée")}</b></div>
      <div class="kv"><span>Compte client</span><b>${lic.compte_lie ? `lié${lic.lie_le ? ` le ${esc(fmtDate(lic.lie_le))}` : ""}` : "pas lié (ancienne activation sans compte)"}</b></div>
      <div class="kv"><span>Déplacement depuis le compte (${esc(dep?.max ?? 1)} par an)</span><b>${esc(texteDeplacement)}</b></div>
      <div class="kv"><span>Exception de changement de carte</span><b>${lic.rebind_allowed ? "autorisée, en attente" : lic.rebinds >= 1 ? `utilisée (${esc(lic.rebinds)})` : "disponible"}</b></div>
      ${blocEssai}`
      : `<p class="vide">Jamais activée : aucun PC lié.</p>`;

    const blocage = d.blocage ? `<p class="msg">Révoquée le ${esc(fmtDate(d.blocage.blocked_at))} par ${esc(d.blocage.staff_email ?? "?")} : ${esc(d.blocage.reason)}</p>` : "";

    const boutons = [];
    if (d.key_hash) {
      boutons.push(d.blocage
        ? `<button class="btn sec" data-act="reactiver">Réactiver la clé</button>`
        : `<button class="btn dgr" data-act="revoquer">Révoquer la clé</button>`);
      if (lic) {
        boutons.push(lic.rebind_allowed
          ? `<button class="btn sec" data-act="annuler_changement">Retirer le changement autorisé</button>`
          : `<button class="btn pri" data-act="autoriser_changement"${lic.rebinds >= 1 && !admin ? " disabled title=\"Exception déjà utilisée\"" : ""}>Autoriser un changement de carte mère</button>`);
      }
      if (d.commandes?.length) boutons.push(`<button class="btn sec" data-act="renvoyer_cle">Renvoyer la clé par e-mail</button>`);
    }

    const evts = d.evenements?.length ? `<table><thead><tr><th>Date</th><th>Résultat</th><th>PC</th><th>Origine</th></tr></thead><tbody>${d.evenements.map((e) => `
      <tr><td>${esc(fmtDate(e.at))}</td><td><b>${esc(RESULTATS[e.outcome] ?? e.outcome)}</b></td>
      <td><span class="mono">${esc(e.board ?? "—")}</span>${e.meme_pc === true ? " · PC lié" : e.meme_pc === false ? " · autre PC" : ""}</td>
      <td class="mono">${esc(e.origine ?? "—")}</td></tr>`).join("")}</tbody></table>`
      : `<p class="vide">Aucune requête de licence sur les 30 derniers jours.</p>`;

    const acts = d.actions?.length ? `<table><thead><tr><th>Date</th><th>Staff</th><th>Action</th><th>Détail</th></tr></thead><tbody>${d.actions.map((a) => `
      <tr><td>${esc(fmtDate(a.at))}</td><td>${esc(a.staff_email ?? "—")}</td><td><b>${esc(ACTIONS[a.action] ?? a.action)}</b>${a.ok ? "" : ` <span class="chip al nu">échec</span>`}</td><td>${esc(resume(a.detail))}</td></tr>`).join("")}</tbody></table>`
      : `<p class="vide">Aucune action du staff.</p>`;

    const anos = d.anomalies?.filter((a) => !a.resolved_at) ?? [];

    zone.innerHTML = `
      <section class="c col gap">
        <div class="row wrap"><div class="col"><h2 class="h1">${esc(email)}</h2>
          <span class="mut3">${d.key_hash ? `Empreinte de la clé <span class="mono">${esc(d.key_hash)}</span>` : "Commande sans clé de licence"}</span></div>
          <span class="sp"></span>${chipStatut(statut)}</div>
        ${blocage}
        ${anos.map((a) => `<p class="msg${a.severity === "info" ? " info" : ""}">${esc(a.detail)}</p>`).join("")}
        ${boutons.length ? `<div class="actions">${boutons.join("")}</div>` : ""}
      </section>
      <div class="g2e">
        <section class="c col gap"><h2 class="h2">Commande Polar</h2><div>${blocCommande}</div></section>
        <section class="c col gap"><h2 class="h2">Licence et PC lié</h2><div>${blocLicence}</div>
          ${d.relance ? `<div class="kv"><span>Relance « non activée »</span><b>${esc(d.relance.outcome === "sent" ? "envoyée" : "échec")} le ${esc(fmtDate(d.relance.sent_at))}</b></div>` : ""}</section>
      </div>
      <section class="c col gap"><h2 class="h2">Activations et refus</h2>${evts}</section>
      <section class="c col gap"><h2 class="h2">Journal du staff pour cette clé</h2>${acts}</section>`;

    for (const b of $$("[data-act]", zone)) b.addEventListener("click", () => agir(ct, b.dataset.act, d, admin));
    zone.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function agir(ct, act, d, admin) {
    const kh = d.key_hash;
    const rouvrir = () => ouvrirDossier(ct, { key_hash: kh });
    const defs = {
      revoquer: {
        titre: "Révoquer la clé",
        texte: "Le serveur de licences refusera cette clé, même si Polar l'accorde encore. Sous 20 minutes si ClutchX est ouvert, sinon à son prochain lancement, l'app du client crée un point de restauration, annule tous les réglages encore appliqués et revient à l'écran d'activation. Tu peux réactiver la clé ensuite, mais pas rendre ces réglages : le client devra les réappliquer. À réserver au remboursement oublié, à la fraude ou au partage établi.",
        motif: true, libelle: "Révoquer", danger: true,
      },
      reactiver: { titre: "Réactiver la clé", texte: "Retire la révocation faite depuis l'admin. Le client réactive ClutchX avec sa clé ou son compte, puis réapplique ses réglages. Si la clé est remboursée ou révoquée chez Polar, le serveur continuera de la refuser.", motif: true, libelle: "Réactiver" },
      autoriser_changement: {
        titre: "Changement de carte mère",
        texte: d.licence?.rebinds >= 1
          ? "L'exception unique a déjà servi. Seul un administrateur peut en accorder une seconde, sur preuve."
          : d.licence?.compte_lie && d.licence?.deplacement?.disponible
            ? "Le client peut encore déplacer sa licence lui-même depuis clutchx.fr/compte : propose-le d'abord (CGU, article 15). Exception unique, sur justificatif de panne : la prochaine activation, sur la nouvelle carte mère, sera acceptée une fois puis la clé y sera liée."
            : "Exception unique, sur justificatif (panne, réparation). La prochaine activation, sur la nouvelle carte mère, sera acceptée une fois puis la clé y sera liée.",
        motif: true, forcer: admin && d.licence?.rebinds >= 1, libelle: "Autoriser",
      },
      annuler_changement: { titre: "Retirer le changement autorisé", texte: "La clé restera liée à la carte mère actuelle.", motif: true, libelle: "Retirer" },
      renvoyer_cle: { titre: "Renvoyer la clé par e-mail", texte: "La clé est relue chez Polar et envoyée à l'adresse de la commande, jamais à une autre. Trois envois au plus par jour.", motif: false, libelle: "Envoyer" },
    };
    const def = defs[act];
    ouvrirModale(def, async (motif, forcer) => {
      const r = await api(act, { key_hash: kh, motif, forcer });
      toast(r.message || "Fait.");
      rouvrir();
    });
  }

  // ── Fenêtre de confirmation ───────────────────────────────────────────────
  let surConfirmation = null;
  function ouvrirModale(def, action) {
    $("#mod-titre").textContent = def.titre;
    $("#mod-texte").textContent = def.texte;
    $("#mod-champ-motif").hidden = !def.motif;
    $("#mod-motif").value = "";
    $("#mod-champ-forcer").hidden = !def.forcer;
    $("#mod-forcer").checked = false;
    $("#mod-ok").textContent = def.libelle;
    $("#mod-ok").className = "btn " + (def.danger ? "dgr" : "pri");
    $("#mod-extra").innerHTML = def.extra || "";
    $("#mod-champ-phrase").hidden = !def.phrase;
    $("#mod-phrase").value = "";
    if (def.phrase) $("#mod-phrase-lbl").textContent = `Pour confirmer, tape « ${def.phrase} »`;
    $("#mod-msg").hidden = true;
    $("#modale").hidden = false;
    surConfirmation = { def, action };
    (def.phrase ? $("#mod-phrase") : def.motif ? $("#mod-motif") : $("#mod-ok")).focus();
  }
  function fermerModale() { $("#modale").hidden = true; surConfirmation = null; }

  $("#f-modale").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!surConfirmation) return;
    const { def, action } = surConfirmation;
    const motif = $("#mod-motif").value.trim();
    if (def.motif && motif.length < 5) { montrerErreurModale("Indique un motif (5 caractères au moins)."); return; }
    const phrase = $("#mod-phrase").value;
    if (def.phrase && normaliser(phrase) !== normaliser(def.phrase)) { montrerErreurModale(`Tape exactement « ${def.phrase} ».`); return; }
    $("#mod-ok").disabled = true;
    try {
      await action(motif, $("#mod-forcer").checked, phrase);
      fermerModale();
    } catch (e) {
      if (e.code !== "session") montrerErreurModale(e.message);
    } finally {
      $("#mod-ok").disabled = false;
    }
  });
  const normaliser = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
  function montrerErreurModale(t) { const m = $("#mod-msg"); m.textContent = t; m.hidden = false; }
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !$("#modale").hidden) fermerModale(); });
  $("#modale").addEventListener("click", (ev) => { if (ev.target.id === "modale") fermerModale(); });

  // ── Anomalies ─────────────────────────────────────────────────────────────
  async function vueAnomalies(ct) {
    const d = await api("anomalies");
    const lib = d.libelles || {};
    const ouvertes = d.anomalies.filter((a) => !a.resolved_at);
    const resolues = d.anomalies.filter((a) => a.resolved_at);
    majCompteurAnomalies(ouvertes.length);
    const gravite = (s) => s === "alerte" ? `<span class="chip al">Alerte</span>` : s === "surveiller" ? `<span class="chip am">À surveiller</span>` : `<span class="chip nu">Information</span>`;
    const ligne = (a) => {
      const cible = a.key_hash || a.order_id;
      return `<div class="ligne"><div class="col"><b>${esc(lib[a.kind] ?? a.kind)}</b>
        <span class="mut">${esc(a.detail)}</span>
        <span class="mut3">${a.customer_email ? `${esc(a.customer_email)} · ` : ""}vue depuis le ${esc(fmtJour(a.first_seen))}${a.resolved_at ? ` · résolue le ${esc(fmtJour(a.resolved_at))}` : ""}</span></div>
        ${a.resolved_at ? "" : gravite(a.severity)}
        ${cible ? `<a class="btn sec pt" href="#licences/${esc(encodeURIComponent(cible))}">Dossier</a>` : ""}</div>`;
    };
    ct.innerHTML = `
      ${entete("Anomalies", "Contrôle des ventes, chaque jour à 07:15 (Paris, hiver). Une anomalie se ferme seule quand sa cause disparaît.")}
      <section class="c col gap"><h2 class="h2">Ouvertes</h2><div class="liste">${ouvertes.length ? ouvertes.map(ligne).join("") : `<p class="vide">Aucune anomalie ouverte.</p>`}</div></section>
      <section class="c col gap"><h2 class="h2">Résolues ces 14 derniers jours</h2><div class="liste">${resolues.length ? resolues.map(ligne).join("") : `<p class="vide">Rien de résolu récemment.</p>`}</div></section>`;
  }

  // ── Tâches planifiées ─────────────────────────────────────────────────────
  async function vueTaches(ct) {
    const d = await api("taches");
    const admin = moi.role === "admin";
    const derniere = (id) => d.executions.find((x) => x.task === id);
    const lignes = d.taches.map((t) => {
      const x = derniere(t.id);
      const etat = !x ? `<span class="chip nu">Jamais lancée</span>` : x.ok ? `<span class="chip ok">Réussie</span>` : `<span class="chip al">Échec</span>`;
      return `<tr><td><b>${esc(TACHES[t.id] ?? t.id)}</b><br><span class="mut3">${esc(t.role)}</span></td>
        <td>${esc(t.horaire)}</td>
        <td>${etat}<br><span class="mut3">${x ? esc(fmtDate(x.at)) : ""}</span></td>
        <td>${x ? esc(resume(x.summary).slice(0, 400)) : ""}</td>
        <td>${admin ? `<button class="btn sec pt" data-tache="${esc(t.id)}">Lancer</button>` : ""}</td></tr>`;
    }).join("");
    const cfg = d.config || {};
    ct.innerHTML = `
      ${entete("Tâches planifiées", "pg_cron appelle la fonction « sav » ; alertes et rapport partent sur les webhooks Discord du staff.")}
      <section class="c"><table><thead><tr><th>Tâche</th><th>Horaire</th><th>Dernière exécution</th><th>Résumé</th><th></th></tr></thead><tbody>${lignes}</tbody></table></section>
      <div class="g2e">
        <section class="c col gap"><h2 class="h2">Surveillance</h2><div class="liste">${["licence", "site", "achat", "release"].map((id) => {
          const s = d.services.find((x) => x.check_id === id);
          return `<div class="ligne"><div class="col"><b>${esc(SERVICES[id])}</b><span class="mut3">${esc(s?.detail ?? "Pas encore contrôlé.")}${s ? ` · depuis le ${esc(fmtDate(s.since))}` : ""}</span></div>${chipEtat(s?.state)}</div>`;
        }).join("")}</div></section>
        <section class="c col gap"><h2 class="h2">Ce qui manque</h2><div>
          <div class="kv"><span>POLAR_ACCESS_TOKEN</span>${oui(cfg.polar_relie)}</div>
          <div class="kv"><span>DISCORD_WEBHOOK_ALERTES</span>${oui(cfg.webhook_alertes)}</div>
          <div class="kv"><span>DISCORD_WEBHOOK_RAPPORT</span>${oui(cfg.webhook_rapport)}</div>
          <div class="kv"><span>Envoi d'e-mails</span>${cfg.email_pret ? oui(true) : `<b>${esc((cfg.email_manque || []).join(", "))}</b>`}</div>
          <div class="kv"><span>Relances automatiques</span>${oui(cfg.relances_actives, "Actives", "Désactivées")}</div>
          <p class="mut3">Où les régler : docs/ADMIN.md, section « Secrets ».</p>
        </div></section>
      </div>
      <section class="c col gap"><h2 class="h2">Historique</h2>${d.executions.length ? `<table><thead><tr><th>Date</th><th>Tâche</th><th>Durée</th><th>Résumé</th></tr></thead><tbody>${d.executions.slice(0, 40).map((x) => `
        <tr><td>${esc(fmtDate(x.at))}</td><td><b>${esc(TACHES[x.task] ?? x.task)}</b> ${x.ok ? "" : `<span class="chip al nu">échec</span>`}</td><td>${esc(((x.ms || 0) / 1000).toFixed(1))} s</td><td>${esc(resume(x.summary).slice(0, 300))}</td></tr>`).join("")}</tbody></table>` : `<p class="vide">Aucune exécution pour l'instant.</p>`}</section>`;
    for (const b of $$("[data-tache]", ct)) {
      b.addEventListener("click", async () => {
        b.disabled = true;
        b.textContent = "En cours…";
        try {
          const r = await api("lancer_tache", { task: b.dataset.tache });
          toast(r.ok ? `${TACHES[r.tache]} : terminée.` : `${TACHES[r.tache]} : échec.`, !r.ok);
          route();
        } catch (e) {
          if (e.code !== "session") toast(e.message, true);
          b.disabled = false;
          b.textContent = "Lancer";
        }
      });
    }
  }

  // ── Liste d'attente de la v1 ──────────────────────────────────────────────
  async function vueAttente(ct) {
    if (!estAdmin()) { ct.innerHTML = `${entete("Liste d'attente", "")}${reserveAdmin}`; return; }
    const d = await api("liste_attente");
    const c = d.chiffres || {};
    ct.innerHTML = `
      ${entete("Liste d'attente", "Inscriptions du site avant la v1, avec double confirmation. L'export ne garde que les adresses confirmées et non désinscrites.",
        `<button class="btn pri pt" type="button" id="exporter"${c.a_prevenir ? "" : " disabled"}>Exporter en CSV</button>`)}
      <div class="g4">
        <div class="c kpi"><span class="lbl">À prévenir</span><span class="big">${esc(c.a_prevenir ?? 0)}</span><span class="sous">dont ${esc(c.a_prevenir_en ?? 0)} en anglais</span></div>
        <div class="c kpi"><span class="lbl">Confirmées</span><span class="big">${esc(c.confirmees ?? 0)}</span><span class="sous">lien de confirmation ouvert</span></div>
        <div class="c kpi"><span class="lbl">En attente</span><span class="big">${esc(c.en_attente ?? 0)}</span><span class="sous">effacées après 30 jours sans confirmation</span></div>
        <div class="c kpi"><span class="lbl">Désinscrites</span><span class="big">${esc(c.desinscrites ?? 0)}</span><span class="sous">exclues de l'export</span></div>
      </div>
      <p class="msg info">Chaque export est écrit au journal du staff. Le fichier contient des données personnelles : ne le garde pas plus longtemps que l'envoi de l'annonce.</p>`;
    const b = $("#exporter");
    b.addEventListener("click", async () => {
      b.disabled = true;
      try {
        const r = await api("liste_attente", { export: true });
        const url = URL.createObjectURL(new Blob(["\ufeff" + r.csv], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `clutchx-liste-attente-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(`${r.chiffres?.a_prevenir ?? 0} adresse(s) exportée(s).`);
      } catch (e) {
        if (e.code !== "session") toast(e.message, true);
      } finally {
        b.disabled = false;
      }
    });
  }

  // ── Clés d'essai du staff ─────────────────────────────────────────────────
  // Table test_keys, lue et modifiée par la fonction « console » (clé service) : jamais par l'API publique.
  // La clé entière n'est montrée qu'une fois, juste après sa création ; la liste n'en garde que la fin.
  const ETATS_ESSAI = { active: "ok", "expirée": "am", "révoquée": "al" };
  let cleRevelee = null; // { id, cle, expire_le } : affichée tant qu'on ne l'a pas masquée ou quitté l'écran

  async function vueClesEssai(ct) {
    if (!estAdmin()) { cleRevelee = null; ct.innerHTML = `${entete("Clés d'essai", "")}${reserveAdmin}`; return; }
    const gen = generation;
    const d = await api("cles_essai");
    if (!toujours(gen)) return;
    const plein = d.actives >= d.max;
    const durees = (d.durees || [7, 30, 90]).map((j) => `<option value="${esc(j)}"${j === d.duree_defaut ? " selected" : ""}>${esc(j)} jours</option>`).join("");
    const licence = (l) => !l ? `<span class="mut3">Pas encore activée</span>`
      : `<span>Activée le ${esc(fmtJour(l.activee_le))}${l.vue_le ? ` · vue le ${esc(fmtDate(l.vue_le))}` : ""}</span>
         <span class="mut3">${l.pc_lie ? "PC lié" : "PC libéré"}${l.compte_lie ? " · compte client lié" : ""}${l.bloquee ? " · révoquée dans le dossier" : ""}</span>
         <a class="mut3" href="#licences/${esc(l.key_hash)}">Ouvrir le dossier</a>`;
    const lignesCles = d.cles.map((k) => `
      <tr><td><span class="mono" style="white-space:nowrap">…${esc(k.fin)}</span></td>
        <td>${esc(k.note)}<br><span class="mut3">créée le ${esc(fmtJour(k.creee_le))}</span></td>
        <td><span class="chip ${ETATS_ESSAI[k.etat] ?? "nu"}">${esc(k.etat)}</span></td>
        <td>${esc(fmtJour(k.expire_le))}</td>
        <td><div class="col">${licence(k.licence)}</div></td>
        <td>${k.etat === "révoquée" ? "" : `<div class="actions"><button class="btn sec pt" type="button" data-prolonger="${esc(k.id)}" data-fin="${esc(k.fin)}">Prolonger</button><button class="btn sec pt" type="button" data-revoquer="${esc(k.id)}" data-fin="${esc(k.fin)}" data-activee="${k.licence ? "1" : ""}">Révoquer</button></div>`}</td></tr>`).join("");
    const revelee = cleRevelee ? `
      <section class="c col gap" id="essai-revelee">
        <h2 class="h2">Nouvelle clé, à copier maintenant</h2>
        <div class="row wrap"><span class="mono" id="essai-cle" style="font-size:15px">${esc(cleRevelee.cle)}</span><span class="sp"></span>
          <button class="btn pri pt" type="button" id="essai-copier">Copier</button></div>
        <p class="msg info">Elle ne sera plus affichée : seule sa fin reste visible dans la liste. Valable jusqu'au ${esc(fmtJour(cleRevelee.expire_le))}. Transmets-la par un canal privé, jamais dans un salon public.</p>
        <div class="row fin"><button class="btn sec pt" type="button" id="essai-masquer">C'est noté, masquer</button></div>
      </section>` : "";

    ct.innerHTML = `
      ${entete("Clés d'essai", "Pour essayer ClutchX sur un vrai PC sans passer par Polar. Une clé d'essai se comporte comme une clé vendue : liée à la carte mère, révocable, écrite au journal.")}
      ${revelee}
      <div class="g2e">
        <section class="c col gap"><h2 class="h2">Créer une clé</h2>
          <form id="f-essai" class="col gap" novalidate>
            <label class="champ"><span>Note (pour qui, pour quel PC)</span><input id="essai-note" maxlength="120" autocomplete="off" placeholder="PC de jeu du propriétaire"></label>
            <label class="champ"><span>Durée</span><select id="essai-duree">${durees}</select></label>
            <p id="essai-msg" class="msg" role="alert" hidden></p>
            <div class="row fin"><button class="btn pri" type="submit" id="essai-creer"${plein ? " disabled" : ""}>Créer la clé</button></div>
          </form></section>
        <section class="c col gap"><h2 class="h2">Règles</h2><div>
          <div class="kv"><span>Clés actives</span><b>${esc(d.actives)} sur ${esc(d.max)}</b></div>
          <div class="kv"><span>Durées possibles</span><b>${esc((d.durees || []).join(", "))} jours</b></div>
          <div class="kv"><span>Échéance la plus lointaine</span><b>${esc(d.horizon_jours)} jours</b></div>
          <p class="mut3">${plein ? "Plafond atteint : révoque une clé qui ne sert plus avant d'en créer une." : "Révoquer est définitif : la clé reste dans la liste, refusée par le serveur."}</p>
        </div></section>
      </div>
      <section class="c col gap"><h2 class="h2">Toutes les clés</h2>${d.cles.length
        ? `<table><thead><tr><th>Clé</th><th>Note</th><th>État</th><th>Échéance</th><th>Licence</th><th></th></tr></thead><tbody>${lignesCles}</tbody></table>`
        : `<p class="vide">Aucune clé d'essai pour l'instant.</p>`}</section>`;

    $("#essai-copier", ct)?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(cleRevelee.cle);
        toast("Clé copiée.");
      } catch {
        const plage = document.createRange();
        plage.selectNodeContents($("#essai-cle", ct));
        const sel = getSelection();
        sel.empty();
        sel.addRange(plage);
        toast("Copie automatique impossible : la clé est sélectionnée, copie-la au clavier.", true);
      }
    });
    $("#essai-masquer", ct)?.addEventListener("click", () => { cleRevelee = null; route(); });

    $("#f-essai", ct).addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const msg = $("#essai-msg", ct);
      const note = $("#essai-note", ct).value.trim();
      if (note.length < 3) { msg.textContent = "Indique une note (3 caractères au moins) : pour qui, pour quel PC."; msg.hidden = false; return; }
      const b = $("#essai-creer", ct);
      b.disabled = true;
      try {
        const r = await api("cle_essai_creer", { note, duree: Number($("#essai-duree", ct).value) });
        cleRevelee = { id: r.id, cle: r.cle, expire_le: r.expire_le };
        toast(r.message || "Clé créée.");
        route();
      } catch (e) {
        if (e.code !== "session") { msg.textContent = e.message; msg.hidden = false; }
        b.disabled = false;
      }
    });

    for (const b of $$("[data-prolonger]", ct)) {
      b.addEventListener("click", () => ouvrirModale({
        titre: `Prolonger la clé …${b.dataset.fin}`,
        texte: "La durée s'ajoute à l'échéance actuelle, ou à aujourd'hui si la clé a expiré.",
        extra: `<label class="champ"><span>Durée ajoutée</span><select id="mod-duree">${durees}</select></label>`,
        motif: false, libelle: "Prolonger",
      }, async () => {
        const r = await api("cle_essai_prolonger", { id: b.dataset.prolonger, duree: Number($("#mod-duree").value) });
        toast(r.message || "Clé prolongée.");
        route();
      }));
    }
    for (const b of $$("[data-revoquer]", ct)) {
      b.addEventListener("click", () => ouvrirModale({
        titre: `Révoquer la clé …${b.dataset.fin}`,
        texte: (b.dataset.activee
          ? "Le serveur refusera cette clé dès maintenant. Sous 20 minutes si ClutchX est ouvert, sinon à son prochain lancement, l'app du PC d'essai annule tous les réglages encore appliqués et revient à l'écran d'activation. "
          : "Le serveur refusera cette clé dès maintenant ; elle n'a encore été activée sur aucun PC. ")
          + "C'est définitif : pour reprendre l'essai, crée une nouvelle clé.",
        motif: true, libelle: "Révoquer", danger: true,
      }, async (motif) => {
        const r = await api("cle_essai_revoquer", { id: b.dataset.revoquer, motif });
        toast(r.message || "Clé révoquée.");
        route();
      }));
    }
  }


  // ── Journal du staff ──────────────────────────────────────────────────────
  async function vueJournal(ct) {
    const d = await api("journal", { limite: 300 });
    ct.innerHTML = `
      ${entete("Journal du staff", "Chaque recherche, consultation et action (licences, publications, annonces, site, fusions), en ajout seul : rien ne peut y être modifié ni effacé.")}
      <section class="c">${d.actions.length ? `<table><thead><tr><th>Date</th><th>Staff</th><th>Action</th><th>Clé</th><th>Détail</th></tr></thead><tbody>${d.actions.map((a) => `
        <tr><td>${esc(fmtDate(a.at))}</td><td>${esc(a.staff_email ?? "—")}</td>
        <td><b>${esc(ACTIONS[a.action] ?? a.action)}</b>${a.ok ? "" : ` <span class="chip al nu">échec</span>`}</td>
        <td>${a.key_hash ? `<a class="mono" href="#licences/${esc(a.key_hash)}">${esc(court(a.key_hash, 12))}</a>` : "—"}</td>
        <td>${esc(resume(a.detail))}</td></tr>`).join("")}</tbody></table>` : `<p class="vide">Journal vide.</p>`}</section>`;
  }

  // ── Outils communs de l'administration ────────────────────────────────────
  const estAdmin = () => moi?.role === "admin";
  const toujours = (gen) => gen === generation; // l'écran n'a pas changé entre-temps
  const NOMS_RUN = {
    "publier.yml": "Préparation", "approuver.yml": "Approbation", "diffuser.yml": "Diffusion",
    "retirer.yml": "Retrait", "emails-suite.yml": "Envoi des e-mails",
  };
  function chipRun(statut, conclusion) {
    if (statut && statut !== "completed") {
      return `<span class="chip am">${["queued", "waiting", "pending", "requested"].includes(statut) ? "En attente" : "En cours"}</span>`;
    }
    return {
      success: `<span class="chip ok">Réussi</span>`, failure: `<span class="chip al">Échec</span>`,
      timed_out: `<span class="chip al">Délai dépassé</span>`, startup_failure: `<span class="chip al">Échec au démarrage</span>`,
      cancelled: `<span class="chip nu">Annulé</span>`, skipped: `<span class="chip nu">Ignoré</span>`,
      action_required: `<span class="chip am">Action requise</span>`,
    }[conclusion] ?? `<span class="chip nu">${esc(conclusion ?? "—")}</span>`;
  }
  const lienGithub = (url, texte = "Ouvrir sur GitHub") =>
    url && /^https:\/\/github\.com\//.test(url) ? `<a class="btn gh pt" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(texte)}</a>` : "";
  const sansJeton = (d) => `<p class="msg info">Le jeton GitHub de l'administration n'est pas encore déposé (${esc((d.manque || ["GITHUB_ADMIN_TOKEN"]).join(", "))}). Voir docs/ADMIN.md, section « Secrets ».</p>`;
  const reserveAdmin = `<p class="msg info">Réservé aux administrateurs.</p>`;
  const lignes = (t) => String(t ?? "").split(/\r?\n/).map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
  const versionSaisie = (v) => String(v ?? "").trim().replace(/^v/i, "").replace(/\s+/g, "");
  const relancerPlusTard = (ms = 5000) => { const gen = generation; setTimeout(() => { if (toujours(gen)) route(); }, ms); };

  // Suivi en direct d'une exécution GitHub Actions : étapes relues toutes les 5 secondes.
  async function suivre(zone, id, depot = "clutchx") {
    const gen = generation;
    const tour = async () => {
      if (!toujours(gen) || !zone.isConnected) return;
      let d;
      try {
        d = await api("execution", { id, depot });
      } catch (e) {
        if (e.code !== "session") zone.innerHTML = `<p class="msg">${esc(e.message)}</p>`;
        return;
      }
      if (!toujours(gen) || !zone.isConnected) return;
      const x = d.execution;
      const etat = (s) => s.statut !== "completed" ? (s.statut === "in_progress" ? "cours" : "attente")
        : s.conclusion === "success" ? "fait" : s.conclusion === "skipped" ? "saute" : "rate";
      zone.innerHTML = `
        <div class="row wrap"><div class="col"><h2 class="h2">${esc(NOMS_RUN[x.fichier] ?? x.nom)}</h2>
          <span class="mut3">${esc(x.titre)} · ${esc(fmtDate(x.debut))}${x.acteur ? ` · ${esc(x.acteur)}` : ""}${x.statut !== "completed" ? " · actualisé toutes les 5 s" : ""}</span></div>
          <span class="sp"></span>${chipRun(x.statut, x.conclusion)}${lienGithub(x.url)}</div>
        ${d.jobs.length ? d.jobs.map((j) => `<div class="job"><div class="row"><b>${esc(j.nom)}</b><span class="sp"></span>${chipRun(j.statut, j.conclusion)}</div>
          <ol class="etapes">${j.etapes.map((s) => `<li class="${etat(s)}">${esc(s.nom)}</li>`).join("")}</ol></div>`).join("")
          : `<p class="vide">Les étapes s'afficheront au démarrage de l'exécution.</p>`}`;
      if (x.statut !== "completed") minuteurVue = setTimeout(tour, 5000);
    };
    zone.hidden = false;
    zone.innerHTML = `<p class="charge">Lecture des étapes…</p>`;
    await tour();
  }

  function brancherSuivi(ct, executions) {
    const zone = $("#suivi", ct);
    for (const l of $$("[data-run]", ct)) {
      const ouvrir = () => {
        for (const y of $$("[data-run]", ct)) y.classList.toggle("sel", y === l);
        suivre(zone, Number(l.dataset.run), l.dataset.depot || "clutchx");
        zone.scrollIntoView({ behavior: "smooth", block: "start" });
      };
      l.addEventListener("click", ouvrir);
      l.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ouvrir(); } });
    }
    const enCours = executions.find((x) => x.statut !== "completed");
    if (enCours) {
      $(`[data-run="${enCours.id}"]`, ct)?.classList.add("sel");
      suivre(zone, enCours.id);
    }
  }

  // ── Publier une version ───────────────────────────────────────────────────
  async function vuePublier(ct) {
    const d = await api("publications");
    if (!d.configure) { ct.innerHTML = entete("Publier une version", "") + sansJeton(d); return; }
    const adm = estAdmin();
    const enLigne = d.versions.filter((v) => !v.retiree);
    const derniere = enLigne[0]?.version;

    const tickets = d.tickets.map((t) => `
      <section class="c col gap attente-approbation">
        <div class="row wrap"><div class="col"><h2 class="h2">${esc(t.titre)}</h2>
          <span class="mut3">Préparation terminée, en attente de ton approbation depuis le ${esc(fmtDate(t.ouvert_le))} · ticket n° ${esc(t.numero)}</span></div>
          <span class="sp"></span>${lienGithub(t.url, "Voir le ticket")}</div>
        <div class="apercu">${esc(t.corps)}</div>
        ${adm ? `<div class="actions"><button class="btn pri" data-approuver="${esc(t.numero)}" data-version="${esc(t.version)}">Approuver et diffuser</button>
          <button class="btn dgr" data-abandonner="${esc(t.numero)}" data-version="${esc(t.version)}">Abandonner</button></div>` : ""}
      </section>`).join("");

    const runs = d.executions.length ? `<div class="liste">${d.executions.map((x) => `
      <div class="ligne clic" data-run="${esc(x.id)}" tabindex="0" role="button"><div class="col"><b>${esc(NOMS_RUN[x.fichier] ?? x.nom)}</b>
        <span class="mut3">${esc(x.titre)} · ${esc(fmtDate(x.debut))}</span></div>${chipRun(x.statut, x.conclusion)}</div>`).join("")}</div>`
      : `<p class="vide">Aucune publication pour l'instant.</p>`;

    ct.innerHTML = `
      ${entete("Publier une version", "Préparation (tests, compilation signée, aperçu), puis ton approbation, puis diffusion : app, site, Discord et e-mail.")}
      ${d.workflows_absents?.length ? `<p class="msg">Workflows absents de main : ${esc(d.workflows_absents.join(", "))}. La publication unifiée doit d'abord être fusionnée.</p>` : ""}
      ${tickets}
      <div class="g2">
        <section class="c col gap">
          <h2 class="h2">Nouvelle version</h2>
          ${adm ? `<form id="f-publier" class="col gap" novalidate>
            <label class="champ"><span>Numéro${derniere ? ` (dernière en ligne : ${esc(derniere)})` : ""}</span><input id="p-version" placeholder="1.0.1" autocomplete="off" spellcheck="false"></label>
            <div class="g2e">
              <label class="champ"><span>Nouveautés en français, une par ligne (8 au plus)</span><textarea id="p-fr" rows="6"></textarea></label>
              <label class="champ"><span>En anglais, dans le même ordre</span><textarea id="p-en" rows="6"></textarea></label>
            </div>
            <label class="case"><input type="checkbox" id="p-obligatoire"> <span>Mise à jour obligatoire (correctif de sécurité ou de licence)</span></label>
            <label class="case"><input type="checkbox" id="p-essai" checked> <span>Essai à blanc : tout est préparé et vérifié, rien n'est envoyé</span></label>
            <div class="row"><span class="sp"></span><button class="btn pri" type="submit">Lancer la préparation</button></div>
          </form>` : reserveAdmin}
        </section>
        <section class="c col gap"><h2 class="h2">Dernières exécutions</h2>${runs}</section>
      </div>
      <section class="c col gap" id="suivi" hidden></section>
      <section class="c col gap">
        <h2 class="h2">Retirer une version</h2>
        <p class="mut">La version quitte le site et le flux de mise à jour ; l'app reste sur ce qu'elle a. Message correctif facultatif, affiché dans l'app et envoyé par e-mail si tu le demandes.</p>
        ${!adm ? reserveAdmin : enLigne.length ? `<form id="f-retirer" class="col gap" novalidate>
          <label class="champ"><span>Version</span><select id="r-version">${enLigne.map((v) => `<option value="${esc(v.version)}">${esc(v.version)}${v.date ? ` · ${esc(v.date)}` : ""}</option>`).join("")}</select></label>
          <div class="g2e">
            <label class="champ"><span>Message en français (facultatif)</span><textarea id="r-fr" rows="3" maxlength="1000"></textarea></label>
            <label class="champ"><span>En anglais</span><textarea id="r-en" rows="3" maxlength="1000"></textarea></label>
          </div>
          <label class="case"><input type="checkbox" id="r-email"> <span>Prévenir les clients par e-mail (désinscriptions respectées)</span></label>
          <label class="case"><input type="checkbox" id="r-essai" checked> <span>Essai à blanc</span></label>
          <div class="row"><span class="sp"></span><button class="btn dgr" type="submit">Retirer la version</button></div>
        </form>` : `<p class="vide">Aucune version en ligne.</p>`}
      </section>`;

    brancherSuivi(ct, d.executions);

    $("#f-publier", ct)?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const version = versionSaisie($("#p-version", ct).value);
      const fr = lignes($("#p-fr", ct).value);
      const en = lignes($("#p-en", ct).value);
      const essai = $("#p-essai", ct).checked;
      const obligatoire = $("#p-obligatoire", ct).checked;
      if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) { toast("Numéro de version invalide (attendu : 1.0.1).", true); return; }
      if (!fr.length || fr.length !== en.length) { toast("Autant de nouveautés en français qu'en anglais, une par ligne.", true); return; }
      ouvrirModale({
        titre: essai ? `Essai à blanc de la version ${version}` : `Préparer la version ${version}`,
        texte: essai
          ? "Tests, compilation, signature et aperçu, sans rien envoyer ni publier. Compte 20 à 30 minutes."
          : "Tests, compilation signée et aperçu (20 à 30 minutes). Un ticket d'approbation s'ouvre ensuite : rien ne part avant que tu l'approuves ici.",
        extra: `<div class="apercu">${esc(fr.map((l) => `• ${l}`).join("\n"))}${obligatoire ? "\n\nMise à jour obligatoire." : ""}</div>`,
        phrase: essai ? null : `PUBLIER ${version}`, libelle: essai ? "Lancer l'essai" : "Lancer la préparation",
      }, async (_m, _f, confirmation) => {
        const r = await api("publier", { version, nouveautes_fr: fr, nouveautes_en: en, obligatoire, essai, confirmation });
        toast(r.message);
        relancerPlusTard();
      });
    });

    for (const b of $$("[data-approuver]", ct)) {
      b.addEventListener("click", () => ouvrirModale({
        titre: `Approuver la version ${b.dataset.version}`,
        texte: "Diffuse la préparation vérifiée : publication GitHub, flux de mise à jour de l'app, site, annonce Discord et e-mails aux clients. Une fois lancée, la diffusion ne s'annule pas ; la version pourra être retirée.",
        phrase: `APPROUVER ${b.dataset.version}`, libelle: "Approuver et diffuser",
      }, async (_m, _f, confirmation) => {
        const r = await api("approuver", { ticket: Number(b.dataset.approuver), confirmation });
        toast(r.message);
        relancerPlusTard(6000);
      }));
    }
    for (const b of $$("[data-abandonner]", ct)) {
      b.addEventListener("click", () => ouvrirModale({
        titre: `Abandonner la version ${b.dataset.version}`,
        texte: "Ferme le ticket d'approbation : rien n'est publié ni envoyé. La préparation reste consultable sur GitHub.",
        libelle: "Abandonner", danger: true,
      }, async () => {
        const r = await api("abandonner", { ticket: Number(b.dataset.abandonner) });
        toast(r.message);
        relancerPlusTard(4000);
      }));
    }

    $("#f-retirer", ct)?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const version = $("#r-version", ct).value;
      const essai = $("#r-essai", ct).checked;
      const email = $("#r-email", ct).checked;
      const message_fr = $("#r-fr", ct).value.trim();
      const message_en = $("#r-en", ct).value.trim();
      if (email && !message_fr) { toast("Un e-mail correctif demande un message en français.", true); return; }
      ouvrirModale({
        titre: essai ? `Essai à blanc du retrait de ${version}` : `Retirer la version ${version}`,
        texte: essai ? "Montre ce que ferait le retrait, sans rien modifier." : `La version ${version} quitte le site et le flux de mise à jour${email ? ", et les clients sont prévenus par e-mail" : ""}.`,
        phrase: essai ? null : `RETIRER ${version}`, libelle: essai ? "Lancer l'essai" : "Retirer", danger: !essai,
      }, async (_m, _f, confirmation) => {
        const r = await api("retirer", { version, message_fr, message_en, email, essai, confirmation });
        toast(r.message);
        relancerPlusTard();
      });
    });
  }

  // ── Annonces ──────────────────────────────────────────────────────────────
  async function vueAnnonces(ct) {
    if (!estAdmin()) { ct.innerHTML = entete("Annonces", "") + reserveAdmin; return; }
    const d = await api("annonce_apercu");
    const n = d.destinataires || {};
    ct.innerHTML = `
      ${entete("Annonces", "Un message aux clients, sur Discord et par e-mail. Les e-mails partent dans la limite du quota du jour ; le reste part les matins suivants.")}
      <div class="g2">
        <section class="c col gap">
          <form id="f-annonce" class="col gap" novalidate>
            <label class="champ"><span>Titre</span><input id="a-titre" maxlength="120" autocomplete="off"></label>
            <label class="champ"><span>Texte en français</span><textarea id="a-fr" rows="7" maxlength="3500"></textarea></label>
            <label class="champ"><span>Texte en anglais (exigé pour l'e-mail)</span><textarea id="a-en" rows="5" maxlength="3500"></textarea></label>
            <label class="case"><input type="checkbox" id="a-discord"${d.discord_pret ? " checked" : " disabled"}> <span>Discord${d.discord_pret ? (d.role_client ? ", avec mention du rôle client" : ", sans mention") : " : webhook DISCORD_WEBHOOK_ANNONCES à déposer"}</span></label>
            <label class="case"><input type="checkbox" id="a-email"${d.email_pret ? "" : " disabled"}> <span>E-mail à ${esc(n.aEnvoyer ?? 0)} client(s)${d.email_pret ? "" : " : indisponible (jeton GitHub ou tables e-mail manquants)"}</span></label>
            <div class="row"><button class="btn sec" type="button" id="a-apercu">Aperçu</button><span class="sp"></span><button class="btn pri" type="submit">Envoyer</button></div>
          </form>
        </section>
        <section class="c col gap"><h2 class="h2">Destinataires</h2><div>
          <div class="kv"><span>Clients avec une licence active</span><b>${esc(n.total ?? 0)}</b></div>
          <div class="kv"><span>Désinscrits, exclus</span><b>${esc(n.desinscrits ?? 0)}</b></div>
          <div class="kv"><span>Recevront l'e-mail</span><b>${esc(n.aEnvoyer ?? 0)}</b></div>
          <div class="kv"><span>Salon Discord des annonces</span>${oui(d.discord_pret)}</div>
          <div class="kv"><span>Rôle mentionné</span><b>${d.role_client ? "Client vérifié" : "aucun"}</b></div>
        </div><p class="mut3">Chaque e-mail porte un lien de désinscription personnel. Jamais de mention @everyone sur Discord.</p></section>
      </div>
      <section class="c col gap" id="a-resultat" hidden></section>`;

    const lire = () => ({
      titre: $("#a-titre", ct).value.trim(), texte_fr: $("#a-fr", ct).value.trim(), texte_en: $("#a-en", ct).value.trim(),
      discord: $("#a-discord", ct).checked, email: $("#a-email", ct).checked,
    });
    const zone = $("#a-resultat", ct);
    $("#a-apercu", ct).addEventListener("click", async (ev) => {
      const b = ev.currentTarget;
      b.disabled = true;
      try {
        const r = await api("annonce", { ...lire(), essai: true });
        const e = r.discord?.embeds?.[0];
        zone.hidden = false;
        zone.innerHTML = `<h2 class="h2">Aperçu</h2>
          ${lire().discord && e ? `<div class="discord"><span class="mut3">Discord${r.discord.content ? " · mention du rôle client" : ""}</span><b>${esc(e.title)}</b><div class="pre">${esc(e.description)}</div></div>` : ""}
          ${lire().email ? `<div class="col gap"><span class="mut3">E-mail · ${esc(r.email.sujet)} · ${esc(r.destinataires?.aEnvoyer ?? 0)} destinataire(s)</span><div class="apercu">${esc(r.email.texte)}</div></div>` : ""}`;
      } catch (e) {
        if (e.code !== "session") toast(e.message, true);
      } finally {
        b.disabled = false;
      }
    });
    $("#f-annonce", ct).addEventListener("submit", (ev) => {
      ev.preventDefault();
      const a = lire();
      if (!a.discord && !a.email) { toast("Choisis au moins un canal.", true); return; }
      const canaux = [a.discord ? "le salon Discord des annonces" : "", a.email ? `${n.aEnvoyer ?? 0} client(s) par e-mail` : ""].filter(Boolean).join(" et ");
      ouvrirModale({
        titre: "Envoyer l'annonce à tous", texte: `« ${a.titre} » part vers ${canaux}. Un envoi ne se rattrape pas.`,
        phrase: "ENVOYER A TOUS", libelle: "Envoyer",
      }, async (_m, _f, confirmation) => {
        const r = await api("annonce", { ...a, confirmation });
        toast(r.message || "Envoyé.", r.fait === false);
        zone.hidden = false;
        zone.innerHTML = `<h2 class="h2">Envoi</h2><p class="${r.fait === false ? "msg" : "mut"}">${esc(r.message)}</p>`;
      });
    });
  }

  // ── Contenu du site ───────────────────────────────────────────────────────
  function ecart(avant, apres) {
    const a = avant.split("\n");
    const b = apres.split("\n");
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    let j = 0;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return { ligne: i + 1, retirees: a.slice(i, a.length - j), ajoutees: b.slice(i, b.length - j) };
  }

  const LIBELLES_FICHIERS = { "site/versions.json": "Journal des versions (page Nouveautés)", "site/config.json": "Réglages du site (adresses, éditeur, prix)" };

  async function vueContenu(ct) {
    if (!estAdmin()) { ct.innerHTML = entete("Contenu du site", "") + reserveAdmin; return; }
    const d = await api("contenu_liste");
    if (!d.configure) { ct.innerHTML = entete("Contenu du site", "") + sansJeton(d); return; }
    const nom = (c) => LIBELLES_FICHIERS[c] ?? c.replace(/^site\/src\//, "").replace(/^(fr|en)\//, (m, l) => `${l.toUpperCase()} · `);
    ct.innerHTML = `
      ${entete("Contenu du site", "Pages FR et EN, journal des versions et réglages. Chaque enregistrement est un commit sur le dépôt, puis le site se republie.")}
      <div class="g-edit">
        <section class="c col gap fichiers">
          <input id="filtre" class="filtre" placeholder="Filtrer les fichiers" autocomplete="off" spellcheck="false" aria-label="Filtrer les fichiers">
          <div class="col" id="liste-fichiers">${d.fichiers.map((c) => `<button type="button" class="fichier" data-chemin="${esc(c)}">${esc(nom(c))}</button>`).join("")}</div>
        </section>
        <section class="c col gap" id="editeur"><p class="vide">Choisis un fichier à gauche.</p></section>
      </div>`;

    let sale = false;
    $("#filtre", ct).addEventListener("input", (ev) => {
      const q = ev.target.value.trim().toLowerCase();
      for (const b of $$(".fichier", ct)) b.hidden = q && !b.textContent.toLowerCase().includes(q) && !b.dataset.chemin.includes(q);
    });
    for (const b of $$(".fichier", ct)) {
      b.addEventListener("click", () => {
        if (sale && !window.confirm("Des modifications ne sont pas enregistrées. Les abandonner ?")) return;
        for (const x of $$(".fichier", ct)) x.classList.toggle("on", x === b);
        ouvrir(b.dataset.chemin);
      });
    }

    async function ouvrir(chemin) {
      const zone = $("#editeur", ct);
      zone.innerHTML = `<p class="charge">Lecture de ${esc(chemin)}…</p>`;
      sale = false;
      let f;
      try {
        f = await api("contenu_lire", { chemin });
      } catch (e) {
        if (e.code !== "session") zone.innerHTML = `<p class="msg">${esc(e.message)}</p>`;
        return;
      }
      zone.innerHTML = `
        <div class="row wrap"><div class="col"><h2 class="h2">${esc(nom(chemin))}</h2><span class="mut3">${esc(chemin)} · version ${esc(String(f.sha).slice(0, 7))}</span></div>
          <span class="sp"></span>${lienGithub(f.url)}</div>
        ${chemin.endsWith(".html") ? `<p class="mut3">Garde le bloc de métadonnées en tête (title, description…). Les {{variables}} sont remplacées à la construction du site.</p>` : `<p class="mut3">Le fichier doit rester un JSON valide.</p>`}
        <textarea id="e-texte" class="code" spellcheck="false" aria-label="Contenu du fichier"></textarea>
        <label class="champ"><span>Résumé de la modification (message du commit)</span><input id="e-msg" maxlength="120" autocomplete="off" placeholder="FAQ : précision sur le remboursement"></label>
        <div class="row wrap"><span class="mut3" id="e-etat">Aucune modification.</span><span class="sp"></span>
          <button class="btn sec" type="button" id="e-annuler" disabled>Annuler les modifications</button>
          <button class="btn pri" type="button" id="e-enreg" disabled>Enregistrer et republier</button></div>`;
      const zoneTexte = $("#e-texte", zone);
      zoneTexte.value = f.contenu;
      const majEtat = () => {
        sale = zoneTexte.value !== f.contenu;
        const e = ecart(f.contenu, zoneTexte.value);
        $("#e-etat", zone).textContent = sale ? `Modifié à partir de la ligne ${e.ligne} : ${e.retirees.length} ligne(s) retirée(s), ${e.ajoutees.length} ajoutée(s).` : "Aucune modification.";
        $("#e-enreg", zone).disabled = !sale;
        $("#e-annuler", zone).disabled = !sale;
      };
      zoneTexte.addEventListener("input", majEtat);
      $("#e-annuler", zone).addEventListener("click", () => { zoneTexte.value = f.contenu; majEtat(); });
      $("#e-enreg", zone).addEventListener("click", () => {
        const contenu = zoneTexte.value;
        if (chemin.endsWith(".json")) {
          try { JSON.parse(contenu); } catch (e) { toast(`JSON invalide : ${e.message}`, true); return; }
        }
        const e = ecart(f.contenu, contenu);
        const extrait = [...e.retirees.slice(0, 12).map((l) => `<span class="moins">- ${esc(l)}</span>`), ...e.ajoutees.slice(0, 12).map((l) => `<span class="plus">+ ${esc(l)}</span>`)].join("\n");
        ouvrirModale({
          titre: `Enregistrer ${nom(chemin)}`,
          texte: "Commit sur le dépôt ClutchX, puis recopie sur le site public : en ligne en 1 à 2 minutes. Réversible par une nouvelle modification.",
          extra: `<div class="diff">${extrait}${e.retirees.length > 12 || e.ajoutees.length > 12 ? `\n<span class="mut3">…</span>` : ""}</div>`,
          libelle: "Enregistrer et republier",
        }, async () => {
          const r = await api("contenu_ecrire", { chemin, sha: f.sha, contenu, message: $("#e-msg", zone).value.trim() });
          toast(r.message);
          sale = false;
          ouvrir(chemin);
        });
      });
    }
  }

  // ── Dépôt et CI ───────────────────────────────────────────────────────────
  async function vueDepot(ct) {
    const d = await api("depot");
    if (!d.configure) { ct.innerHTML = entete("Dépôt et CI", "") + sansJeton(d); return; }
    const adm = estAdmin();
    const chipCi = (c) => c.echecs ? `<span class="chip al">CI en échec</span>` : c.en_cours ? `<span class="chip am">CI en cours</span>`
      : c.reussis ? `<span class="chip ok">CI réussie</span>` : `<span class="chip nu">Sans CI</span>`;
    const prs = d.demandes.length ? `<div class="liste">${d.demandes.map((p) => `
      <div class="ligne"><div class="col"><b>n° ${esc(p.numero)} · ${esc(p.titre)}</b>
        <span class="mut3">${esc(p.branche)} vers ${esc(p.base)} · ${esc(p.auteur)} · mise à jour le ${esc(fmtDate(p.maj))}${p.fusion.ok ? "" : ` · ${esc(p.fusion.raison)}`}</span></div>
        ${p.brouillon ? `<span class="chip nu">Brouillon</span>` : ""}${chipCi(p.ci)}${lienGithub(p.url, "Voir")}
        ${adm ? `<button class="btn ${p.fusion.ok ? "pri" : "sec"} pt" type="button" data-fusion="${esc(p.numero)}"${p.fusion.ok ? "" : ` disabled title="${esc(p.fusion.raison)}"`}>Fusionner</button>` : ""}</div>`).join("")}</div>`
      : `<p class="vide">Aucune demande de fusion ouverte.</p>`;
    const tableRuns = (runs, depot) => runs.length ? `<div class="liste">${runs.map((x) => `
      <div class="ligne clic" data-run="${esc(x.id)}" data-depot="${depot}" tabindex="0" role="button"><div class="col"><b>${esc(x.nom)}</b>
        <span class="mut3">${esc(x.titre)} · ${esc(x.branche)} · ${esc(x.evenement)} · ${esc(fmtDate(x.debut))}</span></div>${chipRun(x.statut, x.conclusion)}</div>`).join("")}</div>`
      : `<p class="vide">Aucune exécution.</p>`;
    ct.innerHTML = `
      ${entete("Dépôt et CI", "scumpoff/clutchx : demandes de fusion, intégration continue et derniers commits sur main.", `<button class="btn sec pt" type="button" id="d-actualiser">Actualiser</button>`)}
      ${(d.erreurs || []).map((e) => `<p class="msg">${esc(e)}</p>`).join("")}
      <section class="c col gap"><h2 class="h2">Demandes de fusion ouvertes</h2>${prs}
        <p class="mut3">Fusionner n'est possible que si la demande vise main, sans conflit, et que sa CI est terminée sans échec.</p></section>
      <div class="g2">
        <section class="c col gap"><h2 class="h2">Dernières exécutions</h2>${tableRuns(d.executions, "clutchx")}</section>
        <section class="c col gap"><h2 class="h2">Derniers commits sur main</h2><div class="liste">${d.commits.map((c) => `
          <div class="ligne"><div class="col"><b>${esc(c.message)}</b><span class="mut3">${esc(c.sha)} · ${esc(c.auteur)} · ${esc(fmtDate(c.date))}</span></div>${lienGithub(c.url, "Voir")}</div>`).join("") || `<p class="vide">Aucun commit.</p>`}</div>
          <h2 class="h2">Mise en ligne du site</h2>${tableRuns(d.site, "site")}</section>
      </div>
      <section class="c col gap" id="suivi" hidden></section>`;
    $("#d-actualiser", ct).addEventListener("click", () => route());
    brancherSuivi(ct, []);
    for (const b of $$("[data-fusion]", ct)) {
      const p = d.demandes.find((x) => String(x.numero) === b.dataset.fusion);
      b.addEventListener("click", () => ouvrirModale({
        titre: `Fusionner la demande n° ${p.numero}`,
        texte: `« ${p.titre} » (${p.branche}) entre dans main. Si la publication ou le site dépendent de main, ils prendront ces changements.`,
        extra: `<label class="champ"><span>Méthode</span><select id="mod-methode"><option value="merge">Commit de fusion (garde l'historique de la branche)</option><option value="squash">Un seul commit (historique écrasé)</option></select></label>`,
        phrase: `FUSIONNER ${p.numero}`, libelle: "Fusionner",
      }, async (_m, _f, confirmation) => {
        const r = await api("fusionner", { numero: p.numero, sha: p.sha, methode: $("#mod-methode").value, confirmation });
        toast(r.message);
        relancerPlusTard(2500);
      }));
    }
  }

  // ── État des services ─────────────────────────────────────────────────────
  async function vueServices(ct) {
    const d = await api("services");
    const check = (id) => d.checks.find((x) => x.check_id === id);
    const ligne = (nom, etat, detail) => `<div class="ligne"><div class="col"><b>${esc(nom)}</b><span class="mut3">${esc(detail)}</span></div>${chipEtat(etat)}</div>`;
    const ligneCheck = (id, nom) => { const s = check(id); return ligne(nom, s?.state, s ? `${s.detail ?? ""} · contrôlé le ${fmtDate(s.last_run)}` : "Pas encore contrôlé : la surveillance horaire démarre quand les tâches planifiées sont activées (contrôle à la main : écran Tâches planifiées)."); };
    const site = d.mise_en_ligne_site;
    const chipCron = (s) => !s ? `<span class="chip nu">Jamais</span>` : s === "succeeded" ? `<span class="chip ok">Réussie</span>`
      : s === "failed" ? `<span class="chip al">Échec</span>` : `<span class="chip am">${esc(s === "running" ? "En cours" : s)}</span>`;
    ct.innerHTML = `
      ${entete("État des services", "Surveillance horaire du SAV, signe de vie du bot, tâches planifiées.", `<button class="btn sec pt" type="button" id="s-actualiser">Actualiser</button>`)}
      <div class="g2e">
        <section class="c col gap"><h2 class="h2">Pour les clients</h2><div class="liste">
          ${ligneCheck("site", "Site clutchx.fr")}
          ${ligneCheck("achat", `Achat Polar (${d.polar.mode})`)}
          ${ligneCheck("licence", "Serveur de licences")}
          ${ligneCheck("release", "Dernière version publiée")}
          ${ligne("Bot Discord", d.bot.etat === "inconnu" ? null : d.bot.etat, d.bot.detail)}
        </div></section>
        <section class="c col gap"><h2 class="h2">Coulisses</h2><div class="liste">
          ${ligne("Supabase", d.supabase.etat, d.supabase.detail)}
          <div class="ligne"><div class="col"><b>Mise en ligne du site</b><span class="mut3">${site ? `${esc(site.titre)} · ${esc(fmtDate(site.debut))}` : d.github === "absent" ? "Jeton GitHub absent : état inconnu." : "Aucune mise en ligne récente."}</span></div>${site ? chipRun(site.statut, site.conclusion) : `<span class="chip nu">Inconnu</span>`}</div>
          <div class="ligne"><div class="col"><b>Jeton GitHub de l'admin</b><span class="mut3">GITHUB_ADMIN_TOKEN, côté serveur</span></div>${oui(d.github === "réglé")}</div>
          <div class="ligne"><div class="col"><b>E-mails en attente</b><span class="mut3">${d.emails_en_cours === null ? "Tables e-mail pas encore créées." : d.emails_en_cours ? `${esc(d.emails_en_cours)} campagne(s) pas encore terminée(s) : reprise chaque matin.` : "Aucune campagne en cours."}</span></div>${d.emails_en_cours ? `<span class="chip am">En cours</span>` : `<span class="chip nu">Rien</span>`}</div>
          <div class="ligne"><div class="col"><b>Polar</b><span class="mut3">Organisation ${esc(d.polar.organisation)}</span></div><span class="chip nu">${esc(d.polar.mode)}</span></div>
        </div></section>
      </div>
      <section class="c col gap"><h2 class="h2">Tâches planifiées (pg_cron)</h2>${d.taches.length ? `<table><thead><tr><th>Tâche</th><th>Horaire (UTC)</th><th>Dernière exécution</th><th>Message</th></tr></thead><tbody>${d.taches.map((t) => `
        <tr><td><b>${esc(t.jobname)}</b>${t.active ? "" : ` <span class="chip am nu">désactivée</span>`}</td><td>${esc(t.schedule)}</td>
        <td>${chipCron(t.dernier_statut)}<br><span class="mut3">${esc(fmtDate(t.dernier_debut))}</span></td><td>${esc(t.dernier_message ?? "")}</td></tr>`).join("")}</tbody></table>`
        : `<p class="vide">Aucune tâche lisible (migration admin pas encore appliquée ?).</p>`}
        <p class="mut3">Détail et lancement manuel : écran Tâches planifiées.</p></section>`;
    $("#s-actualiser", ct).addEventListener("click", () => route());
  }

  // ── Démarrage ─────────────────────────────────────────────────────────────
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-action]");
    if (!a) return;
    if (a.dataset.action === "deconnexion") deconnexion();
    if (a.dataset.action === "fermer-modale") fermerModale();
  });
  for (const b of $$(".it[data-vue]")) {
    b.addEventListener("click", () => {
      const cible = `#${b.dataset.vue}`;
      if (location.hash === cible) route(); else location.hash = cible;
    });
  }

  session = lireSession();
  if (session) demarrer(); else afficherConnexion("");
})();
