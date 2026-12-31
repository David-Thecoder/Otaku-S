/** A link opens the room entry form. Joining always requires the player’s action. */
export function inviteCode(){
  if(typeof window==='undefined')return '';
  const value=new URL(window.location.href).searchParams.get('room')?.toUpperCase();
  return value&&/^[A-Z0-9]{6}$/.test(value)?value:'';
}

export function inviteURL(code:string){
  const url=new URL(window.location.href);
  url.hash='';
  url.search='';
  url.searchParams.set('room',code);
  return url.href;
}

export function clearInvite(){
  if(!inviteCode())return;
  const url=new URL(window.location.href);
  url.searchParams.delete('room');
  window.history.replaceState(window.history.state,'',url);
}
