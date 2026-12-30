import { networkInterfaces } from 'node:os';
import { createOnlineGateway } from './online-gateway.mjs';

// One origin for the game and ephemeral guest rooms. LAN listening is opt-in.
const lan = process.argv.includes('--lan');
const {port} = await createOnlineGateway({
  port:Number(process.env.PORT ?? 8080), host:lan?'0.0.0.0':'127.0.0.1',
  quiet:true, staticDir:'web-local', guestMode:true,
});
console.log('Jump Star Quiz · http://127.0.0.1:'+port+'/');
if (lan) {
  console.log('Partage cette adresse sur ton réseau privé. Les salons disparaissent à la fermeture.');
  for (const list of Object.values(networkInterfaces())) for (const ip of list ?? []) {
    if (ip.family === 'IPv4' && !ip.internal) console.log('http://'+ip.address+':'+port+'/');
  }
}
