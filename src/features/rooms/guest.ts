// The local server advertises guest support in the served document only.
// This credential lives for this page. The standalone HTML never requests it.
export type Guest = { id:string; name:string };
let credential: string | undefined;
export function supportsGuests() {
  return typeof document !== 'undefined' && !!document.querySelector('meta[name="jsq-guest-rooms"]');
}

async function post<T>(url:string, body:object, token?:string):Promise<T> {
  const response = await fetch(url,{
    method:'POST', body:JSON.stringify(body), signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
  });
  const data = await response.json().catch(()=>null);
  if (!response.ok || !data) throw new Error(data?.error ?? 'Serveur de soirée indisponible.');
  return data;
}

export async function enterGuest(name:string):Promise<Guest> {
  if (!supportsGuests()) throw new Error('Ouvre la version réseau pour rejoindre un salon.');
  const guest = await post<Guest & {token:string}>('/api/guest',{name});
  credential = guest.token;
  return {id:guest.id,name:guest.name};
}

export function invokeGuest<T>(name:string,body:object) {
  if (!credential) throw new Error('Reviens dans Entre amis pour te reconnecter.');
  return post<T>('/functions/v1/'+name,body,credential);
}
