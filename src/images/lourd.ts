/**
 * LE SEUIL DU DÉCODAGE LOURD (image-T8b, garde passe 2) : l'ouverture d'un original
 * d'au moins tant de pixels tient le SÉMAPHORE du client (`magasin.ts`), partagé
 * entre la voie des imports et celle des cuissons — jamais deux à la fois. 8 Mpx
 * (32 Mo en RVBA, autant pour les octets lus) : une photo de téléphone de 12 Mpx
 * est lourde ; une vignette, une capture d'écran, un petit PNG ne le sont pas, et
 * ne l'attendent jamais. Le plancher est l'Air 8 Go : deux bitmaps géants en même
 * temps, c'est ce qu'il ne tient pas.
 *
 * Module à part, sans dépendance : le Worker et le fil principal le lisent tous
 * deux (le Worker ne s'importe pas dans le fil principal).
 */
export const PIXELS_LOURD = 8_000_000
