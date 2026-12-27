// Avant le journal : installer l'appli, choisir son code, activer Face ID, ouvrir.
import { ecrire, lire } from '../base.ts';
import { ajouterFace, changerCode, CODE_MIN, codePropre, ouvrirAvecCode, ouvrirAvecFace, type Cles, type Octets } from '../coffre.ts';
import { horizon } from '../dessins.ts';
import { dessin, h, icone } from '../dom.ts';
import { annulerFace, creerFace, demanderFace, oublierFace, type CleFace } from '../face.ts';
import { creer, garderCles, session } from '../session.ts';

const decor = () => h('div', { class: 'decor' }, horizon());
export const message = () => h('p', { class: 'message', role: 'alert' });

/* ---- installer ---- */
export function ecranInstaller(ouvrirIci: () => void) {
  const etape = (dessinEtape: string, ...texte: Parameters<typeof h>[2][]) =>
    h('li', {}, h('span', { class: 'rond' }, dessin(dessinEtape)), h('p', {}, ...texte));
  return h('main', { class: 'page entree' }, decor(),
    h('div', { class: 'bloc' },
      h('h1', {}, 'Lueur'),
      h('p', {}, 'Mon petit journal du soir. Avant de commencer, je l\'installe sur mon écran d\'accueil.'),
      h('ol', { class: 'etapes' },
        etape(icone.partager, h('b', {}, 'Je touche Partager. '), 'Si je ne le vois pas, il est derrière les trois points.'),
        etape(icone.ajouter, h('b', {}, 'Je choisis « Sur l\'écran d\'accueil », '), 'plus bas dans la liste, puis « Ajouter ». Si une option « app web » apparaît, je la laisse activée.'),
        etape(icone.lune, h('b', {}, 'J\'ouvre Lueur depuis sa nouvelle icône.'))),
      h('p', { class: 'note' }, 'Je commence bien par là : ce qui est écrit ici, dans Safari, ne suit pas dans l\'appli.'),
      h('button', { class: 'lien', type: 'button', onclick: ouvrirIci }, 'Continuer quand même dans Safari')));
}

/* ---- un champ pour le code ---- */
export function champCode(id: string, etiquette: string, nouveau: boolean) {
  const champ = h('input', {
    id, type: 'password', autocomplete: nouveau ? 'new-password' : 'current-password',
    autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: nouveau ? 'next' : 'go',
  });
  return { champ, bloc: h('label', { class: 'champ' }, etiquette, champ) };
}
export const voirCode = (...champs: HTMLInputElement[]) =>
  h('label', { class: 'case' }, h('input', { type: 'checkbox', onchange: (e: Event) => {
    for (const c of champs) c.type = (e.target as HTMLInputElement).checked ? 'text' : 'password';
  } }), 'Voir ce que je tape');

/** Vérifie un nouveau code tapé deux fois. Renvoie le problème, ou rien si tout va bien. */
export function problemeCode(a: string, b: string): string | null {
  const manque = CODE_MIN - [...codePropre(a)].length;
  if (manque > 0) return manque === CODE_MIN ? 'Je choisis d\'abord mon code.' : `Il manque encore ${manque} caractère${manque > 1 ? 's' : ''}.`;
  return codePropre(a) === codePropre(b) ? null : 'Les deux codes ne sont pas pareils.';
}

/** Les deux champs d'un nouveau code. */
function nouveauCode() {
  const un = champCode('code-1', 'Mon code', true), deux = champCode('code-2', 'Je le retape', true);
  deux.champ.enterKeyHint = 'done';
  return { champs: [un.bloc, deux.bloc, voirCode(un.champ, deux.champ)], probleme: () => problemeCode(un.champ.value, deux.champ.value), code: () => un.champ.value };
}

/** Le bouton dit ce qui se passe, et ne se touche pas deux fois. */
export const pendant = async (bouton: HTMLButtonElement, texte: string, f: () => Promise<void>) => {
  const avant = bouton.textContent;
  bouton.disabled = true;
  bouton.textContent = texte;
  try { await f(); } finally { bouton.disabled = false; bouton.textContent = avant; }
};

/** Changer de code : je tape l'actuel, ou Face ID me reconnaît. oublie : on commence tout de suite par Face ID. */
export function formulaireCode(fini: (code: string) => void, annuler: () => void, oublie = false) {
  const actuel = champCode('code-actuel', 'Mon code actuel', false), neuf = nouveauCode(), dit = message();
  const bouton = h('button', { class: 'gros', type: 'submit' }, 'Garder ce nouveau code');
  let reconnue = false;
  const parFace = async () => {
    dit.textContent = '';
    try {
      const { cles } = session(), secret = await demanderFace(cles.face!);
      reconnue = !!secret && !!(await ouvrirAvecFace(cles, secret));
    } catch (err) { console.warn(err); }
    ancien.hidden = reconnue;
    dit.textContent = reconnue ? 'C\'est bien moi. Je choisis un nouveau code.' : 'Face ID n\'a pas marché cette fois. Je réessaie, ou je tape mon code actuel.';
  };
  const ancien = h('div', {}, actuel.bloc, session().cles.face && h('button', { class: 'lien', type: 'button', onclick: parFace }, 'Je ne m\'en souviens plus'));
  if (oublie) void parFace();
  return h('form', { class: 'pile', novalidate: true, onsubmit: (e: Event) => {
    e.preventDefault();
    dit.textContent = neuf.probleme() ?? '';
    if (dit.textContent) return;
    void pendant(bouton, 'Un instant…', async () => {
      try {
        const { cles, brute } = session();
        if (!reconnue && !(await ouvrirAvecCode(cles, actuel.champ.value))) { dit.textContent = 'Le code actuel n\'est pas le bon.'; return; }
        await garderCles(await changerCode(cles, brute, neuf.code()));
        fini(neuf.code());
      } catch (err) {
        console.error(err);
        dit.textContent = 'Le nouveau code n\'a pas pu être enregistré. L\'ancien marche toujours.';
      }
    });
  } }, ancien, neuf.champs, dit, bouton, h('button', { class: 'lien', type: 'button', onclick: annuler }, 'Annuler'));
}

/* ---- choisir son code ---- */
/** reprendre : je viens d'un autre téléphone, avec une sauvegarde. */
export function ecranCreation(pret: (cles: Cles, brute: Octets) => Promise<void>, reprendre: () => void) {
  const neuf = nouveauCode(), dit = message();
  const compris = h('input', { type: 'checkbox', id: 'compris' });
  const bouton = h('button', { class: 'gros', type: 'submit' }, 'Créer mon journal');
  return h('main', { class: 'page entree' }, decor(),
    h('form', { class: 'bloc', novalidate: true, onsubmit: (e: Event) => {
      e.preventDefault();
      dit.textContent = neuf.probleme() ?? (compris.checked ? '' : 'Je coche « J\'ai compris » pour continuer.');
      if (dit.textContent) return;
      void pendant(bouton, 'Un instant…', async () => {
        try {
          const { cles, brute } = await creer(neuf.code());
          await pret(cles, brute);
        } catch (err) {
          console.error(err);
          dit.textContent = 'Je n\'ai pas réussi à créer le journal sur ce téléphone. Je ferme l\'appli et je réessaie.';
        }
      });
    } },
      h('h1', {}, 'Mon code'),
      h('p', {}, `Il protège mon journal, et il me servira si Face ID ne marche pas. Il faut au moins ${CODE_MIN} caractères : une petite phrase facile à retenir, c'est parfait. Un code court se devine plus vite.`),
      neuf.champs,
      h('div', { class: 'attention' },
        h('p', {}, h('b', {}, 'Si j\'oublie ce code, mes fiches sont perdues. '), 'Personne ne peut les récupérer.'),
        h('label', { class: 'case' }, compris, 'J\'ai compris')),
      dit, bouton, h('button', { class: 'lien seul', type: 'button', onclick: reprendre }, 'J\'ai déjà une sauvegarde')));
}

/* ---- Face ID ---- */
/** Le bouton « Activer Face ID », avec le deuxième essai que certains iPhone demandent. */
export function boutonFace(fini: () => void, dit: HTMLElement) {
  let cle: CleFace | null = null;
  const bouton = h('button', { class: 'gros', type: 'button' }, 'Activer Face ID');
  const ranger = async (secret: BufferSource) => {
    const { cles, brute } = session();
    const neuves = await ajouterFace(cles, brute, cle!.id, cle!.sel, secret);
    if (!(await ouvrirAvecFace(neuves, secret))) throw new Error('Boîte illisible');
    await garderCles(neuves);
    fini();
  };
  bouton.addEventListener('click', async () => {
    dit.textContent = '';
    bouton.disabled = true;
    try {
      if (!cle) {
        const { secret, ...neuve } = await creerFace(session().cles.moi);
        cle = neuve;
        if (secret) return await ranger(secret);
        dit.textContent = 'Encore une petite fois, pour vérifier que ça marche.';
        bouton.textContent = 'Vérifier Face ID';
        return;
      }
      const secret = await demanderFace(cle);
      if (secret) return await ranger(secret);
      oublierFace(cle.id);
      cle = null;
      bouton.hidden = true;
      dit.textContent = 'Face ID ne sait pas ouvrir le journal sur ce téléphone pour l\'instant. Je garde mon code.';
    } catch (err) {
      console.warn(err);
      dit.textContent = 'Face ID n\'a pas été activé. Je peux réessayer, ou garder juste mon code.';
    } finally { bouton.disabled = false; }
  });
  return bouton;
}

export function ecranFace(suite: () => void) {
  const dit = message();
  return h('main', { class: 'page entree' }, decor(),
    h('div', { class: 'bloc' },
      h('h1', {}, 'Ouvrir avec Face ID'),
      h('p', {}, 'Plus besoin de taper mon code chaque soir. Mon iPhone va me proposer d\'enregistrer une clé d\'accès : c\'est elle qui ouvrira mon journal.'),
      dit, boutonFace(suite, dit),
      h('button', { class: 'lien', type: 'button', onclick: suite }, 'Continuer avec mon code')));
}

/* ---- ouvrir ---- */
export function ecranVerrou(cles: Cles, pret: (cles: Cles, brute: Octets) => Promise<void>, demander: boolean) {
  const { champ, bloc } = champCode('code', 'Mon code', false), dit = message();
  const bouton = h('button', { class: cles.face ? 'gros doux' : 'gros', type: 'submit' }, 'Ouvrir');
  let minuteur: ReturnType<typeof setInterval> | undefined;

  const ouvrir = async (brute: Octets) => {
    annulerFace();
    clearInterval(minuteur);
    void ecrire({ essais: { n: 0, jusque: 0 } });
    try { await pret(cles, brute); } catch (err) {
      console.error(err);
      dit.textContent = 'Le code est bon, mais mes fiches ne s\'ouvrent pas. Rien n\'est effacé : j\'en parle à Claude avant de toucher à quoi que ce soit.';
    }
  };

  /** Après 5 erreurs, il faut patienter : 30 secondes, puis de plus en plus. */
  const patienter = (jusque: number) => {
    clearInterval(minuteur);
    const tic = () => {
      const reste = Math.ceil((jusque - Date.now()) / 1000);
      champ.disabled = bouton.disabled = reste > 0;
      if (reste > 0) dit.textContent = `Trop d'essais. Je réessaie dans ${reste > 60 ? `${Math.ceil(reste / 60)} minutes` : `${reste} s`}.`;
      else { clearInterval(minuteur); dit.textContent = ''; }
    };
    if (jusque > Date.now()) { minuteur = setInterval(tic, 1000); tic(); }
  };

  const avecCode = (e: Event) => {
    e.preventDefault();
    if (!champ.value) return champ.focus();
    dit.textContent = '';
    void pendant(bouton, 'Un instant…', async () => {
      const brute = await ouvrirAvecCode(cles, champ.value);
      if (brute) { champ.value = ''; return ouvrir(brute); }
      const n = ((await lire('essais'))?.n ?? 0) + 1;
      const jusque = n >= 5 ? Date.now() + 30_000 * 2 ** Math.min(n - 5, 7) : 0;
      await ecrire({ essais: { n, jusque } });
      champ.value = '';
      dit.textContent = 'Ce n\'est pas ce code. Je réessaie.';
      if (jusque) setTimeout(patienter, 0, jusque); else setTimeout(() => champ.focus(), 0);
    });
  };

  const avecFace = async (toutSeul: boolean) => {
    dit.textContent = '';
    try {
      const secret = await demanderFace(cles.face!);
      const brute = secret && await ouvrirAvecFace(cles, secret);
      if (brute) return await ouvrir(brute);
      dit.textContent = 'Face ID n\'a pas ouvert le journal. Mon code marche toujours.';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return; // remplacée par une nouvelle demande
      if (!toutSeul) dit.textContent = 'Face ID n\'a pas marché cette fois. Je réessaie, ou je tape mon code.';
    }
  };

  void lire('essais').then((e) => { if (e?.jusque) patienter(e.jusque); });
  if (cles.face && demander) setTimeout(() => { if (document.visibilityState === 'visible') void avecFace(true); }, 300);

  return h('main', { class: 'page entree' }, decor(),
    h('div', { class: 'bloc' },
      h('h1', {}, 'Lueur'),
      cles.face && h('button', { class: 'gros avec-icone', type: 'button', onclick: () => avecFace(false) }, dessin(icone.visage), 'Ouvrir avec Face ID'),
      h('form', { class: 'serre', novalidate: true, onsubmit: avecCode }, bloc, voirCode(champ), dit, bouton)));
}
