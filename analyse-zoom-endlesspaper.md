# Analyse de la mécanique de zoom du viewer web Endless Paper

> Source : lecture du code du viewer web officiel (`endlesspaper.net/xp`,
> embarqué par vaskange.world via `xp.endlesspaper.app/api/webxp-integration`),
> 2026-07-16, à la demande de Reda (« le zoom est trop »). Analyse de
> COMPORTEMENT uniquement — aucun code copié : les constantes ci-dessous
> décrivent une sensation à égaler, notre implémentation reste indépendante.

## Ce que fait le viewer officiel

1. **Écouteur molette** : `window.addEventListener('wheel', handler,
   {passive: false, capture: true})` + `preventDefault` — le navigateur ne
   zoome JAMAIS la page ; tout pincement/molette est consommé par le canvas.
2. **Normalisation du delta** : selon `deltaMode` (PIXEL = brut, LINE =
   converti en pixels via la taille de ligne calculée), puis correction par
   périphérique (souris à crans : delta forcé à ±100 via `Math.sign` ;
   trackpad : facteur ≈ 0,625 ; autre profil : ≈ 100/90).
3. **Facteur de zoom par événement** : `facteur = 1 − 0.0025 × delta_normalisé
   × correction`. Pour un cran souris (Δ=100) : ×1,25–1,33 environ. C'est
   ~4× PLUS DOUX que notre `Math.exp(-0.01 × deltaY)` actuel — d'où le
   ressenti « zoom trop brutal » de Reda.
4. **Zoom vers le curseur** : la cible du zoom est `(clientX, clientY)`.
5. **Lissage temporel** : les facteurs sont poussés dans une file horodatée
   (`[facteur, performance.now()]`) consommée par une boucle d'animation qui
   interpole le viewport — le zoom « glisse » au lieu de sauter. Le pan a la
   même inertie (momentum décrémenté image par image).

## Décisions pour notre moteur (tranche T1 du chantier S2-H)

- Écouteur natif `{passive: false}` + `preventDefault` sur l'overlay
  (React attache wheel en passif → cause du zoom de page entière).
- `overscroll-behavior: none` sur l'hôte.
- Normalisation deltaMode (LINE → ×16 px par défaut) et clamp du delta par
  événement (±120) pour lisser les souris à crans.
- Facteur : `1 − 0.0025 × delta` (clampé [0,7 ; 1,3] par événement),
  remplaçant `exp(-0.01Δ)`.
- Lissage : zoom cible + interpolation exponentielle vers la cible sur
  requestAnimationFrame (constante de temps ~90 ms), caméra commitée à la
  fin du geste (coalescence session 250 ms déjà en place).
- Zoom vers le curseur : conservé (déjà correct).

## Vérification prévue

E2E : wheel ctrlKey `cancelable` → `defaultPrevented === true` + zoom caméra
appliqué ; trois crans successifs Δ=100 → zoom ≈ ×1,95 (1,25³) et non ×20
(e³) ; la page (`document.documentElement`) ne change jamais d'échelle.
