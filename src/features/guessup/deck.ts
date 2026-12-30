export type GuessCategory = 'all' | 'anime' | 'perso' | 'zic' | 'culture';
export type GuessDeckCategory = Exclude<GuessCategory, 'all'>;
export type GuessMode = 'solo' | 'duel';

export interface GuessCard {
  id: string;
  answer: string;
  category: GuessDeckCategory;
  forbidden: [string, string, string];
}

export interface GuessCategoryOption {
  id: GuessCategory;
  label: string;
  shortLabel: string;
  icon: string;
  accent: string;
}

export const GUESS_CATEGORIES: GuessCategoryOption[] = [
  { id: 'all', label: 'Tout mélanger', shortLabel: 'Tout', icon: 'shuffle', accent: '#FF6B1A' },
  { id: 'anime', label: 'Animes & mangas', shortLabel: 'Animes', icon: 'tv', accent: '#FF4D9A' },
  { id: 'perso', label: 'Personnages cultes', shortLabel: 'Personnages', icon: 'people', accent: '#38BDF8' },
  { id: 'zic', label: 'Openings & OST', shortLabel: 'Openings', icon: 'musical-notes', accent: '#8B6CFF' },
  { id: 'culture', label: 'Mèmes & culture otaku', shortLabel: 'Mèmes', icon: 'happy', accent: '#FFD166' },
];

export const GUESS_DURATIONS = [45, 60, 90] as const;

const CARDS: GuessCard[] = [
  // ── Animes & mangas ───────────────────────────────────────────────────────
  { id: 'anime-one-piece', answer: 'One Piece', category: 'anime', forbidden: ['Luffy', 'pirate', 'trésor'] },
  { id: 'anime-naruto', answer: 'Naruto', category: 'anime', forbidden: ['ninja', 'Hokage', 'Sasuke'] },
  { id: 'anime-demon-slayer', answer: 'Demon Slayer', category: 'anime', forbidden: ['Tanjiro', 'démon', 'katana'] },
  { id: 'anime-aot', answer: 'L’Attaque des Titans', category: 'anime', forbidden: ['Eren', 'titans', 'murs'] },
  { id: 'anime-jjk', answer: 'Jujutsu Kaisen', category: 'anime', forbidden: ['Gojo', 'sorcellerie', 'malédiction'] },
  { id: 'anime-mha', answer: 'My Hero Academia', category: 'anime', forbidden: ['Deku', 'super-héros', 'All Might'] },
  { id: 'anime-hxh', answer: 'Hunter x Hunter', category: 'anime', forbidden: ['Gon', 'Killua', 'chasseur'] },
  { id: 'anime-dbz', answer: 'Dragon Ball Z', category: 'anime', forbidden: ['Goku', 'Saiyan', 'Kamehameha'] },
  { id: 'anime-sailor-moon', answer: 'Sailor Moon', category: 'anime', forbidden: ['Usagi', 'magicienne', 'lune'] },
  { id: 'anime-spy-family', answer: 'Spy x Family', category: 'anime', forbidden: ['Anya', 'espion', 'famille'] },
  { id: 'anime-chainsaw', answer: 'Chainsaw Man', category: 'anime', forbidden: ['Denji', 'tronçonneuse', 'Pochita'] },
  { id: 'anime-death-note', answer: 'Death Note', category: 'anime', forbidden: ['Light', 'carnet', 'Ryuk'] },
  { id: 'anime-fma', answer: 'Fullmetal Alchemist', category: 'anime', forbidden: ['Elric', 'alchimie', 'frères'] },
  { id: 'anime-jojo', answer: 'JoJo’s Bizarre Adventure', category: 'anime', forbidden: ['Stands', 'Dio', 'pose'] },
  { id: 'anime-bleach', answer: 'Bleach', category: 'anime', forbidden: ['Ichigo', 'shinigami', 'zanpakutō'] },
  { id: 'anime-eva', answer: 'Neon Genesis Evangelion', category: 'anime', forbidden: ['EVA', 'Anges', 'Shinji'] },

  // ── Personnages ───────────────────────────────────────────────────────────
  { id: 'perso-goku', answer: 'Son Goku', category: 'perso', forbidden: ['cheveux', 'Saiyan', 'Kamehameha'] },
  { id: 'perso-naruto', answer: 'Naruto Uzumaki', category: 'perso', forbidden: ['ninja', 'renard', 'Hokage'] },
  { id: 'perso-luffy', answer: 'Monkey D. Luffy', category: 'perso', forbidden: ['chapeau', 'élastique', 'pirate'] },
  { id: 'perso-tanjiro', answer: 'Tanjiro Kamado', category: 'perso', forbidden: ['démon', 'boîte', 'cicatrice'] },
  { id: 'perso-eren', answer: 'Eren Jäger', category: 'perso', forbidden: ['titans', 'murs', 'liberté'] },
  { id: 'perso-gojo', answer: 'Satoru Gojo', category: 'perso', forbidden: ['bandeau', 'yeux', 'professeur'] },
  { id: 'perso-pikachu', answer: 'Pikachu', category: 'perso', forbidden: ['électricité', 'jaune', 'Pokémon'] },
  { id: 'perso-usagi', answer: 'Usagi Tsukino', category: 'perso', forbidden: ['lune', 'chignon', 'Luna'] },
  { id: 'perso-levi', answer: 'Levi Ackerman', category: 'perso', forbidden: ['cape', 'titans', 'nettoyage'] },
  { id: 'perso-anya', answer: 'Anya Forger', category: 'perso', forbidden: ['espionne', 'télépathie', 'cacahuètes'] },
  { id: 'perso-light', answer: 'Light Yagami', category: 'perso', forbidden: ['carnet', 'pomme', 'shinigami'] },
  { id: 'perso-saitama', answer: 'Saitama', category: 'perso', forbidden: ['chauve', 'unique', 'super-héros'] },
  { id: 'perso-nezuko', answer: 'Nezuko Kamado', category: 'perso', forbidden: ['bambou', 'démon', 'boîte'] },
  { id: 'perso-kakashi', answer: 'Kakashi Hatake', category: 'perso', forbidden: ['masque', 'Sharingan', 'ninja'] },

  // ── Openings & OST ────────────────────────────────────────────────────────
  { id: 'zic-blue-bird', answer: 'Blue Bird', category: 'zic', forbidden: ['bleu', 'oiseau', 'Naruto'] },
  { id: 'zic-gurenge', answer: 'Gurenge', category: 'zic', forbidden: ['LiSA', 'Demon Slayer', 'rouge'] },
  { id: 'zic-unravel', answer: 'Unravel', category: 'zic', forbidden: ['TK', 'Tokyo Ghoul', 'Kaneki'] },
  { id: 'zic-cruel-angels', answer: 'Cruel Angel’s Thesis', category: 'zic', forbidden: ['Evangelion', 'ange', 'générique'] },
  { id: 'zic-tank', answer: 'Tank!', category: 'zic', forbidden: ['Cowboy Bebop', 'Seatbelts', 'jazz'] },
  { id: 'zic-renai', answer: 'Renai Circulation', category: 'zic', forbidden: ['Monogatari', 'Hanekawa', 'Nadeko'] },
  { id: 'zic-kaikai', answer: 'Kaikai Kitan', category: 'zic', forbidden: ['Eve', 'Jujutsu Kaisen', 'opening'] },
  { id: 'zic-idol', answer: 'Idol', category: 'zic', forbidden: ['YOASOBI', 'Oshi no Ko', 'idole'] },
  { id: 'zic-kick-back', answer: 'Kick Back', category: 'zic', forbidden: ['Kenshi Yonezu', 'Chainsaw Man', 'opening'] },
  { id: 'zic-bling', answer: 'Bling-Bang-Bang-Born', category: 'zic', forbidden: ['Mashle', 'Creepy Nuts', 'danse'] },
  { id: 'zic-specialz', answer: 'Specialz', category: 'zic', forbidden: ['King Gnu', 'Jujutsu Kaisen', 'Shibuya'] },
  { id: 'zic-crossing-field', answer: 'Crossing Field', category: 'zic', forbidden: ['LiSA', 'Sword Art Online', 'Kirito'] },
  { id: 'zic-again', answer: 'Again', category: 'zic', forbidden: ['Yui', 'Fullmetal Alchemist', 'frères'] },
  { id: 'zic-colors', answer: 'Colors', category: 'zic', forbidden: ['FLOW', 'Code Geass', 'Lelouch'] },
  { id: 'zic-guren', answer: 'Guren no Yumiya', category: 'zic', forbidden: ['Linked Horizon', 'titans', 'murs'] },
  { id: 'zic-silhouette', answer: 'Silhouette', category: 'zic', forbidden: ['KANA-BOON', 'Naruto', 'ninja'] },

  // ── Mèmes & culture otaku ─────────────────────────────────────────────────
  { id: 'culture-otaku', answer: 'Otaku', category: 'culture', forbidden: ['anime', 'manga', 'passion'] },
  { id: 'culture-waifu', answer: 'Waifu', category: 'culture', forbidden: ['personnage', 'préférée', 'anime'] },
  { id: 'culture-isekai', answer: 'Isekai', category: 'culture', forbidden: ['autre monde', 'transporté', 'genre'] },
  { id: 'culture-cosplay', answer: 'Cosplay', category: 'culture', forbidden: ['déguiser', 'convention', 'personnage'] },
  { id: 'culture-amv', answer: 'AMV', category: 'culture', forbidden: ['musique', 'montage', 'anime'] },
  { id: 'culture-spoiler', answer: 'Spoiler', category: 'culture', forbidden: ['révéler', 'fin', 'surprendre'] },
  { id: 'culture-talk', answer: 'Talk no Jutsu', category: 'culture', forbidden: ['Naruto', 'discours', 'convaincre'] },
  { id: 'culture-amitie', answer: 'Le pouvoir de l’amitié', category: 'culture', forbidden: ['amis', 'victoire', 'shonen'] },
  { id: 'culture-9000', answer: 'It’s over 9000 !', category: 'culture', forbidden: ['Dragon Ball', 'scouter', 'Vegeta'] },
  { id: 'culture-gomu', answer: 'Gomu Gomu no Pistol', category: 'culture', forbidden: ['Luffy', 'poing', 'élastique'] },
  { id: 'culture-tsundere', answer: 'Tsundere', category: 'culture', forbidden: ['froide', 'timide', 'caractère'] },
  { id: 'culture-fanservice', answer: 'Fan service', category: 'culture', forbidden: ['plans', 'personnages', 'anime'] },
  { id: 'culture-plotarmor', answer: 'Plot armor', category: 'culture', forbidden: ['scénario', 'survit', 'héros'] },
  { id: 'culture-nakama', answer: 'Nakama', category: 'culture', forbidden: ['amis', 'équipage', 'One Piece'] },
  { id: 'culture-sensei', answer: 'Sensei', category: 'culture', forbidden: ['professeur', 'maître', 'école'] },
  { id: 'culture-japanexpo', answer: 'Japan Expo', category: 'culture', forbidden: ['salon', 'Paris', 'stands'] },
];

export const GUESS_CARDS: GuessCard[] = CARDS;

export function countCards(category: GuessCategory): number {
  return category === 'all' ? GUESS_CARDS.length : GUESS_CARDS.filter(card => card.category === category).length;
}

export function filterDeck(category: GuessCategory): GuessCard[] {
  return category === 'all' ? [...GUESS_CARDS] : GUESS_CARDS.filter(card => card.category === category);
}

/** Fisher–Yates shuffle; optional RNG keeps tests deterministic. */
export function shuffleDeck(cards: GuessCard[], rng: () => number = Math.random): GuessCard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** A shuffled deck is consumed once. Reserve equal, disjoint hands in duel mode. */
export function guessHand(size: number, mode: GuessMode, team: 0 | 1) {
  const count = mode === 'solo' ? size : Math.floor(size / 2);
  const start = mode === 'solo' ? 0 : team * count;
  return { start, end: start + count, count };
}

export function nextGuessCard(index: number, end: number): number | null {
  return index + 1 < end ? index + 1 : null;
}
