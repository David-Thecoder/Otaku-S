import {useLocale} from '../i18n/Locale';
import React,{useState} from 'react';
import {inviteCode} from '../features/rooms/invite';
import {enterGuest, supportsGuests, type Guest} from '../features/rooms/guest';
import {useRetention} from '../features/retention/RetentionProvider';
import {Glyph} from './Primitives';

export function Friends({start,online,exit}:{
  start:(names:[string,string])=>void; online:(guest?:Guest)=>void; exit:()=>void
}) {
  const {t}=useLocale();

  const {state,player}=useRetention();
  const [shared,setShared]=useState(()=>!inviteCode());
  const [one,setOne]=useState(state.profile.name);
  const [two,setTwo]=useState('Joueur 2');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const available=!player.isDemo || supportsGuests();
  const invalid=!one.trim() || (shared&&(!two.trim() || one.trim().toLowerCase()===two.trim().toLowerCase()));
  const submit=async (e:React.FormEvent)=>{
    e.preventDefault();
    if(busy||invalid)return;
    if(shared)return start([one.trim(),two.trim()]);
    if(!player.isDemo)return online();
    setBusy(true);setError('');
    try { online(await enterGuest(one.trim())); }
    catch {setError('Connexion impossible. Vérifie le serveur de soirée et réessaie.');setBusy(false)}
  };
  return <section className="arc-end handoff friends">
    <small>{t("Entre amis")}</small>
    <h2>{t(shared?'Face-à-face':'Salon privé')}</h2>
    <div className="arc-toggle">
      <button disabled={busy} aria-pressed={shared} onClick={()=>setShared(true)}><Glyph name="phone-portrait"/>{t("Un écran")}</button>
      <button disabled={busy} aria-pressed={!shared} onClick={()=>setShared(false)}><Glyph name="wifi"/>{t("En réseau")}</button>
    </div>
    {shared?<p>{t("Deux joueurs, cinq questions chacun. Passez-vous l’écran à mi-parcours. Le chrono et les récompenses personnelles sont en pause.")}</p>
      :available?<p>{t("2 à 8 joueurs · 10 questions. ")}{t(player.isDemo?'Ouvrez la même adresse sur vos appareils. Les scores restent sur ce serveur de soirée jusqu’à son arrêt.':'Partage le code du salon avec tes amis.')}</p>
      :<p>{t("Cette édition fonctionne hors ligne. Pour jouer à plusieurs sur le même Wi-Fi, lance « Soirée réseau » sur ton ordinateur puis ouvre l’adresse indiquée sur chaque appareil.")}</p>}
    {(!shared&&!available)?<button className="jsq-primary" onClick={()=>setShared(true)}>{t("Jouer sur cet écran")}</button>:
      <form onSubmit={t(submit)}>
        {(shared||player.isDemo)&&<div className={shared?'field-row':''}>
          <label>{t(shared?'Joueur 1':'Ton pseudo')}<input value={one} onChange={e=>setOne(e.target.value)} maxLength={20}/></label>
          {shared&&<label>{t("Joueur 2")}<input value={two} onChange={e=>setTwo(e.target.value)} maxLength={20}/></label>}
        </div>}
        {invalid&&<span role="alert">{t("Choisis des pseudos différents et non vides.")}</span>}
        {error&&<span role="alert">{error}</span>}
        <button className="jsq-primary" disabled={busy||invalid}>{t(busy?'Connexion…':shared?'Lancer le face-à-face':'Créer ou rejoindre')}<Glyph name="arrow-forward"/></button>
      </form>}
    <button className="arc-link" onClick={exit}>{t("Retour à l’accueil")}</button>
  </section>;
}
