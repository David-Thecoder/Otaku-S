// Keep aligned with src/features/quiz/difficulty.ts and subjects.ts.
// Explicit wire values also support existing deployments using the original three levels.
export const difficultyPoints:Record<string,number>={easy:100,medium:150,hard:250,hyper:350,ultra:500,chaotic:700};
export const subjectThemes:Record<string,string[]>={all:[],anime:['Anime','Manga','Studio'],games:['Jeux vidéo'],screen:['Cinéma','Séries'],pop:['Marvel','Pop culture','Musique']};
export const validDifficulty=(v:unknown)=>typeof v==='string'&&Object.hasOwn(difficultyPoints,v);
export const validSubject=(v:unknown)=>typeof v==='string'&&Object.hasOwn(subjectThemes,v);
export const minimumQuestions=(level:string)=>['hyper','ultra','chaotic'].includes(level)?5:10;
export function randomSample<T>(pool:T[],count:number):T[]{
  const deck=pool.slice();
  for(let i=deck.length-1;i>0;i--){
    const values=crypto.getRandomValues(new Uint32Array(1));
    const j=Math.floor(values[0]/4294967296*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  return deck.slice(0,count);
}
