export interface ResultIdentity {
  title: string;
  subtitle: string;
  icon: string;
  accent: string;
  shareLine: string;
}

export interface IdentityInput {
  accuracyRate: number;
  correctAnswers: number;
  totalQuestions: number;
  bestStreak: number;
  totalPoints: number;
  isOfficial: boolean;
  fairPlayStatus: string;
}

/** "Vanity mirror" copy: turns raw stats into a persona worth sharing, never generic "power user". */
export function getResultIdentity(input: IdentityInput): ResultIdentity {
  if (!input.isOfficial) {
    return {
      title: 'Manche sous observation',
      subtitle: 'Fair Play : cette manche reste hors classement et ne fait pas avancer ta série.',
      icon: 'shield-half',
      accent: '#FFB547',
      shareLine: 'Je tente quand même le défi ?',
    };
  }
  if (input.totalQuestions > 0 && input.accuracyRate >= 100) {
    return {
      title: 'Sans faute, quelle lecture !',
      subtitle: 'Un 10/10 net et sans bavure. Les univers les plus pointus ne t’échappent pas.',
      icon: 'diamond',
      accent: '#FFD166',
      shareLine: 'J’ai réalisé un sans-faute. À toi de faire mieux.',
    };
  }
  if (input.accuracyRate >= 80) {
    return {
      title: 'Cerveau de l’équipage',
      subtitle: 'Tu vois les pièges arriver avant tout le monde. Ton équipage peut dormir tranquille.',
      icon: 'planet',
      accent: '#A78BFA',
      shareLine: 'Mon cerveau d’otaku a encore frappé. Tu tentes de battre mon score ?',
    };
  }
  if (input.bestStreak >= 5) {
    return {
      title: 'Samouraï du combo',
      subtitle: 'Quand la série démarre, plus rien ne t’arrête. Le bonus de série était ta spécialité.',
      icon: 'flash',
      accent: '#22D3EE',
      shareLine: 'J’ai enchaîné les bonnes réponses. Qui ose me défier ?',
    };
  }
  if (input.accuracyRate >= 50) {
    return {
      title: 'Challenger prometteur',
      subtitle: 'De solides réflexes et quelques univers encore à apprivoiser. La suite va être belle.',
      icon: 'rocket',
      accent: '#38BDF8',
      shareLine: 'Nouveau score posé. Je reviens pour le rang supérieur.',
    };
  }
  return {
    title: 'Esprit en pleine ascension',
    subtitle: 'Chaque partie affine ton flair. Les questions pièges n’ont qu’à bien se tenir.',
    icon: 'sparkles',
    accent: '#FF6B1A',
    shareLine: 'Premier round de chauffe. La revanche arrive vite.',
  };
}

export function buildQuizShareText(input: IdentityInput & { score: number; totalQuestions: number; userName: string }): string {
  const identity = getResultIdentity(input);
  return [
    `${input.userName} · ${identity.title}`,
    `${input.score.toLocaleString('fr-FR')} pts · ${input.correctAnswers}/${input.totalQuestions} bonnes réponses · série max ×${input.bestStreak}`,
    identity.shareLine,
    'Jump Star Quiz',
  ].join('\n');
}
