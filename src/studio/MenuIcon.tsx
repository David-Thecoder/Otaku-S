import React,{useId} from 'react';
import {menuArt} from './menuArt';

export function MenuIcon({name,size=28}:{name:keyof typeof menuArt;size?:number}) {
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  // Clone gradient and clipping IDs for icons appearing twice in the same view.
  const html=menuArt[name].replace(/(id="|url\(#)/g,prefix=>prefix+uid);
  return <span aria-hidden="true" className="menu-icon" style={{width:size,height:size}}
    dangerouslySetInnerHTML={{__html:html}}/>;
}
