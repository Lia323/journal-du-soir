import './style.css';
import { lire } from './base.ts';
import type { Cles, Octets } from './coffre.ts';
import { h } from './dom.ts';
import { ecranCreation, ecranFace, ecranInstaller, ecranVerrou } from './ecrans/entree.ts';
import { ecranFiche } from './ecrans/fiche.ts';
import { ecranReglages } from './ecrans/reglages.ts';
import { faceDisponible, faceEnCours } from './face.ts';
import { jourCourant } from './journal.ts';
import { enregistrer, estOuverte, journal, ouvrirSession, surErreur, verrouiller } from './session.ts';

const app = document.getElementById('app')!;
const voile = document.getElementById('voile')!;
let jourAffiche = '';

const montrer = (e: HTMLElement) => {
  for (const d of document.querySelectorAll('dialog')) d.remove(); // une fenêtre ouverte ne doit pas rester sur l'écran suivant
  app.replaceChildren(e);
  window.scrollTo(0, 0);
};

/* ---- le parcours ---- */
function accueil() {
  jourAffiche = jourCourant();
  montrer(ecranFiche(jourAffiche, () => montrer(ecranReglages(false, accueil, () => refermer(false)))));
}
const reglerOuAccueil = () => (journal().reglages.prets ? accueil() : montrer(ecranReglages(true, accueil, () => refermer(false))));

async function ouvert(cles: Cles, brute: Octets) {
  if (await ouvrirSession(cles, brute)) avertir('Mes dernières fiches étaient abîmées : j\'ai repris la copie de secours.');
  reglerOuAccueil();
}

/** demander : lancer Face ID tout de suite, sans attendre qu'on touche le bouton. */
async function entrer(demander = true) {
  const cles = await lire('cles');
  if (cles) return montrer(ecranVerrou(cles, ouvert, demander));
  montrer(ecranCreation(async (neuves, brute) => {
    await ouvrirSession(neuves, brute);
    if (await faceDisponible()) montrer(ecranFace(reglerOuAccueil)); else reglerOuAccueil();
  }));
}

async function refermer(demander = true) {
  if (await verrouiller()) await entrer(demander);
}

/* ---- arrière-plan : on cache tout de suite, on verrouille au retour si c'était long ---- */
let cacheDepuis = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') {
    cacheDepuis = Date.now();
    voile.hidden = !estOuverte();
    void enregistrer();
    return;
  }
  if (estOuverte() && !faceEnCours()) {
    const absence = Date.now() - cacheDepuis;
    if (absence < 0 || absence >= journal().reglages.verrou * 60_000) await refermer();
    else if (jourAffiche && jourAffiche !== jourCourant() && document.querySelector('.tete, .affiche')) accueil();
  }
  voile.hidden = true;
});
addEventListener('pagehide', () => { void enregistrer(); });

/* ---- messages ---- */
const bandeau = h('div', { class: 'bandeau', role: 'alert', hidden: true });
document.body.append(bandeau);
function avertir(texte: string, action?: [string, () => void]) {
  bandeau.replaceChildren(h('p', {}, texte), h('button', { class: 'petit', type: 'button', onclick: () => { bandeau.hidden = true; action?.[1](); } }, action?.[0] ?? 'D\'accord'));
  bandeau.hidden = false;
}
surErreur((e) => {
  if (!e) { if (bandeau.dataset.erreur) { bandeau.hidden = true; delete bandeau.dataset.erreur; } return; }
  console.error(e);
  bandeau.dataset.erreur = 'oui';
  avertir(e instanceof DOMException && e.name === 'QuotaExceededError'
    ? 'Mon téléphone n\'a plus assez de place pour enregistrer. Je garde Lueur ouverte et je libère un peu d\'espace.'
    : 'Je n\'arrive pas à enregistrer. Je garde Lueur ouverte et je réessaie.', ['Réessayer', () => void enregistrer()]);
});

/* ---- départ ---- */
const surIPhone = 'standalone' in navigator;
const installee = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const partir = () => entrer().catch((e) => {
  console.error(e);
  montrer(h('main', { class: 'page entree' }, h('div', { class: 'bloc' }, h('h1', {}, 'Lueur'), h('p', {}, 'Je n\'arrive pas à lire le rangement de ce téléphone. Je ferme l\'appli complètement, puis je la rouvre.'), h('button', { class: 'gros', type: 'button', onclick: () => location.reload() }, 'Réessayer'))));
});
if (surIPhone && !installee) montrer(ecranInstaller(() => void partir()));
else void partir();
