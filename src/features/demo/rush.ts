import type { DemoQuestion } from './questions';

type Card = [string, string, string, string, string, string, string];
// Theme, prompt, correct answer, three distractors and debrief.
const cards: Card[] = [
  ['Jeux vidéo', 'Un plombier ramasse une fleur de feu. Quel pouvoir obtient-il dans Super Mario Bros. ?', 'Lancer des boules de feu', 'Voler', 'Devenir invincible', 'Remonter le temps', 'L’étoile donne une invincibilité temporaire. La fleur permet de tirer à distance.'],
  ['Cinéma', 'Dans Le Voyage de Chihiro, pourquoi la jeune fille accepte-t-elle de travailler aux bains ?', 'Pour sauver ses parents', 'Pour devenir sorcière', 'Pour acheter un train', 'Pour retrouver sa sœur', 'Ses parents ont été changés en cochons. Le contrat avec Yubaba lui permet de rester dans le monde des esprits.'],
  ['Anime', 'Dans Spy × Family, qui peut découvrir les secrets des deux autres membres de la famille en lisant leurs pensées ?', 'Anya', 'Loid', 'Yor', 'Bond', 'Anya est télépathe. Bond, le chien, peut entrevoir le futur.'],
  ['Jeux vidéo', 'Dans Minecraft, quel matériau compose le cadre du portail qui mène au Nether ?', 'Obsidienne', 'Diamant', 'Pierre de l’End', 'Quartz', 'Le cadre est en obsidienne. Une flamme active le portail.'],
  ['Manga', 'Quel sport relie les rêves de Hinata et Kageyama dans Haikyu!! ?', 'Le volley-ball', 'Le basket', 'Le tennis', 'Le football', 'Le passeur Kageyama exploite la détente de Hinata pour créer leur attaque rapide.'],
  ['Anime', 'Un dresseur affronte un Pokémon de type Eau pur. Quelle attaque profite d’une faiblesse de ce type ?', 'Tonnerre', 'Flammèche', 'Pistolet à O', 'Laser Glace', 'Les attaques Électrik et Plante sont super efficaces contre le type Eau pur.'],
  ['Cinéma', 'Quel objet Totoro reçoit-il de Satsuki pendant qu’ils attendent le bus sous la pluie ?', 'Un parapluie', 'Un masque', 'Une lanterne', 'Un sifflet', 'Le bruit des gouttes sur le parapluie amuse Totoro. Il fait alors tomber une averse depuis les branches.'],
  ['Pop culture', 'À quel univers appartient la ville de Gotham, où officie le commissaire Gordon ?', 'DC', 'Marvel', 'Star Wars', 'Dune', 'Gotham est la ville de Batman. Metropolis, dans le même univers, est celle de Superman.'],

  ['Manga', 'Dans Fullmetal Alchemist, après la transmutation interdite, comment Edward retient-il l’âme de son frère ?', 'Avec un sceau de sang', 'Avec une pierre philosophale', 'Avec un automail', 'Avec un cercle de sel', 'Edward sacrifie son bras droit pour lier l’âme d’Alphonse à une armure par un sceau de sang.'],
  ['Jeux vidéo', 'Dans Portal, deux portails sont déjà ouverts. Si tu tires à nouveau avec la couleur bleue, que se passe-t-il ?', 'Le portail bleu se déplace', 'Un troisième portail apparaît', 'Les deux disparaissent', 'Les couleurs s’inversent', 'Le générateur maintient une seule entrée de chaque couleur sur les surfaces compatibles.'],
  ['Anime', 'Dans Death Note, pourquoi écrire un nom exact peut-il rester sans effet quand plusieurs personnes le portent ?', 'Il faut visualiser le visage', 'Il faut connaître l’âge', 'Il faut la signature', 'Il faut la date de naissance', 'La première règle exige de penser au visage de la cible afin d’épargner les homonymes.'],
  ['Cinéma', 'Dans Your Name, quelle activité familiale de Mitsuha symbolise les liens qui se nouent et se dénouent dans le temps ?', 'Le tressage de cordons', 'La poterie', 'Le théâtre de masques', 'La calligraphie', 'Sa grand-mère relie le tressage au musubi, le lien qui unit les êtres et le temps.'],
  ['Anime', 'Dans Hunter × Hunter, quelle technique de base du Nen rend son utilisateur plus discret mais aussi plus vulnérable ?', 'Le Zetsu', 'Le Ren', 'Le Ten', 'Le Hatsu', 'Le Zetsu coupe le flux extérieur d’aura. La présence s’efface mais la défense par l’aura aussi.'],
  ['Jeux vidéo', 'Dans Majora’s Mask, que fait le Chant du Temps dans sa version normale à Termina ?', 'Il revient au premier jour', 'Il ralentit le temps', 'Il appelle Epona', 'Il change la saison', 'La mélodie normale relance le cycle de trois jours. Jouée à l’envers, elle ralentit le temps.'],
  ['Manga', 'Dans Kuroko’s Basket, quel surnom résume le rôle discret de Kuroko à Teikō ?', 'Sixième homme fantôme', 'Pivot invincible', 'Roi sans couronne', 'Génie des trois points', 'Sa faible présence lui sert à dévier les passes sans attirer les regards.'],
  ['Cinéma', 'Dans Princesse Mononoké, que cherche Ashitaka en quittant son village après avoir abattu le sanglier démoniaque ?', 'Une issue à sa malédiction', 'Un nouveau sabre', 'La capitale impériale', 'Une mine de fer', 'La marque sur son bras vient du sanglier Nago. Sa quête le mène à la forêt du dieu-cerf.'],
  ['Anime', 'Dans Dr. Stone, quel ingrédient associé à l’acide nitrique permet à Senku de préparer le fluide de résurrection ?', 'L’éthanol', 'Le mercure', 'Le sel', 'Le sucre', 'Le récit donne au mélange nommé nital la capacité fictive de briser la pétrification.'],
  ['Jeux vidéo', 'Dans Hollow Knight, quelle ressource sert à la fois à lancer des sorts et à récupérer des masques de vie ?', 'L’Âme', 'Les géos', 'L’essence', 'Le minerai pâle', 'Les coups d’aiguillon remplissent la réserve d’Âme. La concentration en consomme pour se soigner.'],

  ['Studio', 'Quel réalisateur relie Perfect Blue, Millennium Actress et Paprika par ses jeux entre imaginaire et réalité ?', 'Satoshi Kon', 'Mamoru Oshii', 'Masaaki Yuasa', 'Isao Takahata', 'Kon joue sur les raccords de montage pour passer sans prévenir d’une réalité à une autre.'],
  ['Manga', 'Dans Bakuman, quel pseudonyme commun signe les œuvres du dessinateur Mashiro et du scénariste Takagi ?', 'Ashirogi Muto', 'Eiji Niizuma', 'Hikaru no Go', 'Kazuya Hiramaru', 'Le duo fictif fait écho aux créateurs de Bakuman, Tsugumi Ohba et Takeshi Obata.'],
  ['Musique', 'Quel groupe formé autour de Yoko Kanno interprète Tank!, le générique instrumental de Cowboy Bebop ?', 'The Seatbelts', 'The Pillows', 'Asian Kung-Fu Generation', 'The Blue Hearts', 'Kanno a réuni The Seatbelts pour la bande originale très jazz de la série.'],
  ['Anime', 'Dans Steins;Gate, quelle différence distingue la Time Leap Machine du système de D-mails ?', 'Elle transmet des souvenirs', 'Elle déplace un corps', 'Elle arrête le temps', 'Elle détruit les messages', 'Les D-mails envoient du texte dans le passé. La machine transfère la mémoire vers le cerveau du sujet.'],
  ['Cinéma', 'Dans Akira, quel numéro attribué à Tetsuo prolonge la série des enfants aux pouvoirs psychiques ?', '41', '28', '26', '25', 'Akira est le numéro 28. Les expériences du laboratoire font de Tetsuo le sujet 41.'],
  ['Jeux vidéo', 'Dans Outer Wilds, quel élément persiste de boucle en boucle grâce au lien avec la statue nomaï ?', 'Les souvenirs', 'Le carburant consommé', 'Les dégâts du vaisseau', 'Les objets transportés', 'La progression repose sur les connaissances transmises à chaque cycle par le projet Sablière Noire.'],
  ['Manga', 'Dans JoJo’s Bizarre Adventure, quelle partie fait des Stands le système de combat central après l’Onde ?', 'Stardust Crusaders', 'Battle Tendency', 'Diamond is Unbreakable', 'Phantom Blood', 'La troisième partie introduit Jotaro et Star Platinum après les arcs de Jonathan et Joseph.'],
  ['Studio', 'Quel studio fondé par d’anciens membres de Gainax a produit Kill la Kill puis Promare ?', 'Trigger', 'Science SARU', 'Wit Studio', 'MAPPA', 'Hiroyuki Imaishi, cofondateur de Trigger, réalise les deux œuvres.'],
  ['Jeux vidéo', 'Dans NieR: Automata, quelle fin propose de sacrifier sa sauvegarde pour aider d’autres joueurs ?', 'La fin E', 'La fin A', 'La fin C', 'La fin Y', 'Après le combat contre le générique, la fin E offre ce choix facultatif.'],
  ['Anime', 'Dans Puella Magi Madoka Magica, quel objet purifie une Soul Gem en absorbant sa corruption ?', 'Une Grief Seed', 'Une carte de Clow', 'Une pierre de lune', 'Un fragment de miroir', 'La Grief Seed récupérée après un combat peut absorber les impuretés de la Soul Gem.'],

  ['Marvel', 'Dans l’univers Marvel, quel est le nom du marteau de Thor ?', 'Mjolnir', 'Gungnir', 'Stormbreaker', 'Excalibur', 'Mjolnir est le marteau de Thor ; Stormbreaker est la hache forgée plus tard pour affronter Thanos.'],
  ['Marvel', 'Quel est le nom du royaume natal de Thor et Loki ?', 'Asgard', 'Sakaar', 'Xandar', 'Vormir', 'Asgard est le royaume des dieux nordiques ; Sakaar est la planète poubelle de Thor: Ragnarok.'],
  ['Marvel', 'Dans Avengers, qu’est-ce qui empêche Loki de contrôler Tony Stark avec son sceptre ?', 'L’arc reactor', 'Son armure', 'Le Tesseract', 'Le gant de Thanos', 'Le sceptre effleure le boîtier de l’arc reactor dans la poitrine de Tony, qui reste maître de lui-même.'],
  ['Marvel', 'Quel est le vrai nom du Vautour dans Spider-Man: Homecoming ?', 'Adrian Toomes', 'Norman Osborn', 'Otto Octavius', 'Curt Connors', 'Adrian Toomes récupère la technologie alien après la bataille de New York et devient le Vautour.'],
  ['Marvel', 'Quel démon de feu est destiné à détruire Asgard dans Thor: Ragnarok ?', 'Surtur', 'Fenrir', 'Hela', 'Malekith', 'Surtur, le démon de feu de Muspelheim, détruit Asgard à la fin de Ragnarok ; Fenrir est le loup géant de Hela.'],
  ['Marvel', 'Que signifie l’acronyme E.D.I.T.H. dans Spider-Man: Far From Home ?', 'Even Dead, I’m The Hero', 'Every Device Is Totally Hackable', 'Electronic Defense Intelligence Tech Hub', 'Emergency Drone Intervention Tactical Helper', 'E.D.I.T.H. signifie « Even Dead, I’m The Hero » : Tony lègue à Peter un réseau de lunettes connectées et de drones.'],
  ['Cinéma', 'Quel réalisateur a signé Inception, Interstellar et Oppenheimer ?', 'Christopher Nolan', 'Denis Villeneuve', 'Ridley Scott', 'James Cameron', 'Christopher Nolan est connu pour ses récits à tiroirs et son usage de l’IMAX ; Denis Villeneuve a réalisé Dune et Blade Runner 2049.'],
  ['Jeux vidéo', 'Dans Elden Ring, quel objet permet de réinitialiser ses statistiques ?', 'Larme larvaire', 'Cendre de seigneur', 'Rune dorée', 'Fiole cramoisie', 'La Larme larvaire se donne à Rennala pour renaître et redistribuer ses points ; les Cendres de seigneur servent à invoquer des esprits.'],
];

export const rushCards = cards.map(([theme, question_text, answer, ...rest], i): DemoQuestion & {explanation:string} => {
  const explanation = rest.pop()!;
  const index = (i * 7 + Math.floor(i / 4)) % 4;
  rest.splice(index, 0, answer);
  return { id: 'rush-' + i, difficulty: i < 8 ? 'easy' : i < 18 ? 'medium' : 'hard', theme,
    question_text, correct_option: (['A','B','C','D'] as const)[index], explanation,
    option_a: rest[0], option_b: rest[1], option_c: rest[2], option_d: rest[3] };
});

export function rushForDay(key: string, library: DemoQuestion[] = rushCards) {
  // Shuffle once, then rotate by a whole block per calendar day. Each level cycles
  // through the entire catalog before a card returns. No player history can affect it.
  const ordinal = Math.floor(Date.parse(key + 'T00:00:00Z') / 86400000);
  let seed = 0x1357ace;
  function pick(level: string, count: number) {
    const pool = library.filter(q => q.difficulty === level);
    for (let i = pool.length - 1; i > 0; --i) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((seed / 4294967296) * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const start = ((ordinal * count) % pool.length + pool.length) % pool.length;
    return Array.from({length:count},(_,i)=>pool[(start+i)%pool.length]);
  }
  return [...pick('easy', 2), ...pick('medium', 5), ...pick('hard', 3)];
}
