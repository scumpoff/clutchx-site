/* Espace client ClutchX (clutchx.fr/compte/, /en/account/).
 *
 * Connexion par e-mail et mot de passe (Supabase Auth, REST direct avec la clé publique : pas de
 * bibliothèque tierce, CSP stricte), mot de passe oublié (code ou lien reçu par e-mail), changement
 * de mot de passe, puis la fonction « compte » pour la clé, le PC, le déplacement de la licence et la
 * suppression du compte (mot de passe ressaisi juste avant, phrase tapée, vérifiés par le serveur).
 * La session ne vit que dans l'onglet (sessionStorage) ; aucune donnée n'est mise dans l'adresse.
 * Le jeton du lien de récupération arrive dans l'ancre (#recuperation=… / #recovery=…), jamais
 * envoyée au serveur du site ; elle est effacée dès sa lecture. Le jeton ne sert qu'à l'enregistrement du
 * nouveau mot de passe : un antivirus de messagerie qui ouvre le lien ne le consomme pas.
 */
(function () {
  'use strict';
  /* Anti-cadre, comme l'admin (admin/garde.js) : GitHub Pages ne permet ni X-Frame-Options ni frame-ancestors.
     Dans le cadre d'un autre site, la page se masque, tente d'en sortir et rien d'autre ne s'exécute. */
  if (window.top !== window.self) {
    document.documentElement.style.display = 'none';
    try { window.top.location.replace(window.self.location.href); } catch (e) { /* cadre d'une autre origine : la page reste masquée */ }
    return;
  }
  var racine = document.querySelector('[data-compte]');
  if (!racine) return;

  var fr = document.documentElement.lang !== 'en';
  var API = (racine.getAttribute('data-api') || '').replace(/\/+$/, '');
  var CLE_PUBLIQUE = racine.getAttribute('data-key') || '';
  var AUTH = API + '/auth/v1';
  var FONCTION = API + '/functions/v1/compte';
  var STOCKAGE = 'clutchx.compte';
  if (!/^https:\/\//.test(API) || !CLE_PUBLIQUE) { racine.setAttribute('data-etat', 'indisponible'); return; }

  var T = fr ? {
    identifiants: 'E-mail ou mot de passe incorrect.',
    non_confirme: 'Ton adresse n’est pas encore confirmée : saisis dans ClutchX le code reçu par e-mail.',
    trop: 'Trop de tentatives. Réessaie dans quelques minutes.',
    rate_limited: 'Trop de demandes : réessaie dans une heure.',
    attends: 'Attends une minute avant de redemander un code.',
    envoi_charge: 'Ton code n’a pas pu partir : il y a beaucoup de demandes en ce moment. Réessaie dans quelques minutes.',
    envoi_panne: 'Le code n’a pas pu être envoyé. Réessaie dans quelques minutes ; si ça dure, écris à support@clutchx.fr.',
    reseau: 'Impossible de joindre le serveur. Vérifie ta connexion et réessaie.',
    inconnu: 'Une erreur est survenue. Réessaie, ou écris au support.',
    code_invalide: 'Code incorrect ou expiré. Demande un nouveau code.',
    lien_invalide: 'Ce lien n’est plus valable. Demande un nouveau code ci-dessous.',
    mdp_faible: 'Au moins 10 caractères, avec au moins une lettre et un chiffre.',
    mdp_fuite: 'Ce mot de passe figure dans des fuites connues : choisis-en un autre.',
    mdp_different: 'Les deux mots de passe ne sont pas identiques.',
    mdp_identique: 'Choisis un mot de passe différent de l’actuel.',
    mdp_actuel: 'Mot de passe actuel incorrect.',
    email_invalide: 'Saisis une adresse e-mail valide.',
    code_forme: 'Le code fait 6 chiffres.',
    code_envoye: 'Si un compte existe pour cette adresse, un code vient d’y être envoyé (pense aux courriers indésirables).',
    mdp_change: 'Mot de passe changé. Pense à te reconnecter dans ClutchX avec le nouveau.',
    session: 'Ta session a expiré. Reconnecte-toi.',
    aucune: 'Aucune licence n’est liée à ce compte. Ouvre ClutchX et saisis ta clé une fois : elle sera liée à ton compte.',
    cle: 'Clé',
    afficher: 'Afficher la clé',
    masquer: 'Masquer',
    copier: 'Copier',
    copie: 'Copiée',
    pc: 'PC',
    pc_actif: function (pc, d) { return pc + (d ? ', activé le ' + d : ''); },
    pc_libre: 'Aucun PC pour l’instant. Ouvre ClutchX sur ton nouveau PC et connecte-toi : la licence s’y active.',
    invalide: 'Licence désactivée (remboursement ou blocage). Écris au support si c’est une erreur.',
    liee: function (d) { return 'Liée à ton compte le ' + d; },
    restants: function (n, max) { return max === 1 ? 'Tu peux déplacer ta licence 1 fois par période de 12 mois.' : n + (n > 1 ? ' déplacements restants' : ' déplacement restant') + ' sur ' + max + ' par période de 12 mois.'; },
    limite: function (max, d) { return !max || !d ? 'Le déplacement n’est pas disponible pour le moment. Besoin d’aide ? Écris au support.' : (max === 1 ? 'Tu as déjà déplacé ta licence ces 12 derniers mois.' : 'Limite atteinte : ' + max + ' déplacements par période de 12 mois.') + ' Prochain déplacement possible le ' + d + '. Besoin d’aide ? Écris au support.'; },
    deplacer: 'Déplacer vers un nouveau PC',
    confirmer_texte: 'Le PC actuel repasse en mode non activé à sa prochaine vérification et ClutchX y annule ses réglages. Ensuite, ouvre ClutchX sur le nouveau PC et connecte-toi avec ce compte. Tu ne pourras plus déplacer ta licence pendant 12 mois.',
    confirmer: 'Confirmer le déplacement',
    annuler: 'Annuler',
    deplace: function (n) { return 'Licence libérée. Connecte-toi dans ClutchX sur ton nouveau PC pour l’activer. ' + (n > 1 ? n + ' déplacements restants.' : n === 1 ? '1 déplacement restant.' : 'Plus de déplacement possible avant 12 mois.'); },
    deja_libre: 'La licence est déjà libre : connecte-toi dans ClutchX sur le nouveau PC.',
    licence_invalide: 'Cette licence est désactivée : elle ne peut pas être déplacée.',
    cle_indispo: 'Impossible d’afficher la clé pour l’instant. Elle est aussi dans ton espace client Polar.',
    indispo: 'Service momentanément indisponible. Réessaie dans quelques minutes.',
    phrase: 'SUPPRIMER',
    phrase_fausse: 'Tape SUPPRIMER pour confirmer.',
    mdp_requis: 'Saisis ton mot de passe.',
    confirmation: 'Tape SUPPRIMER pour confirmer.',
    reauth: 'Ressaisis ton mot de passe et réessaie.',
    staff: 'Ce compte fait partie de l’équipe : il doit d’abord être retiré du staff.',
    chargement: 'Chargement…'
  } : {
    identifiants: 'Wrong e-mail or password.',
    non_confirme: 'Your address is not confirmed yet: enter the code you received by e-mail in ClutchX.',
    trop: 'Too many attempts. Try again in a few minutes.',
    rate_limited: 'Too many requests: try again in an hour.',
    attends: 'Wait a minute before asking for another code.',
    envoi_charge: 'Your code could not be sent: there are many requests right now. Try again in a few minutes.',
    envoi_panne: 'The code could not be sent. Try again in a few minutes; if it keeps happening, write to support@clutchx.fr.',
    reseau: 'Cannot reach the server. Check your connection and try again.',
    inconnu: 'Something went wrong. Try again, or contact support.',
    code_invalide: 'Wrong or expired code. Ask for a new one.',
    lien_invalide: 'This link is no longer valid. Ask for a new code below.',
    mdp_faible: 'At least 10 characters, with at least one letter and one digit.',
    mdp_fuite: 'This password appears in known data leaks: pick another one.',
    mdp_different: 'The two passwords do not match.',
    mdp_identique: 'Pick a password different from the current one.',
    mdp_actuel: 'Current password is wrong.',
    email_invalide: 'Enter a valid e-mail address.',
    code_forme: 'The code is 6 digits.',
    code_envoye: 'If an account exists for this address, a code has just been sent to it (check your spam folder).',
    mdp_change: 'Password changed. Sign in again in ClutchX with the new one.',
    session: 'Your session has expired. Sign in again.',
    aucune: 'No license is linked to this account. Open ClutchX and enter your key once: it will be linked to your account.',
    cle: 'Key',
    afficher: 'Show key',
    masquer: 'Hide',
    copier: 'Copy',
    copie: 'Copied',
    pc: 'PC',
    pc_actif: function (pc, d) { return pc + (d ? ', activated on ' + d : ''); },
    pc_libre: 'No PC for now. Open ClutchX on your new PC and sign in: the license activates there.',
    invalide: 'License disabled (refund or block). Contact support if this is a mistake.',
    liee: function (d) { return 'Linked to your account on ' + d; },
    restants: function (n, max) { return max === 1 ? 'You can move your license once per 12-month period.' : n + (n > 1 ? ' moves left' : ' move left') + ' out of ' + max + ' per 12-month period.'; },
    limite: function (max, d) { return !max || !d ? 'Moving is not available right now. Need help? Contact support.' : (max === 1 ? 'You already moved your license in the last 12 months.' : 'Limit reached: ' + max + ' moves per 12-month period.') + ' Next move possible on ' + d + '. Need help? Contact support.'; },
    deplacer: 'Move to a new PC',
    confirmer_texte: 'The current PC goes back to non-activated mode at its next check and ClutchX reverts its settings there. Then open ClutchX on the new PC and sign in with this account. You will not be able to move your license again for 12 months.',
    confirmer: 'Confirm the move',
    annuler: 'Cancel',
    deplace: function (n) { return 'License released. Sign in to ClutchX on your new PC to activate it. ' + (n > 1 ? n + ' moves left.' : n === 1 ? '1 move left.' : 'No more moves for 12 months.'); },
    deja_libre: 'The license is already free: sign in to ClutchX on the new PC.',
    licence_invalide: 'This license is disabled: it cannot be moved.',
    cle_indispo: 'Cannot show the key right now. It is also in your Polar customer portal.',
    indispo: 'Service temporarily unavailable. Try again in a few minutes.',
    phrase: 'DELETE',
    phrase_fausse: 'Type DELETE to confirm.',
    mdp_requis: 'Enter your password.',
    confirmation: 'Type DELETE to confirm.',
    reauth: 'Enter your password again and retry.',
    staff: 'This account belongs to the team: it must be removed from the staff first.',
    chargement: 'Loading…'
  };

  // ── Outils ──
  function $(sel, el) { return (el || racine).querySelector(sel); }
  function vue(nom) {
    racine.querySelectorAll('[data-vue]').forEach(function (v) { v.hidden = v.getAttribute('data-vue') !== nom; });
    racine.setAttribute('data-etat', nom);
    var titre = $('[data-vue="' + nom + '"] h2');
    if (titre && document.activeElement && document.activeElement !== document.body) { titre.setAttribute('tabindex', '-1'); titre.focus(); }
  }
  function message(el, texte, erreur) {
    if (!el) return;
    el.textContent = texte || '';
    el.hidden = !texte;
    el.classList.toggle('err', !!erreur);
  }
  // Erreur de saisie : le champ fautif est marqué et relié au message, jusqu'à la saisie suivante.
  var numero = 0;
  function faute(m, texte, champ) {
    message(m, texte, true);
    if (!m.id) m.id = 'compte-msg-' + (++numero);
    champ.setAttribute('aria-invalid', 'true');
    champ.setAttribute('aria-describedby', m.id);
  }
  function corrige(champ) { champ.removeAttribute('aria-invalid'); champ.removeAttribute('aria-describedby'); }
  racine.addEventListener('input', function (ev) { corrige(ev.target); });
  function dateCourte(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  var emailValide = function (e) { return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e); };
  var mdpValide = function (p) { return p.length >= 10 && /[A-Za-z]/.test(p) && /[0-9]/.test(p); };
  function occupe(form, oui) { form.querySelectorAll('button, input').forEach(function (b) { b.disabled = oui; }); }

  function erreurAuth(r, corps) {
    var code = (corps && (corps.error_code || corps.error)) || '';
    var msg = ((corps && (corps.msg || corps.error_description || corps.message)) || '').toLowerCase();
    // Même code pour deux cas : la minute d'attente entre deux codes (« you can only request this after 42 seconds »)
    // et la limite d'envoi du projet entier, où le client n'y est pour rien.
    if (msg.indexOf('only request this') >= 0) return T.attends;
    if (code === 'over_email_send_rate_limit' || msg.indexOf('email rate limit') >= 0) return T.envoi_charge;
    if (r.status === 429 || /rate_limit/.test(code)) return T.trop;
    if (r.status >= 500) return T.indispo;   // le serveur a répondu : la connexion du client marche
    if (code === 'invalid_credentials' || msg.indexOf('invalid login') >= 0) return T.identifiants;
    if (code === 'email_not_confirmed') return T.non_confirme;
    if (code === 'otp_expired' || code === 'otp_disabled' || msg.indexOf('expired') >= 0 || msg.indexOf('invalid') >= 0) return T.code_invalide;
    if (code === 'weak_password') {
      // « pwned » : mot de passe assez long, mais présent dans une fuite (protection de Supabase Auth).
      var raisons = (corps.weak_password && corps.weak_password.reasons) || [];
      return raisons.indexOf('pwned') >= 0 ? T.mdp_fuite : T.mdp_faible;
    }
    if (code === 'same_password') return T.mdp_identique;
    return T.inconnu;
  }

  function auth(chemin, corps, jeton, methode) {
    var h = { 'apikey': CLE_PUBLIQUE, 'Content-Type': 'application/json' };
    if (jeton) h.Authorization = 'Bearer ' + jeton;
    return fetch(AUTH + chemin, { method: methode || 'POST', headers: h, body: corps ? JSON.stringify(corps) : undefined })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
          if (!r.ok) { var err = new Error(erreurAuth(r, j)); err.status = r.status; err.code = j && (j.error_code || j.error); throw err; }
          return j || {};
        });
      }, function () { throw new Error(T.reseau); });
  }

  // ── Session (onglet seulement) ──
  function lireSession() {
    try { var s = JSON.parse(sessionStorage.getItem(STOCKAGE) || 'null'); return s && s.at && s.rt ? s : null; } catch (e) { return null; }
  }
  function garderSession(j, email) {
    if (!j || !j.access_token || !j.refresh_token) return null;
    var exp = j.expires_at || (Math.floor(Date.now() / 1000) + (j.expires_in || 3600));
    var s = { at: j.access_token, rt: j.refresh_token, exp: exp, email: (j.user && j.user.email) || email || '' };
    try { sessionStorage.setItem(STOCKAGE, JSON.stringify(s)); } catch (e) { /* navigation privée : session en mémoire seulement */ }
    session = s;
    return s;
  }
  function oublierSession() { session = null; try { sessionStorage.removeItem(STOCKAGE); } catch (e) { } }
  var session = lireSession();

  function jetonValide() {
    if (!session) return Promise.reject(Object.assign(new Error(T.session), { status: 401 }));
    if (session.exp - 60 > Date.now() / 1000) return Promise.resolve(session.at);
    var email = session.email;
    return auth('/token?grant_type=refresh_token', { refresh_token: session.rt }).then(function (j) {
      return garderSession(j, email).at;
    }, function (e) {
      if (e.status && e.status < 500) { oublierSession(); throw Object.assign(new Error(T.session), { status: 401 }); }
      throw e;
    });
  }

  function appelCompte(corps) {
    return jetonValide().then(function (jeton) {
      return fetch(FONCTION, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + jeton, 'apikey': CLE_PUBLIQUE, 'Content-Type': 'application/json' },
        body: JSON.stringify(corps)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401) { oublierSession(); throw Object.assign(new Error(T.session), { status: 401 }); }
          if (!r.ok) throw Object.assign(new Error(T[j.error] || T.indispo), { status: r.status, code: j.error, prochain: j.prochain });
          return j;
        });
      }, function () { throw new Error(T.reseau); });
    });
  }

  function sessionPerdue(e) {
    if (e && e.status === 401) { vue('connexion'); message($('[data-vue="connexion"] [data-msg]'), T.session, true); return true; }
    return false;
  }

  // ── Connexion ──
  var fConnexion = $('[data-form="connexion"]');
  fConnexion.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var email = fConnexion.email.value.trim(), mdp = fConnexion.password.value;
    var m = $('[data-msg]', fConnexion);
    if (!emailValide(email)) { faute(m, T.email_invalide, fConnexion.email); return; }
    if (!mdp) { faute(m, T.mdp_requis, fConnexion.password); return; }
    message(m, ''); occupe(fConnexion, true);
    auth('/token?grant_type=password', { email: email, password: mdp }).then(function (j) {
      garderSession(j, email);
      fConnexion.password.value = '';
      ouvrirEspace();
    }, function (e) { message(m, e.message, true); }).then(function () { occupe(fConnexion, false); });
  });

  // ── Mot de passe oublié : code reçu par e-mail ──
  var fOubli = $('[data-form="oubli"]');
  var fCode = $('[data-form="code"]');
  racine.querySelectorAll('[data-aller]').forEach(function (b) {
    b.addEventListener('click', function () {
      var cible = b.getAttribute('data-aller');
      if (cible === 'oubli' && fConnexion.email.value) fOubli.email.value = fConnexion.email.value.trim();
      racine.querySelectorAll('[data-msg]').forEach(function (m) { message(m, ''); });
      racine.querySelectorAll('[aria-invalid]').forEach(corrige);
      vue(cible);
    });
  });
  fOubli.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var email = fOubli.email.value.trim(), m = $('[data-msg]', fOubli);
    if (!emailValide(email)) { faute(m, T.email_invalide, fOubli.email); return; }
    message(m, ''); occupe(fOubli, true);
    // Page anglaise : son adresse accompagne la demande, l'e-mail part alors en anglais (server/supabase/templates/generer.ts).
    auth('/recover' + (fr ? '' : '?redirect_to=' + encodeURIComponent('https://clutchx.fr/en/account/')), { email: email }).then(function () {
      fCode.setAttribute('data-email', email);
      vue('code');
      message($('[data-msg]', fCode), T.code_envoye, false);
    }, function (e) { message(m, e.status >= 500 ? T.envoi_panne : e.message, true); }).then(function () { occupe(fOubli, false); });
  });
  fCode.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var email = fCode.getAttribute('data-email') || '', code = fCode.code.value.replace(/\D/g, '');
    var mdp = fCode.password.value, m = $('[data-msg]', fCode);
    var accepte = false;
    if (code.length !== 6) { faute(m, T.code_forme, fCode.code); return; }
    if (!mdpValide(mdp)) { faute(m, T.mdp_faible, fCode.password); return; }
    message(m, ''); occupe(fCode, true);
    auth('/verify', { type: 'recovery', email: email, token: code }).then(function (j) {
      garderSession(j, email);
      accepte = true;
      return auth('/user', { password: mdp }, session.at, 'PUT');
    }).then(function () {
      fCode.reset();
      ouvrirEspace(T.mdp_change);
    }, function (e) {
      if (!accepte) { message(m, e.message, true); return; }
      // Le code ne sert qu'une fois : la session est ouverte, il ne reste qu'à choisir un autre mot de passe.
      fCode.reset();
      if (sessionPerdue(e)) return;
      vue('nouveau');
      message($('[data-msg]', fNouveau), e.message, true);
    }).then(function () { occupe(fCode, false); });
  });

  // ── Lien de récupération reçu par e-mail (#recuperation=… ou #recovery=…) ──
  var fNouveau = $('[data-form="nouveau"]');
  var jetonLien = '';   // jeton du lien, tant qu'il n'a pas servi
  fNouveau.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var mdp = fNouveau.password.value, conf = fNouveau.confirm.value, m = $('[data-msg]', fNouveau);
    if (!mdpValide(mdp)) { faute(m, T.mdp_faible, fNouveau.password); return; }
    if (mdp !== conf) { faute(m, T.mdp_different, fNouveau.confirm); return; }
    message(m, ''); occupe(fNouveau, true);
    var refuse = false;
    (jetonLien ? auth('/verify', { type: 'recovery', token_hash: jetonLien }).then(function (j) {
      jetonLien = '';
      oublierSession();
      garderSession(j, '');
    }, function (e) {
      // Lien expiré ou déjà utilisé. Coupure ou serveur en panne : le lien est gardé pour un nouvel essai.
      refuse = e.status >= 400 && e.status < 500 && e.status !== 429;
      throw e;
    }) : Promise.resolve()).then(jetonValide).then(function (jeton) { return auth('/user', { password: mdp }, jeton, 'PUT'); }).then(function () {
      fNouveau.reset();
      ouvrirEspace(T.mdp_change);
    }, function (e) {
      if (refuse) {
        jetonLien = '';
        fNouveau.reset();
        vue('oubli');
        message($('[data-msg]', fOubli), T.lien_invalide, true);
      } else if (!sessionPerdue(e)) message(m, e.message, true);
    }).then(function () { occupe(fNouveau, false); });
  });

  // ── Espace : licences ──
  var liste = $('[data-licences]');
  var msgEspace = $('[data-vue="espace"] [data-msg="espace"]');
  // Licence sur aucun PC : sans compte, seule la clé permet de la reprendre. On le dit avant la suppression.
  var supprLibre = $('[data-suppr-libre]');

  function el(tag, cls, texte) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte != null) e.textContent = texte;
    return e;
  }
  function bouton(texte, cls) { var b = el('button', 'btn ' + (cls || 'sec') + ' sm', texte); b.type = 'button'; return b; }

  function carteLicence(l) {
    var carte = el('article', 'card licence');
    var ligneCle = el('div', 'licence-ligne');
    ligneCle.appendChild(el('span', 'licence-lib', T.cle));
    var code = el('code', 'licence-cle', l.indice || '');
    ligneCle.appendChild(code);
    var actions = el('span', 'licence-act');
    var bVoir = bouton(T.afficher), bCopier = bouton(T.copier);
    bCopier.hidden = true;
    var cleClaire = null;
    bVoir.addEventListener('click', function () {
      if (cleClaire) { cleClaire = null; code.textContent = l.indice || ''; bVoir.textContent = T.afficher; bCopier.hidden = true; return; }
      bVoir.disabled = true;
      appelCompte({ action: 'voir_cle', kh: l.kh }).then(function (j) {
        cleClaire = j.cle; code.textContent = j.cle; bVoir.textContent = T.masquer; bCopier.hidden = false;
      }, function (e) { if (!sessionPerdue(e)) message(msgEspace, e.code === 'indisponible' ? T.cle_indispo : e.message, true); })
        .then(function () { bVoir.disabled = false; });
    });
    bCopier.addEventListener('click', function () {
      if (!cleClaire || !navigator.clipboard) return;
      navigator.clipboard.writeText(cleClaire).then(function () {
        bCopier.textContent = T.copie;
        setTimeout(function () { bCopier.textContent = T.copier; }, 1800);
      }, function () { });
    });
    actions.appendChild(bVoir); actions.appendChild(bCopier);
    ligneCle.appendChild(actions);
    carte.appendChild(ligneCle);

    var lignePc = el('div', 'licence-ligne');
    lignePc.appendChild(el('span', 'licence-lib', T.pc));
    if (l.statut !== 'active') lignePc.appendChild(el('span', 'licence-etat bad', T.invalide));
    else if (l.pc) lignePc.appendChild(el('span', 'licence-etat', T.pc_actif(l.pc, dateCourte(l.active_depuis))));
    else lignePc.appendChild(el('span', 'licence-etat', T.pc_libre));
    carte.appendChild(lignePc);
    if (l.liee_le) carte.appendChild(el('p', 'small', T.liee(dateCourte(l.liee_le))));

    // Déplacement : seulement pour une licence active, liée à un PC.
    var d = l.deplacements || {};
    if (l.statut === 'active' && l.pc) {
      var bloc = el('div', 'licence-dep');
      if (d.possible) {
        bloc.appendChild(el('p', 'small', T.restants(d.restants, d.max_an)));
        var bDep = bouton(T.deplacer);
        var conf = el('div', 'licence-conf'); conf.hidden = true;
        conf.appendChild(el('p', '', T.confirmer_texte));
        var btns = el('div', 'btns');
        var bOui = bouton(T.confirmer, 'pri'), bNon = bouton(T.annuler);
        btns.appendChild(bOui); btns.appendChild(bNon); conf.appendChild(btns);
        bDep.addEventListener('click', function () { conf.hidden = false; bDep.hidden = true; bOui.focus(); });
        bNon.addEventListener('click', function () { conf.hidden = true; bDep.hidden = false; bDep.focus(); });
        bOui.addEventListener('click', function () {
          bOui.disabled = bNon.disabled = true;
          appelCompte({ action: 'deplacer', kh: l.kh }).then(function (j) {
            chargerLicences(T.deplace(j.restants));
          }, function (e) {
            bOui.disabled = bNon.disabled = false;
            if (sessionPerdue(e)) return;
            var t = e.code === 'limite_annuelle' ? T.limite(d.max_an, dateCourte(e.prochain)) : e.message;
            message(msgEspace, t, true);
          });
        });
        bloc.appendChild(bDep); bloc.appendChild(conf);
      } else if (d.motif === 'limite_annuelle') {
        bloc.appendChild(el('p', 'small', T.limite(d.max_an, dateCourte(d.prochain))));
      }
      carte.appendChild(bloc);
    }
    return carte;
  }

  function chargerLicences(info) {
    liste.textContent = '';
    liste.appendChild(el('p', 'muted', T.chargement));
    message(msgEspace, info || '', false);
    appelCompte({ action: 'etat' }).then(function (j) {
      liste.textContent = '';
      var l = (j && j.licences) || [];
      if (supprLibre) supprLibre.hidden = !l.some(function (x) { return x.statut === 'active' && !x.pc; });
      if (!l.length) { liste.appendChild(el('p', 'muted', T.aucune)); return; }
      l.forEach(function (x) { liste.appendChild(carteLicence(x)); });
    }, function (e) {
      liste.textContent = '';
      if (!sessionPerdue(e)) message(msgEspace, e.message, true);
    });
  }

  function ouvrirEspace(info) {
    $('[data-email]', $('[data-vue="espace"]')).textContent = session ? session.email : '';
    vue('espace');
    chargerLicences(info);
  }

  // ── Espace : changer de mot de passe (le mot de passe actuel est vérifié d'abord) ──
  var fChanger = $('[data-form="changer"]');
  fChanger.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var ancien = fChanger.current.value, mdp = fChanger.password.value, m = $('[data-msg]', fChanger);
    if (!mdpValide(mdp)) { faute(m, T.mdp_faible, fChanger.password); return; }
    if (mdp === ancien) { faute(m, T.mdp_identique, fChanger.password); return; }
    if (!session) { sessionPerdue({ status: 401 }); return; }
    var email = session.email;
    message(m, ''); occupe(fChanger, true);
    auth('/token?grant_type=password', { email: email, password: ancien }).then(function (j) {
      garderSession(j, email);
      return auth('/user', { password: mdp }, session.at, 'PUT');
    }, function (e) { throw new Error(e.message === T.identifiants ? T.mdp_actuel : e.message); }).then(function () {
      fChanger.reset();
      message(m, T.mdp_change, false);
    }, function (e) { message(m, e.message, true); }).then(function () { occupe(fChanger, false); });
  });

  // ── Espace : supprimer le compte (mot de passe vérifié juste avant, phrase tapée) ──
  var fSupprimer = $('[data-form="supprimer"]');
  var ouvrirSuppr = $('[data-supprimer-ouvrir]');
  function fermerSuppression() {
    fSupprimer.reset(); fSupprimer.hidden = true; ouvrirSuppr.hidden = false;
    message($('[data-msg]', fSupprimer), '');
  }
  $('button', ouvrirSuppr).addEventListener('click', function () {
    ouvrirSuppr.hidden = true; fSupprimer.hidden = false; fSupprimer.password.focus();
  });
  $('[data-supprimer-annuler]', fSupprimer).addEventListener('click', function () {
    fermerSuppression(); $('button', ouvrirSuppr).focus();
  });
  fSupprimer.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var mdp = fSupprimer.password.value, m = $('[data-msg]', fSupprimer);
    var phrase = fSupprimer.confirmation.value.replace(/\s+/g, ' ').trim().toUpperCase();
    if (!mdp) { faute(m, T.mdp_requis, fSupprimer.password); return; }
    if (phrase !== T.phrase) { faute(m, T.phrase_fausse, fSupprimer.confirmation); return; }
    if (!session) { sessionPerdue({ status: 401 }); return; }
    var email = session.email;
    message(m, ''); occupe(fSupprimer, true);
    // Nouvelle connexion par mot de passe : le serveur exige qu'elle date de moins de 5 minutes.
    auth('/token?grant_type=password', { email: email, password: mdp }).then(function (j) {
      garderSession(j, email);
      return appelCompte({ action: 'supprimer', confirmation: phrase });
    }, function (e) { throw new Error(e.message === T.identifiants ? T.mdp_actuel : e.message); }).then(function () {
      oublierSession();
      occupe(fSupprimer, false);
      fermerSuppression();
      vue('supprime');
    }, function (e) {
      occupe(fSupprimer, false);
      if (!sessionPerdue(e)) message(m, e.message, true);
    });
  });

  $('[data-deconnexion]').addEventListener('click', function () {
    var s = session;
    oublierSession();
    if (s) auth('/logout?scope=local', null, s.at).catch(function () { });
    vue('connexion');
  });

  // ── Démarrage ──
  var ancre = location.hash.match(/^#(?:recuperation|recovery)=([A-Za-z0-9_-]{10,200})$/);
  if (ancre) {
    history.replaceState(null, '', location.pathname + location.search);
    jetonLien = ancre[1];
    vue('nouveau');
  } else if (session) {
    ouvrirEspace();
  } else {
    vue('connexion');
  }
})();
