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
  // Typographie française des phrases affichées : apostrophe courbe, espaces insécables.
  const typo = (s) => String(s ?? "").replace(/(\p{L})'(?=[\p{L}\d«])/gu, "$1’")
    .replace(/ ([?!:;»%€])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
  const txt = (s) => esc(typo(s)); // phrase venue du serveur ou de l'écran, échappée puis affichée
  const CLE_SESSION = "clutchx-admin-session";

  // ── Libellés ──────────────────────────────────────────────────────────────
  const RESULTATS = {
    valid: "Validée", rebind: "Changement de carte mère", invalid: "Refusée : clé invalide",
    other_pc: "Refusée : autre PC", unavailable: "Indécis : Polar ou base injoignable", bad_request: "Requête invalide",
    blocked: "Refusée : révoquée par le staff", polar_404: "Indécis : Polar ne connaît plus cette clé",
    link: "Liée à un compte client", link_refused: "Liaison refusée (autre compte ou preuve manquante)",
    moved: "Déplacée par le client (ancien PC désactivé)",
    licence_libre: "Libérée : à activer depuis l'app", licence_ailleurs: "Compte sans licence sur ce PC",
    aucune_licence: "Compte sans licence", session: "Session du compte refusée",
  };
  const ACTIONS = {
    chercher: "Recherche", dossier: "Consultation", anomalies: "Anomalies consultées", revoquer: "Révocation", reactiver: "Réactivation",
    autoriser_changement: "Changement de carte mère autorisé", annuler_changement: "Changement annulé",
    renvoyer_cle: "Clé renvoyée par e-mail", lancer_tache: "Tâche lancée", refus_acces: "Accès refusé",
    staff_ajoute: "Compte staff ajouté", publier: "Publication lancée", approuver: "Publication approuvée",
    abandonner: "Publication abandonnée", retirer: "Retrait de version", fusionner: "Demande fusionnée",
    annonce: "Annonce", contenu_ecrire: "Contenu du site modifié", liste_attente_export: "Liste d'attente exportée",
    cle_essai_creer: "Clé d'essai créée", cle_essai_prolonger: "Clé d'essai prolongée", cle_essai_revoquer: "Clé d'essai révoquée",
  };
  const SERVICES = { licence: "Serveur de licences", site: "Site ClutchX", achat: "Lien d'achat Polar", release: "Dernière version publiée", bot: "Bot Discord", comptes: "Création de comptes" };
  const TACHES = { surveillance: "Surveillance du service", sync: "Synchronisation Polar", controle: "Contrôle des ventes", relances: "Relances par e-mail", rapport: "Rapport hebdomadaire" };
  const STATUTS = { "active": "bl", "révoquée": "", "remboursée": "am", "sans clé": "", "refusée par Polar": "am" };
  const CLES_DETAIL = {
    motif: "motif", recherche: "recherche", resultats: "résultats", numero: "n°", erreur: "erreur", refus: "refus", essai: "essai à blanc",
    obligatoire: "obligatoire", email: "e-mail", methode: "méthode", tache: "tâche", duree: "durée (jours)", fin: "fin de clé", lignes: "adresses",
    etats: "états", cles: "clés", a_relancer: "à relancer", envoyees: "envoyées", etat: "état", deja_connues: "déjà connues", resolues: "réglées",
    rebinds_avant: "changements avant", forcer: "seconde exception", chemin: "fichier", attendue: "phrase attendue", a: "à", resultat: "résultat",
  };
  const lire = (table, cle, defaut) => Object.hasOwn(table, cle) ? table[cle] : defaut; // jamais une clé héritée d'Object

  // ── Formats ───────────────────────────────────────────────────────────────
  const PARTIES = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  function parties(v) {
    const d = new Date(v);
    return v === null || v === undefined || v === "" || Number.isNaN(d.getTime()) ? null : Object.fromEntries(PARTIES.formatToParts(d).map((p) => [p.type, p.value]));
  }
  const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const jourDe = (p) => `${p.day === "1" ? "1er" : p.day} ${p.month}${p.year === parties(Date.now()).year ? "" : ` ${p.year}`}`;
  const heureDe = (p) => `${Number(p.hour)} h ${p.minute}`;
  const moisCourt = (iso) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", month: "short" });
  const memeJour = (p, q) => p.day === q.day && p.month === q.month && p.year === q.year;
  const fmtDate = (iso) => { const p = parties(iso); return p ? `${jourDe(p)}, ${heureDe(p)}` : "—"; };
  const fmtJour = (iso) => { const p = parties(iso); return p ? jourDe(p) : "—"; };
  const fmtHeure = (iso) => { const p = parties(iso); return p ? heureDe(p) : "—"; };
  // Date relative, pour les listes : « Aujourd’hui, 11 h 07 », « Hier, 22 h 40 », « 3 janvier, 21 h 04 ».
  function quand(iso) {
    const p = parties(iso);
    if (!p) return "—";
    return memeJour(p, parties(Date.now())) ? `Aujourd’hui, ${heureDe(p)}` : memeJour(p, parties(Date.now() - 864e5)) ? `Hier, ${heureDe(p)}` : `${jourDe(p)}, ${heureDe(p)}`;
  }
  const fmtMontant = (c, devise = "eur") => {
    const n = (Number(c) || 0) / 100;
    try {
      return n.toLocaleString("fr-FR", { style: "currency", currency: (devise || "eur").toUpperCase(), minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
    } catch { return `${n} ${devise}`; }
  };
  const NOMBRES = ["Zéro", "Une", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit", "Neuf"];
  const enLettres = (n) => NOMBRES[n] ?? String(n);
  const pluriel = (n, un, des) => `${n} ${n > 1 ? des : un}`;
  const court = (s, n = 10) => s ? String(s).slice(0, n) : "—";

  // ── Morceaux d'écran (tout ce qui est donné ici doit déjà être échappé, sauf mention contraire) ──
  const et = (texte, sorte = "") => `<span class="et ${sorte}">${txt(texte)}</span>`; // échappe
  const chipStatut = (s) => et(majuscule(String(s ?? "")), lire(STATUTS, s, "n"));
  const chipEtat = (e) => e === "ok" ? et("En ligne", "bl") : e === "warn" ? et("À surveiller", "am") : e === "down" ? et("En panne") : et("Pas contrôlé", "n");
  const oui = (v, texteOui = "Réglé", texteNon = "À régler") => v ? et(texteOui, "bl") : et(texteNon, "am");
  const li = (titre, sous, droite = "", classe = "") =>
    `<div class="li ${classe}"><span class="tx"><b>${titre}</b>${sous ? `<small>${sous}</small>` : ""}</span>${droite}</div>`;
  const kv = (nom, valeur, brut = false) => `<div class="kv"><span>${nom}</span>${brut ? valeur : `<b>${valeur}</b>`}</div>`;
  const bascule = (id, titre, sous, etat = "") => `<label class="li"><span class="tx"><b>${titre}</b><small>${sous}</small></span>
    <input type="checkbox" class="vh" id="${id}"${etat}><span class="oui" aria-hidden="true"></span></label>`;
  // Les premières lignes, puis le reste derrière « Tout afficher ».
  const limiter = (lignes, n) => lignes.length <= n + 2 ? lignes.join("")
    : `${lignes.slice(0, n).join("")}<details class="tout"><summary>Afficher les ${lignes.length - n} autres</summary>${lignes.slice(n).join("")}</details>`;
  const etatRate = (a) => et(a.detail?.refus || a.action === "refus_acces" ? "Refus" : "Échec"); // action du staff qui n'a pas abouti
  const doux = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

  function resume(detail) {
    if (!detail || typeof detail !== "object") return "";
    return Object.entries(detail).map(([k, v]) => {
      const val = v === true ? "oui" : v === false ? "non" : Array.isArray(v) ? v.join(", ") : typeof v === "object" && v ? JSON.stringify(v) : String(v);
      return `${lire(CLES_DETAIL, k, k.replaceAll("_", " "))} : ${val}`;
    }).join(" · ");
  }

  // ── Notifications ─────────────────────────────────────────────────────────
  let minuteurToast;
  function toast(texte, alerte = false) {
    const t = $("#toast");
    t.textContent = typo(texte);
    t.className = "toast" + (alerte ? " al" : "");
    t.hidden = false;
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(() => (t.hidden = true), alerte ? 9000 : 5000);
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
  // Fin de session : rien d'un client, d'une clé ou d'un code ne reste en mémoire ni dans la page.
  function oublier() {
    session = null;
    moi = null;
    cleRevelee = null;
    derniereRecherche = "";
    modifsEnCours = false;
    generation++; // arrête les suivis et les lectures en cours
    clearTimeout(minuteurVue);
    sessionStorage.removeItem(CLE_SESSION);
    $("#contenu").replaceChildren();
    for (const x of ["#u-email", "#u-role", "#toast"]) $(x).textContent = "";
    $("#u-email").removeAttribute("title");
    $("#toast").hidden = true;
    majCompteurAnomalies(0);
    oublierInscription();
    fermerModale();
  }
  function oublierInscription() {
    $("#i-qr").removeAttribute("src");
    $("#i-secret").textContent = "";
    $("#i-code").value = "";
    $("#m-code").value = "";
  }

  function messageAuth(j, statut) {
    const code = j.error_code || j.code || j.error || "";
    const texte = String(j.msg || j.message || j.error_description || "");
    if (code === "invalid_credentials" || /invalid login/i.test(texte)) return "Adresse ou mot de passe incorrect.";
    if (code === "mfa_verification_failed" || /invalid totp|code/i.test(texte) && statut === 422) return "Code incorrect ou expiré.";
    if (code === "over_request_rate_limit" || statut === 429) return "Trop d’essais : attends quelques minutes.";
    if (code === "email_not_confirmed") return "Adresse e-mail pas encore confirmée.";
    return `Connexion impossible (${texte || statut}).`;
  }

  const INJOIGNABLE = "Serveur injoignable : vérifie ta connexion, puis réessaie.";
  async function auth(chemin, { methode = "POST", corps, jeton } = {}) {
    const r = await fetch(`${CFG.supabaseUrl}/auth/v1/${chemin}`, {
      method: methode,
      headers: { apikey: CFG.publishableKey, "content-type": "application/json", ...(jeton ? { authorization: `Bearer ${jeton}` } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
    }).catch(() => { throw new ErreurApi(INJOIGNABLE, "reseau", 0); });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(messageAuth(j, r.status));
    return j;
  }

  let rafraichissement = null;
  async function jetonFrais() {
    if (!session) throw new Error("Connexion requise.");
    if (session.expires_at - 60 > maintenant()) return session.access_token;
    const ancienne = session;
    rafraichissement ??= auth("token?grant_type=refresh_token", { corps: { refresh_token: session.refresh_token } })
      // Déconnecté entre-temps : le nouveau jeton n'est pas gardé.
      .then((s) => { if (session === ancienne) garder(s); })
      .finally(() => (rafraichissement = null));
    await rafraichissement;
    if (!session) throw new Error("Connexion requise.");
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

  // Actions qui ne changent rien côté serveur : les seules à pouvoir être rejouées.
  const LECTURES = new Set(["moi", "tableau", "chercher", "dossier", "anomalies", "journal", "taches", "liste_attente", "cles_essai",
    "depot", "services", "publications", "execution", "contenu_liste", "contenu_lire", "annonce_apercu"]);

  async function api(action, donnees = {}) {
    let jeton;
    try { jeton = await jetonFrais(); } catch (e) {
      if (e.code === "reseau") throw e; // une coupure n'est pas une fin de session : rien n'est parti, rien n'est perdu
      return finSession("Ta session a expiré : reconnecte-toi.");
    }
    let r;
    try {
      r = await appel(jeton, action, donnees);
    } catch {
      // La passerelle répond 401 sans en-têtes CORS quand le jeton est refusé : le navigateur
      // n'y voit qu'une erreur réseau. On force un rafraîchissement et on réessaie une fois,
      // mais seulement une lecture : une action a pu passer sans que la réponse arrive, et la
      // rejouer enverrait deux annonces, deux e-mails ou deux publications.
      if (!LECTURES.has(action) || donnees.export) {
        if (session) session.expires_at = 0;
        throw new ErreurApi("Réponse non reçue. L’action est peut-être passée : regarde le journal avant de recommencer.", "reseau", 0);
      }
      try {
        session.expires_at = 0;
        r = await appel(await jetonFrais(), action, donnees);
      } catch {
        throw new ErreurApi(INJOIGNABLE, "reseau", 0);
      }
    }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && j.error === "mfa_requise") { etapeMfa(); throw new ErreurApi(j.message, j.error, 401); }
    if (r.status === 401) return finSession("Ta session a expiré : reconnecte-toi.");
    if (!r.ok) throw new ErreurApi(j.message || `Erreur ${r.status}.`, j.error, r.status);
    return j;
  }

  function finSession(message) {
    garderBrouillon(); // avant oublier(), qui vide la page
    oublier();
    afficherConnexion(avecRappel(message));
    throw new ErreurApi(message, "session", 401);
  }

  // ── Écrans de connexion ───────────────────────────────────────────────────
  function messageConnexion(texte, info = false) {
    const m = $("#auth-msg");
    m.textContent = typo(texte || "");
    m.className = "msg" + (info ? " info" : "");
    m.hidden = !texte;
  }

  const TITRES_AUTH = { "#f-connexion": "Personnel autorisé.", "#f-mfa": "Personnel autorisé.", "#f-inscription-mfa": "Protège ton accès." };
  function formulaire(id) {
    for (const f of ["#f-connexion", "#f-mfa", "#f-inscription-mfa"]) $(f).hidden = f !== id;
    $("#auth-titre").textContent = TITRES_AUTH[id];
  }

  function afficherConnexion(message) {
    fermerModale();
    $("#ecran-console").hidden = true;
    $("#ecran-connexion").hidden = false;
    formulaire("#f-connexion");
    messageConnexion(message);
    $("#c-email").focus();
  }

  let facteurEnCours = null;

  async function etapeMfa() {
    fermerModale();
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
      oublierInscription();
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
      derniereActivite = Date.now();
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

  // Portée locale : seule la session de cet onglet se ferme, pas les autres onglets, ni l'app, ni l'espace client.
  async function deconnexion(message = "Tu es déconnecté.") {
    const jeton = session?.access_token;
    oublier();
    if (jeton) auth("logout?scope=local", { jeton }).catch(() => {});
    afficherConnexion(message);
  }

  // Inactivité : un onglet laissé ouvert se referme seul après 30 minutes sans clic, frappe ni défilement.
  // On compare des heures plutôt que de compter : les minuteurs s'arrêtent quand l'ordinateur est en veille.
  function etatInactivite(depuis, a) {
    const minutes = (a - depuis) / 6e4;
    return minutes >= 30 ? "fin" : minutes >= 25 ? "bientot" : "actif";
  }
  let derniereActivite = Date.now();
  let inactivitePrevenue = false;
  function controlerInactivite() {
    if (!session) return false;
    const etat = etatInactivite(derniereActivite, Date.now());
    if (etat === "fin") {
      garderBrouillon();
      deconnexion(avecRappel("Déconnexion automatique après 30 minutes sans activité."));
      return true;
    }
    if (etat === "bientot" && !inactivitePrevenue) {
      inactivitePrevenue = true;
      toast("Sans activité de ta part, tu seras déconnecté dans cinq minutes.", true);
    }
    return false;
  }
  function activite(ev) {
    // Au réveil de l'ordinateur, le premier geste ne doit pas prolonger une session déjà périmée ni agir dans la page.
    if (controlerInactivite()) { ev.preventDefault(); ev.stopPropagation(); return; }
    derniereActivite = Date.now();
    inactivitePrevenue = false;
  }
  for (const type of ["pointerdown", "keydown", "wheel"]) document.addEventListener(type, activite, { capture: true, passive: type === "wheel" });
  document.addEventListener("visibilitychange", controlerInactivite);
  setInterval(controlerInactivite, 30_000);

  // Texte du site modifié et pas encore en ligne : gardé en mémoire (jamais écrit), rendu à la même personne quand elle rouvre le fichier.
  let brouillon = null;
  function garderBrouillon() {
    const zone = $("#e-texte");
    if (modifsEnCours && zone) brouillon = { email: moi?.email, chemin: zone.dataset.chemin, texte: zone.value };
  }
  const avecRappel = (message) => brouillon ? `${message} Ton texte en cours est gardé : reconnecte-toi dans cet onglet, sans le recharger.` : message;

  async function demarrer() {
    try {
      moi = await api("moi");
    } catch (e) {
      if (e.code === "non_staff" || e.code === "inactif") {
        const jeton = session?.access_token;
        oublier();
        if (jeton) auth("logout?scope=local", { jeton }).catch(() => {});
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
    $("#u-email").title = moi.email;
    route();
    // Pastille des ventes à vérifier : l'Accueil et les Anomalies la tiennent déjà à jour.
    if (!/^#?(tableau|anomalies|)$/.test(location.hash)) {
      api("anomalies", { resume: true }).then((d) => majCompteurAnomalies(d.anomalies.filter((a) => !a.resolved_at).length)).catch(() => { /* la vue ouverte dira ce qui ne va pas */ });
    }
  }

  // ── Navigation ────────────────────────────────────────────────────────────
  const VUES = {
    tableau: vueTableau, licences: vueLicences, essais: vueClesEssai, anomalies: vueAnomalies, attente: vueAttente, taches: vueTaches, journal: vueJournal,
    publier: vuePublier, annonces: vueAnnonces, contenu: vueContenu, depot: vueDepot, services: vueServices,
  };
  let minuteurVue = null; // suivi en direct : arrêté à chaque changement d'écran
  let generation = 0;
  let modifsEnCours = false; // texte du site modifié et pas encore mis en ligne
  let hashAffiche = "";

  function route() {
    if (!moi?.pret) return;
    clearTimeout(minuteurVue);
    generation++;
    modifsEnCours = false;
    hashAffiche = location.hash;
    const [nom, arg] = (location.hash.slice(1) || "tableau").split("/");
    const vue = Object.hasOwn(VUES, nom) ? nom : "tableau";
    if (vue !== "essais") cleRevelee = null; // une clé révélée ne survit pas au changement d'écran
    let cible = null;
    try { cible = arg ? decodeURIComponent(arg) : null; } catch { /* adresse mal formée : écran sans dossier */ }

    for (const b of $$(".it[data-vue]")) {
      const actif = b.dataset.vue === vue;
      b.classList.toggle("on", actif);
      if (actif) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    }
    for (const g of $$("[data-groupe]")) {
      const ouvert = !!$(`[data-vue="${vue}"]`, g);
      g.classList.toggle("ouvert", ouvert);
      $(".sous", g).hidden = !ouvert;
      $("[data-section]", g).setAttribute("aria-expanded", String(ouvert));
    }
    document.title = `${$(`.it[data-vue="${vue}"]`).firstChild.textContent} · Administration ClutchX`;

    // Un conteneur neuf par écran : une réponse lente arrive dans un conteneur détaché, jamais sur l'écran suivant.
    const ct = document.createElement("div");
    ct.className = "vue";
    ct.innerHTML = `<p class="charge" role="status">Chargement…</p>`;
    $("#contenu").replaceChildren(ct);
    VUES[vue](ct, cible).catch((e) => {
      if (e.code === "session" || e.code === "mfa_requise") return;
      ct.innerHTML = `<h1 class="vh">Écran indisponible</h1><p class="msg" role="alert">${txt(e.message)}</p><p class="suite"><button class="bt" type="button">Réessayer</button></p>`;
      $("button", ct).addEventListener("click", route);
    });
  }
  const peutQuitter = () => !modifsEnCours || window.confirm("Des modifications ne sont pas enregistrées. Les abandonner ?");
  window.addEventListener("hashchange", () => {
    if (location.hash === hashAffiche) return;
    if (!peutQuitter()) { history.replaceState(null, "", hashAffiche || location.pathname); return; }
    route();
  });
  window.addEventListener("beforeunload", (ev) => { if (modifsEnCours || brouillon) ev.preventDefault(); });

  function entete(titre, sousTitre, droite = "") {
    return `<div class="tt"><div><h1>${txt(titre)}</h1>${sousTitre ? `<p>${txt(sousTitre)}</p>` : ""}</div>${droite}</div>`;
  }

  function majCompteurAnomalies(n) {
    for (const b of $$(".nb-anomalies")) {
      b.textContent = n ? String(n) : "";
      b.hidden = !n;
      if (n) b.setAttribute("aria-label", `, ${n} à vérifier`); else b.removeAttribute("aria-label");
    }
  }

  const erreurVue = (zone, e) => { if (e.code !== "session" && e.code !== "mfa_requise") zone.innerHTML = `<p class="msg" role="alert">${txt(e.message)}</p>`; };

  // ── Accueil ───────────────────────────────────────────────────────────────
  const EN_PANNE = { site: "Le site ne répond plus.", licence: "Les licences ne répondent plus.", achat: "Le paiement ne répond plus.", release: "Le téléchargement est cassé.", bot: "Le bot ne répond plus.", comptes: "Les créations de compte sont bloquées." };
  const NOMS_COURTS = { site: "Site", licence: "Licences", achat: "Paiement", release: "Mises à jour", bot: "Bot Discord", comptes: "Nouveaux comptes" };
  // Contrôles de la tâche « surveillance ». Le bot et les comptes n'ont pas de ligne tant qu'ils n'ont pas été contrôlés : cachés.
  const CONTROLES = ["site", "licence", "achat", "release", "bot", "comptes"];
  const controleVisible = (id, s) => !!s || (id !== "bot" && id !== "comptes");
  const REFUS = new Set(["invalid", "other_pc", "bad_request", "blocked", "link_refused"]);

  async function vueTableau(ct) {
    const [d, ano] = await Promise.all([api("tableau", { jours: 30 }), api("anomalies", { resume: true }).catch((e) => { if (e.code === "session" || e.code === "mfa_requise") throw e; return null; })]);
    const jours = d.jours || [];
    const t = d.totaux || {};
    const somme = (k) => jours.reduce((s, j) => s + (Number(j[k]) || 0), 0);
    const cfg = d.config || {};
    const nbAnomalies = Number(t.anomalies) || 0;
    majCompteurAnomalies(nbAnomalies);

    // Services
    const checks = CONTROLES.map((id) => ({ id, s: (d.services || []).find((x) => x.check_id === id) }))
      .filter((x) => controleVisible(x.id, x.s));
    const pannes = checks.filter((x) => x.s?.state === "down");
    const doutes = checks.filter((x) => x.s?.state === "warn");
    const inconnus = checks.filter((x) => !x.s);
    const etatGeneral = pannes.length === 1 ? EN_PANNE[pannes[0].id] : pannes.length ? `${enLettres(pannes.length).replace("Une", "Un")} services en panne.`
      : doutes.length ? (doutes.length === 1 ? "Un service à surveiller." : `${enLettres(doutes.length)} services à surveiller.`)
      : inconnus.length ? "Services pas encore contrôlés." : "Tout tourne.";
    const services = checks.map(({ id, s }) => `<div class="sv" title="${txt(s?.detail ?? "")}"><u class="${{ ok: "", warn: "am", down: "ko" }[s?.state] ?? "nu"}"></u><b>${NOMS_COURTS[id]}</b>
      <small>${{ ok: "En ligne", warn: "À surveiller", down: "En panne" }[s?.state] ?? "Pas contrôlé"}</small></div>`).join("");

    const ventes = (i) => Number(jours[jours.length - i]?.ventes) || 0;
    const phraseVentes = `${ventes(1) ? pluriel(ventes(1), "vente", "ventes") : "Pas de vente"} aujourd’hui, ${ventes(2) || "aucune"} hier.`;

    const gravite = { alerte: 0, surveiller: 1 };
    const ouvertes = (ano?.anomalies ?? []).filter((a) => !a.resolved_at).sort((a, b) => (gravite[a.severity] ?? 2) - (gravite[b.severity] ?? 2));
    const lib = ano?.libelles || {};

    const req = d.requetes_24h || {};
    const lignesReq = Object.keys(req).length
      ? Object.entries(req).sort((a, b) => b[1] - a[1]).map(([k, n]) => kv(txt(lire(RESULTATS, k, k)), esc(n))).join("")
      : `<p class="vide">Aucune requête de licence sur 24 h.</p>`;

    ct.innerHTML = `
      ${entete("Bonjour.", `${majuscule(parties(Date.now()).weekday)} ${jourDe(parties(Date.now()))}, ${fmtHeure(Date.now())}.`)}
      ${cfg.polar_relie ? "" : `<p class="msg info">Polar n’est pas encore relié (secret POLAR_ACCESS_TOKEN) : ventes et clés jamais activées restent à zéro. Les activations, les refus et la surveillance fonctionnent déjà.</p>`}
      <div class="col2">
        <section class="px pr hau cut" aria-label="En bref"><h2>${txt(etatGeneral)}<br><span id="attendent"></span></h2><p>${txt(phraseVentes)}</p></section>
        <section class="bloc"><h2>À faire</h2><div id="afaire"></div></section>
      </div>
      <div class="kp">
        <div class="cut"><small>Ventes, 30 jours</small><b>${somme("ventes")}</b><span>${esc(fmtMontant(somme("chiffre")))} net des remboursements</span></div>
        <div class="cut"><small>Activations, 30 jours</small><b>${somme("activations")}</b><span>${esc(t.licences ?? 0)} licences liées en tout, ${esc(pluriel(Number(t.changements) || 0, "changement", "changements"))} de carte mère</span></div>
        <div class="cut"><small>Jamais activées</small><b>${esc(t.non_activees ?? 0)}</b><span>Commandes payées sans activation</span></div>
        <div class="cut"><small>Remboursements</small><b>${esc(t.remboursements ?? 0)}</b><span>Depuis l’ouverture des ventes</span></div>
      </div>
      <div class="cg">
        <section class="ca cut"><div class="row entete-ca"><h2 class="sp" id="g-titre">Ventes par jour</h2>
          <div class="seg" role="group" aria-label="Courbe affichée"><button type="button" class="on" aria-pressed="true" data-serie="ventes">Ventes</button><button type="button" aria-pressed="false" data-serie="activations">Activations</button><button type="button" aria-pressed="false" data-serie="refus">Refus</button></div></div>
          <div class="gr" id="barres" aria-hidden="true"></div>
          <div class="row lg0" aria-hidden="true"><small class="sp">${jours.length ? esc(fmtJour(jours[0].jour)) : ""}</small><small>Aujourd’hui</small></div>
          <p class="vh" id="barres-texte"></p></section>
        <section class="ca cut"><h2>Services</h2>${services}</section>
      </div>
      <div class="l2">
        <section class="bloc"><h2>Demandes de licence, 24 h</h2>${lignesReq}</section>
        <section class="bloc"><h2>Réglages du SAV</h2>
          ${kv("Polar relié (ventes, clés)", oui(cfg.polar_relie), true)}
          ${kv("Mode Polar", cfg.polar_bac_a_sable ? "Bac à sable" : "Production")}
          ${kv("Envoi d’e-mails", oui(cfg.email_pret), true)}
          ${kv("Relances automatiques", oui(cfg.relances_actives, "Actives", "Désactivées"), true)}
          ${kv("Webhook des alertes", oui(cfg.webhook_alertes), true)}
          ${kv("Webhook du rapport", oui(cfg.webhook_rapport), true)}</section>
      </div>`;

    // « À faire » : versions qui attendent un accord, puis ventes à vérifier.
    const dessinerAFaire = (tickets) => {
      const n = nbAnomalies + tickets.length;
      $("#attendent", ct).textContent = n ? `${enLettres(n)} ${n > 1 ? "choses t’attendent" : "chose t’attend"}.` : "Rien ne t’attend.";
      const lignesFaire = [
        ...tickets.map((k) => li(`Version ${esc(k.version ?? "")} prête`, "En attente de ton accord", `<a class="bt pt" href="#publier">Relire</a>`)),
        ...ouvertes.map((a) => {
          const cible = a.key_hash || a.order_id;
          return li(txt(lire(lib, a.kind, a.kind)), `Depuis le ${esc(fmtJour(a.first_seen))}`,
            `<a class="bt pt ${a.severity === "alerte" ? "r" : ""}" href="${cible ? `#licences/${esc(encodeURIComponent(cible))}` : "#anomalies"}">${a.severity === "alerte" ? "Régler" : "Voir"}</a>`);
        }),
      ];
      const reste = n - Math.min(3, lignesFaire.length);
      $("#afaire", ct).innerHTML = (lignesFaire.slice(0, 3).join("") || (nbAnomalies ? "" : `<p class="vide">Rien pour l’instant.</p>`))
        + (reste > 0 ? li(`${lignesFaire.length ? "Et " : ""}${reste} ${reste > 1 ? "ventes" : "vente"} à vérifier`, "", `<a class="bt pt" href="#anomalies">Tout voir</a>`) : "");
    };
    dessinerAFaire([]);
    api("publications").then((p) => { if (p.tickets?.length) dessinerAFaire(p.tickets); }).catch(() => { /* GitHub muet : l'écran « Une version » le dira */ });

    const TITRES = { ventes: "Ventes par jour", activations: "Activations par jour", refus: "Refus « autre PC » par jour" };
    const dessiner = (serie) => {
      const val = jours.map((j) => Number(j[serie]) || 0);
      const max = Math.max(0, ...val);
      const haut = Math.max(2, max + (max % 2)); // graduation entière à mi-hauteur
      const iMax = max ? val.lastIndexOf(max) : -1;
      $("#g-titre", ct).textContent = typo(TITRES[serie]);
      const zone = $("#barres", ct);
      zone.innerHTML = `<div class="ax"><span>${haut}</span><span>${haut / 2}</span><span>0</span></div>`
        + jours.map((j, i) => `<i class="${val[i] ? "v" : ""}${i === iMax ? " m" : ""}" data-h="${(val[i] / haut) * 100}" title="${esc(fmtJour(j.jour))} : ${val[i]}"><em>${val[i]}</em></i>`).join("");
      for (const b of $$("i[data-h]", zone)) b.style.height = `${b.dataset.h}%`;
      $("#barres-texte", ct).textContent = `${TITRES[serie]}, 30 jours : ${val.reduce((a, b) => a + b, 0)} au total. `
        + jours.map((j, i) => val[i] ? `${fmtJour(j.jour)} : ${val[i]}` : "").filter(Boolean).join(" ; ");
    };
    dessiner("ventes");
    for (const b of $$(".seg button", ct)) {
      b.addEventListener("click", () => {
        for (const x of $$(".seg button", ct)) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }
        dessiner(b.dataset.serie);
      });
    }
  }

  // ── Licences ──────────────────────────────────────────────────────────────
  let derniereRecherche = "";

  async function vueLicences(ct, cle) {
    ct.innerHTML = `
      ${entete("Qui cherches-tu ?", "Un e-mail, une clé, une commande ou une empreinte de clé.")}
      <form class="ch" id="f-recherche" role="search">
        <input id="q" autocomplete="off" spellcheck="false" placeholder="jean@exemple.fr" aria-label="E-mail, clé, commande ou empreinte">
        <button class="bt r pt" type="submit">Chercher</button>
      </form>
      <div class="col2 inv">
        <section class="s1 cut liste" id="resultats" aria-label="Résultats" hidden></section>
        <section id="dossier" aria-label="Dossier" aria-live="polite"></section>
      </div>`;
    $("#q", ct).value = derniereRecherche;
    $("#f-recherche", ct).addEventListener("submit", (ev) => { ev.preventDefault(); chercher(ct); });
    if (cle) await ouvrirDossier(ct, /^[0-9a-f]{64}$/.test(cle) ? { key_hash: cle } : { order_id: cle });
    else if (derniereRecherche) await chercher(ct);
    else $("#q", ct).focus();
  }

  async function chercher(ct) {
    const q = $("#q", ct).value.trim();
    if (!q) { $("#q", ct).focus(); return; }
    derniereRecherche = /@|^[0-9a-f-]+$/i.test(q) ? q : ""; // jamais garder une clé en clair en mémoire
    const zone = $("#resultats", ct);
    zone.hidden = false;
    zone.innerHTML = `<p class="charge">Recherche…</p>`;
    $("#dossier", ct).innerHTML = "";
    try {
      const r = await api("chercher", { q });
      if (!r.resultats.length) {
        zone.hidden = true;
        $("#dossier", ct).innerHTML = `<p class="vide">Aucun résultat.</p>`;
        return;
      }
      zone.innerHTML = r.resultats.map((x, i) => `
        <button type="button" class="lg" data-i="${i}"><span class="tx"><b>${txt(x.email ?? (x.essai ? "Clé d'essai du staff" : "E-mail inconnu"))}</b>
          <small>${txt(majuscule(String(x.statut)))}${x.order_id ? ` · commande ${esc(court(x.order_id, 8))}` : ""}${x.key_hash ? ` · clé ${esc(court(x.key_hash, 8))}` : ""}</small></span>
          <small>${esc(fmtJour(x.date))}</small></button>`).join("");
      if (r.resultats.length > 1) $("#dossier", ct).innerHTML = `<p class="vide">${r.resultats.length} résultats. Choisis un dossier.</p>`;
      for (const l of $$(".lg", zone)) {
        const x = r.resultats[Number(l.dataset.i)];
        l.addEventListener("click", () => {
          for (const y of $$(".lg", zone)) { y.classList.toggle("on", y === l); y.setAttribute("aria-pressed", String(y === l)); }
          ouvrirDossier(ct, x.key_hash ? { key_hash: x.key_hash } : { order_id: x.order_id });
        });
      }
      if (r.resultats.length === 1) $(".lg", zone).click();
    } catch (e) {
      erreurVue(zone, e);
    }
  }

  let ouverture = 0; // le dernier dossier demandé gagne, même si une réponse plus ancienne arrive après
  async function ouvrirDossier(ct, cible) {
    const moiCi = ++ouverture;
    const zone = $("#dossier", ct);
    zone.innerHTML = `<p class="charge">Ouverture du dossier…</p>`;
    let d;
    try {
      d = await api("dossier", cible);
    } catch (e) {
      if (moiCi === ouverture) erreurVue(zone, e);
      return;
    }
    if (moiCi !== ouverture) return;
    const cmd = d.commandes?.[0];
    const lic = d.licence;
    const essai = d.cle_essai;
    const email = cmd?.customer_email ?? lic?.customer_email ?? (essai ? "Clé d'essai du staff" : "E-mail inconnu");
    const statut = d.blocage ? "révoquée" : cmd?.status === "refunded" ? "remboursée" : lic ? (lic.status === "granted" ? "active" : "refusée par Polar") : cmd && !d.key_hash ? "sans clé" : "non activée";
    const admin = estAdmin();

    const blocCommande = d.commandes?.length ? d.commandes.map((c) => [
      kv("Achat", `${esc(fmtDate(c.created_at))}<br>${esc(fmtMontant(c.amount, c.currency))}${c.refunded_amount ? `, remboursé ${esc(fmtMontant(c.refunded_amount, c.currency))}` : ""}`),
      kv("Statut Polar", esc(lire({ paid: "Payée", refunded: "Remboursée", partially_refunded: "Remboursée en partie" }, c.status, c.status))),
      kv("Clé chez Polar", `${esc(c.display_key ?? "—")}, ${lire({ granted: "accordée", revoked: "révoquée", disabled: "désactivée" }, c.key_status, "inconnue")}`),
      kv("Commande", `<span class="mono">${esc(c.order_id)}</span>`),
      c.country ? kv("Pays", esc(c.country)) : "",
    ].join("")).join("")
      : essai ? `<p class="vide">Clé d’essai du staff : pas de commande Polar.</p>`
      : `<p class="vide">Aucune commande Polar connue pour cette clé${d.key_hash ? " (Polar pas encore relié, ou commande pas encore copiée)" : ""}.</p>`;

    const dep = lic?.deplacement;
    const texteDeplacement = !dep ? "—" : dep.disponible
      ? `Disponible${dep.dernier ? `, dernier le ${fmtJour(dep.dernier)}` : ""}`
      : dep.prochain && dep.max ? `Utilisé le ${fmtJour(dep.dernier)}, prochain le ${fmtJour(dep.prochain)}` : "Fermé pour tous (réglage à 0)";

    const blocLicence = lic ? [
      kv("PC lié", `Carte mère <span class="mono">${esc(lic.board_court)}</span>`),
      kv("Activée", esc(fmtDate(lic.created_at))),
      kv("Dernier contrôle", esc(quand(lic.last_seen_at))),
      kv("Polar vu du serveur", lic.status === "granted" ? "Accordée" : "Refusée"),
      kv("Compte client", lic.compte_lie ? `Lié${lic.lie_le ? ` le ${esc(fmtJour(lic.lie_le))}` : ""}` : "Pas lié (ancienne activation)"),
      kv(`Changement de PC par le client (${esc(dep?.max ?? 1)} par an)`, txt(texteDeplacement)),
      kv("Changement de carte mère", lic.rebind_allowed ? "Autorisé, en attente" : lic.rebinds >= 1 ? `Utilisé (${esc(lic.rebinds)})` : "Jamais"),
      essai ? kv("Clé d’essai", txt(essai.note || "Sans note")) + kv("Fin de l’essai", essai.revoked ? "Révoquée" : esc(fmtDate(essai.expires_at))) : "",
    ].join("") : `<p class="vide">Jamais activée : aucun PC lié.</p>`;

    const boutons = [];
    if (d.key_hash) {
      if (d.commandes?.length) boutons.push(`<button type="button" class="bt pt w1" data-act="renvoyer_cle">Renvoyer la clé</button>`);
      if (lic) {
        boutons.push(lic.rebind_allowed
          ? `<button type="button" class="bt pt" data-act="annuler_changement">Retirer le changement autorisé</button>`
          : `<button type="button" class="bt pt" data-act="autoriser_changement"${lic.rebinds >= 1 && !admin ? " disabled title=\"Exception déjà utilisée : demande à un administrateur\"" : ""}>Autoriser un autre PC</button>`);
      }
      boutons.push(d.blocage ? `<button type="button" class="bt pt" data-act="reactiver">Réactiver</button>` : `<button type="button" class="bt pt" data-act="revoquer">Révoquer</button>`);
    }

    // Demandes de l'app et actions du staff, dans l'ordre du temps.
    const passe = [
      ...(d.evenements ?? []).map((e) => ({ at: e.at, html: li(txt(lire(RESULTATS, e.outcome, e.outcome)),
        [e.board ? `PC <span class="mono">${esc(e.board)}</span>` : "", e.meme_pc === true ? "PC lié" : e.meme_pc === false ? "autre PC" : "", e.origine ? `origine <span class="mono">${esc(e.origine)}</span>` : "", esc(quand(e.at))].filter(Boolean).join(" · "),
        REFUS.has(e.outcome) ? et("Refus") : "") })),
      ...(d.actions ?? []).map((a) => ({ at: a.at, html: li(txt(lire(ACTIONS, a.action, a.action)),
        [`par ${esc(a.staff_email ?? "—")}`, txt(resume(a.detail)), esc(quand(a.at))].filter(Boolean).join(" · "), a.ok ? "" : etatRate(a)) })),
    ].sort((a, b) => String(b.at).localeCompare(String(a.at))).map((x) => x.html);

    const anos = d.anomalies?.filter((a) => !a.resolved_at) ?? [];

    zone.innerHTML = `
      <div class="editeur">
        <div class="row wrap"><h2 class="sp t30">${txt(email)}</h2>${chipStatut(statut)}</div>
        ${d.blocage ? `<p class="msg">Révoquée le ${esc(fmtDate(d.blocage.blocked_at))} par ${esc(d.blocage.staff_email ?? "?")} : ${txt(d.blocage.reason)}</p>` : ""}
        ${anos.map((a) => `<p class="msg${a.severity === "alerte" ? "" : " info"}">${txt(a.detail)}</p>`).join("")}
        ${boutons.length ? `<div class="row wrap">${boutons.join("")}</div>` : ""}
      </div>
      <div class="l2 fiche"><div>${blocCommande}</div><div>${blocLicence}</div></div>
      ${d.key_hash ? kv("Empreinte de la clé", `<span class="mono">${esc(d.key_hash)}</span>`) : `<p class="vide">Commande sans clé de licence.</p>`}
      ${d.relance ? kv("Relance « jamais activée »", `${d.relance.outcome === "sent" ? "Envoyée" : "Échec"} le ${esc(fmtDate(d.relance.sent_at))}`) : ""}
      <div class="bloc suite"><h2>Ce qui s’est passé</h2>${passe.length ? limiter(passe, 8) : `<p class="vide">Rien : aucune demande de licence sur les 30 derniers jours, aucune action du staff.</p>`}</div>`;

    for (const b of $$("[data-act]", zone)) b.addEventListener("click", () => agir(b.dataset.act, d, admin, () => ouvrirDossier(ct, { key_hash: d.key_hash })));
    if (matchMedia("(max-width: 1100px)").matches) zone.scrollIntoView({ behavior: doux(), block: "start" });
  }

  function agir(act, d, admin, apres) {
    const kh = d.key_hash;
    const defs = {
      revoquer: {
        titre: "Révoquer la clé",
        texte: "Le serveur de licences refusera cette clé, même si Polar l'accorde encore. Sous 20 minutes si ClutchX est ouvert, sinon à son prochain lancement, l'app du client crée un point de restauration, annule tous les réglages encore appliqués et revient à l'écran d'activation. Tu peux réactiver la clé ensuite, mais pas rendre ces réglages : le client devra les réappliquer. À réserver au remboursement oublié, à la fraude ou au partage établi.",
        motif: true, libelle: "Révoquer",
      },
      reactiver: { titre: "Réactiver la clé", texte: "Retire la révocation faite depuis l'admin. Le client réactive ClutchX avec sa clé ou son compte, puis réapplique ses réglages. Si la clé est remboursée ou révoquée chez Polar, le serveur continuera de la refuser.", motif: true, libelle: "Réactiver" },
      autoriser_changement: {
        titre: "Autoriser un autre PC",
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
    ouvrirModale(defs[act], async (motif, forcer) => {
      const r = await api(act, { key_hash: kh, motif, forcer });
      toast(r.message || "Fait.");
      apres();
    });
  }

  // ── Fenêtre de confirmation ───────────────────────────────────────────────
  let surConfirmation = null;
  let focusAvant = null;
  function ouvrirModale(def, action) {
    $("#mod-titre").textContent = typo(def.titre);
    $("#mod-texte").textContent = typo(def.texte);
    $("#mod-champ-motif").hidden = !def.motif;
    $("#mod-motif").value = "";
    $("#mod-champ-forcer").hidden = !def.forcer;
    $("#mod-forcer").checked = false;
    $("#mod-ok").textContent = typo(def.libelle);
    $("#mod-extra").innerHTML = def.extra || ""; // morceaux écrits dans ce fichier, données déjà échappées
    $("#mod-champ-phrase").hidden = !def.phrase;
    $("#mod-phrase").value = "";
    if (def.phrase) $("#mod-phrase-lbl").textContent = `Pour confirmer, écris ${def.phrase}`;
    $("#mod-msg").hidden = true;
    focusAvant = document.activeElement;
    $("#modale").hidden = false;
    $("#ecran-console").inert = true; // le clavier et les lecteurs d'écran restent dans la fenêtre
    surConfirmation = { def, action };
    (def.phrase ? $("#mod-phrase") : def.motif ? $("#mod-motif") : $("#mod-ok")).focus();
  }
  function fermerModale() {
    if ($("#modale").hidden) return;
    $("#modale").hidden = true;
    $("#mod-extra").replaceChildren();
    $("#ecran-console").inert = false;
    surConfirmation = null;
    if (focusAvant?.isConnected) focusAvant.focus();
    focusAvant = null;
  }

  $("#f-modale").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!surConfirmation || $("#mod-ok").disabled) return;
    const enCours = surConfirmation;
    const { def, action } = enCours;
    const motif = $("#mod-motif").value.trim();
    if (def.motif && motif.length < 5) { montrerErreurModale("Indique un motif (5 caractères au moins)."); return; }
    const phrase = $("#mod-phrase").value;
    if (def.phrase && normaliser(phrase) !== normaliser(def.phrase)) { montrerErreurModale(`Écris exactement ${def.phrase}.`); return; }
    $("#mod-ok").disabled = true;
    try {
      await action(motif, $("#mod-forcer").checked, phrase);
      if (surConfirmation === enCours) fermerModale();
    } catch (e) {
      if (e.code !== "session" && surConfirmation === enCours) montrerErreurModale(e.message);
      else if (e.code !== "session") toast(e.message, true);
    } finally {
      $("#mod-ok").disabled = false;
    }
  });
  const normaliser = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
  function montrerErreurModale(t) { const m = $("#mod-msg"); m.textContent = typo(t); m.hidden = false; }
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fermerModale(); });
  $("#modale").addEventListener("click", (ev) => { if (ev.target.id === "modale") fermerModale(); });

  // ── Anomalies ─────────────────────────────────────────────────────────────
  async function vueAnomalies(ct) {
    const d = await api("anomalies");
    const lib = d.libelles || {};
    const rang = { alerte: 0, surveiller: 1 };
    const ouvertes = d.anomalies.filter((a) => !a.resolved_at).sort((a, b) => (rang[a.severity] ?? 2) - (rang[b.severity] ?? 2));
    const resolues = d.anomalies.filter((a) => a.resolved_at);
    const n = ouvertes.length;
    majCompteurAnomalies(n);
    const carte = (a, i) => {
      const cible = a.key_hash || a.order_id;
      const rouge = i === 0 && a.severity === "alerte";
      const revocable = a.kind === "rembourse_non_revoque" && /^[0-9a-f]{64}$/.test(a.key_hash ?? "");
      return `<section class="bd cut ${rouge ? "rg" : ""}"><div><h2>${txt(lire(lib, a.kind, a.kind))}</h2><p>${txt(a.detail)}</p>
        <small>${a.customer_email ? `${esc(a.customer_email)} · ` : ""}vue depuis le ${esc(fmtJour(a.first_seen))}</small></div>
        <div class="row">${rouge || revocable ? "" : a.severity === "alerte" ? et("Alerte") : a.severity === "surveiller" ? et("À surveiller", "am") : et("Information", "n")}
        ${revocable ? `<button type="button" class="bt ${rouge ? "w1" : "r"}" data-revoquer-ano="${esc(a.key_hash)}">Révoquer</button>` : ""}
        ${cible ? `<a class="bt ${rouge && !revocable ? "w1" : rouge ? "sombre" : ""}" href="#licences/${esc(encodeURIComponent(cible))}">Ouvrir le dossier</a>` : ""}</div></section>`;
    };
    ct.innerHTML = `
      ${entete(n ? `${enLettres(n)} ${n > 1 ? "ventes" : "vente"} à vérifier.` : "Rien à vérifier.", "Le contrôle passe chaque jour. Une anomalie se ferme seule quand sa cause disparaît.")}
      ${n ? `<div class="bds">${ouvertes.map(carte).join("")}</div>` : `<section class="px pn hau cut"><h2>Tout est en ordre.</h2><p>Aucune anomalie ouverte.</p></section>`}
      <section class="bloc"><h2>Déjà réglées, 14 jours</h2>${resolues.length ? limiter(resolues.map((a) => {
        const cible = a.key_hash || a.order_id;
        return li(txt(lire(lib, a.kind, a.kind)), `${txt(a.detail)}<br>${a.customer_email ? `${esc(a.customer_email)} · ` : ""}vue le ${esc(fmtJour(a.first_seen))}, réglée le ${esc(fmtJour(a.resolved_at))}`,
          cible ? `<a class="bt pt" href="#licences/${esc(encodeURIComponent(cible))}">Dossier</a>` : "");
      }), 8) : `<p class="vide">Rien de réglé récemment.</p>`}</section>`;
    for (const b of $$("[data-revoquer-ano]", ct)) b.addEventListener("click", () => agir("revoquer", { key_hash: b.dataset.revoquerAno }, estAdmin(), route));
  }

  // ── Tâches planifiées ─────────────────────────────────────────────────────
  async function vueTaches(ct) {
    const d = await api("taches");
    const admin = estAdmin();
    const derniere = (id) => d.executions.find((x) => x.task === id);
    const ratees = d.taches.filter((t) => derniere(t.id)?.ok === false);
    const jamais = d.taches.filter((t) => !derniere(t.id));
    const titre = ratees.length ? (ratees.length === 1 ? "Une tâche a échoué." : `${enLettres(ratees.length)} tâches ont échoué.`)
      : jamais.length === d.taches.length ? "Rien n’a encore tourné." : "Ça tourne tout seul.";
    const cartes = d.taches.map((t) => {
      const x = derniere(t.id);
      const rate = x?.ok === false;
      return `<section class="bd fin cut ${rate ? "rg" : ""}"><div><h2>${txt(lire(TACHES, t.id, t.id))}</h2><p>${txt(t.role)}</p>
        <small>${txt(t.horaire)}${x ? ` · dernière fois : ${esc(quand(x.at))}` : ""}</small>
        ${x && resume(x.summary) ? `<small>${txt(resume(x.summary).slice(0, 400))}</small>` : ""}</div>
        <div class="row">${!x ? et("Jamais lancée", "n") : x.ok ? et("Réussie", "bl") : et("Échec", "n")}
        ${admin ? `<button type="button" class="bt pt ${rate ? "w1" : ""}" data-tache="${esc(t.id)}" aria-label="Lancer : ${txt(lire(TACHES, t.id, t.id))}">Lancer</button>` : ""}</div></section>`;
    }).join("");
    const cfg = d.config || {};
    ct.innerHTML = `
      ${entete(titre, "Les alertes et le rapport partent sur le Discord du staff.")}
      <div class="bds">${cartes}</div>
      <div class="l2">
        <section class="ca cut"><h2>Surveillance</h2>${CONTROLES.map((id) => {
          const s = d.services.find((x) => x.check_id === id);
          if (!controleVisible(id, s)) return "";
          return `<div class="sv"><u class="${{ ok: "", warn: "am", down: "ko" }[s?.state] ?? "nu"}"></u><span class="tx"><b>${txt(lire(SERVICES, id, id))}</b>
            <small class="detail">${txt(s?.detail ?? "Pas encore contrôlé.")}${s ? ` Depuis le ${esc(fmtDate(s.since))}.` : ""}</small></span>${chipEtat(s?.state)}</div>`;
        }).join("")}</section>
        <section class="bloc"><h2>Ce qu’il faut pour tourner</h2>
          ${kv("POLAR_ACCESS_TOKEN", oui(cfg.polar_relie), true)}
          ${kv("DISCORD_WEBHOOK_ALERTES", oui(cfg.webhook_alertes), true)}
          ${kv("DISCORD_WEBHOOK_RAPPORT", oui(cfg.webhook_rapport), true)}
          ${kv("Envoi d’e-mails", cfg.email_pret ? oui(true) : `<b>${esc((cfg.email_manque || []).join(", ") || "À régler")}</b>`, true)}
          ${kv("Relances automatiques", oui(cfg.relances_actives, "Actives", "Désactivées"), true)}
          <p class="petit">Où les régler : docs/ADMIN.md, section « Secrets ».</p></section>
      </div>
      <section class="bloc"><h2>Historique</h2>${d.executions.length ? limiter(d.executions.slice(0, 40).map((x) =>
        li(txt(lire(TACHES, x.task, x.task)), `${esc(((x.ms || 0) / 1000).toFixed(1).replace(".", ","))} s${resume(x.summary) ? ` · ${txt(resume(x.summary).slice(0, 300))}` : ""}`, `${x.ok ? "" : et("Échec")}<small>${esc(quand(x.at))}</small>`)), 8)
        : `<p class="vide">Aucune exécution pour l’instant.</p>`}</section>`;
    for (const b of $$("[data-tache]", ct)) {
      b.addEventListener("click", async () => {
        b.disabled = true;
        b.textContent = "En cours…";
        try {
          const r = await api("lancer_tache", { task: b.dataset.tache });
          const nom = lire(TACHES, r.tache, r.tache);
          toast(r.ok ? `${nom} : terminée.` : `${nom} : échec.`, !r.ok);
          if (ct.isConnected) route();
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
    if (!estAdmin()) { ct.innerHTML = `${entete("Liste d’attente", "")}${reserveAdmin}`; return; }
    const d = await api("liste_attente");
    const c = d.chiffres || {};
    const n = Number(c.a_prevenir) || 0;
    ct.innerHTML = `
      ${entete(n ? "Ils t’attendent." : "Personne n’attend encore.", "Les inscrits du site avant la sortie, avec double confirmation.")}
      <section class="px pr hau grand cut"><b class="enorme">${n.toLocaleString("fr-FR")}</b><h2>${n > 1 ? "personnes" : "personne"} à prévenir</h2>
        <p>Adresses confirmées et non désinscrites, dont ${esc(c.a_prevenir_en ?? 0)} en anglais.</p>
        <div class="row"><button class="bt r" type="button" id="exporter"${n ? "" : " disabled"}>Exporter les adresses</button></div></section>
      <div class="nb cut">
        <div><small>Confirmées</small><b>${esc(c.confirmees ?? 0)}</b><small>Lien ouvert</small></div>
        <div><small>Pas encore confirmées</small><b>${esc(c.en_attente ?? 0)}</b><small>Effacées après 30 jours</small></div>
        <div><small>Désinscrites</small><b>${esc(c.desinscrites ?? 0)}</b><small>De tous nos e-mails, jamais exportées</small></div>
      </div>
      <p>Chaque export (fichier CSV) est écrit au journal. Il contient des données personnelles : efface-le dès que l’annonce est partie. Chaque ligne porte le lien de désinscription de la personne : il doit figurer dans l’e-mail. L’envoi préparé (guide « Publier une version », annonce de sortie) le met tout seul.</p>`;
    const b = $("#exporter", ct);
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
        toast(`${pluriel(r.chiffres?.a_prevenir ?? 0, "adresse exportée", "adresses exportées")}.`);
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
  let cleRevelee = null; // { id, cle, expire_le } : affichée tant qu'on ne l'a pas masquée ou quitté l'écran

  async function vueClesEssai(ct) {
    if (!estAdmin()) { cleRevelee = null; ct.innerHTML = `${entete("Clés d’essai", "")}${reserveAdmin}`; return; }
    const gen = generation;
    const d = await api("cles_essai");
    if (!toujours(gen)) return;
    const plein = d.actives >= d.max;
    const durees = d.durees || [7, 30, 90];
    const options = durees.map((j) => `<option value="${esc(j)}"${j === d.duree_defaut ? " selected" : ""}>${esc(j)} jours</option>`).join("");
    const echeance = (k) => {
      if (k.etat === "révoquée") return "Révoquée";
      const jours = Math.ceil((Date.parse(k.expire_le) - Date.now()) / 864e5);
      return k.etat === "active" ? `Encore ${pluriel(jours, "jour", "jours")}, jusqu’au ${fmtJour(k.expire_le)}` : `Terminée le ${fmtJour(k.expire_le)}`;
    };
    const cles = d.cles.map((k) => {
      const l = k.licence;
      const sous = [`${esc(echeance(k))}`, `clé <span class="mono">…${esc(k.fin)}</span>, créée le ${esc(fmtJour(k.creee_le))}`,
        !l ? "Pas encore activée" : `Activée le ${esc(fmtJour(l.activee_le))}, ${l.pc_lie ? "PC lié" : "PC libéré"}${l.compte_lie ? ", compte lié" : ""}${l.vue_le ? `, vue le ${esc(fmtDate(l.vue_le))}` : ""}${l.bloquee ? ", révoquée dans le dossier" : ""}. <a class="lien" href="#licences/${esc(l.key_hash)}">Ouvrir le dossier</a>`].join("<br>");
      const nom = `${txt(k.note)} (…${esc(k.fin)})`;
      const actions = k.etat === "révoquée" ? et("Révoquée", "n") : `<span class="acts">${k.etat === "active" ? "" : et("Finie", "n")}
        <button class="bt pt" type="button" data-prolonger="${esc(k.id)}" data-fin="${esc(k.fin)}" aria-label="Prolonger ${nom}">Prolonger</button>
        <button class="bt pt" type="button" data-revoquer="${esc(k.id)}" data-fin="${esc(k.fin)}" data-activee="${l ? "1" : ""}" aria-label="Révoquer ${nom}">Révoquer</button></span>`;
      return li(txt(k.note), sous, actions, "haut");
    });
    const revelee = cleRevelee ? `
      <section class="px pr hau cut" id="essai-revelee"><h2>À copier maintenant.</h2>
        <p>Elle ne sera plus affichée : seule sa fin reste dans la liste. Valable jusqu’au ${esc(fmtJour(cleRevelee.expire_le))}. Transmets-la en privé, jamais dans un salon public.</p>
        <p class="mono cle" id="essai-cle">${esc(cleRevelee.cle)}</p>
        <div class="row wrap"><button class="bt r" type="button" id="essai-copier">Copier la clé</button><button class="bt" type="button" id="essai-masquer">C’est noté, masquer</button></div>
      </section>` : "";

    ct.innerHTML = `
      ${entete("Prêter ClutchX.", "Pour un testeur ou un créateur, sans passer par Polar. La clé s’arrête toute seule.")}
      ${revelee}
      <div class="col2 essais">
        <section class="px pn hau moyen cut"><h2>Une clé, pour qui ?</h2><p>Un nom pour t’y retrouver, une durée, et c’est prêt.</p>
          <form id="f-essai" novalidate>
            <div class="ch"><input id="essai-note" maxlength="120" autocomplete="off" placeholder="Nom du testeur, ou son PC" aria-label="Pour qui, pour quel PC"${plein ? " disabled" : ""}>
              <div class="seg" role="radiogroup" aria-label="Durée">${durees.map((j) => `<label><input class="vh" type="radio" name="essai-duree" value="${esc(j)}" aria-label="${esc(j)} jours"${j === d.duree_defaut ? " checked" : ""}><span>${esc(j)} j</span></label>`).join("")}</div></div>
            <p id="essai-msg" class="msg" role="alert" hidden></p>
            <div class="row wrap"><button class="bt r" type="submit" id="essai-creer"${plein ? " disabled" : ""}>Créer la clé</button>
              <small>${esc(d.actives)} ${d.actives > 1 ? "clés actives" : "clé active"} sur ${esc(d.max)}. ${plein ? "Révoque une clé qui ne sert plus." : `Au plus ${esc(d.horizon_jours)} jours d’avance.`}</small></div>
          </form></section>
        <section class="bloc"><h2>Clés prêtées</h2>${cles.length ? limiter(cles, 6) : `<p class="vide">Aucune clé d’essai pour l’instant.</p>`}</section>
      </div>`;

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
      if (note.length < 3) { msg.textContent = "Indique un nom (3 caractères au moins) : pour qui, pour quel PC."; msg.hidden = false; $("#essai-note", ct).focus(); return; }
      const duree = Number($("[name=essai-duree]:checked", ct)?.value ?? d.duree_defaut);
      const b = $("#essai-creer", ct);
      if (b.disabled) return;
      b.disabled = true;
      try {
        const r = await api("cle_essai_creer", { note, duree });
        toast(r.message || "Clé créée.");
        cleRevelee = { id: r.id, cle: r.cle, expire_le: r.expire_le };
        if (location.hash === "#essais") route(); else location.hash = "#essais"; // la clé ne se relit pas : on y revient
      } catch (e) {
        if (e.code !== "session") { msg.textContent = typo(e.message); msg.hidden = false; }
        b.disabled = false;
      }
    });

    for (const b of $$("[data-prolonger]", ct)) {
      b.addEventListener("click", () => ouvrirModale({
        titre: `Prolonger la clé …${b.dataset.fin}`,
        texte: "La durée s'ajoute à l'échéance actuelle, ou à aujourd'hui si la clé a expiré.",
        extra: `<label class="champ"><span>Durée ajoutée</span><select id="mod-duree">${options}</select></label>`,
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
        motif: true, libelle: "Révoquer",
      }, async (motif) => {
        const r = await api("cle_essai_revoquer", { id: b.dataset.revoquer, motif });
        toast(r.message || "Clé révoquée.");
        route();
      }));
    }
  }

  // ── Journal du staff ──────────────────────────────────────────────────────
  const FAMILLES = {
    clients: new Set(["chercher", "dossier", "anomalies", "revoquer", "reactiver", "autoriser_changement", "annuler_changement", "renvoyer_cle", "liste_attente_export", "cle_essai_creer", "cle_essai_prolonger", "cle_essai_revoquer"]),
    publier: new Set(["publier", "approuver", "abandonner", "retirer", "annonce", "contenu_ecrire"]),
    coulisses: new Set(["fusionner", "lancer_tache", "staff_ajoute", "refus_acces"]),
  };
  async function vueJournal(ct) {
    const d = await api("journal", { limite: 300 });
    const il6j = Date.now() - 6 * 864e5;
    const groupes = [];
    for (const a of d.actions) {
      const p = parties(a.at);
      const cle = p ? `${p.year}-${p.month}-${p.day}` : "?";
      if (groupes.at(-1)?.cle !== cle) groupes.push({ cle, titre: !p ? "—" : Date.parse(a.at) > il6j ? majuscule(p.weekday) : `${p.day} ${moisCourt(a.at)}`, jour: p ? jourDe(p) : "", lignes: [] });
      const famille = Object.keys(FAMILLES).find((f) => FAMILLES[f].has(a.action)) ?? "coulisses";
      const sous = [esc(a.staff_email ?? "—"), txt(resume(a.detail)), a.key_hash ? `<a class="lien mono" href="#licences/${esc(a.key_hash)}">clé ${esc(court(a.key_hash, 12))}</a>` : ""].filter(Boolean).join(" · ");
      groupes.at(-1).lignes.push(`<div class="li" data-famille="${famille}" data-ok="${a.ok ? "1" : ""}"><span class="tx"><b>${txt(lire(ACTIONS, a.action, a.action))}</b><small>${sous}</small></span>${a.ok ? "" : etatRate(a)}<small>${esc(fmtHeure(a.at))}</small></div>`);
    }
    ct.innerHTML = `
      ${entete("Qui a fait quoi.", "Rien ne s’efface ici, même les refus. Les 300 dernières actions.")}
      <div class="row filtres"><div class="ch bas sp"><input id="j-filtre" autocomplete="off" spellcheck="false" placeholder="Chercher une action ou un e-mail" aria-label="Chercher une action ou un e-mail"></div>
        <div class="seg" role="group" aria-label="Filtrer"><button type="button" class="on" aria-pressed="true" data-f="">Tout</button><button type="button" aria-pressed="false" data-f="clients">Clients</button><button type="button" aria-pressed="false" data-f="publier">Publier</button><button type="button" aria-pressed="false" data-f="coulisses">Coulisses</button><button type="button" aria-pressed="false" data-f="refus">Refus</button></div></div>
      ${groupes.map((g) => `<section class="jr"><h2 title="${esc(g.jour)}">${esc(g.titre)}</h2><div>${g.lignes.join("")}</div></section>`).join("")}
      <p class="vide" id="j-vide" role="status"${d.actions.length ? " hidden" : ""}>${d.actions.length ? "Rien ne correspond." : "Journal vide."}</p>`;
    let famille = "";
    const filtrer = () => {
      const q = typo($("#j-filtre", ct).value.trim()).toLowerCase();
      let vus = 0;
      for (const s of $$(".jr", ct)) {
        let n = 0;
        for (const l of $$(".li", s)) {
          l.hidden = !((!famille || (famille === "refus" ? !l.dataset.ok : l.dataset.famille === famille)) && (!q || l.textContent.toLowerCase().includes(q)));
          if (!l.hidden) n++;
        }
        s.hidden = !n;
        vus += n;
      }
      $("#j-vide", ct).hidden = vus > 0;
    };
    $("#j-filtre", ct).addEventListener("input", filtrer);
    for (const b of $$("[data-f]", ct)) {
      b.addEventListener("click", () => {
        famille = b.dataset.f;
        for (const x of $$("[data-f]", ct)) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }
        filtrer();
      });
    }
  }

  // ── Outils communs de l'administration ────────────────────────────────────
  const estAdmin = () => moi?.role === "admin";
  const toujours = (gen) => gen === generation; // l'écran n'a pas changé entre-temps
  const NOMS_RUN = {
    "publier.yml": "Préparation", "approuver.yml": "Approbation", "diffuser.yml": "Diffusion",
    "retirer.yml": "Retrait", "emails-suite.yml": "Envoi des e-mails",
  };
  const nomRun = (x) => lire(NOMS_RUN, x.fichier, x.nom);
  function chipRun(statut, conclusion) {
    if (statut && statut !== "completed") return et(["queued", "waiting", "pending", "requested"].includes(statut) ? "En attente" : "En cours", "am");
    const [texte, sorte] = lire({
      success: ["Réussi", "bl"], failure: ["Échec", ""], timed_out: ["Délai dépassé", ""], startup_failure: ["Échec au démarrage", ""],
      cancelled: ["Annulé", "n"], skipped: ["Ignoré", "n"], action_required: ["Action requise", "am"],
    }, conclusion, [conclusion ?? "—", "n"]);
    return et(texte, sorte);
  }
  const lienGithub = (url, texte = "Ouvrir sur GitHub", nom = "") =>
    url && /^https:\/\/github\.com\//.test(url) ? `<a class="bt pt" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${txt(texte)}${nom ? ` : ${esc(nom)}` : ""} (GitHub, nouvel onglet)">${txt(texte)}</a>` : "";
  const sansJeton = (d) => `<p class="msg info">Le jeton GitHub de l’administration n’est pas encore déposé (${esc((d.manque || ["GITHUB_ADMIN_TOKEN"]).join(", "))}). Voir docs/ADMIN.md, section « Secrets ».</p>`;
  const reserveAdmin = `<p class="msg info">Réservé aux administrateurs.</p>`;
  const lignes = (t) => String(t ?? "").split(/\r?\n/).map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
  const versionSaisie = (v) => String(v ?? "").trim().replace(/^v/i, "").replace(/\s+/g, "");
  const relancerPlusTard = (ms = 5000) => { const gen = generation; setTimeout(() => { if (toujours(gen)) route(); }, ms); };
  const dureeRun = (x) => {
    const s = Math.round((Date.parse(x.maj) - Date.parse(x.debut)) / 1000);
    return x.statut === "completed" && s > 0 ? (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`) : "";
  };
  const ligneRun = (x, depot, sous, titre = nomRun(x)) => `<button type="button" class="li" data-run="${esc(x.id)}" data-depot="${depot}"><span class="tx"><b>${txt(titre)}</b><small>${sous}</small></span>${depot === "site" && x.conclusion === "success" ? et("En ligne", "bl") : chipRun(x.statut, x.conclusion)}</button>`;

  // Suivi en direct d'une exécution GitHub Actions : étapes relues toutes les 5 secondes.
  let suiviActif = 0; // un seul suivi à la fois
  async function suivre(zone, id, depot = "clutchx") {
    const gen = generation;
    const ici = ++suiviActif;
    clearTimeout(minuteurVue);
    const valable = () => toujours(gen) && ici === suiviActif && zone.isConnected;
    const tour = async () => {
      if (!valable()) return;
      let d;
      try {
        d = await api("execution", { id, depot });
      } catch (e) {
        if (valable()) erreurVue(zone, e);
        return;
      }
      if (!valable()) return;
      const x = d.execution;
      const etat = (s) => s.statut !== "completed" ? (s.statut === "in_progress" ? "cours" : "attente")
        : s.conclusion === "success" ? "fait" : s.conclusion === "skipped" ? "saute" : "rate";
      zone.innerHTML = `
        <div class="row wrap"><div class="sp"><h2>${txt(nomRun(x))}</h2>
          <small>${txt(x.titre)} · ${esc(quand(x.debut))}${x.acteur ? ` · ${esc(x.acteur)}` : ""}${x.statut !== "completed" ? " · relu toutes les 5 s" : ""}</small></div>
          ${chipRun(x.statut, x.conclusion)}${lienGithub(x.url)}</div>
        ${d.jobs.length ? d.jobs.map((j) => `<div class="job"><div class="row"><b class="sp">${esc(j.nom)}</b>${chipRun(j.statut, j.conclusion)}</div>
          <ol class="etapes">${j.etapes.map((s) => `<li class="${etat(s)}">${esc(s.nom)}</li>`).join("")}</ol></div>`).join("")
          : `<p class="vide">Les étapes s’afficheront au démarrage de l’exécution.</p>`}`;
      if (x.statut !== "completed") minuteurVue = setTimeout(tour, 5000);
    };
    zone.hidden = false;
    zone.innerHTML = `<p class="charge">Lecture des étapes…</p>`;
    await tour();
  }

  function brancherSuivi(ct, executions) {
    const zone = $("#suivi", ct);
    const marquer = (l) => { for (const y of $$("[data-run]", ct)) { y.classList.toggle("on", y === l); y.setAttribute("aria-pressed", String(y === l)); } };
    for (const l of $$("[data-run]", ct)) {
      l.addEventListener("click", () => {
        marquer(l);
        suivre(zone, Number(l.dataset.run), l.dataset.depot || "clutchx");
        zone.scrollIntoView({ behavior: doux(), block: "nearest" });
      });
    }
    const enCours = executions.find((x) => x.statut !== "completed");
    if (enCours) {
      marquer($$("[data-run]", ct).find((y) => y.dataset.run === String(enCours.id)));
      suivre(zone, enCours.id);
    }
  }

  // ── Publier une version ───────────────────────────────────────────────────
  // Le ticket reprend l'aperçu de la préparation (scripts/publication/apercu.py) : on en tire les nouveautés
  // et les contrôles. Le texte complet reste toujours consultable.
  function lireTicket(corps) {
    const l = String(corps ?? "").split(/\r?\n/);
    const puces = (debut, fin) => {
      const i = l.findIndex((x) => debut.test(x));
      if (i < 0) return [];
      const j = l.findIndex((x, k) => k > i && fin.test(x));
      return l.slice(i + 1, j < 0 ? undefined : j).filter((x) => /^- /.test(x)).map((x) => x.slice(2).replace(/`/g, "").trim());
    };
    return { nouveautes: puces(/^\*\*Français\*\*/, /^(\*\*|#)/), controles: puces(/^## Publication de ClutchX/, /^###/) };
  }

  async function vuePublier(ct) {
    const d = await api("publications");
    if (!d.configure) { ct.innerHTML = entete("Une version", "") + sansJeton(d); return; }
    const adm = estAdmin();
    const enLigne = d.versions.filter((v) => !v.retiree);
    const derniere = enLigne[0]?.version;
    const actif = (...f) => d.executions.some((x) => f.includes(x.fichier) && x.statut !== "completed");
    const etape = actif("approuver.yml", "diffuser.yml") ? 2 : d.tickets.length ? 1 : 0;
    const etapes = [
      ["Écrire", etape > 0 ? "Fait" : actif("publier.yml") ? "Préparation en cours" : "Numéro et nouveautés"],
      ["Relire", etape > 1 ? "Fait" : etape === 1 ? "C’est ici que tu en es" : "L’aperçu, puis ton accord"],
      ["Diffuser", etape === 2 ? "En cours" : "App, site, Discord, e-mails"],
    ].map(([a, b], i) => `<li class="${i < etape ? "ok" : i === etape ? "on" : ""}"${i === etape ? " aria-current=\"step\"" : ""}>${a}<small>${b}</small></li>`).join("");

    const tickets = d.tickets.map((t) => {
      const lu = lireTicket(t.corps);
      const phrase = `APPROUVER ${t.version}`;
      return `
      <div class="col2">
        <section>
          <div class="bloc"><h2>Ce que verront les joueurs</h2>${lu.nouveautes.length ? lu.nouveautes.map((n) => li(txt(n), "")).join("") : `<p class="vide">À lire dans l’aperçu complet.</p>`}</div>
          ${lu.controles.length ? `<div class="bloc"><h2>Contrôles</h2>${lu.controles.map((n) => { const i = n.indexOf(" : "); return li(txt(i < 0 ? n : n.slice(0, i)), i < 0 ? "" : txt(n.slice(i + 3))); }).join("")}</div>` : ""}
          <details class="tout"><summary>Lire l’aperçu complet (ticket n° ${esc(t.numero)})</summary><div class="apercu">${esc(t.corps)}</div></details>
        </section>
        <section class="px pn hau grand cut"><h2>Prête à partir.</h2><p>En attente depuis le ${esc(fmtDate(t.ouvert_le))}.</p>
          ${adm && t.version ? `<form data-approuver="${esc(t.numero)}" data-version="${esc(t.version)}" novalidate>
            <p id="ap-${esc(t.numero)}">Pour confirmer, écris ${esc(phrase)}. Tout part en même temps, et la diffusion ne s’annule pas ; la version pourra être retirée.</p>
            <div class="ch"><input name="phrase" autocomplete="off" spellcheck="false" aria-label="Phrase de confirmation" aria-describedby="ap-${esc(t.numero)}"></div>
            <p class="msg" role="alert" hidden></p>
            <div class="row wrap"><button class="bt r" type="submit">Diffuser</button><button class="bt" type="button" data-abandonner="${esc(t.numero)}" data-version="${esc(t.version)}">Abandonner</button></div></form>`
          : adm ? `<p>Version illisible dans le titre du ticket : règle-le sur GitHub.</p>` : `<p>Un administrateur doit donner son accord.</p>`}
          <div class="row">${lienGithub(t.url, "Voir le ticket")}</div></section>
      </div>`;
    }).join("");

    const formulaireVersion = adm ? `<form id="f-publier" class="form" novalidate>
        <label class="champ"><span>Numéro${derniere ? ` (dernière en ligne : ${esc(derniere)})` : ""}</span><input id="p-version" placeholder="1.0.1" autocomplete="off" spellcheck="false"></label>
        <div class="l2">
          <label class="champ"><span>Nouveautés en français, une par ligne (8 au plus)</span><textarea id="p-fr" rows="5"></textarea></label>
          <label class="champ"><span>En anglais, dans le même ordre</span><textarea id="p-en" rows="5"></textarea></label>
        </div>
        <div>${bascule("p-essai", "Essai à blanc", "Tout est préparé et vérifié, rien n’est envoyé", " checked")}
        ${bascule("p-obligatoire", "Mise à jour obligatoire", "Correctif de sécurité ou de licence")}</div>
        <div class="row wrap"><button class="bt r" type="submit">Lancer la préparation</button><small>Hors essai, on te demandera d’écrire PUBLIER et le numéro</small></div>
      </form>` : reserveAdmin;

    ct.innerHTML = `
      ${entete(d.tickets[0]?.version ? `Version ${d.tickets[0].version}.` : "Une nouvelle version.", "Trois étapes. Rien ne part sans ton accord.")}
      ${d.workflows_absents?.length ? `<p class="msg">Workflows absents de main : ${esc(d.workflows_absents.join(", "))}. La publication unifiée doit d’abord être fusionnée.</p>` : ""}
      <ol class="ea">${etapes}</ol>
      ${tickets}
      <section class="ca cut" id="suivi" aria-label="Suivi de l’exécution" hidden></section>
      <details class="pli cut"${d.tickets.length ? "" : " open"}><summary><span class="tx"><b>${d.tickets.length ? "Préparer une autre version" : "Écrire la version"}</b><span class="sous-t">Tests, compilation signée et aperçu : 20 à 30 minutes.${d.tickets.length ? " Elle remplacera celle qui attend." : ""}</span></span><span class="bt pt"><span class="f">Écrire</span><span class="o">Refermer</span></span></summary>${formulaireVersion}</details>
      <details class="pli cut"><summary><span class="tx"><b>Une version pose problème ?</b><span class="sous-t">Elle quitte le site et le flux de mise à jour. L’app reste sur ce qu’elle a.</span></span><span class="bt pt"><span class="f">Retirer une version</span><span class="o">Refermer</span></span></summary>
        ${!adm ? reserveAdmin : enLigne.length ? `<form id="f-retirer" class="form" novalidate>
          <label class="champ"><span>Version</span><select id="r-version">${enLigne.map((v) => `<option value="${esc(v.version)}">${esc(v.version)}${v.date ? `, ${esc(v.date)}` : ""}</option>`).join("")}</select></label>
          <div class="l2">
            <label class="champ"><span>Message en français (facultatif, affiché dans l’app)</span><textarea id="r-fr" rows="3" maxlength="1000"></textarea></label>
            <label class="champ"><span>En anglais</span><textarea id="r-en" rows="3" maxlength="1000"></textarea></label>
          </div>
          <div>${bascule("r-essai", "Essai à blanc", "Montre ce que ferait le retrait, sans rien modifier", " checked")}
          ${bascule("r-email", "Prévenir les clients par e-mail", "Désinscriptions respectées")}</div>
          <div class="row wrap"><button class="bt r" type="submit">Retirer la version</button><small>Hors essai, on te demandera d’écrire RETIRER et le numéro</small></div>
        </form>` : `<p class="vide">Aucune version en ligne.</p>`}</details>
      <section class="bloc"><h2>Dernières exécutions</h2>${d.executions.length ? limiter(d.executions.map((x) => ligneRun(x, "clutchx", `${txt(x.titre)} · ${esc(quand(x.debut))}`)), 6)
        : `<p class="vide">Aucune publication pour l’instant.</p>`}</section>`;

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

    for (const f of $$("form[data-approuver]", ct)) {
      f.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const attendue = `APPROUVER ${f.dataset.version}`;
        const confirmation = $("[name=phrase]", f).value;
        const msg = $(".msg", f);
        const b = $("[type=submit]", f);
        if (b.disabled) return;
        if (normaliser(confirmation) !== normaliser(attendue)) { msg.textContent = `Écris exactement ${attendue}.`; msg.hidden = false; $("[name=phrase]", f).focus(); return; }
        msg.hidden = true;
        b.disabled = true;
        try {
          const r = await api("approuver", { ticket: Number(f.dataset.approuver), confirmation });
          toast(r.message);
          relancerPlusTard(6000);
        } catch (e) {
          if (e.code !== "session") { msg.textContent = typo(e.message); msg.hidden = false; }
          b.disabled = false;
        }
      });
    }
    for (const b of $$("[data-abandonner]", ct)) {
      b.addEventListener("click", () => ouvrirModale({
        titre: `Abandonner la version ${b.dataset.version}`,
        texte: "Ferme le ticket d'approbation. Si une diffusion avait déjà commencé, le ticket dira s'il faut aussi retirer la version. La préparation reste consultable sur GitHub.",
        libelle: "Abandonner la version",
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
        phrase: essai ? null : `RETIRER ${version}`, libelle: essai ? "Lancer l'essai" : "Retirer",
      }, async (_m, _f, confirmation) => {
        const r = await api("retirer", { version, message_fr, message_en, email, essai, confirmation });
        toast(r.message);
        relancerPlusTard();
      });
    });
  }

  // ── Annonces ──────────────────────────────────────────────────────────────
  async function vueAnnonces(ct) {
    if (!estAdmin()) { ct.innerHTML = entete("Une annonce", "") + reserveAdmin; return; }
    const d = await api("annonce_apercu");
    const n = d.destinataires || {};
    const nombre = (v) => d.destinataires ? esc(v ?? 0) : "Inconnu"; // lecture en échec : jamais zéro
    ct.innerHTML = `
      ${entete("Dis-leur quelque chose.", "Tu écris à gauche, tu vois à droite ce qu’ils recevront.")}
      <div class="l2">
        <form id="f-annonce" class="form" novalidate>
          <label class="champ"><span>Titre</span><input id="a-titre" maxlength="120" autocomplete="off"></label>
          <label class="champ"><span>Message en français</span><textarea id="a-fr" rows="7" maxlength="3500"></textarea></label>
          <label class="champ"><span>Message en anglais (exigé pour l’e-mail)</span><textarea id="a-en" rows="4" maxlength="3500"></textarea></label>
          <div><span class="lb">Où l’envoyer</span>
            ${bascule("a-discord", "Discord", d.discord_pret ? (d.role_client ? "Salon des annonces, mention du rôle Client vérifié" : "Salon des annonces, sans mention") : "Webhook DISCORD_WEBHOOK_ANNONCES à déposer", d.discord_pret ? " checked" : " disabled")}
            ${bascule("a-email", "E-mail", d.email_pret ? `${esc(pluriel(Number(n.aEnvoyer) || 0, "client", "clients"))}, dans la limite du quota du jour, la suite les matins suivants` : d.tables_email && !d.destinataires ? "Indisponible : lecture des clients en échec, recharge l’écran" : "Indisponible : jeton GitHub ou tables e-mail manquants", d.email_pret ? "" : " disabled")}</div>
          <div class="row wrap"><button class="bt r" type="submit">Envoyer</button><button class="bt" type="button" id="a-apercu">Vérifier</button><small>On te demandera d’écrire ENVOYER A TOUS</small></div>
        </form>
        <div>
          <div id="v-discord"><span class="lb">Sur Discord</span><div class="dc"><i aria-hidden="true"></i><div><b>ClutchX</b> <small>aujourd’hui à ${esc(fmtHeure(Date.now()))}</small>${d.role_client ? `<br><span class="mention">@Client vérifié</span>` : ""}
            <h2 data-v="titre"></h2><div class="pre" data-v="fr"></div></div></div></div>
          <div id="v-email"><span class="lb">Par e-mail</span><div class="ml"><span class="logotype" aria-hidden="true">Clutch<span class="lx"></span></span><b data-v="titre"></b>
            <div class="pre" data-v="fr"></div><div class="pre" data-v="en"></div><p class="pied">Lien vers clutchx.fr, puis un lien de désinscription personnel, en français et en anglais.</p></div></div>
          <section class="bloc suite"><h2>Qui le recevra</h2>
            ${kv("Clients avec une licence active", nombre(n.total))}
            ${kv("Désinscrits, exclus", nombre(n.desinscrits))}
            ${kv("Recevront l’e-mail", nombre(n.aEnvoyer))}
            ${kv("Salon Discord des annonces", oui(d.discord_pret), true)}
            <p class="petit">Jamais de mention @everyone sur Discord.</p></section>
        </div>
      </div>
      <section class="ca cut" id="a-resultat" aria-live="polite" hidden></section>`;

    const saisie = () => ({
      titre: $("#a-titre", ct).value.trim(), texte_fr: $("#a-fr", ct).value.trim(), texte_en: $("#a-en", ct).value.trim(),
      discord: $("#a-discord", ct).checked, email: $("#a-email", ct).checked,
    });
    const montrer = () => {
      const a = saisie();
      const v = { titre: a.titre || "Ton titre", fr: a.texte_fr || "Ton message.", en: a.texte_en || "Your message, in English." };
      for (const x of $$("[data-v]", ct)) x.textContent = v[x.dataset.v];
      $("#v-discord", ct).classList.toggle("off", !a.discord);
      $("#v-email", ct).classList.toggle("off", !a.email);
    };
    $("#f-annonce", ct).addEventListener("input", montrer);
    montrer();

    const zone = $("#a-resultat", ct);
    $("#a-apercu", ct).addEventListener("click", async (ev) => {
      const b = ev.currentTarget;
      b.disabled = true;
      try {
        const a = saisie();
        const r = await api("annonce", { ...a, essai: true });
        const e = r.discord?.embeds?.[0];
        zone.hidden = false;
        zone.innerHTML = `<h2>Tel que le serveur l’enverrait</h2><p class="petit">Rien n’est parti.</p>
          ${a.discord && e ? `<div class="suite"><span class="lb">Discord${r.discord.content ? ", avec mention du rôle client" : ""}</span><div class="apercu"><b>${esc(e.title)}</b>\n\n${esc(e.description)}</div></div>` : ""}
          ${a.email ? `<div class="suite"><span class="lb">E-mail « ${esc(r.email.sujet)} », ${r.destinataires ? esc(pluriel(r.destinataires.aEnvoyer, "destinataire", "destinataires")) : "nombre de destinataires inconnu"}</span><div class="apercu">${esc(r.email.texte)}</div></div>` : ""}`;
        zone.scrollIntoView({ behavior: doux(), block: "nearest" });
      } catch (e) {
        if (e.code !== "session") toast(e.message, true);
      } finally {
        b.disabled = false;
      }
    });
    $("#f-annonce", ct).addEventListener("submit", (ev) => {
      ev.preventDefault();
      const a = saisie();
      if (!a.discord && !a.email) { toast("Choisis au moins un canal.", true); return; }
      const canaux = [a.discord ? "le salon Discord des annonces" : "", a.email ? `${n.aEnvoyer ?? 0} client(s) par e-mail` : ""].filter(Boolean).join(" et ");
      ouvrirModale({
        titre: "Envoyer l'annonce à tous", texte: `« ${a.titre} » part vers ${canaux}. Un envoi ne se rattrape pas.`,
        phrase: "ENVOYER A TOUS", libelle: "Envoyer",
      }, async (_m, _f, confirmation) => {
        const r = await api("annonce", { ...a, confirmation });
        toast(r.message || "Envoyé.", r.fait === false);
        zone.hidden = false;
        zone.innerHTML = `<h2>Envoi</h2><p class="${r.fait === false ? "msg" : ""} suite">${txt(r.message)}</p>`;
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
  function htmlEcart(e, n) {
    const suite = (l) => l.length > n ? `<span>… ${l.length - n} de plus</span>` : "";
    return e.retirees.slice(0, n).map((l) => `<span class="moins">- ${esc(l)}</span>`).join("") + suite(e.retirees)
      + e.ajoutees.slice(0, n).map((l) => `<span class="plus">+ ${esc(l)}</span>`).join("") + suite(e.ajoutees);
  }

  const LIBELLES_FICHIERS = { "site/versions.json": ["Nouveautés", "versions"], "site/config.json": ["Adresses et prix", "réglages"] };
  const MOTS = {
    faq: "FAQ", cgu: "CGU", fps: "FPS", pc: "PC", dpc: "DPC", gpu: "GPU", hpet: "HPET", msi: "MSI", xmp: "XMP", expo: "EXPO", cs2: "CS2", lol: "LoL", windows: "Windows",
    fortnite: "Fortnite", valorant: "Valorant", warzone: "Warzone", securite: "sécurité", telecharger: "télécharger", nouveautes: "nouveautés", fonctionnalites: "fonctionnalités",
    confidentialite: "confidentialité", legales: "légales", reparation: "réparation", desinscription: "désinscription", reglage: "réglage", eleve: "élevé",
  };
  const LANGUES = { fr: "en français", en: "en anglais" };

  async function vueContenu(ct) {
    if (!estAdmin()) { ct.innerHTML = entete("Le site", "") + reserveAdmin; return; }
    const d = await api("contenu_liste");
    if (!d.configure) { ct.innerHTML = entete("Le site", "") + sansJeton(d); return; }
    const decoupe = (c) => {
      if (Object.hasOwn(LIBELLES_FICHIERS, c)) return LIBELLES_FICHIERS[c];
      const m = String(c).match(/^site\/src\/(fr|en)\/(.+)\.html$/);
      return m ? [m[2] === "index" ? "Accueil" : majuscule(m[2].split("-").map((x) => lire(MOTS, x, x)).join(" ")), m[1]] : [String(c), ""];
    };
    const nom = (c) => { const [a, b] = decoupe(c); return Object.hasOwn(LANGUES, b) ? `${a}, ${LANGUES[b]}` : a; };
    ct.innerHTML = `
      ${entete("Changer un mot du site.", "Choisis une page, corrige, relis. En ligne en une à deux minutes.")}
      <p class="msg info" id="e-ligne" role="status" hidden></p>
      <div class="col2 site">
        <section aria-label="Pages"><div class="ch bas"><input id="filtre" placeholder="Chercher une page" autocomplete="off" spellcheck="false" aria-label="Chercher une page"></div>
          <div class="fichiers" id="liste-fichiers">${d.fichiers.map((c) => { const [a, b] = decoupe(c); return `<button type="button" class="lg" data-chemin="${esc(c)}" title="${esc(c)}"><span class="tx"><b>${esc(a)}</b></span><small>${esc(b)}</small></button>`; }).join("")}</div></section>
        <section class="editeur" id="editeur" aria-label="Éditeur"><p class="vide">Choisis une page dans la liste.</p></section>
      </div>`;

    $("#filtre", ct).addEventListener("input", (ev) => {
      const q = ev.target.value.trim().toLowerCase();
      for (const b of $$(".lg", ct)) b.hidden = !!q && !b.textContent.toLowerCase().includes(q) && !b.dataset.chemin.includes(q);
    });
    for (const b of $$(".lg", ct)) {
      b.addEventListener("click", () => {
        if (!peutQuitter()) return;
        for (const x of $$(".lg", ct)) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }
        ouvrir(b.dataset.chemin);
      });
    }

    // Résultat réel de la mise en ligne, retrouvée par son commit : enregistrer ne veut pas dire « en ligne ».
    let suiviLigne = 0;
    async function suivreMiseEnLigne(titre, commit) {
      const ici = ++suiviLigne;
      const gen = generation;
      const zone = $("#e-ligne", ct);
      const dire = (texte, alerte = false, x = null) => {
        zone.className = "msg" + (alerte ? "" : " info");
        zone.innerHTML = `${txt(texte)} ${x ? lienGithub(x.url, "Voir sur GitHub", titre) : ""}`;
        zone.hidden = false;
      };
      dire(`${titre} : mise en ligne en cours…`);
      for (let tour = 0; tour < 120; tour++) { // dix minutes au plus
        await new Promise((suite) => setTimeout(suite, 5000));
        if (!toujours(gen) || ici !== suiviLigne || !zone.isConnected) return;
        let d;
        try {
          d = await api("execution", { commit, depot: "site" });
        } catch (e) {
          if (e.code === "reseau") continue;
          if (e.code !== "session" && zone.isConnected) dire(`${titre} : enregistré, mais la mise en ligne n’a pas pu être suivie (${e.message}). Regarde Coulisses.`, true);
          return;
        }
        if (!toujours(gen) || ici !== suiviLigne) return;
        if (d.etat === "en_ligne") return dire(`${titre} : en ligne.`, false, d.execution);
        if (d.etat === "echec") return dire(`${titre} : la mise en ligne a échoué. Le site garde son ancienne version tant que ce fichier n’est pas corrigé.`, true, d.execution);
        if (d.etat === "annulee") return dire(`${titre} : mise en ligne annulée, en général parce qu’une plus récente l’a remplacée. Vérifie le résultat dans Coulisses.`, false, d.execution);
      }
      dire(`${titre} : toujours pas de résultat après dix minutes. Regarde Coulisses.`, true);
    }

    let lecture = 0;
    async function ouvrir(chemin) {
      const ici = ++lecture;
      const zone = $("#editeur", ct);
      zone.innerHTML = `<p class="charge">Lecture de ${esc(chemin)}…</p>`;
      modifsEnCours = false;
      let f;
      try {
        f = await api("contenu_lire", { chemin });
      } catch (e) {
        if (ici === lecture) erreurVue(zone, e);
        return;
      }
      if (ici !== lecture || !ct.isConnected) return;
      zone.innerHTML = `
        <div class="row wrap"><div class="sp"><h2>${esc(nom(chemin))}</h2><small>${esc(chemin)}, version ${esc(String(f.sha).slice(0, 7))}</small></div>
          <div class="seg" role="group" aria-label="Affichage"><button type="button" class="on" aria-pressed="true" data-mode="texte">Texte</button><button type="button" aria-pressed="false" data-mode="ecart">Ce qui change</button></div>
          ${lienGithub(f.url, "GitHub", nom(chemin))}</div>
        <textarea id="e-texte" class="edt" spellcheck="false" aria-label="Contenu du fichier"></textarea>
        <div id="e-ecart" class="diff" hidden></div>
        <p class="petit">${chemin.endsWith(".html") ? "Garde le bloc de métadonnées en tête (title, description…). Les {{variables}} sont remplacées à la construction du site." : "Le fichier doit rester un JSON valide."}</p>
        <label class="champ"><span>Résumé de la modification (public : visible sur GitHub)</span><input id="e-msg" maxlength="120" autocomplete="off" placeholder="FAQ : précision sur le remboursement"></label>
        <div class="row wrap"><button class="bt r" type="button" id="e-enreg" disabled>Mettre en ligne</button>
          <button class="bt" type="button" id="e-annuler" disabled>Annuler</button><small id="e-etat" role="status">Rien n’a changé</small></div>`;
      const zoneTexte = $("#e-texte", zone);
      // Un <textarea> rend toujours « \n » : on compare avec la même fin de ligne.
      const origine = String(f.contenu).replace(/\r\n?/g, "\n");
      zoneTexte.value = origine;
      zoneTexte.dataset.chemin = chemin;
      if (brouillon && brouillon.chemin === chemin && brouillon.email === moi?.email) {
        zoneTexte.value = brouillon.texte;
        brouillon = null;
        toast("Ton texte d’avant la déconnexion est revenu : relis « Ce qui change » avant de le mettre en ligne.");
      }
      const majEtat = () => {
        const change = zoneTexte.value !== origine;
        modifsEnCours = change;
        const e = ecart(origine, zoneTexte.value);
        $("#e-etat", zone).textContent = change ? `À partir de la ligne ${e.ligne} : ${pluriel(e.retirees.length, "ligne retirée", "lignes retirées")}, ${pluriel(e.ajoutees.length, "ajoutée", "ajoutées")}` : "Rien n’a changé";
        $("#e-enreg", zone).disabled = !change;
        $("#e-annuler", zone).disabled = !change;
        $("#e-ecart", zone).innerHTML = change ? htmlEcart(e, 200) : "Rien n’a changé.";
      };
      for (const b of $$("[data-mode]", zone)) {
        b.addEventListener("click", () => {
          for (const x of $$("[data-mode]", zone)) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }
          zoneTexte.hidden = b.dataset.mode !== "texte";
          $("#e-ecart", zone).hidden = b.dataset.mode === "texte";
        });
      }
      zoneTexte.addEventListener("input", majEtat);
      majEtat();
      $("#e-annuler", zone).addEventListener("click", () => { zoneTexte.value = origine; majEtat(); });
      $("#e-enreg", zone).addEventListener("click", () => {
        const contenu = zoneTexte.value;
        if (chemin.endsWith(".json")) {
          try { JSON.parse(contenu); } catch (e) { toast(`JSON invalide : ${e.message}`, true); return; }
        }
        ouvrirModale({
          titre: `Mettre en ligne : ${nom(chemin)}`,
          texte: "Commit sur le dépôt ClutchX, puis recopie sur le site public : en ligne en 1 à 2 minutes. Réversible par une nouvelle modification.",
          extra: `<div class="diff">${htmlEcart(ecart(origine, contenu), 12)}</div>`,
          libelle: "Mettre en ligne",
        }, async () => {
          const r = await api("contenu_ecrire", { chemin, sha: f.sha, contenu, message: $("#e-msg", zone).value.trim() });
          toast(r.message);
          modifsEnCours = false;
          if (r.commit_site && ct.isConnected) suivreMiseEnLigne(nom(chemin), r.commit_site);
          if (ct.isConnected) ouvrir(chemin);
        });
      });
    }
  }

  // ── Dépôt et CI ───────────────────────────────────────────────────────────
  async function vueDepot(ct) {
    const d = await api("depot");
    if (!d.configure) { ct.innerHTML = entete("Le dépôt", "") + sansJeton(d); return; }
    const adm = estAdmin();
    const chipCi = (c) => c.echecs ? et("CI en échec") : c.en_cours ? et("CI en cours", "am") : c.reussis ? et("CI réussie", "bl") : et("Sans CI", "n");
    const vedette = d.demandes.find((p) => p.fusion.ok);
    const autres = d.demandes.filter((p) => p !== vedette);
    const sousDemande = (p) => `n° ${esc(p.numero)}, ${esc(p.branche)} vers ${esc(p.base)} · ${esc(p.auteur)} · ${esc(quand(p.maj))}`;
    const boutonFusion = (p, classe) => adm ? `<button class="bt ${classe}" type="button" data-fusion="${esc(p.numero)}" aria-label="Fusionner la demande n° ${esc(p.numero)}"${p.fusion.ok ? "" : ` disabled title="${txt(p.fusion.raison)}"`}>Fusionner</button>` : "";
    const conflit = (p) => p.fusionnable === false || p.etat_fusion === "dirty";
    const listeRuns = (runs, depot, n, sous) => runs.length ? limiter(runs.map((x) => ligneRun(x, depot, sous(x), depot === "site" ? x.titre : undefined)), n) : `<p class="vide">Aucune exécution.</p>`;
    ct.innerHTML = `
      ${entete("Le code, en clair.", "Ce qui attend, et ce qui vient d’entrer.", `<button class="bt pt" type="button" id="d-actualiser">Actualiser</button>`)}
      ${(d.erreurs || []).map((e) => `<p class="msg" role="alert">${txt(e)}</p>`).join("")}
      <section class="bd gros cut">${vedette ? `<div><span class="lb">À fusionner</span><h2>${txt(vedette.titre)}</h2>
          <p>${vedette.ci.reussis ? `${pluriel(vedette.ci.reussis, "contrôle réussi", "contrôles réussis")}, aucun conflit connu.` : "Aucun contrôle lancé, aucun conflit connu."}</p><small>${sousDemande(vedette)}</small></div>
          <div class="row">${boutonFusion(vedette, "r")}${lienGithub(vedette.url, "Lire", vedette.titre).replace("bt pt", "bt")}</div>`
        : `<div><span class="lb">À fusionner</span><h2>${d.demandes.length ? "Rien n’est prêt." : "Rien en attente."}</h2><p>Une demande est prête quand elle vise main, sans conflit, et que sa CI est finie sans échec.</p></div>`}</section>
      <div class="l2">
        <section class="bloc"><h2>En attente</h2>${autres.length ? limiter(autres.map((p) => li(txt(p.titre),
          `${sousDemande(p)}${p.fusion.ok ? "" : `<br>${txt(majuscule(String(p.fusion.raison)))}`}`,
          `<span class="acts">${conflit(p) ? et("Conflit") : p.brouillon ? et("Brouillon", "n") : chipCi(p.ci)}${p.fusion.ok ? boutonFusion(p, "pt") : ""}${lienGithub(p.url, "Voir", p.titre)}</span>`, "haut")), 6)
          : `<p class="vide">Aucune autre demande ouverte.</p>`}</section>
        <section class="bloc"><h2>Entré dans main</h2>${d.commits.map((c) => li(txt(c.message), `<span class="mono">${esc(c.sha)}</span> · ${esc(c.auteur)} · ${esc(quand(c.date))}`, lienGithub(c.url, "Voir", c.message))).join("") || `<p class="vide">Aucun commit.</p>`}</section>
      </div>
      <section class="bloc"><h2>Mises en ligne du site</h2>${listeRuns(d.site, "site", 5, (x) => [esc(quand(x.debut)), esc(dureeRun(x))].filter(Boolean).join(" · "))}</section>
      <section class="ca cut" id="suivi" aria-label="Suivi de l’exécution" hidden></section>
      <section class="bloc"><h2>Dernières exécutions</h2>${listeRuns(d.executions, "clutchx", 6, (x) => `${txt(x.titre)} · ${esc(x.branche)} · ${esc(x.evenement)} · ${esc(quand(x.debut))}`)}</section>`;
    $("#d-actualiser", ct).addEventListener("click", () => route());
    brancherSuivi(ct, []);
    for (const b of $$("[data-fusion]", ct)) {
      const p = d.demandes.find((x) => String(x.numero) === b.dataset.fusion);
      b.addEventListener("click", () => ouvrirModale({
        titre: `Fusionner la demande n° ${p.numero}`,
        texte: `« ${p.titre} » (${p.branche}) entre dans main. Si la publication ou le site dépendent de main, ils prendront ces changements.`,
        extra: `<label class="champ"><span>Méthode</span><select id="mod-methode"><option value="merge">Commit de fusion (garde l’historique de la branche)</option><option value="squash">Un seul commit (historique écrasé)</option></select></label>${p.fusion.sans_ci ? bascule("mod-sans-ci", "Fusionner sans CI", "Aucun contrôle n’a réussi sur cette demande.") : ""}`,
        phrase: `FUSIONNER ${p.numero}`, libelle: "Fusionner",
      }, async (_m, _f, confirmation) => {
        const r = await api("fusionner", { numero: p.numero, sha: p.sha, methode: $("#mod-methode").value, confirmation, ...($("#mod-sans-ci")?.checked ? { sans_ci: true } : {}) });
        toast(r.message);
        relancerPlusTard(2500);
      }));
    }
  }

  // ── État des services ─────────────────────────────────────────────────────
  async function vueServices(ct) {
    const d = await api("services");
    const check = (id) => d.checks.find((x) => x.check_id === id);
    const site = d.mise_en_ligne_site;
    const bot = d.bot.etat === "inconnu" ? null : d.bot.etat;
    const sousCheck = (id) => { const s = check(id); return s ? s.detail ?? "" : "Pas encore contrôlé"; };
    const tuiles = [
      { id: "site", nom: "Site", etat: check("site")?.state, sous: sousCheck("site") },
      { id: "licence", nom: "Licences", etat: check("licence")?.state, sous: sousCheck("licence") },
      { id: "achat", nom: "Paiement Polar", etat: check("achat")?.state, sous: `${sousCheck("achat").replace(/\.$/, "")}. Mode ${d.polar.mode}, organisation ${d.polar.organisation}.` },
      { id: "release", nom: "Mises à jour", etat: check("release")?.state, sous: sousCheck("release") },
      { id: "github", nom: "Jeton GitHub", etat: d.github === "réglé" ? "ok" : "warn", sous: d.github === "réglé" ? "Réglé, côté serveur" : "À déposer : GITHUB_ADMIN_TOKEN" },
      { id: "emails", nom: "E-mails", etat: "ok", neutre: true, sous: d.emails_en_cours === null ? "Tables e-mail pas encore créées" : d.emails_en_cours ? `${pluriel(d.emails_en_cours, "campagne pas terminée", "campagnes pas terminées")}, reprise chaque matin` : "Aucune campagne en cours" },
      { id: "base", nom: "Base de données", etat: d.supabase.etat, sous: d.supabase.detail },
      { id: "bot", nom: "Bot Discord", etat: bot, sous: d.bot.detail },
      ...(check("comptes") ? [{ id: "comptes", nom: NOMS_COURTS.comptes, etat: check("comptes").state, sous: sousCheck("comptes") }] : []),
    ];
    const pannes = tuiles.filter((t) => t.etat === "down");
    const doutes = tuiles.filter((t) => t.etat === "warn");
    const inconnus = tuiles.filter((t) => !t.etat);
    const phrases = { ...EN_PANNE, base: "La base ne répond plus." };
    const titre = pannes.length === 1 ? phrases[pannes[0].id] : pannes.length ? `${pannes.length} services en panne.`
      : doutes.length ? (doutes.length === 1 ? "Un service à surveiller." : `${enLettres(doutes.length)} services à surveiller.`) : inconnus.length ? "Contrôle à lancer." : "Tout répond.";
    const essentiels = ["site", "achat", "licence"].map((id) => tuiles.find((t) => t.id === id));
    const grandTexte = essentiels.every((t) => t.etat === "ok") ? "Site, paiement et licences<br>répondent."
      : essentiels.some((t) => t.etat === "down") ? `À réparer :<br>${txt(essentiels.filter((t) => t.etat === "down").map((t) => t.nom.toLowerCase()).join(", "))}.` : "Pas encore<br>tout contrôlé.";
    const dernier = d.checks.map((x) => x.last_run).filter(Boolean).sort().at(-1);
    const MOT_ETAT = { ok: "En ligne", warn: "À surveiller", down: "En panne" };
    const chipCron = (s) => !s ? et("Jamais", "n") : s === "succeeded" ? et("Réussie", "bl") : s === "failed" ? et("Échec") : et(s === "running" ? "En cours" : s, "am");
    ct.innerHTML = `
      ${entete(titre, `${dernier ? `Dernier contrôle : ${quand(dernier).replace(/^A/, "a").replace(/^H/, "h")}.` : "La surveillance horaire démarre quand les tâches planifiées sont activées."}`, `<button class="bt pt" type="button" id="s-actualiser">Actualiser</button>`)}
      <section class="px ${pannes.length ? "pr" : "pn"} hau court cut"><h2>${grandTexte}</h2></section>
      <div class="tu">${tuiles.map((t) => `<div class="cut ${t.etat === "down" ? "ko" : t.etat === "warn" ? "am" : ""}"><b>${t.nom}${t.neutre ? "" : `<span class="vh">, ${lire(MOT_ETAT, t.etat, "pas contrôlé")}</span>`}</b><small>${t.neutre || t.etat === "ok" ? "" : t.etat ? `${MOT_ETAT[t.etat]}. ` : ""}${txt(t.sous)}</small></div>`).join("")}</div>
      <section class="bloc"><h2>Dernière mise en ligne du site</h2>${li(site ? txt(site.titre) : "Inconnue", site ? [esc(quand(site.debut)), esc(dureeRun(site))].filter(Boolean).join(" · ") : d.github === "absent" ? "Jeton GitHub absent : état inconnu." : "Aucune mise en ligne récente.", site ? chipRun(site.statut, site.conclusion) : et("Inconnu", "n"))}</section>
      <section class="bloc"><div class="row"><h2 class="sp">Dernières tâches</h2><a class="bt pt" href="#taches">Ouvrir les tâches</a></div>${d.taches.length ? d.taches.map((t) => {
        const id = String(t.jobname).replace(/^clutchx-sav-/, "");
        return li(txt(lire(TACHES, id, t.jobname)), `<span class="mono">${esc(t.jobname)}, ${esc(t.schedule)}</span> (UTC) · ${t.dernier_debut ? esc(quand(t.dernier_debut)) : "jamais lancée"}${t.dernier_message && t.dernier_statut !== "succeeded" ? ` · ${txt(t.dernier_message)}` : ""}`,
          `${t.active ? "" : et("Désactivée", "am")}${chipCron(t.dernier_statut)}`);
      }).join("") : `<p class="vide">Aucune tâche lisible (migration admin pas encore appliquée ?).</p>`}</section>`;
    $("#s-actualiser", ct).addEventListener("click", () => route());
  }

  // ── Démarrage ─────────────────────────────────────────────────────────────
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-action]");
    if (!a) return;
    if (a.dataset.action === "deconnexion" && peutQuitter()) deconnexion();
    if (a.dataset.action === "fermer-modale") fermerModale();
  });
  for (const b of $$(".it")) {
    b.addEventListener("click", () => {
      const cible = `#${b.dataset.vue ?? b.dataset.section}`; // une section ouvre son premier écran
      if (location.hash !== cible) location.hash = cible;
      else if (peutQuitter()) route();
    });
  }

  session = lireSession();
  if (session) demarrer(); else afficherConnexion("");
})();
