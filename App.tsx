import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { colors, radii, spacing } from './src/design/tokens';
import { Mascot } from './src/components/Mascot';
import { BottomTab, TabId } from './src/components/BottomTab';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';
import {inviteCode} from './src/features/rooms/invite';
import { rematchRoom } from './src/features/rooms/roomApi';
import { dailyQuizBackend, demoQuizBackend } from './src/features/demo/demoQuizBackend';
import { liveQuizBackend, quizBackendForSubject } from './src/features/quiz/backends';
import type { Run } from './src/features/arcade/decks';
import type { Difficulty, LeaderboardType } from './src/features/quiz/types';
import { RetentionProvider, PlayerIdentity, useRetention } from './src/features/retention/RetentionProvider';
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { QuizScreen } from './src/screens/QuizScreen';
import { GuessUpScreen } from './src/screens/GuessUpScreen';
import { CommunityScreen } from './src/screens/CommunityScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { LeaderboardScreen } from './src/screens/LeaderboardScreen';
import { DemoRoomScreen } from './src/screens/DemoRoomScreen';
import { PrivateRoomScreen } from './src/screens/PrivateRoomScreen';

const DEMO_IDENTITY_KEY = 'jsq:demo:v3';

type Route =
  | { name: 'home' }
  | { name: 'room' }
  | { name: 'arcade'; run: Run; round: number }
  | { name: 'duel' }
  | { name: 'friends' }
  | { name: 'online'; guest?: import('./src/features/rooms/guest').Guest }
  | { name: 'quiz'; daily?: boolean; difficulty?: Difficulty; subject?:import('./src/features/quiz/subjects').QuizSubject; sessionId?: string; roomId?: string; from?: 'home' | 'room' }
  | { name: 'leaderboard'; roomId?: string; initialType?: LeaderboardType }
  | { name: 'settings' };

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(() => (isSupabaseConfigured ? undefined : null));
  const [demoName, setDemoName] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session); });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DEMO_IDENTITY_KEY)
      .then(raw => {
        if (!active) return;
        if (!raw) { setDemoName(Platform.OS === 'web' && !isSupabaseConfigured ? 'SoraKun' : null); return; }
        try {
          const parsed = JSON.parse(raw) as { name?: string };
          setDemoName(parsed.name?.trim() ? parsed.name.trim().slice(0, 20) : null);
        } catch { setDemoName(null); }
      })
      .catch(() => { if (active) setDemoName(null); });
    return () => { active = false; };
  }, []);

  const enterDemo = useCallback((name: string) => {
    const clean = (name.trim() || 'Challenger').slice(0, 20);
    setDemoName(clean);
    void AsyncStorage.setItem(DEMO_IDENTITY_KEY, JSON.stringify({ name: clean })).catch(() => undefined);
  }, []);

  const exitDemo = useCallback(() => {
    setDemoName(null);
    void AsyncStorage.removeItem(DEMO_IDENTITY_KEY).catch(() => undefined);
  }, []);

  const signOutLive = useCallback(() => {
    void supabase.auth.signOut().catch(() => undefined);
  }, []);

  if (isSupabaseConfigured && session === undefined) return <BootSplash text="Connexion au QG…" />;
  if (demoName === undefined && !session) return <BootSplash text="Préparation de l’arène…" />;

  const player: PlayerIdentity | null = session
    ? {
      id: session.user.id,
      name: String((session.user.user_metadata as { username?: string } | undefined)?.username ?? session.user.email?.split('@')[0] ?? 'Challenger').slice(0, 20),
      isDemo: false,
    }
    : demoName
      ? { id: 'demo-local', name: demoName, isDemo: true }
      : null;

  if (!player) {
    return (
      <View style={styles.desktopBackdrop}>
        <View style={styles.column}>
          <AuthScreen onEnterDemo={enterDemo} liveEnabled={isSupabaseConfigured} />
        </View>
      </View>
    );
  }

  return (
    <RetentionProvider key={`${player.id}:${player.name}`} player={player}>
      <AppShell player={player} session={session ?? null} onExitDemo={exitDemo} onSignOutLive={signOutLive} />
    </RetentionProvider>
  );
}

function AppShell({ player, session, onExitDemo, onSignOutLive }: {
  player: PlayerIdentity;
  session: Session | null;
  onExitDemo: () => void;
  onSignOutLive: () => void;
}) {
  const retention = useRetention();
  const [tab, setTab] = useState<TabId>('home');
  const [route, setRoute] = useState<Route>(()=>Platform.OS==='web'&&inviteCode()?{name:'friends'}:{ name: 'home' });
  const subjectBackend=useMemo(()=>quizBackendForSubject(route.name==='quiz'?route.subject??'all':'all'),[route.name==='quiz'?route.subject:undefined]);
  const [guessImmersive, setGuessImmersive] = useState(false);
  const [settingsOrigin, setSettingsOrigin] = useState<TabId>('home');
  const { dailyReward, quests, state } = retention;

  const readyQuests = quests.filter(q => !q.claimed && q.progress >= q.target).length;
  const homeDot = readyQuests + (dailyReward.canClaim ? 1 : 0);
  const badges = useMemo<Partial<Record<TabId, string>>>(() => (homeDot > 0 ? { home: String(homeDot) } : {}), [homeDot]);

  const goHome = useCallback(() => { setTab('home'); setRoute({ name: 'home' }); }, []);
  const openSettings = useCallback((origin: TabId) => { setSettingsOrigin(origin); setRoute({ name: 'settings' }); }, []);

  const onTabChange = useCallback((next: TabId) => {
    setGuessImmersive(false);
    setTab(next);
    setRoute({ name: 'home' });
  }, []);

  const startQuiz = useCallback((difficulty: Difficulty) => {
    setRoute({ name: 'quiz', difficulty, from: 'home' });
  }, []);

  const startDaily = useCallback(() => {
    setRoute({ name: 'quiz', difficulty: 'medium', daily: true, from: 'home' });
  }, []);

  const isStack = route.name !== 'home';
  const hideTabBar = isStack || (tab === 'guessup' && guessImmersive);

  let content: React.ReactNode;
  if (route.name === 'quiz') {
    const isDemo = player.isDemo;
    const fromRoom = route.from === 'room';
    const exit = () => (fromRoom && isDemo ? setRoute({ name: 'room' }) : goHome());
    content = (
      <QuizScreen
        key={`quiz-${route.difficulty ?? 'medium'}-${route.sessionId ?? 'new'}`}
        difficulty={route.difficulty ?? 'medium'}
        sessionId={route.sessionId}
        backend={isDemo ? route.daily ? dailyQuizBackend : demoQuizBackend : subjectBackend}
        daily={route.daily}
        onExit={exit}
        onGoHome={goHome}
        onOpenLeaderboard={() => setRoute({ name: 'leaderboard', roomId: route.roomId, initialType: route.roomId ? 'session' : 'weekly' })}
        onRematch={!isDemo && route.roomId
          ? () => {
            const roomId = route.roomId;
            if (!roomId) return;
            void rematchRoom(roomId).then(() => setRoute({ name: 'room' })).catch(() => setRoute({ name: 'room' }));
          }
          : undefined}
      />
    );
  } else if (route.name === 'room') {
    content = player.isDemo ? (
      <DemoRoomScreen
        onBack={goHome}
        onStartQuiz={() => setRoute({ name: 'quiz', difficulty: 'medium', from: 'room' })}
      />
    ) : session ? (
      <PrivateRoomScreen
        currentUserId={session.user.id}
        onBack={goHome}
        onLeaderboard={roomId => setRoute({ name: 'leaderboard', roomId, initialType: 'session' })}
        onQuizReady={(sessionId, roomId) => setRoute({ name: 'quiz', sessionId, roomId, difficulty: 'medium', from: 'room' })}
      />
    ) : null;
  } else if (route.name === 'friends') {
    const { Friends } = require('./src/studio/Friends') as typeof import('./src/studio/Friends');
    content = <Friends exit={goHome} online={guest=>setRoute({name:'online',guest})}
      start={names=>setRoute({name:'arcade',run:{kind:'couch',names},round:0})}/>;
  } else if (route.name === 'arcade') {
    const { ArcadeFlow } = require('./src/studio/ArcadeFlow') as typeof import('./src/studio/ArcadeFlow');
    const {Expedition}=require('./src/studio/Expedition') as typeof import('./src/studio/Expedition');
    const {StarBreak} = require('./src/studio/StarBreak') as typeof import('./src/studio/StarBreak');
    content = route.run.kind==='break'?<StarBreak key={route.round} exit={goHome}/>:route.run.kind==='expedition'?<Expedition key={route.round} topic={route.run.topic} exit={goHome}
      replay={()=>setRoute({name:'arcade',run:route.run,round:route.round+1})}/>:<ArcadeFlow key={route.round} run={route.run} exit={goHome}
      again={run=>setRoute({ name:'arcade',run,round:route.round+1 })} />;
  } else if (route.name === 'duel') {
    // Web-only arena (DOM/CSS ceremony); native keeps its existing stack untouched.
    const { DuelFlow } = require('./src/studio/DuelFlow') as typeof import('./src/studio/DuelFlow');
    content = (
      <DuelFlow
        onExit={goHome}
        onHome={goHome}
        onOpenLeaderboard={() => setRoute({ name: 'leaderboard', initialType: 'weekly' })}
      />
    );
  } else if (route.name === 'online') {
    // Real online duels (web Studio DOM arena, live Supabase mode): salons, quiz serveur, VictoryCeremony "online".
    const { OnlineDuel } = require('./src/studio/OnlineDuel') as typeof import('./src/studio/OnlineDuel');
    content = (
      <OnlineDuel guest={route.guest}
        onExit={goHome}
        onHome={goHome}
        onOpenLeaderboard={route.guest ? undefined : () => setRoute({ name: 'leaderboard', initialType: 'weekly' })}
      />
    );
  } else if (route.name === 'leaderboard') {
    content = (
      <LeaderboardScreen
        key={`leaderboard-${route.roomId ?? 'global'}-${route.initialType ?? 'weekly'}`}
        roomId={route.roomId}
        initialType={route.initialType ?? 'weekly'}
        demo={player.isDemo}
        demoBestScore={state.stats.bestScore}
        playerName={state.profile.name}
        onBack={() => setRoute({ name: 'home' })}
      />
    );
  } else if (route.name === 'settings') {
    content = (
      <SettingsScreen
        onBack={() => { setTab(settingsOrigin); setRoute({ name: 'home' }); }}
        onSignOut={() => (player.isDemo ? onExitDemo() : onSignOutLive())}
      />
    );
  } else if (tab === 'guessup') {
    content = <GuessUpScreen onImmersiveChange={setGuessImmersive} />;
  } else if (tab === 'community') {
    content = <CommunityScreen onFestival={Platform.OS === 'web' ? event=>setRoute({name:'arcade',run:{kind:'event',event},round:0}) : undefined} />;
  } else if (tab === 'profile') {
    content = (
      <ProfileScreen
        onOpenSettings={() => openSettings('profile')}
        onOpenLeaderboard={() => setRoute({ name: 'leaderboard', initialType: 'weekly' })}
      />
    );
  } else {
    content = (
      <HomeScreen
        onStartQuiz={startQuiz}
        onStartDaily={player.isDemo ? startDaily : undefined}
        onOpenRoom={() => setRoute({ name: 'room' })}
        onOpenLeaderboard={() => setRoute({ name: 'leaderboard', initialType: 'weekly' })}
        onOpenSettings={() => openSettings('home')}
        onOpenCommunity={() => onTabChange('community')}
        onOpenGuessUp={() => onTabChange('guessup')}
      />
    );
  }

  // Changing the key remounts the scroll container so every screen opens at the top
  // instead of inheriting the previous screen's scroll offset on web.
  const screenKey = route.name !== 'home'
    ? `${route.name}:${route.name === 'quiz' ? (route.sessionId ?? route.roomId ?? 'solo') : route.name === 'leaderboard' ? (route.initialType ?? 'weekly') : 'screen'}`
    : tab;

  // Web mounts the Studio DOM shell around the shared React Native screens.
  // Native keeps the canonical React Native shell and bottom tab bar.
  if (Platform.OS === 'web') {
    const { Studio } = require('./src/studio/Studio') as typeof import('./src/studio/Studio');
    return (
      <Studio screen={screenKey} active={tab} select={onTabChange}
        immersive={route.name==='arcade' || (tab === 'guessup' && guessImmersive)}
        battle={route.name==='arcade' && ['daily','event','solo','couch','break'].includes(route.run.kind)}
        play={run=>setRoute({name:'arcade',run,round:0})}
        room={() => setRoute({name:'friends'})}
        openSettings={() => openSettings(tab)}
        openRanks={() => setRoute({ name: 'leaderboard', initialType: 'weekly' })}
        quiz={(difficulty, daily,subject) => setRoute({ name: 'quiz', difficulty, daily,subject, from: 'home' })}
        duel={() => setRoute({ name: 'duel' })}
        online={() => setRoute({ name: 'online' })}>
        {content}
      </Studio>
    );
  }

  return (
    <View style={styles.desktopBackdrop}>
      <View style={styles.column}>
        <View key={screenKey} style={styles.viewport}>
          {content}
        </View>
        {!hideTabBar ? <BottomTab active={tab} onChange={onTabChange} badges={badges} /> : null}
      </View>
    </View>
  );
}

function BootSplash({ text }: { text: string }) {
  return (
    <View style={styles.desktopBackdrop}>
      <SafeAreaView style={[styles.column, styles.boot]}>
        <StatusBar barStyle="light-content" />
        <Mascot size={132} mood="thinking" />
        <Text style={styles.bootTitle}>Jump Star Quiz</Text>
        <View style={styles.bootRow}>
          <ActivityIndicator color={colors.orange} />
          <Text style={styles.bootText}>{text}</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  desktopBackdrop: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#03060D' : colors.bg,
    alignItems: 'center',
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    backgroundColor: colors.bg,
    ...(Platform.OS === 'web' ? { borderLeftWidth: 1, borderRightWidth: 1, borderColor: 'rgba(56,189,248,0.08)' } : null),
  },
  viewport: { flex: 1, overflow: 'hidden' },
  boot: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  bootTitle: { color: colors.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.4, marginTop: 10 },
  bootRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 9 },
  bootText: { color: colors.textMuted, fontSize: 13.5, fontWeight: '800' },
});
