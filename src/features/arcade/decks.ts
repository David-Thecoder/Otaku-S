import type { DemoQuestion as Card, DemoDifficulty } from '../demo/questions';

export const topics = {
  all: 'Tous les univers',
  anime: 'Anime & manga',
  screen: 'Cinéma & séries',
  games: 'Jeux vidéo',
  pop: 'Comics & pop'
} as const;
export type Topic = keyof typeof topics;
export type History = Record<string, { last: number; hits: number; missed: boolean }>;
export type Run =
  | { kind:'break' }
  | { kind: 'intro' } | { kind: 'review' } | { kind: 'daily' }
  | { kind: 'chill'; topic: Topic }
  | { kind: 'expedition'; topic:Topic }
  | { kind: 'solo'; level: DemoDifficulty; topic?:Topic }
  | { kind: 'event'; event: Festival }
  | { kind: 'couch'; names: [string, string] };

export const titles = {
  break:'Star Break',
  expedition:'Ascension', intro: 'Premiers pas', daily: 'Otaku Rush', chill: 'Quiz chill', solo: 'Quiz solo',
  review: 'Seconde chance', event: 'Festival', couch: 'Face-à-face'
};

export function topicOf(card: Card): Topic {
  switch (card.theme) {
    case 'Anime': case 'Manga': case 'Studio': return 'anime';
    case 'Jeux vidéo': return 'games';
    case 'Cinéma': case 'Séries': return 'screen';
    default: return 'pop';
  }
}

const festivals = [
  { title: 'Manga Mania', topic: 'anime' },
  { title: 'Pixel Party', topic: 'games' },
  { title: 'Ciné Club', topic: 'screen' },
  { title: 'Pop Heroes', topic: 'pop' },
] as const;
export type Festival = typeof festivals[number] & { id: string; end: Date };
export const eventGoal = 5;
export const eventReward = 30;

// Calendar weeks start on local Monday. UTC day ordinals keep the rotation independent of DST.
export function festivalAt(now: Date): Festival {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
  const ordinal = Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) / 86400000;
  const week = Math.floor(ordinal / 7);
  const end = new Date(monday);
  end.setDate(end.getDate() + 6);
  return { ...festivals[((week % 4) + 4) % 4], id: 'week-' + week, end };
}

function rank(seed: string, id: string) {
  let n = 2166136261;
  for (const ch of seed + '/' + id) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  return (n ^ (n >>> 15)) >>> 0;
}

export function catalog(cards: Card[]) {
  const unique = new Map<string, Card>();
  for (const card of cards) {
    const key = card.question_text.toLowerCase().replace(/[^a-z0-9À-ÿ]/g, '');
    if (!unique.has(key)) unique.set(key, card);
  }
  return Array.from(unique.values());
}

export function missedCards(cards: Card[], history: History) {
  return catalog(cards.filter(c => history[c.id]?.missed))
    .sort((a,b) => history[a.id].last - history[b.id].last);
}

export function chooseDeck(cards: Card[], run: Run, history: History, seed: string) {
  if (run.kind === 'daily') return cards; // Already selected and ordered by rushForDay.
  if (run.kind === 'review') return missedCards(cards, history).slice(0, 10);
  const pool = catalog(cards);
  const sorted = (key: string) => pool.slice().sort((a,b) => rank(key, a.id) - rank(key, b.id));
  if (run.kind === 'event') {
    return sorted(run.event.id).filter(c => topicOf(c) === run.event.topic).slice(0,7);
  }
  if(run.kind==='expedition'){
    return (['easy','medium','hard'] as const).flatMap(level=>sorted(seed)
      .filter(c=>c.difficulty===level&&(run.topic==='all'||topicOf(c)===run.topic))
      .sort((a,b)=>(history[a.id]?.last??0)-(history[b.id]?.last??0)).slice(0,3));
  }
  if (run.kind === 'solo') {
    return sorted(seed).filter(c => c.difficulty === run.level && (!run.topic||run.topic==='all'||topicOf(c)===run.topic))
      .sort((a,b) => (history[a.id]?.last ?? 0) - (history[b.id]?.last ?? 0)).slice(0, 10);
  }
  if (run.kind === 'couch') {
    // Matched pairs, one distinct question per player. No speed bonus on a shared screen.
    const deck = sorted(seed);
    const pairs = (['easy','easy','medium','medium','hard'] as const).map(level => {
      const first = deck.find(c => c.difficulty === level &&
        deck.some(d => d !== c && d.difficulty === level && topicOf(c) === topicOf(d)))!;
      const second = deck.find(c => c !== first && c.difficulty === level && topicOf(c) === topicOf(first))!;
      deck.splice(deck.indexOf(first),1);
      deck.splice(deck.indexOf(second),1);
      return [first,second];
    });
    return [0,1].flatMap(i => pairs.map(pair => pair[i]));
  }

  const intro = run.kind === 'intro';
  const topic = run.kind === 'chill' ? run.topic : 'all';
  const candidates = sorted(seed).filter(c => (topic === 'all' || topicOf(c) === topic)
    && (intro ? c.difficulty === 'easy' : ['easy','medium','hard'].includes(c.difficulty)));
  const recent = candidates.filter(c => history[c.id]).sort((a,b) => history[b.id].last - history[a.id].last).slice(0,10);
  const correct = recent.filter(c => !history[c.id].missed).length;
  const target = recent.length < 4 || correct/recent.length < .5 ? 'easy'
    : recent.length >= 6 && correct/recent.length >= .8 ? 'hard' : 'medium';
  // Give unseen cards priority, vary universes, and mix in one older mistake.
  const selected: Card[] = [];
  const retry = missedCards(candidates, history)[0];
  const weight = (c: Card) => (history[c.id] ? 10 : 0) + (c.difficulty === target ? 0 : 2)
    + selected.filter(prev => topicOf(prev) === topicOf(c)).length * 3;
  while (candidates.length && selected.length < (intro ? 3 : 5)) {
    candidates.sort((a,b) => weight(a) - weight(b) || (history[a.id]?.last ?? 0) - (history[b.id]?.last ?? 0));
    const card = !intro && selected.length === 2 && retry && candidates.includes(retry) ? retry : candidates[0];
    selected.push(card);
    candidates.splice(candidates.indexOf(card), 1);
  }
  return selected;
}

export function duelResult(scores: [number, number], names: [string, string]) {
  return scores[0] === scores[1] ? 'Égalité !' : names[scores[0] > scores[1] ? 0 : 1] + ' gagne !';
}
