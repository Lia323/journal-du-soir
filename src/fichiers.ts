// Donner un fichier au téléphone, ou lui en demander un. C'est lui qui montre sa fenêtre, et lui qui range.
import { h } from './dom.ts';

let depuis = 0;
/** Une fenêtre du téléphone est-elle ouverte ? On ne verrouille pas derrière elle, sauf si elle traîne plus de 5 minutes. */
export const fenetreOuverte = () => Date.now() - depuis < 5 * 60_000;

export const partageable = (f: File) => !!navigator.canShare?.({ files: [f] });

/** À appeler dès le toucher, sans rien attendre avant : l'iPhone refuserait. Renvoie false si je referme sa fenêtre. */
export async function partager(f: File): Promise<boolean> {
  depuis = Date.now();
  try {
    await navigator.share({ files: [f] }); // ni titre ni texte : ils pourraient s'enregistrer dans un fichier de plus
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return false;
    throw e;
  } finally { depuis = 0; }
}

export function telecharger(f: File) {
  const adresse = URL.createObjectURL(f), a = h('a', { href: adresse, download: f.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

/** Demande un fichier. Aucun type n'est imposé : l'iPhone griserait le nôtre, qu'il ne connaît pas. */
export function choisir(choisi: (f: File) => void) {
  const champ = h('input', { type: 'file', hidden: true, 'aria-hidden': 'true' });
  const fini = () => { depuis = 0; champ.remove(); };
  champ.addEventListener('cancel', fini);
  champ.addEventListener('change', () => { const f = champ.files?.[0]; fini(); if (f) choisi(f); });
  document.body.append(champ); // l'iPhone oublie parfois un champ qui n'est pas dans la page
  depuis = Date.now();
  champ.click();
}
