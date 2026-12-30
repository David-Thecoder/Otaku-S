import React,{createContext,useCallback,useContext,useMemo} from 'react';
import {english} from './messages';
import {extraEnglish} from './extraMessages';
import {guessEnglish} from './guessEnglish';
import {questionEnglish} from './questionEnglish';
import {expertQuestions,expertTranslations} from '../features/demo/expertQuestions';

export type Language = 'fr'|'en';
const context=createContext({language:'fr' as Language,setLanguage:(_language:Language)=>{}});
const content:Record<string,string>={...questionEnglish,...guessEnglish};
for(const card of expertQuestions){
  const translated=expertTranslations[card.id];
  for(const key of ['question_text','option_a','option_b','option_c','option_d','explanation'] as const)content[card[key]]=translated[key];
}
const words:Record<string,string>={'Niv.':'Lv.','questions':'questions','gemmes':'gems','jour':'day','jours':'days','par réponse':'per answer','pt sur cette question':'pts on this question'};
export function translate<T>(value:T,language:Language):T {
  if(language==='fr'||typeof value!=='string')return value;
  const text=value.trim();
  const exact=content[text]??english[text]??extraEnglish[text]??words[text];
  if(exact)return value.replace(text,exact) as T;
  const patterns:Array<[RegExp,(match:RegExpMatchArray)=>string]>=[
    [/^(\d+) bonnes réponses sur (\d+)\. Irréprochable\.$/,m=>m[1]+' correct out of '+m[2]+'. Flawless.'],
    [/^Série de (\d+) bonnes réponses d’affilée\.$/,m=>'A streak of '+m[1]+' correct answers.'],
    [/^\+(\d+) pts devant (.+)\.$/,m=>'+'+m[1]+' pts ahead of '+m[2]+'.'],
    [/^(.+) remporte ce duel avec (\d+) pts d’avance\.$/,m=>m[1]+' wins this duel by '+m[2]+' points.'],
    [/^Encore (\d+) pts pour monter sur le podium\. (.+) remporte ce duel\.$/,m=>m[1]+' points from the podium. '+m[2]+' wins.'],
    [/^(.+) s’impose · tu prends la (.+) place\.$/,m=>m[1]+' wins. You finish '+m[2]+'.'],
    [/^\+(\d+) pts sur la question (\d+)\.$/,m=>'+'+m[1]+' pts on question '+m[2]+'.'],
    [/^Niveau (\d+)(.*)$/,m=>'Level '+m[1]+translate(m[2],language)],
    [/^\+(\d+) gemmes$/,m=>'+'+m[1]+' gems'],
    [/^(\d+) gemmes en réserve$/,m=>m[1]+' gems in your balance'],
    [/^(\d+)(er|e) SUR (\d+)$/i,m=>m[1]+(['1','2','3'].includes(m[1])?['st','nd','rd'][Number(m[1])-1]:'th')+' OF '+m[3]],
    [/^Jour (\d+)$/,m=>'Day '+m[1]],
    [/^Jusqu’au (.+)$/,m=>'Until '+m[1]],
    [/^Objectif (\d+) \/ (\d+)$/,m=>'Goal '+m[1]+' / '+m[2]],
    [/^(.+) gemmes, cadres d’avatar$/,m=>m[1]+' gems, avatar frames'],
    [/^Revoir mes erreurs \((\d+)\)$/,m=>'Review my mistakes ('+m[1]+')'],
    [/^(\d+) questions attendent leur seconde chance\.$/,m=>m[1]+' questions are ready for a second chance.'],
    [/^(\d+) à revoir · sans chrono$/,m=>m[1]+' to review · untimed'],
    [/^(\d+) questions · (.+)$/,m=>m[1]+' questions · '+translate(m[2],language)],
    [/^Bien joué !  \+(\d+) pts(.*)$/,m=>'Well done! +'+m[1]+' pts'+m[2]],
    [/^Bonne réponse · (.+)$/,m=>'Correct answer · '+translate(m[1],language)],
    [/^Temps écoulé · (.+)$/,m=>'Time’s up · '+translate(m[1],language)],
    [/^(.+) gagne !$/,m=>m[1]+' wins!'],
    [/^À toi, (.+) !$/,m=>'Your turn, '+m[1]+'!'],
    [/^Record (.+) · Rejeu sans gain$/,m=>'Best '+m[1]+' · No replay rewards'],
    [/^Festival · jusqu’au (.+)$/,m=>'Festival · until '+m[1]],
    [/^(\d+)\/7 pour (.+)$/,m=>m[1]+'/7 for '+m[2]],
    [/^Série de (\d+) jours$/,m=>m[1]+'-day streak'],
  ];
  for(const [pattern,format]of patterns){const match=text.match(pattern);if(match)return value.replace(text,format(match)) as T}
  if(text.includes(' · '))return text.split(' · ').map(part=>translate(part,language)).join(' · ') as T;
  return value as T;
}
export function LocaleProvider({language,setLanguage,children}:{language:Language;setLanguage:(language:Language)=>void;children:React.ReactNode}){
  const value=useMemo(()=>({language,setLanguage}),[language,setLanguage]);
  return <context.Provider value={value}>{children}</context.Provider>;
}
export function useLocale(){
  const {language,setLanguage}=useContext(context);
  const t=useCallback(<T,>(value:T):T=>translate(value,language),[language]);
  return {language,setLanguage,t};
}
export function LanguagePicker(){
  const {language,setLanguage,t}=useLocale();
  return <label className="language-picker"><span>{t('Langue du jeu')}</span>
    <select aria-label={t('Langue du jeu')} value={language} onChange={e=>setLanguage(e.target.value as Language)}>
      <option value="fr">Français</option><option value="en">English</option>
    </select>
  </label>;
}
