#!/bin/sh
# 1. Composes the soundtrack from score.json into assets/score.wav (synthesised here: no samples, no account).
# 2. Copies the two real sounds the starter uses (typing, click) out of HyperFrames' bundled library.
#    "similar cached asset already exists" lines from the second step are normal.
set -e
node score.mjs
mkdir -p assets/sfx
for name in typing click; do
  path=$(npx --yes hyperframes@0.10.29 media-use resolve --type sfx --intent "$name" --provider bundled --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);if(!j.ok||!j.path){console.error("no bundled sound for this name");process.exit(1)}console.log(j.path)})')
  cp "$path" "assets/sfx/$name.mp3"
  echo "assets/sfx/$name.mp3"
done
