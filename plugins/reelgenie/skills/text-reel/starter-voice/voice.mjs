// Speaks every data-say line in index.html, then fits the reel to the voice:
//   - assets/voice/NN.wav        one file per line (HyperFrames' built-in local voice, no account)
//   - index.html                 data-passes / data-extra / data-length, both data-duration values, the <audio> block
//   - score.json + score.wav     the soundtrack for the new length, lowered under each line
// Run again after changing any data-say text:  node voice.mjs [--voice af_heart] [--speed 1]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { createHash } from "node:crypto";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const VOICE = arg("voice", "af_heart"), SPEED = arg("speed", "1"), SWING = 1.1, BEAT = 0.55;
const here = (p) => new URL(p, import.meta.url);
let html = readFileSync(here("./index.html"), "utf8");
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");

// Lines in document order: every statement in #facts, then the lamp line (#lt1), then the close (#close).
const tags = [...html.matchAll(/<(p|div)\b[^>]*\bdata-say="([^"]*)"[^>]*>/g)].map((m) => ({ tag: m[0], say: unesc(m[2]) }));
const lamp = tags.find((t) => /id="lt1"/.test(t.tag)), close = tags.find((t) => /id="close"/.test(t.tag));
const facts = tags.filter((t) => t !== lamp && t !== close);
if (!lamp || !close || facts.length < 2) throw new Error("index.html needs data-say on at least two statements, on #lt1 and on #close");

mkdirSync(here("./assets/voice/"), { recursive: true });
const wavSeconds = (file) => { const b = readFileSync(file); let o = 12; while (o < b.length - 8) { const id = b.toString("ascii", o, o + 4), n = b.readUInt32LE(o + 4); if (id === "data") return n / b.readUInt32LE(28); o += 8 + n + (n % 2); } throw new Error(`no audio data in ${file}`); };
// HyperFrames' voice needs two Python packages. If they are missing, install them once into a private
// environment under ~/.cache/text-reel and point HyperFrames at it; nothing is installed system-wide.
const VENV = `${homedir()}/.cache/text-reel/voice-venv`, VPY = `${VENV}/bin/python`;
const run = (text, raw, env) => spawnSync("npx", ["--yes", "hyperframes@0.10.29", "tts", text, "--voice", VOICE, "--speed", SPEED, "--output", raw, "--json"], { encoding: "utf8", env });
function tts(text, raw) {
  const env = existsSync(VPY) ? { ...process.env, HYPERFRAMES_PYTHON: VPY } : process.env;
  let r = run(text, raw, env);
  if (r.status !== 0 && /kokoro-onnx/.test(r.stdout + r.stderr) && !existsSync(VPY)) {
    console.log("voice: installing the voice model's Python packages (first run only)…");
    execFileSync("python3", ["-m", "venv", VENV], { stdio: "inherit" });
    execFileSync(VPY, ["-m", "pip", "install", "--quiet", "kokoro-onnx", "soundfile"], { stdio: "inherit" });
    r = run(text, raw, { ...process.env, HYPERFRAMES_PYTHON: VPY });
  }
  if (r.status !== 0) throw new Error(`voice: could not speak "${text}"\n${(r.stdout + r.stderr).trim().split("\n").slice(-4).join("\n")}`);
}
function speak(text, n) {
  const key = createHash("sha1").update(`${VOICE}|${SPEED}|${text}`).digest("hex").slice(0, 10);
  const out = here(`./assets/voice/${String(n).padStart(2, "0")}-${key}.wav`).pathname;
  if (!existsSync(out)) {
    const raw = out.replace(/\.wav$/, ".raw.wav");
    tts(text, raw);
    // Same loudness for every line, and the sample rate the renderer mixes at.
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-af", "loudnorm=I=-15:TP=-1.5:LRA=11", "-ar", "44100", "-ac", "2", out]);
  }
  return { file: `assets/voice/${out.split("/").pop()}`, d: wavSeconds(out) };
}
const all = [...facts, lamp, close].map((t, i) => ({ ...t, ...speak(t.say, i + 1) }));

// A statement stays for whole swings: one to arrive, then as many as the line needs (at least two in all).
const LEAD = 0.3;
// A line may run into the first 0.2 s of the next swing, before the next line starts.
facts.forEach((f, i) => { f.passes = Math.max(2, Math.ceil((all[i].d + 0.1) / SWING)); });
const passes = facts.reduce((a, f) => a + f.passes, 0) + 1; // + the pass that brings the dark
const T2 = passes * SWING;
const lampV = all[facts.length], closeV = all[facts.length + 1];
const extra = Math.max(0, Math.ceil((1.0 + lampV.d + 0.4 - 4.4) / SWING)) * SWING;
const T3 = +(T2 + 4.4 + extra).toFixed(2);
const length = Math.max(5.5, Math.ceil((0.5 + closeV.d + 0.8) / SWING) * SWING);
const END = +(T3 + length).toFixed(2);

const setAttr = (tag, name, value) => (new RegExp(`\\b${name}="[^"]*"`).test(tag) ? tag.replace(new RegExp(`\\b${name}="[^"]*"`), `${name}="${value}"`) : tag.replace(/>$/, ` ${name}="${value}">`));
const swap = (t, name, value) => { const next = setAttr(t.tag, name, value); html = html.replace(t.tag, next); t.tag = next; };
facts.forEach((f) => swap(f, "data-passes", f.passes));
swap(lamp, "data-extra", extra.toFixed(2)); swap(close, "data-length", length.toFixed(2));
html = html.replace(/(id="(?:root|stage)"[^>]*\bdata-duration=")[^"]*"/g, `$1${END}"`).replace(/(<audio id="score"[^>]*\bdata-duration=")[^"]*"/, `$1${END}"`);

let t = 0; const cues = [];
facts.forEach((f, i) => { cues.push({ ...all[i], t: +(t + LEAD).toFixed(2) }); t += f.passes * SWING; });
cues.push({ ...lampV, t: +(T2 + 1.0).toFixed(2) }, { ...closeV, t: +(T3 + 0.5).toFixed(2) });
const audio = cues.map((c, i) => `      <audio id="voice-${i + 1}" class="clip" src="${c.file}" data-start="${c.t}" data-duration="${c.d.toFixed(2)}" data-track-index="${20 + (i % 2)}" data-volume="1"></audio>`).join("\n");
if (!/<!-- voice:start -->[\s\S]*<!-- voice:end -->/.test(html)) throw new Error("index.html lost its <!-- voice:start --> / <!-- voice:end --> markers");
html = html.replace(/<!-- voice:start -->[\s\S]*<!-- voice:end -->/, `<!-- voice:start -->\n${audio}\n      <!-- voice:end -->`);
writeFileSync(here("./index.html"), html);

// The soundtrack: each statement has its own bass note, climbing; the rest follows the picture.
const ROOTS = ["A1", "C2", "D2", "E2", "G2", "A2"], events = []; let k = 0;
facts.forEach((f, i) => { for (let j = 0; j < f.passes; j++, k++) events.push({ type: "swing", t: +(k * SWING).toFixed(2), d: SWING, from: k % 2 ? -1 : 1, note: ROOTS[Math.min(i, ROOTS.length - 1)], gain: j ? 0.75 : 1 }); });
events.push({ type: "swing", t: +(k * SWING).toFixed(2), d: SWING, from: k % 2 ? -1 : 1, note: "G2" },
  { type: "riser", t: +(T2 - 1.4).toFixed(2), d: 1.4 }, { type: "boom", t: T2, gain: 0.8 },
  { type: "bell", t: +(T2 + BEAT).toFixed(2), note: "E5", gain: 0.7 },
  { type: "pad", t: +(T2 + BEAT).toFixed(2), d: 2.45, notes: ["F3", "A3", "C4", "E4"], swell: 0.8, gain: 2.4 },
  { type: "bloom", t: +(T2 + 3.0).toFixed(2), notes: ["C4", "G4", "D5", "E5", "G5"] },
  { type: "pad", t: +(T2 + 3.0).toFixed(2), d: +(T3 - T2 - 3.0).toFixed(2), notes: ["C3", "G3", "E4"], swell: 0.05, gain: 1.8 },
  { type: "glide", t: +(T3 + 0.2).toFixed(2), d: 0.9, from: "C4", to: "C6", gain: 1.6 },
  { type: "final", t: +(T3 + 1.1).toFixed(2), notes: ["C4", "G4", "E5", "C6"], gain: 1.5 });
writeFileSync(here("./score.json"), JSON.stringify({ bpm: 109.09, duration: END, duckTo: 0.4, duck: cues.map((c) => ({ t: c.t, d: +c.d.toFixed(2) })), events }, null, 1));
execFileSync("node", [here("./score.mjs").pathname], { stdio: "inherit" });

console.log(`\nvoice ${VOICE}  speed ${SPEED}  reel ${END}s  (${passes} swings, dark at ${T2.toFixed(1)}s, close at ${T3}s)`);
cues.forEach((c, i) => console.log(`${String(i + 1).padStart(2)}  ${c.t.toFixed(2).padStart(6)}s  ${c.d.toFixed(2)}s  ${i < facts.length ? facts[i].passes + " swings" : i === facts.length ? "lamp" : "close"}  ${c.say}`));
