# Revue Codex — Encre Infinie — 3 octobre 2026

Code examiné : `/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie`.
Branche : `vague10-theme`. Commit : `e34fa739e73936e5e79a6bc58410cc221d997883`.

Le dossier de sauvegarde du 2 août est le **lieu de dépôt de cette analyse**. Le code examiné est celui du projet courant au commit indiqué, et non le bundle historique du 2 août.

**Oui, des erreurs ont été trouvées.** Le rapport principal contient 15 constats, avec leur gravité, leur preuve, leur conséquence et une correction proposée. Les cas rares et les limites fonctionnelles sont consignés séparément. Aucune correction, aucun commit et aucune publication n'ont été réalisés.

Documents :

- [Revue complète et constats prioritaires](01-REVUE-COMPLETE.md).
- [Pourquoi le lasso rate certains restes de traits gommés](02-DIAGNOSTIC-LASSO.md).
- [Vérifications exécutées et résultats](03-VERIFICATIONS.md).
- [Couverture, limites et pistes écartées](04-COUVERTURE-ET-LIMITES.md).
- [Annexes : cas rares, dettes et limites fonctionnelles](05-ANNEXES.md).
- [Propositions initiales de correction, sans modification du code](06-CORRECTIONS-PROPOSEES.md).
- [Échange gomme — itération 1](07-ECHANGE-GOMME-ITERATION-1.md).
- [Échange gomme — itération 2](08-ECHANGE-GOMME-ITERATION-2.md).
- [Synthèse commune et priorités révisées — itération 3](09-SYNTHESE-COMMUNE.md).
- [Bug réel confirmé de Reda : découpe du lasso après déplacement et retour](10-BUG-LASSO-REEL.md).
- `preuves/` : scripts exécutés, résultats JSON, captures et inventaire avec empreintes des sources.

Pour le lasso : un gommage partiel conserve souvent le trait original sous un masque. Le petit reste visible n'est alors pas un fragment indépendant. Le lasso teste la médiane et des sections discrètes du trait ; une petite région visible située entre ces sections peut être ignorée. Ce cas a été reproduit, avec un lasso voisin plus large qui fonctionne. Un second seuil refuse les découpes de largeur inférieure ou égale à un pixel.

La compilation TypeScript du client, le contrôle TypeScript du serveur et le build de production passent. Cela ne démontre pas la justesse des interactions : plusieurs erreurs ci-dessus sont reproduites sur ces mêmes modules et ce même build.

Les échanges ultérieurs distinguent le petit lasso qui rate un reste, le clic qui laisse la gomme sur place, et le lasso normal qui transporte une bande capable de masquer l'encre ancienne à destination. Le document 09 révise les priorités et teste une remontée de la sélection en tête avec plancher : le masquage collatéral disparaît dans ces scènes, mais l'empilement change et les planchers inutiles restent à nettoyer. Ses recommandations remplacent les propositions initiales sur ce point.

Reda a ensuite confirmé un geste différent, qui existe avec ou sans gomme : déplacer une sélection, la remettre à sa place, puis désélectionner modifie les traits aux croisements du lasso. Le document 10 reproduit ce défaut et localise la reconstruction transverse T2 ; il remplace le diagnostic initial pour SON symptôme. Les constats précédents restent des bugs distincts.

Les preuves ont été produites sur des scènes artificielles, dans un Chrome sans fenêtre et un serveur séparé à `127.0.0.1:4193`. Le document personnel et les onglets de travail de Reda n'ont pas été ouverts. Les deux erreurs de gravité haute sont la concurrence pendant un import, établie par lecture du code, et la perte de position pendant une rotation en zoom profond, reproduite sur le vrai module caméra.
