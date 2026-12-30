import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';
type Icon = React.ComponentProps<typeof Ionicons>['name'];
export function Glyph({name, size=20, color='currentColor'}:{name:Icon;size?:number;color?:string}) {
  const {t}=useLocale();

  return <Ionicons name={name} size={size} color={color} />;
}

export function Modal({title, close, children, wide}:{title:string;close:()=>void;children:React.ReactNode;wide?:boolean}) {
  const {t}=useLocale();

  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=ref.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog className={'jsq-box'+(wide?' jsq-box--wide':'')} ref={ref} onCancel={close} aria-label={t(title)}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <section>
      <div className="jsq-line"><h2>{t(title)}</h2><button className="square" aria-label={t("Fermer")} onClick={close}><Glyph name="close"/></button></div>
      {children}
    </section>
  </dialog>;
}
