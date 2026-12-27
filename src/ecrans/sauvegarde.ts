// Ma sauvegarde : en ranger une hors du téléphone, ou en reprendre une.
// Comme l'écran de fin, ces écrans ne montrent aucun mot d'une fiche.
import { ouvrirAvecCode, type Cles, type Octets } from '../coffre.ts';
import { dateHeure, dateLongue, dessin, h, icone, pluriel } from '../dom.ts';
import { choisir, partageable, partager, telecharger } from '../fichiers.ts';
import { comparer, ecritesDepuis, jourReel, joursNotes, reprendre, versDate, type Journal } from '../journal.ts';
import { ADRESSE, faireSauvegarde, FichierRefuse, lireSauvegarde, nomDuFichier, ouvrirSauvegarde, type Fermee } from '../sauvegarde.ts';
import { creer, estOuverte, journal, regler, remplacer, session } from '../session.ts';
import { champCode, formulaireCode, message, pendant, voirCode } from './entree.ts';

const LE_PLUS_GROS = 50e6; // bien plus qu'une vie de fiches : au-delà, c'est une vidéo ou une photo choisie par erreur

/** Un écran qui change de contenu au fur et à mesure. */
function etapes(titre: string, texte: string, fermer: () => void) {
  const place = h('div', { class: 'etape' });
  const page = h('main', { class: 'page' },
    h('header', { class: 'titre' }, h('h1', {}, titre), h('p', {}, texte)),
    h('button', { class: 'rond', type: 'button', 'aria-label': 'Fermer', onclick: fermer }, dessin(icone.fermer)), place);
  const montrer = (couleur: string, ...contenu: Parameters<typeof h>[2][]) => {
    place.replaceChildren(h('section', { class: `bande ${couleur} fin` }, ...contenu));
    page.scrollTop = 0;
  };
  return { page, montrer };
}
const consigne = (image: string, fort: string, suite: string) => h('li', {}, h('span', { class: 'rond' }, dessin(image)), h('p', {}, h('b', {}, fort), ' ', suite));
const duAu = (jours: string[]) => (jours.length > 1 ? `, du ${dateLongue(versDate(jours[0]))} au ${dateLongue(versDate(jours.at(-1)!))}` : jours.length ? `, le ${dateLongue(versDate(jours[0]))}` : '');

/** Dans les réglages. */
export function blocSauvegarde(faire: () => void, retrouver: () => void) {
  const { sauvegarde } = journal().reglages, neuves = ecritesDepuis(journal(), sauvegarde);
  return h('section', { class: 'bande bleu ma-sauvegarde' },
    h('h2', {}, 'Ma sauvegarde'),
    h('p', { class: 'aide' }, sauvegarde
      ? `La dernière est du ${dateHeure(new Date(sauvegarde))}. ${neuves ? `Depuis, ${pluriel(neuves, 'fiche')} ${neuves > 1 ? 'ont' : 'a'} changé.` : 'Toutes mes fiches y sont.'}`
      : 'Pour l\'instant, mes fiches n\'existent que dans ce téléphone. Si je le perds, ou si je supprime Lueur, elles disparaissent.'),
    h('button', { class: 'gros', type: 'button', onclick: faire }, 'Faire une sauvegarde'),
    h('button', { class: 'gros doux', type: 'button', onclick: retrouver }, 'Reprendre une sauvegarde'));
}

/* ---- en faire une ---- */
export function ecranSauvegarder(fermer: () => void): HTMLElement {
  const { page, montrer } = etapes('Ma sauvegarde', 'Un seul fichier, avec toutes mes fiches dedans. Si je perds mon téléphone, c\'est lui qui me les rend.', fermer);

  /** Le code n'est pas obligatoire pour chiffrer, mais une sauvegarde ne sert à rien si je l'ai oublié : je le retape à chaque fois. */
  const demander = (texte = '') => {
    const { champ, bloc } = champCode('code', 'Mon code', false), dit = message();
    const bouton = h('button', { class: 'gros', type: 'submit' }, 'Préparer mon fichier');
    dit.textContent = texte;
    montrer('creme', h('h2', {}, 'D\'abord, mon code'),
      h('p', { class: 'aide' }, 'C\'est lui qui ouvrira ce fichier. Autant vérifier que je m\'en souviens.'),
      h('form', { class: 'serre', novalidate: true, onsubmit: (e: Event) => {
        e.preventDefault();
        if (!champ.value) return champ.focus();
        dit.textContent = '';
        void pendant(bouton, 'Je prépare et je vérifie…', async () => {
          if (await ouvrirAvecCode(session().cles, champ.value)) return preparer(champ.value);
          dit.textContent = 'Ce n\'est pas ce code. Je réessaie.';
        }).catch(rate);
      } }, bloc, voirCode(champ), dit, bouton),
      session().cles.face && h('button', { class: 'lien seul', type: 'button', onclick: oublie }, 'Je ne m\'en souviens plus'));
  };
  const rate = (err: unknown) => {
    console.error(err);
    if (estOuverte()) demander('Je n\'ai pas réussi à préparer le fichier. Je réessaie.');
  };
  const oublie = () => montrer('creme', h('h2', {}, 'Un nouveau code'),
    h('p', { class: 'aide' }, 'Face ID vérifie que c\'est moi, puis je choisis un nouveau code. Mes anciennes sauvegardes, elles, gardent l\'ancien.'),
    formulaireCode((code) => {
      montrer('creme', h('h2', {}, 'Mon nouveau code est en place'), h('p', { class: 'aide', role: 'status' }, 'Je prépare et je vérifie mon fichier…'));
      preparer(code).catch(rate);
    }, () => demander(), true));

  /** Tout est prêt avant le toucher suivant : l'iPhone n'ouvre sa fenêtre que si on ne le fait pas attendre. */
  const preparer = async (code: string) => {
    const quand = new Date(), jours = joursNotes(journal());
    const texte = await faireSauvegarde(journal(), code, quand);
    const fichier = new File([texte], nomDuFichier(jourReel(quand)), { type: 'application/octet-stream' });
    const dit = message(), autrement = h('button', { class: 'lien seul', type: 'button', hidden: true, onclick: () => { telecharger(fichier); fait(); } }, 'Le télécharger');
    const fait = () => {
      if (estOuverte()) regler({ sauvegarde: quand.getTime() });
      rangee(quand, jours.length);
    };
    const enregistrer = () => {
      dit.textContent = '';
      if (!partageable(fichier)) { telecharger(fichier); return fait(); }
      partager(fichier).then((oui) => (oui ? fait() : (dit.textContent = 'Rien n\'a été enregistré. Je peux recommencer.')), (err) => {
        console.warn(err);
        dit.textContent = 'Mon iPhone n\'a pas ouvert sa fenêtre. Je réessaie, ou je télécharge le fichier.';
        autrement.hidden = false;
      });
    };
    montrer('lac-doux', h('h2', {}, 'Mon fichier est prêt'),
      h('p', { class: 'aide' }, `Il contient ${pluriel(jours.length, 'fiche')}${duAu(jours)}. Sans mon code, il est illisible.`),
      partageable(fichier) ? h('ol', { class: 'etapes' },
        consigne(icone.fichier, 'Je touche « Enregistrer mon fichier ».', 'Mon iPhone ouvre sa fenêtre de partage.'),
        consigne(icone.dossier, 'Je choisis « Enregistrer dans Fichiers ».', 'Si je ne le vois pas, je fais défiler la liste, ou je demande à en voir plus.'),
        consigne(icone.nuage, 'Je le range dans iCloud Drive.', 'Pas dans « Sur mon iPhone » : il se perdrait avec lui.'))
        : h('p', { class: 'note' }, 'Il arrivera dans mes téléchargements. Je le range ensuite ailleurs que sur cet appareil.'),
      dit, h('button', { class: 'gros', type: 'button', onclick: enregistrer }, 'Enregistrer mon fichier'), autrement);
  };

  const rangee = (quand: Date, n: number) => montrer('peche', h('h2', {}, 'C\'est fait'),
    h('p', { class: 'aide' }, `Ma sauvegarde du ${dateHeure(quand)} contient ${pluriel(n, 'fiche')}. Je vérifie dans l'app Fichiers qu'elle est bien là.`),
    h('p', { class: 'note' }, 'Le jour où je change de téléphone, j\'ouvre cette adresse dans Safari, j\'installe Lueur, puis je touche « J\'ai déjà une sauvegarde » : ', h('b', { class: 'adresse' }, ADRESSE.replace(/^https:\/\/|\/$/g, ''))),
    h('button', { class: 'gros', type: 'button', onclick: fermer }, 'Revenir'));

  demander();
  return page;
}

/* ---- en reprendre une ---- */
/** installer : sur un téléphone vide, reçoit le journal créé à partir de la sauvegarde. Sinon, elle complète le journal ouvert. */
export function ecranReprendre(fermer: () => void, installer?: (cles: Cles, brute: Octets) => Promise<void>): HTMLElement {
  const { page, montrer } = etapes('Reprendre une sauvegarde', 'Je retrouve mes fiches avec le fichier que j\'ai rangé, et le code que j\'avais ce jour-là.', fermer);

  const demander = (texte = '') => {
    const dit = message();
    dit.textContent = texte;
    montrer('creme', h('h2', {}, 'Mon fichier'),
      h('p', { class: 'aide' }, 'Il s\'appelle « Sauvegarde Lueur », avec sa date. Si mon iPhone me propose d\'abord mes photos, je choisis plutôt les fichiers.'),
      dit, h('button', { class: 'gros', type: 'button', onclick: () => choisir(lire) }, 'Choisir mon fichier'));
  };

  const lire = async (fichier: File) => {
    try {
      if (fichier.size > LE_PLUS_GROS) throw new FichierRefuse('Ce fichier n\'est pas une sauvegarde de Lueur.');
      ouvrir(await lireSauvegarde(await fichier.text()));
    } catch (err) {
      if (!(err instanceof FichierRefuse)) console.error(err);
      demander(err instanceof FichierRefuse ? err.message : 'Je n\'arrive pas à lire ce fichier. S\'il est dans iCloud, j\'attends qu\'il se télécharge, puis je réessaie.');
    }
  };

  const nom = (f: Fermee) => h('h2', {}, `Sauvegarde du ${dateHeure(new Date(f.le)).replace(' ', '\u00a0')}`);
  const ouvrir = (f: Fermee) => {
    const { champ, bloc } = champCode('code', 'Mon code', false), dit = message();
    const bouton = h('button', { class: 'gros', type: 'submit' }, installer ? 'Retrouver mes fiches' : 'Ouvrir cette sauvegarde');
    montrer('creme', nom(f), h('p', { class: 'aide' }, 'Le fichier est complet. Je tape le code que j\'avais ce jour-là.'),
      h('form', { class: 'serre', novalidate: true, onsubmit: (e: Event) => {
        e.preventDefault();
        if (!champ.value) return champ.focus();
        dit.textContent = '';
        void pendant(bouton, 'Un instant…', async () => {
          try {
            const copie = await ouvrirSauvegarde(f, champ.value);
            if (!copie) { dit.textContent = 'Ce n\'est pas ce code. Je réessaie.'; return; }
            if (!installer) return completer(f, copie);
            copie.reglages.sauvegarde = Date.parse(f.le);
            const { cles, brute } = await creer(champ.value, copie);
            await installer(cles, brute);
          } catch (err) {
            if (!(err instanceof FichierRefuse)) console.error(err);
            dit.textContent = err instanceof FichierRefuse ? err.message : 'Je n\'ai pas réussi à reprendre cette sauvegarde. Rien n\'a changé ici.';
          }
        });
      } }, bloc, voirCode(champ), dit, bouton),
      h('button', { class: 'lien seul', type: 'button', onclick: () => demander() }, 'Choisir un autre fichier'));
  };

  /** Un journal existe déjà ici : on n'enlève rien, et on dit d'abord ce qui va changer. */
  const completer = (f: Fermee, copie: Journal) => {
    const { jours, manquants, recents, changes } = comparer(journal(), copie);
    const dit = message(), remplacerAussi = h('input', { type: 'checkbox', onchange: () => peindre() });
    const aReprendre = () => [...manquants, ...recents, ...(remplacerAussi.checked ? changes : [])];
    const bouton = h('button', { class: 'gros', type: 'button', onclick: () => void pendant(bouton, 'Un instant…', async () => {
      const n = aReprendre().length;
      if (!await remplacer(reprendre(journal(), copie, aReprendre()))) { dit.textContent = 'Je n\'arrive pas à enregistrer. Je garde Lueur ouverte et je réessaie.'; return; }
      montrer('peche', h('h2', {}, 'C\'est fait'), h('p', { class: 'aide' }, `${pluriel(n, 'jour')} ${n > 1 ? 'sont revenus' : 'est revenu'} dans mon journal.`), h('button', { class: 'gros', type: 'button', onclick: fermer }, 'Revenir'));
    }) });
    const revenir = h('button', { class: 'gros', type: 'button', onclick: fermer }, 'Revenir');
    const promesse = h('p', { class: 'aide' }, 'Rien d\'autre ne bouge : mes autres jours et mes réglages restent comme ils sont.');
    const peindre = () => {
      const n = aReprendre().length;
      bouton.hidden = !n;
      revenir.hidden = n > 0;
      promesse.hidden = !n;
      bouton.textContent = `Reprendre ${n > 1 ? `ces ${n} jours` : 'ce jour'}`;
    };
    const phrase = (n: number, un: string, plusieurs: string) => n > 0 && h('p', { class: 'aide' }, `${pluriel(n, 'jour')} ${n > 1 ? plusieurs : un}`);
    montrer('creme', nom(f), h('p', { class: 'aide' }, `Elle s'ouvre bien. Elle contient ${pluriel(jours.length, 'jour')}${duAu(jours)}.`),
      h('div', { class: 'note' },
        !manquants.length && !recents.length && !changes.length && h('p', {}, 'Tout ce qu\'elle contient est déjà dans ce téléphone. Il n\'y a rien à faire.'),
        phrase(manquants.length, 'n\'est pas dans ce téléphone : je le retrouve.', 'ne sont pas dans ce téléphone : je les retrouve.'),
        phrase(recents.length, 'est plus récent dans la sauvegarde : je le reprends.', 'sont plus récents dans la sauvegarde : je les reprends.'),
        phrase(changes.length, 'a changé ici depuis : je garde ce qui est dans ce téléphone.', 'ont changé ici depuis : je garde ce qui est dans ce téléphone.'),
        changes.length > 0 && h('label', { class: 'case' }, remplacerAussi, changes.length > 1 ? 'Reprendre plutôt ceux de la sauvegarde' : 'Reprendre plutôt celui de la sauvegarde')),
      dit, bouton, revenir, promesse);
    peindre();
  };

  demander();
  return page;
}
