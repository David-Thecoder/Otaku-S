import { DEMO_QUESTIONS } from '../demo/questions';
import { rushCards, rushForDay } from '../demo/rush';
import { expertQuestions } from '../demo/expertQuestions';
import { catalog } from './decks';

export const library = catalog([...DEMO_QUESTIONS, ...rushCards,...expertQuestions]);
export const dailyDeck = (day:string) => rushForDay(day,library);
export const explanations = new Map([...DEMO_QUESTIONS, ...rushCards,...expertQuestions].map(card=>[card.id,card.explanation]));
