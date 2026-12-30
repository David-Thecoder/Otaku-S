export const quizSubjects = {
  all:{fr:'Tous les univers',en:'All subjects',themes:[] as string[]},
  anime:{fr:'Anime & manga',en:'Anime & manga',themes:['Anime','Manga','Studio']},
  games:{fr:'Jeux vidéo',en:'Video games',themes:['Jeux vidéo']},
  screen:{fr:'Cinéma & séries',en:'Film & TV',themes:['Cinéma','Séries']},
  pop:{fr:'Comics & pop',en:'Comics & pop',themes:['Marvel','Pop culture','Musique']},
};
export type QuizSubject=keyof typeof quizSubjects;
export const isSubject=(value:unknown):value is QuizSubject=>typeof value==='string'&&Object.prototype.hasOwnProperty.call(quizSubjects,value);
export function matchesSubject(theme:string,subject:QuizSubject){return subject==='all'||quizSubjects[subject].themes.includes(theme)}
