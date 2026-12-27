import './style.css';
import { lire } from './base.ts';
import type { Cles, Octets } from './coffre.ts';
import { h, pluriel, teinter } from './dom.ts';
import { ecranAccueil } from './ecrans/accueil.ts';
import { ecranCreation, ecranFace, ecranInstaller, ecranVerrou } from './ecrans/entree.ts';
import type { Place } from './ecrans/jours.ts';
import { ecranJour } from './ecrans/recap.ts';
import { ecranReglages } from './ecrans/reglages.ts';
import { ecranReprendre, ecranSauvegarder } from './ecrans/sauvegarde.ts';
import { ecranSoir } from './ecrans/soir.ts';
import { faceDisponible, faceEnCours } from './face.ts';
import { fenetreOuverte } from './fichiers.ts';
import { chercherNouvelle, nouvellePrete, preparerSansInternet } from './hors-ligne.ts';
import { finitParUnVerset, jourCourant, joursNotes, jourReel } from './journal.ts';
import { enregistrer, estOuverte, journal, ouvrirSession, surErreur, verrouiller } from './session.ts';
import { cacher, decouvrir, preparerVoile } from './voile.ts';

const app = document.getElementById('app')!;
/** Les messages, en bas de l'écran. sujet : ce dont parle celui qui est affiché, quand il doit pouvoir s'effacer tout seul. */
const bandeau = h('div', { class: 'bandeau', role: 'alert', hidden: true });
document.body.append(bandeau);
/** Le jour en cours et la date du téléphone : quand l'un des deux change, l'accueil n'est plus à jour. */
const moment = () => `${jourCourant()} ${jourReel()}`;
let affiche = '';

const montrer = (e: HTMLElement) => {
  for (const d of document.querySelectorAll('dialog')) d.remove(); // une fenêtre ouverte ne doit pas rester sur l'écran suivant
  if (bandeau.dataset.sujet === 'version') bandeau.hidden = true; // la nouvelle version ne se propose que sur l'accueil
  teinter(false);
  app.replaceChildren(e);
  window.scrollTo(0, 0);
};

/* ---- le parcours ---- */
function accueil(place?: Place) {
  affiche = moment();
  montrer(ecranAccueil(jourCourant(), place, {
    reglages: () => reglages(),
    ouvrir: (jour, d) => montrer(ecranJour(jour, () => accueil(d), d ? undefined : () => finir(jour))),
    verset: soir,
    sauvegarder: () => montrer(ecranSauvegarder(() => accueil())),
  }));
  proposerNouvelle();
}
/** vers : revenir à l'endroit d'où je suis partie. */
function reglages(premier = false, vers?: string) {
  const retour = () => reglages(false, '.ma-sauvegarde');
  montrer(ecranReglages(premier, {
    fini: () => accueil(), verrouiller: () => refermer(false),
    sauvegarder: () => montrer(ecranSauvegarder(retour)), reprendre: () => montrer(ecranReprendre(retour)),
  }));
  if (vers) document.querySelector(vers)?.scrollIntoView();
}
const soir = (jour: string) => montrer(ecranSoir(jour, () => accueil()));
/** « C'est tout pour ce soir » : la première fois, la journée se finit par un verset. */
const finir = (jour: string) => (finitParUnVerset(journal().reglages) && !journal().fiches[jour].verset ? soir(jour) : accueil());
const reglerOuAccueil = () => (journal().reglages.prets ? accueil() : reglages(true));

async function ouvert(cles: Cles, brute: Octets) {
  if (await ouvrirSession(cles, brute)) avertir('Mes dernières fiches étaient abîmées : j\'ai repris la copie de secours.');
  reglerOuAccueil();
}

/** demander : lancer Face ID tout de suite, sans attendre qu'on touche le bouton. */
async function entrer(demander = true) {
  const cles = await lire('cles');
  if (cles) return montrer(ecranVerrou(cles, ouvert, demander));
  const pret = async (neuves: Cles, brute: Octets) => {
    await ouvrirSession(neuves, brute);
    if (await faceDisponible()) montrer(ecranFace(reglerOuAccueil)); else reglerOuAccueil();
    const n = joursNotes(journal()).length; // il y en a déjà : elles viennent d'une sauvegarde
    if (n) avertir(`J'ai retrouvé ${pluriel(n, 'fiche')}.`);
  };
  montrer(ecranCreation(pret, () => montrer(ecranReprendre(() => void entrer(false), pret))));
}

async function refermer(demander = true) {
  if (!(await verrouiller())) return;
  if (demander && nouvellePrete()) await recharger(); // personne n'est en train d'écrire : c'est le bon moment
  await entrer(demander);
}

/* ---- nouvelle version : elle s'ouvre d'elle-même la fois d'après, ou tout de suite si je veux ---- */
/** Rouvre Lueur sur la nouvelle version. D'ici là l'écran est vide, et la promesse ne finit pas : rien d'autre ne doit s'afficher. */
const recharger = () => { montrer(h('main', { class: 'page entree' })); location.reload(); return new Promise<never>(() => {}); };
let plusTard = false;
function proposerNouvelle() {
  if (plusTard || !nouvellePrete() || !bandeau.hidden || !document.querySelector('.accueil')) return;
  avertir('Une nouvelle version de Lueur est prête.', ['Mettre à jour', async () => { if (await verrouiller()) await recharger(); }], ['Plus tard', () => { plusTard = true; }]);
  bandeau.dataset.sujet = 'version';
}

/* ---- arrière-plan : on cache tout de suite, on verrouille au retour si c'était long ---- */
preparerVoile(estOuverte);
let cacheDepuis = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') {
    cacheDepuis = Date.now();
    cacher();
    void enregistrer();
    return;
  }
  if (estOuverte() && !faceEnCours() && !fenetreOuverte()) {
    const absence = Date.now() - cacheDepuis;
    if (absence < 0 || absence >= journal().reglages.verrou * 60_000) await refermer();
    else if (affiche !== moment() && document.querySelector('.accueil')) accueil();
  }
  chercherNouvelle();
  decouvrir();
});
addEventListener('pagehide', () => { void enregistrer(); });

/* ---- messages ---- */
type Action = [nom: string, faire?: () => void];
function avertir(texte: string, action: Action = ['D\'accord'], autre?: Action) {
  const choix = ([nom, faire]: Action, classe: string) => h('button', { class: classe, type: 'button', onclick: () => { bandeau.hidden = true; faire?.(); } }, nom);
  bandeau.replaceChildren(h('p', {}, texte), choix(action, 'petit'), autre ? choix(autre, 'lien') : '');
  delete bandeau.dataset.sujet;
  bandeau.hidden = false;
}
surErreur((e) => {
  if (!e) { if (bandeau.dataset.sujet === 'erreur') bandeau.hidden = true; return; }
  console.error(e);
  avertir(e instanceof DOMException && e.name === 'QuotaExceededError'
    ? 'Mon téléphone n\'a plus assez de place pour enregistrer. Je garde Lueur ouverte et je libère un peu d\'espace.'
    : 'Je n\'arrive pas à enregistrer. Je garde Lueur ouverte et je réessaie.', ['Réessayer', () => void enregistrer()]);
  bandeau.dataset.sujet = 'erreur';
});

/* ---- départ ---- */
const surIPhone = 'standalone' in navigator;
const installee = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
function partir() {
  entrer().catch((e) => {
    console.error(e);
    montrer(h('main', { class: 'page entree' }, h('div', { class: 'bloc' }, h('h1', {}, 'Lueur'), h('p', {}, 'Je n\'arrive pas à lire le rangement de ce téléphone. Je ferme l\'appli complètement, puis je la rouvre.'), h('button', { class: 'gros', type: 'button', onclick: () => location.reload() }, 'Réessayer'))));
  });
  void preparerSansInternet(proposerNouvelle);
}
if (surIPhone && !installee) montrer(ecranInstaller(partir));
else partir();
