# LE JETON DE MESURE — verrou MATÉRIEL (institué 2026-08-19 17:55 après 2 effondrements de charge)

Le contrôle « load < 6 avant de mesurer » ne suffit PAS : quatre fronts vérifient
en même temps, puis lancent en même temps (troupeau tonnant). Désormais :

AVANT tout bloc de MESURE (banc, serveur+CDP, capture, chrono) :
  until mkdir "$SP/jeton.lock" 2>/dev/null; do sleep 20; done
  echo "<ton-nom> $(date +%H:%M:%S)" > "$SP/jeton.lock/proprietaire"
  # puis vérifier uptime (load 1min < 6) — sinon attendre SANS relâcher le verrou

APRÈS le bloc (toujours, même sur erreur — trap EXIT recommandé) :
  rm -rf "$SP/jeton.lock"

- UN SEUL navigateur headless en vie sur la machine à la fois.
- Le verrou se prend pour UN bloc (une suite de bancs), pas pour une heure :
  libérer entre deux blocs si tu codes entre-temps.
- Si le verrou a plus de 20 min ET que son propriétaire ne répond pas, le
  signaler au lead (ne JAMAIS le casser soi-même).
- Coder, lire, écrire des fichiers : SANS jeton, toujours permis.

## PROPRIÉTÉ DES WORKTREES (ajouté 18h10 après suppression d'un worktree sous son auteur)

- Chaque worktree se nomme AU NOM de son créateur (wt-<ton-nom>-*).
- Tu ne supprimes QUE les tiens. JAMAIS `git worktree prune` (global : il fauche
  les enregistrements des autres). JAMAIS `rm -rf` d'un wt-* d'autrui, même
  apparemment mort — signale-le au lead à la place.
- node_modules : TOUJOURS symlink (ln -s) ou clone APFS (cp -c), jamais npm install.

## CRITÈRE DE CHARGE RÉVISÉ (18h40 — le load<6 était un point mort pendant que Reda travaille)

Le load average macOS compte les threads en ATTENTE DISQUE : à 170 de load le CPU
peut être à 50 % idle. Deux niveaux désormais, toujours SOUS le verrou :

1. **Bancs DÉTERMINISTES (empreintes, bits, pixels, verdicts OK/KO)** : autorisés si
   `top -l 2 -n 0 | grep "CPU usage"` rend **idle ≥ 35 %** (2ᵉ ligne). Noter idle%
   à côté du résultat. Un rouge sous idle < 35 % se rejoue avant d'être cru.
2. **Mesures de TEMPS/COÛT (ms, fps, budgets)** : exigent le VRAI calme —
   load 1 min < 6 ET idle ≥ 70 %. Sinon : attendre ou marquer « en attente de
   fenêtre calme » et livrer le reste.

## CORRECTIFS MESURÉS (18h45, incidents réels)

- **node_modules : `cp -Rc` (clone APFS), PLUS JAMAIS de symlink.** Vite écrit son
  cache de pré-bundling dans node_modules/.vite : deux worktrees symlinkés se
  PARTAGENT et s'INVALIDENT mutuellement ce cache (« Re-optimizing dependencies »,
  goto > 30 s chez le voisin). Le clone APFS est aussi instantané, copie-sur-écriture.
- **Le trap de libération du verrou VÉRIFIE le propriétaire avant rm -rf** :
  `[ "$(cat jeton.lock/proprietaire 2>/dev/null | cut -d' ' -f1)" = "<ton-nom>" ] && rm -rf jeton.lock`
  — sinon un ancien pilote qu'on arrête détruit le verrou du nouveau détenteur.
- **Chauffer le serveur par une vraie requête** (curl en boucle jusqu'à réponse),
  jamais un sleep arbitraire — noter au journal le tour où il est devenu chaud.
- **Classer chaque banc** : déterministe (OK à idle≥35 %) / temps (fenêtre calme) /
  MIXTE (jouer, puis classer chaque KO par nature avant de le croire).

## LE CHECK DE NON-RÉGRESSION PAR SYMBOLE (institué 01:20 après le revert silencieux de 9a77d30 par T2b-1)

Un worktree basé sur un commit ANCIEN qui réécrit une fonction re-pose la
version d'avant les commits intermédiaires — ça typecheck, ça passe les bancs
qui ne jouent pas le symbole, et l'histoire ne le montre pas. AVANT CHAQUE GEL :

  git log --oneline <ta-base>..HEAD -- <tes-fichiers>   # qui a committé sous toi ?
  # pour CHAQUE commit listé : ses symboles-clefs existent-ils encore dans TON arbre ?
  git show <commit> --stat ; grep -c <symbole1> <symbole2>... <tes-fichiers>

Trois lignes. Un symbole à zéro = tu as reversé quelqu'un. STOP et re-tisse.
