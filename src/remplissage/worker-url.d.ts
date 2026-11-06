/**
 * L'URL d'un Worker que Vite bundle À PART (`import url from './x.worker?worker&url'`)
 * — la seule déclaration de `vite/client` dont le projet a besoin (il ne type pas
 * le reste). Une URL plutôt que le constructeur `?worker` : le pot de peinture
 * doit y RECOPIER `?pression=v1`, que `tessellate.ts` lit sur `location.search` —
 * dans un Worker, l'URL du script (T0 § 6).
 */
declare module '*?worker&url' {
  const url: string
  export default url
}
