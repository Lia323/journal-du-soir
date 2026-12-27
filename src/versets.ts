// Les versets de la fin de journée. Texte : Bible Louis Segond 1910, libre de droits, mot pour mot.
// Un verset peut être cité en partie ; chaque ligne arrive l'une après l'autre à l'écran.
import type { Energie, Journal } from './journal.ts';

/** La Bible d'où viennent les versets, dite dans mes réglages. */
export const TRADUCTION = 'Louis Segond 1910';

export type Verset = { ref: string; texte: string; pour: 'repos' | 'paix' | 'joie' };

const LISTE: Record<Verset['pour'], [ref: string, texte: string][]> = {
  repos: [
    ['Matthieu 11.28', 'Venez à moi, vous tous qui êtes fatigués et chargés,\net je vous donnerai du repos.'],
    ['Psaume 34.19', 'L\'Éternel est près de ceux qui ont le cœur brisé,\nEt il sauve ceux qui ont l\'esprit dans l\'abattement.'],
    ['Ésaïe 40.29', 'Il donne de la force à celui qui est fatigué,\nEt il augmente la vigueur de celui qui tombe en défaillance.'],
    ['Psaume 55.23', 'Remets ton sort à l\'Éternel, et il te soutiendra,\nIl ne laissera jamais chanceler le juste.'],
    ['Lamentations 3.22-23', 'Les bontés de l\'Éternel ne sont pas épuisées,\nSes compassions ne sont pas à leur terme ;\nElles se renouvellent chaque matin.\nOh ! que ta fidélité est grande !'],
    ['2 Corinthiens 12.9', 'Ma grâce te suffit,\ncar ma puissance s\'accomplit dans la faiblesse.'],
    ['Psaume 23.1-3', 'L\'Éternel est mon berger : je ne manquerai de rien.\nIl me fait reposer dans de verts pâturages,\nIl me dirige près des eaux paisibles.\nIl restaure mon âme.'],
    ['1 Pierre 5.7', 'Déchargez-vous sur lui de tous vos soucis,\ncar lui-même prend soin de vous.'],
    ['Exode 33.14', 'Je marcherai moi-même avec toi,\net je te donnerai du repos.'],
    ['Ésaïe 41.10', 'Ne crains rien, car je suis avec toi ;\nNe promène pas des regards inquiets, car je suis ton Dieu ;\nJe te fortifie, je viens à ton secours,\nJe te soutiens de ma droite triomphante.'],
    ['Psaume 46.2', 'Dieu est pour nous un refuge et un appui,\nUn secours qui ne manque jamais dans la détresse.'],
    ['Psaume 94.19', 'Quand les pensées s\'agitent en foule au-dedans de moi,\nTes consolations réjouissent mon âme.'],
    ['Sophonie 3.17', 'L\'Éternel, ton Dieu, est au milieu de toi, comme un héros qui sauve ;\nIl fera de toi sa plus grande joie ;\nIl gardera le silence dans son amour ;\nIl aura pour toi des transports d\'allégresse.'],
    ['Psaume 147.3', 'Il guérit ceux qui ont le cœur brisé,\nEt il panse leurs blessures.'],
    ['Psaume 116.7', 'Mon âme, retourne à ton repos,\nCar l\'Éternel t\'a fait du bien.'],
    ['Deutéronome 31.8', 'L\'Éternel marchera lui-même devant toi,\nil sera lui-même avec toi,\nil ne te délaissera point, il ne t\'abandonnera point ;\nne crains point, et ne t\'effraie point.'],
    ['Psaume 145.14', 'L\'Éternel soutient tous ceux qui tombent,\nEt il redresse tous ceux qui sont courbés.'],
    ['Ésaïe 40.31', 'Mais ceux qui se confient en l\'Éternel renouvellent leur force.\nIls prennent le vol comme les aigles ;\nIls courent, et ne se lassent point,\nIls marchent, et ne se fatiguent point.'],
    ['Psaume 73.26', 'Ma chair et mon cœur peuvent se consumer :\nDieu sera toujours le rocher de mon cœur et mon partage.'],
    ['Jérémie 31.25', 'Car je rafraîchirai l\'âme altérée,\nEt je rassasierai toute âme languissante.'],
    ['Psaume 30.6', 'Le soir arrivent les pleurs,\nEt le matin l\'allégresse.'],
    ['Ésaïe 54.10', 'Quand les montagnes s\'éloigneraient,\nQuand les collines chancelleraient,\nMon amour ne s\'éloignera point de toi.'],
    ['Psaume 68.20', 'Béni soit le Seigneur chaque jour !\nQuand on nous accable, Dieu nous délivre.'],
    ['Jérémie 31.3', 'Je t\'aime d\'un amour éternel ;\nC\'est pourquoi je te conserve ma bonté.'],
  ],
  paix: [
    ['Psaume 4.9', 'Je me couche et je m\'endors en paix,\nCar toi seul, ô Éternel ! tu me donnes la sécurité dans ma demeure.'],
    ['Matthieu 6.34', 'Ne vous inquiétez donc pas du lendemain ;\ncar le lendemain aura soin de lui-même.\nÀ chaque jour suffit sa peine.'],
    ['Psaume 121.1-2', 'Je lève mes yeux vers les montagnes…\nD\'où me viendra le secours ?\nLe secours me vient de l\'Éternel,\nQui a fait les cieux et la terre.'],
    ['Jean 14.27', 'Je vous laisse la paix, je vous donne ma paix.\nJe ne vous donne pas comme le monde donne.\nQue votre cœur ne se trouble point, et ne s\'alarme point.'],
    ['Psaume 37.5', 'Recommande ton sort à l\'Éternel,\nMets en lui ta confiance, et il agira.'],
    ['Psaume 3.6', 'Je me couche, et je m\'endors ;\nJe me réveille, car l\'Éternel est mon soutien.'],
    ['Nombres 6.24-26', 'Que l\'Éternel te bénisse, et qu\'il te garde !\nQue l\'Éternel fasse luire sa face sur toi, et qu\'il t\'accorde sa grâce !\nQue l\'Éternel tourne sa face vers toi, et qu\'il te donne la paix !'],
    ['Proverbes 3.5-6', 'Confie-toi en l\'Éternel de tout ton cœur,\nEt ne t\'appuie pas sur ta sagesse ;\nReconnais-le dans toutes tes voies,\nEt il aplanira tes sentiers.'],
    ['Psaume 119.105', 'Ta parole est une lampe à mes pieds,\nEt une lumière sur mon sentier.'],
    ['Philippiens 4.6-7', 'Ne vous inquiétez de rien ;\nmais en toute chose faites connaître vos besoins à Dieu par des prières et des supplications, avec des actions de grâces.\nEt la paix de Dieu, qui surpasse toute intelligence, gardera vos cœurs et vos pensées en Jésus-Christ.'],
    ['Psaume 121.3-4', 'Il ne permettra point que ton pied chancelle ;\nCelui qui te garde ne sommeillera point.\nVoici, il ne sommeille ni ne dort,\nCelui qui garde Israël.'],
    ['Jérémie 29.11', 'Car je connais les projets que j\'ai formés sur vous, dit l\'Éternel,\nprojets de paix et non de malheur,\nafin de vous donner un avenir et de l\'espérance.'],
    ['Proverbes 3.24', 'Si tu te couches, tu seras sans crainte ;\nEt quand tu seras couché, ton sommeil sera doux.'],
    ['Psaume 139.9-10', 'Si je prends les ailes de l\'aurore,\nEt que j\'aille habiter à l\'extrémité de la mer,\nLà aussi ta main me conduira,\nEt ta droite me saisira.'],
    ['Jean 8.12', 'Je suis la lumière du monde ;\ncelui qui me suit ne marchera pas dans les ténèbres,\nmais il aura la lumière de la vie.'],
    ['Psaume 27.1', 'L\'Éternel est ma lumière et mon salut :\nDe qui aurais-je crainte ?\nL\'Éternel est le soutien de ma vie :\nDe qui aurais-je peur ?'],
    ['Josué 1.9', 'Ne t\'effraie point et ne t\'épouvante point,\ncar l\'Éternel, ton Dieu, est avec toi dans tout ce que tu entreprendras.'],
    ['Psaume 63.7', 'Lorsque je pense à toi sur ma couche,\nJe médite sur toi pendant les veilles de la nuit.'],
    ['Ésaïe 43.1', 'Ne crains rien, car je te rachète,\nJe t\'appelle par ton nom : tu es à moi !'],
    ['Psaume 32.8', 'Je t\'instruirai et te montrerai la voie que tu dois suivre ;\nJe te conseillerai, j\'aurai le regard sur toi.'],
    ['Psaume 121.7-8', 'L\'Éternel te gardera de tout mal,\nIl gardera ton âme ;\nL\'Éternel gardera ton départ et ton arrivée,\nDès maintenant et à jamais.'],
    ['Ésaïe 26.3', 'À celui qui est ferme dans ses sentiments\nTu assures la paix, la paix,\nParce qu\'il se confie en toi.'],
    ['Psaume 18.29', 'Oui, tu fais briller ma lumière ;\nL\'Éternel, mon Dieu, éclaire mes ténèbres.'],
    ['Matthieu 28.20', 'Et voici, je suis avec vous tous les jours,\njusqu\'à la fin du monde.'],
  ],
  joie: [
    ['Psaume 118.24', 'C\'est ici la journée que l\'Éternel a faite :\nQu\'elle soit pour nous un sujet d\'allégresse et de joie !'],
    ['Psaume 103.2', 'Mon âme, bénis l\'Éternel,\nEt n\'oublie aucun de ses bienfaits !'],
    ['1 Thessaloniciens 5.16-18', 'Soyez toujours joyeux.\nPriez sans cesse.\nRendez grâces en toutes choses,\ncar c\'est à votre égard la volonté de Dieu en Jésus-Christ.'],
    ['Psaume 126.3', 'L\'Éternel a fait pour nous de grandes choses ;\nNous sommes dans la joie.'],
    ['Psaume 34.9', 'Sentez et voyez combien l\'Éternel est bon !\nHeureux l\'homme qui cherche en lui son refuge !'],
    ['Psaume 23.6', 'Oui, le bonheur et la grâce m\'accompagneront\nTous les jours de ma vie,\nEt j\'habiterai dans la maison de l\'Éternel\nJusqu\'à la fin de mes jours.'],
    ['Psaume 9.2', 'Je louerai l\'Éternel de tout mon cœur,\nJe raconterai toutes tes merveilles.'],
    ['Néhémie 8.10', 'Ne vous affligez pas,\ncar la joie de l\'Éternel sera votre force.'],
    ['Psaume 139.14', 'Je te loue de ce que je suis une créature si merveilleuse.\nTes œuvres sont admirables,\nEt mon âme le reconnaît bien.'],
    ['Psaume 113.3', 'Du lever du soleil jusqu\'à son couchant,\nQue le nom de l\'Éternel soit célébré !'],
    ['Romains 15.13', 'Que le Dieu de l\'espérance vous remplisse de toute joie et de toute paix dans la foi,\npour que vous abondiez en espérance,\npar la puissance du Saint-Esprit !'],
    ['Psaume 28.7', 'L\'Éternel est ma force et mon bouclier ;\nEn lui mon cœur se confie, et je suis secouru ;\nJ\'ai de l\'allégresse dans le cœur,\nEt je le loue par mes chants.'],
    ['Psaume 92.2-3', 'Il est beau de louer l\'Éternel,\nEt de célébrer ton nom, ô Très-Haut !\nD\'annoncer le matin ta bonté,\nEt ta fidélité pendant les nuits.'],
    ['Jacques 1.17', 'Toute grâce excellente et tout don parfait descendent d\'en haut,\ndu Père des lumières,\nchez lequel il n\'y a ni changement ni ombre de variation.'],
    ['Psaume 16.11', 'Tu me feras connaître le sentier de la vie ;\nIl y a d\'abondantes joies devant ta face,\nDes délices éternelles à ta droite.'],
    ['Philippiens 4.4', 'Réjouissez-vous toujours dans le Seigneur ;\nje le répète, réjouissez-vous.'],
    ['Psaume 100.5', 'Car l\'Éternel est bon ; sa bonté dure toujours,\nEt sa fidélité de génération en génération.'],
    ['Psaume 90.14', 'Rassasie-nous chaque matin de ta bonté,\nEt nous serons toute notre vie dans la joie et l\'allégresse.'],
    ['Philippiens 4.13', 'Je puis tout par celui qui me fortifie.'],
    ['Psaume 136.1', 'Louez l\'Éternel, car il est bon,\nCar sa miséricorde dure à toujours !'],
    ['Psaume 104.33', 'Je chanterai l\'Éternel tant que je vivrai,\nJe célébrerai mon Dieu tant que j\'existerai.'],
    ['1 Jean 4.19', 'Pour nous, nous l\'aimons,\nparce qu\'il nous a aimés le premier.'],
    ['Psaume 33.22', 'Éternel ! que ta grâce soit sur nous,\nComme nous espérons en toi !'],
    ['Psaume 145.9', 'L\'Éternel est bon envers tous,\nEt ses compassions s\'étendent sur toutes ses œuvres.'],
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
