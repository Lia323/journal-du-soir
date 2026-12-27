// Les versets de la fin de journée : Bible Segond 21, mot pour mot depuis le site de l'éditeur (universdelabible.net).
// Un verset peut être cité en partie ; chaque ligne arrive l'une après l'autre à l'écran.
import type { Energie, Journal } from './journal.ts';

/** La Bible d'où viennent les versets, dite dans mes réglages. */
export const TRADUCTION = 'Segond 21';
/**
 * La mention que l'éditeur demande, au mot près. Ses conditions : 500 versets au plus, jamais un livre entier,
 * et pas plus de la moitié du texte de l'appli.
 */
export const MENTION = 'Texte biblique de la Bible version Segond 21 Copyright © 2007 Société Biblique de Genève. Reproduit avec aimable autorisation. Tous droits réservés.';

export type Verset = { ref: string; texte: string; pour: 'repos' | 'paix' | 'joie' };

const LISTE: Record<Verset['pour'], [ref: string, texte: string][]> = {
  repos: [
    ['Matthieu 11.28', "Venez à moi, vous tous qui êtes fatigués et courbés sous un fardeau,\net je vous donnerai du repos."],
    ['Psaume 34.19', "L'Eternel est près de ceux qui ont le cœur brisé,\net il sauve ceux dont l'esprit est abattu."],
    ['Ésaïe 40.29', "Il donne de la force à celui qui est fatigué\net il multiplie les ressources de celui qui est à bout."],
    ['Psaume 55.23', "Remets ton sort à l'Eternel, et il te soutiendra.\nIl ne laissera jamais trébucher le juste."],
    ['Lamentations 3.22-23', "Les bontés de l'Eternel ne sont pas épuisées,\nses compassions ne prennent pas fin ;\nelles se renouvellent chaque matin.\nQue ta fidélité est grande !"],
    ['2 Corinthiens 12.9', "Ma grâce te suffit,\ncar ma puissance s'accomplit dans la faiblesse."],
    ['Psaume 23.1-3', "L'Eternel est mon berger : je ne manquerai de rien.\nIl me fait prendre du repos dans des pâturages bien verts,\nil me dirige près d'une eau paisible.\nIl me redonne des forces."],
    ['1 Pierre 5.7', "Déchargez-vous sur lui de tous vos soucis,\ncar lui-même prend soin de vous."],
    ['Exode 33.14', "Je marcherai moi-même avec toi\net je te donnerai du repos."],
    ['Ésaïe 41.10', "N'aie pas peur, car je suis moi-même avec toi.\nNe promène pas des regards inquiets, car je suis ton Dieu.\nJe te fortifie, je viens à ton secours,\nje te soutiens par ma main droite, la main de la justice."],
    ['Psaume 46.2', "Dieu est pour nous un refuge et un appui,\nun secours toujours présent dans la détresse."],
    ['Psaume 94.19', "Quand mon cœur est agité par une foule de pensées,\ntes consolations me rendent la joie."],
    ['Sophonie 3.17', "L'Eternel, ton Dieu, est au milieu de toi un héros qui sauve.\nIl fera de toi sa plus grande joie.\nIl gardera le silence dans son amour,\npuis il se réjouira à grands cris à ton sujet."],
    ['Psaume 116.7', "Retrouve le repos, mon âme,\ncar l'Eternel t'a fait du bien !"],
    ['Ésaïe 40.31', "Ceux qui comptent sur l'Eternel renouvellent leur force.\nIls prennent leur envol comme les aigles.\nIls courent sans s'épuiser,\nils marchent sans se fatiguer."],
    ['Psaume 30.6', "Le soir arrivent les pleurs,\net le matin l'allégresse."],
    ['Ésaïe 54.10', "Même si les montagnes s'éloignaient,\nmême si les collines étaient ébranlées,\nmon amour ne s'éloignera pas de toi\net mon alliance de paix ne sera pas ébranlée,\ndit celui qui a compassion de toi, l'Eternel."],
    ['Psaume 68.20', "Béni soit le Seigneur chaque jour !\nDieu porte nos fardeaux, il nous sauve."],
    ['Jérémie 31.3', "Je t'aime d'un amour éternel,\nc'est pourquoi je te conserve ma bonté."],
  ],
  paix: [
    ['Psaume 4.9', "Je me couche et aussitôt je m'endors en paix,\ncar c'est toi seul, Eternel, qui me donnes la sécurité dans ma demeure."],
    ['Matthieu 6.34', "Ne vous inquiétez donc pas du lendemain,\ncar le lendemain prendra soin de lui-même.\nA chaque jour suffit sa peine."],
    ['Psaume 121.1-2', "Je lève mes yeux vers les montagnes :\nd'où me viendra le secours ?\nLe secours me vient de l'Eternel,\nqui a fait le ciel et la terre."],
    ['Jean 14.27', "Je vous laisse la paix, je vous donne ma paix.\nJe ne vous la donne pas comme le monde donne.\nQue votre cœur ne se trouble pas et ne se laisse pas effrayer."],
    ['Psaume 37.5', "Recommande ton sort à l'Eternel,\nmets ta confiance en lui, et il agira."],
    ['Psaume 3.6', "Je me couche, et je m'endors ;\nje me réveille, car l'Eternel est mon soutien."],
    ['Nombres 6.24-26', "Que l'Eternel te bénisse et te garde !\nQue l'Eternel fasse briller son visage sur toi et t'accorde sa grâce !\nQue l'Eternel se tourne vers toi et te donne la paix !"],
    ['Proverbes 3.5-6', "Confie-toi en l'Eternel de tout ton cœur\net ne t'appuie pas sur ton intelligence !\nReconnais-le dans toutes tes voies\net il rendra tes sentiers droits."],
    ['Psaume 119.105', "Ta parole est une lampe à mes pieds\net une lumière sur mon sentier."],
    ['Philippiens 4.6-7', "Ne vous inquiétez de rien,\nmais en toute chose faites connaître vos besoins à Dieu par des prières et des supplications, dans une attitude de reconnaissance.\nEt la paix de Dieu, qui dépasse tout ce que l'on peut comprendre, gardera votre cœur et vos pensées en Jésus-Christ."],
    ['Jérémie 29.11', "Je connais les projets que je forme pour vous, déclare l'Eternel,\nprojets de paix et non de malheur,\nafin de vous donner un avenir et de l'espérance."],
    ['Proverbes 3.24', "Si tu te couches, tu n'auras rien à redouter\net, quand tu seras couché, ton sommeil sera doux."],
    ['Jean 8.12', "Je suis la lumière du monde.\nCelui qui me suit ne marchera pas dans les ténèbres,\nmais il aura au contraire la lumière de la vie."],
    ['Psaume 27.1', "L'Eternel est ma lumière et mon salut :\nde qui aurais-je peur ?\nL'Eternel est le soutien de ma vie :\nqui devrais-je redouter ?"],
    ['Josué 1.9', "Ne sois pas effrayé ni épouvanté,\ncar l'Eternel, ton Dieu, est avec toi où que tu ailles."],
    ['Ésaïe 43.1', "N'aie pas peur, car je t'ai racheté.\nJe t'ai appelé par ton nom : tu m'appartiens !"],
    ['Psaume 121.7-8', "L'Eternel te gardera de tout mal,\nil gardera ta vie.\nL'Eternel gardera ton départ et ton arrivée\ndès maintenant et pour toujours."],
    ['Psaume 18.29', "Oui, tu fais briller ma lumière.\nL'Eternel, mon Dieu, éclaire mes ténèbres."],
    ['Matthieu 28.20', "Et moi, je suis avec vous tous les jours,\njusqu'à la fin du monde."],
  ],
  joie: [
    ['Psaume 118.24', "Voici le jour que l'Eternel a fait :\nqu'il soit pour nous un sujet d'allégresse et de joie !"],
    ['Psaume 103.2', "Bénis l'Eternel, mon âme,\net n'oublie aucun de ses bienfaits !"],
    ['1 Thessaloniciens 5.16-18', "Soyez toujours joyeux.\nPriez sans cesse,\nexprimez votre reconnaissance en toute circonstance,\ncar c'est la volonté de Dieu pour vous en Jésus-Christ."],
    ['Psaume 126.3', "Oui, l'Eternel a fait de grandes choses pour nous,\net nous sommes dans la joie."],
    ['Psaume 34.9', "Goûtez et voyez combien l'Eternel est bon !\nHeureux l'homme qui cherche refuge en lui !"],
    ['Psaume 23.6', "Oui, le bonheur et la grâce m'accompagneront tous les jours de ma vie\net je reviendrai dans la maison de l'Eternel jusqu'à la fin de mes jours."],
    ['Psaume 113.3', "Du lever du soleil jusqu'à son coucher,\nque le nom de l'Eternel soit célébré !"],
    ['Néhémie 8.10', "Ne soyez pas tristes,\ncar c'est la joie de l'Eternel qui fait votre force."],
    ['Psaume 139.14', "Je te loue de ce que je suis une créature si merveilleuse.\nTes œuvres sont admirables,\net je le reconnais bien."],
    ['Romains 15.13', "Que le Dieu de l'espérance vous remplisse de toute joie et de toute paix dans la foi,\npour que vous débordiez d'espérance,\npar la puissance du Saint-Esprit !"],
    ['Psaume 28.7', "L'Eternel est ma force et mon bouclier.\nC'est en lui que mon cœur se confie, et je suis secouru.\nMon cœur est dans la joie,\net je le loue par mes chants."],
    ['Psaume 92.2-3', "Il est bon de te louer, Eternel,\net de célébrer ton nom, Très-Haut,\nd'annoncer le matin ta bonté\net pendant les nuits ta fidélité."],
    ['Jacques 1.17', "Tout bienfait et tout don parfait viennent d'en haut ;\nils descendent du Père des lumières,\nen qui il n'y a ni changement ni l'ombre d'une variation."],
    ['Psaume 16.11', "Tu me fais connaître le sentier de la vie ;\nil y a d'abondantes joies dans ta présence,\nun bonheur éternel à ta droite."],
    ['Philippiens 4.4', "Réjouissez-vous toujours dans le Seigneur !\nJe le répète : réjouissez-vous !"],
    ['Psaume 90.14', "Rassasie-nous chaque matin de ta bonté,\net nous serons toute notre vie dans la joie et l'allégresse."],
    ['Philippiens 4.13', "Je peux tout par celui qui me fortifie."],
    ['Psaume 9.2', "Je te louerai, Eternel, de tout mon cœur,\nje raconterai toutes tes merveilles."],
  ],
};
export const VERSETS: Verset[] = (Object.keys(LISTE) as Verset['pour'][]).flatMap((pour) => LISTE[pour].map(([ref, texte]) => ({ ref, texte, pour })));
export const verset = (ref: string | undefined) => VERSETS.find((v) => v.ref === ref);

/** Du repos les jours de basse énergie, de la joie les jours hauts, de la paix les autres. */
const POUR = (e?: Energie): Verset['pour'] => (e === 1 ? 'repos' : e === 3 ? 'joie' : 'paix');

/** Le verset d'un soir. Il reste le même toute la soirée, et aucun ne revient avant que tous soient passés. */
export function versetDuSoir(j: Journal, jour: string): Verset {
  const deja = verset(j.fiches[jour]?.verset);
  if (deja) return deja;
  const vus = new Map<string, number>(), pour = POUR(j.fiches[jour]?.energie);
  for (const f of Object.values(j.fiches)) if (f.verset) vus.set(f.verset, (vus.get(f.verset) ?? 0) + 1);
  const rang = (v: Verset) => (vus.get(v.ref) ?? 0) * 2 + Number(v.pour !== pour);
  return VERSETS.reduce((a, b) => (rang(b) < rang(a) ? b : a));
}
