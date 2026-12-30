export type CommunityChannelId = 'general' | 'theories' | 'memes' | 'entraide' | 'events';
export type CommunityRole = 'host' | 'modo' | 'senpai' | 'membre';

export interface CommunityChannel {
  id: CommunityChannelId;
  label: string;
  icon: string;
  accent: string;
  description: string;
  spoiler?: boolean;
}

export interface CommunityMessage {
  id: string;
  channel: CommunityChannelId;
  authorId: string;
  authorName: string;
  authorLevel: number;
  role?: CommunityRole;
  body: string;
  createdAt: number;
  reactions: Record<string, string[]>;
  mine?: boolean;
}

export interface SeedMessage {
  id: string;
  channel: CommunityChannelId;
  authorId: string;
  authorName: string;
  authorLevel: number;
  role?: CommunityRole;
  body: string;
  minutesAgo: number;
  reactions: Record<string, string[]>;
}

export const COMMUNITY_CHANNELS: CommunityChannel[] = [
  { id: 'general', label: 'général', icon: 'chatbubbles', accent: '#38BDF8', description: 'Le QG pour parler de tout et de rien.' },
  { id: 'theories', label: 'théories', icon: 'telescope', accent: '#8B6CFF', description: 'Théories et spoilers balisés uniquement.', spoiler: true },
  { id: 'memes', label: 'memes', icon: 'happy', accent: '#FF4D9A', description: 'Les pires (et meilleurs) edits du village.' },
  { id: 'entraide', label: 'entraide', icon: 'school', accent: '#22D3EE', description: 'Bloqué sur une question ? Demande de l’aide.' },
  { id: 'events', label: 'events', icon: 'calendar', accent: '#FFD166', description: 'Soirées, tournois et rendez-vous du village.' },
];

export const DEMO_ONLINE_COUNT = 1284;

export const VOICE_EVENT = {
  title: 'Soirée openings',
  when: 'Vendredi · 21:00',
  description: 'Top 3 en direct, votes et playlist commune. Ramène ton opening guilty pleasure.',
};

export const SEED_MESSAGES: SeedMessage[] = [
  // général
  { id: 'seed-general-1', channel: 'general', authorId: 'hoshi', authorName: 'HoshiBot', authorLevel: 99, role: 'host', body: 'Bienvenue au Village ! Présente-toi et choisis tes objectifs du jour.', minutesAgo: 240, reactions: { '👋': ['mira', 'kaito', 'yuki'] } },
  { id: 'seed-general-2', channel: 'general', authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Ce soir, quelqu’un regarde le nouvel épisode de Frieren ? Je prépare le thé et les mouchoirs.', minutesAgo: 180, reactions: { '☕': ['kaito', 'neko'], '😭': ['yuki'] } },
  { id: 'seed-general-3', channel: 'general', authorId: 'kaito', authorName: 'Kaito', authorLevel: 4, role: 'membre', body: 'Toujours partant ! Par contre interdiction de me spoiler le combat de la semaine.', minutesAgo: 164, reactions: { '🔥': ['mira'] } },
  { id: 'seed-general-4', channel: 'general', authorId: 'yuki', authorName: 'Yuki_0w0', authorLevel: 3, role: 'membre', body: 'Question sérieuse : plutôt opening ou ending ? Moi je suis team opening à 100 %.', minutesAgo: 122, reactions: { '🎵': ['neko', 'kaito', 'mira'] } },
  { id: 'seed-general-5', channel: 'general', authorId: 'neko', authorName: 'NekoJack', authorLevel: 6, role: 'senpai', body: 'Team opening aussi. Mais certains endings sont des crimes déguisés en chefs-d’œuvre.', minutesAgo: 95, reactions: { '😂': ['mira', 'kaito', 'yuki'] } },
  { id: 'seed-general-6', channel: 'general', authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Qui tente le défi du village cette semaine ? Objectif : 3 parties et zéro spoiler non balisé.', minutesAgo: 48, reactions: { '👀': ['neko'], '💪': ['yuki'] } },
  { id: 'seed-general-7', channel: 'general', authorId: 'kaito', authorName: 'Kaito', authorLevel: 4, role: 'membre', body: 'J’ai fait 8/10 sur le quiz difficile, je viens de gagner le droit de me la raconter jusqu’à demain.', minutesAgo: 20, reactions: { '🏆': ['mira'], '😂': ['neko', 'yuki'] } },

  // théories
  { id: 'seed-theories-1', channel: 'theories', authorId: 'hoshi', authorName: 'HoshiBot', authorLevel: 99, role: 'host', body: 'Rappel : les spoilers s’écrivent entre doubles barres ||comme ceci||. Les modos veillent.', minutesAgo: 300, reactions: { '👁️': ['mira', 'ren'] } },
  { id: 'seed-theories-2', channel: 'theories', authorId: 'ren', authorName: 'Ren.exe', authorLevel: 5, role: 'membre', body: 'Théorie du jour sur Frieren : ||Frieren collectionne les sorts inutiles parce que chaque sort est un souvenir de son groupe.|| Ça m’a retourné.', minutesAgo: 210, reactions: { '🧠': ['mira', 'neko'], '😭': ['yuki'] } },
  { id: 'seed-theories-3', channel: 'theories', authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Ohh je valide presque tout, sauf la fin. ||Le vrai indice, c’est le regard de Fern quand elle copie un sort.||', minutesAgo: 150, reactions: { '👀': ['ren'] } },
  { id: 'seed-theories-4', channel: 'theories', authorId: 'yuki', authorName: 'Yuki_0w0', authorLevel: 3, role: 'membre', body: 'Théorie toute molle mais que j’aime : ||plus un anime est court, plus l’opening est un banger.|| Vous avez 3 exemples ?', minutesAgo: 88, reactions: { '🎯': ['kaito'], '😂': ['neko'] } },
  { id: 'seed-theories-5', channel: 'theories', authorId: 'ren', authorName: 'Ren.exe', authorLevel: 5, role: 'membre', body: 'Contre-exemple : les openings de 24 épisodes qui restent dans la tête 10 ans. ||Blue Bird, je te regarde.||', minutesAgo: 34, reactions: { '🐦': ['mira', 'yuki'] } },

  // memes
  { id: 'seed-memes-1', channel: 'memes', authorId: 'neko', authorName: 'NekoJack', authorLevel: 6, role: 'senpai', body: 'Nouveau débat : est-ce que « It’s over 9000 » reste le meme le plus puissant de l’histoire ?', minutesAgo: 280, reactions: { '💥': ['kaito', 'ren'], '😂': ['yuki'] } },
  { id: 'seed-memes-2', channel: 'memes', authorId: 'kaito', authorName: 'Kaito', authorLevel: 4, role: 'membre', body: 'Le meme qui m’a tué cette semaine : un PowerPoint de 47 slides pour expliquer pourquoi le personnage secondaire est le vrai héros.', minutesAgo: 198, reactions: { '🤣': ['mira', 'neko'] } },
  { id: 'seed-memes-3', channel: 'memes', authorId: 'yuki', authorName: 'Yuki_0w0', authorLevel: 3, role: 'membre', body: 'Mon contributeur préféré c’est le pote qui dit « regarde sans spoiler » et qui fait des bruits de bouche pendant 20 minutes.', minutesAgo: 130, reactions: { '😤': ['mira'], '😂': ['kaito', 'ren'] } },
  { id: 'seed-memes-4', channel: 'memes', authorId: 'neko', authorName: 'NekoJack', authorLevel: 6, role: 'senpai', body: '@Kaito partage ton edit sur les transitions, la scène du train était trop propre.', minutesAgo: 62, reactions: { '🔥': ['kaito', 'ren'], '👏': ['mira'] } },

  // entraide
  { id: 'seed-entraide-1', channel: 'entraide', authorId: 'hoshi', authorName: 'HoshiBot', authorLevel: 99, role: 'host', body: 'Un doute sur une question ? Pose-la ici, la communauté t’aide sans donner la réponse directement quand c’est un défi.', minutesAgo: 260, reactions: { '🤝': ['mira', 'yuki'] } },
  { id: 'seed-entraide-2', channel: 'entraide', authorId: 'aiko', authorName: 'Aiko', authorLevel: 2, role: 'membre', body: 'Comment vous retenez les studios d’animation ? J’ai trouvé une technique : associer chaque studio à un style de couleur.', minutesAgo: 170, reactions: { '💡': ['mira', 'kaito'] } },
  { id: 'seed-entraide-3', channel: 'entraide', authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Bonne idée ! ufotable = effets de lumière et flamme, Ghibli = nature et douceur, MAPPA = chorégraphies nerveuses.', minutesAgo: 140, reactions: { '🎨': ['aiko', 'ren', 'neko'] } },
  { id: 'seed-entraide-4', channel: 'entraide', authorId: 'ren', authorName: 'Ren.exe', authorLevel: 5, role: 'membre', body: 'Astuce quiz : le bonus de rapidité dépend du temps serveur restant, pas du temps affiché. Donc réponds vite mais surtout juste.', minutesAgo: 70, reactions: { '⚡': ['kaito', 'aiko'] } },
  { id: 'seed-entraide-5', channel: 'entraide', authorId: 'aiko', authorName: 'Aiko', authorLevel: 2, role: 'membre', body: 'Merci ! Je viens de passer de 5 à 7 bonnes réponses grâce à vos astuces.', minutesAgo: 25, reactions: { '🎉': ['mira', 'ren', 'neko'] } },

  // events
  { id: 'seed-events-1', channel: 'events', authorId: 'hoshi', authorName: 'HoshiBot', authorLevel: 99, role: 'host', body: 'Vendredi 21:00 — Soirée openings : chacun propose son top 3, vote en direct et playlist commune.', minutesAgo: 320, reactions: { '🎧': ['mira', 'kaito', 'neko', 'yuki'] } },
  { id: 'seed-events-2', channel: 'events', authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Je réserve le créneau « openings des années 2000 », préparez vos arguments.', minutesAgo: 200, reactions: { '🔥': ['neko', 'ren'] } },
  { id: 'seed-events-3', channel: 'events', authorId: 'ren', authorName: 'Ren.exe', authorLevel: 5, role: 'membre', body: 'Suggestion : un mini-tournoi Guess Up en équipes avant la soirée ? 2 manches de 60 secondes.', minutesAgo: 110, reactions: { '🎮': ['kaito', 'yuki', 'aiko'] } },
  { id: 'seed-events-4', channel: 'events', authorId: 'neko', authorName: 'NekoJack', authorLevel: 6, role: 'senpai', body: 'Team Duel Guess Up, je sens que je vais faire deviner « Talk no Jutsu » en 3 secondes.', minutesAgo: 45, reactions: { '😂': ['mira', 'kaito'] } },
];

export function buildSeedMessages(channelId: CommunityChannelId, now: number = Date.now()): CommunityMessage[] {
  return SEED_MESSAGES
    .filter(message => message.channel === channelId)
    .map(message => ({
      id: message.id, channel: message.channel, authorId: message.authorId, authorName: message.authorName,
      authorLevel: message.authorLevel, role: message.role, body: message.body,
      createdAt: now - message.minutesAgo * 60000, reactions: message.reactions,
    }))
    .sort((a, b) => a.createdAt - b.createdAt);
}

export const SIMULATED_REPLIES: Record<CommunityChannelId, Array<{ authorId: string; authorName: string; authorLevel: number; role?: CommunityRole; body: string; reaction?: string }>> = {
  general: [
    { authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Bien vu ! Ça mérite un petit passage au salon vocal vendredi.', reaction: '🔥' },
    { authorId: 'yuki', authorName: 'Yuki_0w0', authorLevel: 3, role: 'membre', body: 'Exactement ce que je pensais, tu m’as devancée.', reaction: '💯' },
    { authorId: 'kaito', authorName: 'Kaito', authorLevel: 4, role: 'membre', body: 'Gros oui. On lance une partie pour fêter ça ?', reaction: '🎮' },
  ],
  theories: [
    { authorId: 'ren', authorName: 'Ren.exe', authorLevel: 5, role: 'membre', body: 'Théorie validée à 73 %. Il me manque encore une scène pour compléter le dossier.', reaction: '🧠' },
    { authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Intéressant… n’oublie pas de baliser les spoilers, même les petits.', reaction: '👁️' },
    { authorId: 'yuki', authorName: 'Yuki_0w0', authorLevel: 3, role: 'membre', body: 'Je ne dormirai plus jamais pareil après avoir lu ça.', reaction: '😭' },
  ],
  memes: [
    { authorId: 'neko', authorName: 'NekoJack', authorLevel: 6, role: 'senpai', body: 'Je le mets directement dans ma collection de memes de 2012.', reaction: '😂' },
    { authorId: 'yuki', authorName: 'Yuki_0w0', authorLevel: 3, role: 'membre', body: 'Le niveau de précision est effrayant, j’adore.', reaction: '🤣' },
    { authorId: 'kaito', authorName: 'Kaito', authorLevel: 4, role: 'membre', body: 'Validé par le conseil des edits.', reaction: '👏' },
  ],
  entraide: [
    { authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'Bonne piste ! Tu peux la transformer en fiche mémo pour les nouveaux.', reaction: '💡' },
    { authorId: 'aiko', authorName: 'Aiko', authorLevel: 2, role: 'membre', body: 'Merci pour l’astuce, je teste ça sur ma prochaine partie.', reaction: '🙏' },
    { authorId: 'ren', authorName: 'Ren.exe', authorLevel: 5, role: 'membre', body: 'Simple et efficace. Ajoute un exemple et c’est parfait.', reaction: '✅' },
  ],
  events: [
    { authorId: 'mira', authorName: 'Mira-chan', authorLevel: 7, role: 'modo', body: 'C’est noté, je l’ajoute au programme de vendredi.', reaction: '🎧' },
    { authorId: 'ren', authorName: 'Ren.exe', authorLevel: 5, role: 'membre', body: 'Présent ! Je réserve la première manche de Guess Up.', reaction: '🎮' },
    { authorId: 'neko', authorName: 'NekoJack', authorLevel: 6, role: 'senpai', body: 'Ça va être une soirée légendaire.', reaction: '🔥' },
  ],
};

export const EVENT_INTERESTS = ['Top 3 openings', 'Playlist commune', 'Quiz surprise', 'Juste écouter'];
