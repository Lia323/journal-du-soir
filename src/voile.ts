// Le voile : il cache l'écran dès que l'appli passe derrière une autre.
// L'iPhone garde une image du dernier écran pour la vue des applis ouvertes, et la fige avant de prévenir la page :
// un voile posé sur « visibilitychange » arrive trop tard pour y figurer. Le seul indice plus tôt, c'est le doigt
// qui part du bas de l'écran. On cache à ce moment-là, au mieux : ce geste n'est pas garanti par Apple.
const voile = document.getElementById('voile')!;
let actif = () => false;

export const cacher = () => { if (actif()) voile.hidden = false; };
export const decouvrir = () => { voile.hidden = true; delete voile.dataset.reste; };

/** Le voile reste : un toucher le retirera, sans appuyer sur ce qu'il recouvre. */
const retenir = () => { cacher(); if (!voile.hidden) voile.dataset.reste = ''; };

/** ouverte : y a-t-il quelque chose à cacher ? */
export function preparerVoile(ouverte: () => boolean) {
  actif = ouverte;
  const BORD = 30, LARGE = 60; // en pixels, depuis le bas de l'écran
  let depart = Infinity, attente: ReturnType<typeof setTimeout> | undefined;
  const hauteur = (e: TouchEvent) => innerHeight - e.touches[0].clientY;
  const plusTard = (f: () => void, ms: number) => { clearTimeout(attente); attente = setTimeout(f, ms); };
  const lever = () => { cacher(); plusTard(retenir, 1000); }; // si l'iPhone ne dit jamais comment finit le geste
  const ecouter = (nom: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel', f: (e: TouchEvent) => void) =>
    document.addEventListener(nom, f, { passive: true, capture: true });

  ecouter('touchstart', (e) => {
    if (e.touches.length > 1) return;
    // Pendant que j'écris, le bas de l'écran est pris par le clavier : le geste de l'iPhone n'arrive pas jusqu'ici.
    depart = voile.hidden && !document.activeElement?.matches('input, textarea') ? hauteur(e) : Infinity;
    if (depart < BORD) plusTard(lever, 180); // un simple toucher est plus court
  });
  ecouter('touchmove', (e) => { if (voile.hidden && depart < BORD && hauteur(e) > depart + 8) lever(); });
  ecouter('touchend', () => {
    clearTimeout(attente);
    if (depart < BORD && document.visibilityState === 'visible') decouvrir(); // ce n'était pas le geste de l'iPhone
    depart = Infinity;
  });
  ecouter('touchcancel', () => { // l'iPhone a pris le geste pour lui : le voile reste jusqu'au retour dans l'appli
    clearTimeout(attente);
    if (depart < LARGE) retenir();
    depart = Infinity;
  });
  voile.addEventListener('click', decouvrir);
}
