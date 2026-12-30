export const difficulties = {
  easy: {fr:'Facile',en:'Easy',points:100,icon:'leaf',rank:0},
  medium: {fr:'Moyen',en:'Medium',points:150,icon:'flame',rank:1},
  hard: {fr:'Difficile',en:'Hard',points:250,icon:'skull',rank:2},
  hyper: {fr:'Hyper difficile',en:'Hyper hard',points:350,icon:'flash',rank:3},
  ultra: {fr:'Ultra',en:'Ultra',points:500,icon:'planet',rank:4},
  chaotic: {fr:'Chaotic',en:'Chaotic',points:700,icon:'nuclear',rank:5},
} as const;
export type Difficulty = keyof typeof difficulties;
export const difficultyIds = Object.keys(difficulties) as Difficulty[];
export const basePoints = (id:Difficulty) => difficulties[id].points;
export const isDifficulty = (id:unknown):id is Difficulty => typeof id==='string'&&Object.prototype.hasOwnProperty.call(difficulties,id);
