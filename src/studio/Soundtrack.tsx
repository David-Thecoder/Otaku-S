import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRetention } from '../features/retention/RetentionProvider';

type Track = 'city' | 'rush';

function createTrack(name: Track) {
  const embedded = document.getElementById('track-' + name) as HTMLAudioElement | null;
  const track = embedded ?? new Audio('./audio/' + name + '.mp3');
  track.loop = true;
  track.preload = 'none';
  return track;
}

/** Keep one transport alive between screens. Playback requires the player's first gesture. */
export function Soundtrack({battle}: {battle: boolean}) {
  const {t}=useLocale();

  const {state:{settings},notify} = useRetention();
  const tracks = useRef<Partial<Record<Track,HTMLAudioElement>>>({});
  const activated = useRef(false);
  const name = battle ? 'rush' : 'city';
  useEffect(() => {
    if (!settings.music) return;
    const track = tracks.current[name] ??= createTrack(name);
    track.volume = settings.volume / 100;
    let active = true;
    const sync = () => {
      if (document.hidden) { track.pause(); return; }
      if (activated.current && track.paused) {
        void track.play().catch((error: DOMException) => {
          if (!active || error.name === 'AbortError') return;
          if (error.name === 'NotAllowedError') activated.current = false;
          else notify('Musique indisponible', {tone:'warn'});
        });
      }
    };
    const unlock = () => { activated.current = true; sync(); };
    window.addEventListener('click', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange',sync);
    sync();
    return () => {
      active = false;
      track.pause();
      window.removeEventListener('click',unlock);
      window.removeEventListener('keydown',unlock);
      document.removeEventListener('visibilitychange',sync);
    };
  },[name,settings.music,settings.volume,notify]);
  return null;
}

export function MusicToggle() {
  const {t}=useLocale();

  const {state:{settings:{music}},updateSettings} = useRetention();
  const label = music ? 'Couper la musique' : 'Activer la musique';
  return <button className="square music-toggle" title={t(label)} aria-label={t(label)} aria-pressed={music}
    onClick={()=>updateSettings({music:!music})}>
    <Ionicons name={music?'musical-notes':'volume-mute-outline'} size={21} color="currentColor"/>
  </button>;
}
