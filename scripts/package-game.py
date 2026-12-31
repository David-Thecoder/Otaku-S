"""Package and verify the portable game plus its dependency-free LAN server."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import zipfile

root = Path(__file__).resolve().parent.parent
files = [
    "Jump-Star-Quiz.html", "Lancer-Jump-Star.cmd", "Soirée réseau.cmd", "Jouer.txt",
    "README.md", "docs/NEXT-EDITION.md", "docs/ARCADE.md", "THIRD-PARTY-NOTICES.txt", "scripts/serve-local.mjs",
    "scripts/online-gateway.mjs", "supabase/functions/_shared/roomResults.ts",
    "src/features/demo/questions.ts", "src/features/demo/expertQuestions.ts",
    "src/features/quiz/difficulty.ts", "src/features/quiz/subjects.ts",
]
files += [p.relative_to(root).as_posix() for p in (root / "web-local").rglob("*") if p.is_file()]
output = root / "Jump-Star-Quiz-Arcade.zip"
with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for name in files:
        archive.write(root / name, name)
    for source in ["@expo/vector-icons", "react", "react-dom", "react-native-web", "gsap",
                   "framer-motion", "@supabase/supabase-js", "@react-native-async-storage/async-storage"]:
        for path in (root / "node_modules" / source).glob("LICENSE*"):
            if path.is_file():
                archive.write(path, "licences/" + source.replace("/", "-") + "-" + path.name + ".txt")

with TemporaryDirectory(dir=root, prefix="package-check-") as temp:
    with zipfile.ZipFile(output) as archive:
        assert archive.testzip() is None
        archive.extractall(temp)
    subprocess.run(["node", "--input-type=module", "-e", """
import {createOnlineGateway} from './scripts/online-gateway.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const g=await createOnlineGateway({quiet:true,staticDir:'web-local',guestMode:true});
try {
  assert.ok(fs.statSync('Jump-Star-Quiz.html').size>1000000);
  for(const path of ['/', '/art/modes.png','/audio/city.mp3','/app.js']) {
    const r=await fetch(g.url+path);assert.equal(r.status,200);
    assert.ok((await r.arrayBuffer()).byteLength>300);
  }
  const guest=await (await fetch(g.url+'/api/guest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Aki'})})).json();
  assert.ok(guest.id);
  const room=await (await fetch(g.url+'/functions/v1/create-room',{method:'POST',
    headers:{'content-type':'application/json',authorization:'Bearer '+guest.token},
    body:JSON.stringify({difficulty:'chaotic',subject:'anime',max_players:8})})).json();
  assert.equal(room.room.difficulty,'chaotic');assert.equal(room.room.subject,'anime');
  assert.equal((await fetch(g.url+'/__test__/state')).status,404);
  console.log('Extracted package verified: game, assets, music, guest identity and expert room.');
} finally {await g.close()}
"""], cwd=temp, check=True)

print(str(output), output.stat().st_size, "bytes")
