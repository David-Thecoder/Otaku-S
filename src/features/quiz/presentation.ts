import type { Difficulty } from './types';
import {difficulties} from './difficulty';

export const difficultyLabel = (value: Difficulty) => difficulties[value].fr;
export const timerTone = (seconds: number) => seconds <= 5 ? 'danger' : seconds <= 10 ? 'warning' : 'normal';
export const progressRatio = (current: number, total: number) => total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
