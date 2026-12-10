---
name: text-reel
description: Make a short animated text reel (9:16, about 20 seconds, bold type led by a pendulum that changes the words on every swing, a lamp reveal and animated steps, with a soundtrack composed from the motion and an optional voiceover that sets the pace) from one sentence, with no video editor, then save it to ReelGenie for review before it is posted to Instagram, TikTok or YouTube. Use when someone asks for a reel, a short, a motion graphics or kinetic type video, an animated announcement, or "a reel about X".
---

# Text reel

One sentence in, one finished vertical reel out. Every frame is HTML and CSS, moved by a GSAP timeline and rendered to MP4 by [HyperFrames](https://hyperframes.heygen.com) (open source, Apache-2.0). Nobody opens an editor. The reel is then saved to ReelGenie, where the person watches it on their phone and approves it before anything is posted.

Skill revision: `2026-12-10.7`. It needs Node.js 22 or newer and FFmpeg on the machine. Check with `node -v` and `ffmpeg -version`; if either is missing, say which and stop. The voice starter also needs `python3` with `venv`.

On a Linux machine or container, three more things:
- On ARM Linux, HyperFrames cannot download its own Chrome. Install the system one and point to it: `apt-get install -y chromium && export HYPERFRAMES_BROWSER_PATH=$(which chromium)`.
- In a container, Chrome needs shared memory: start it with `--shm-size=512m` or more.
- Rendering without a graphics card is slower: about a minute for a 22-second reel on a 4-core cloud machine, and several minutes in a small container.
- The voice starter's first run downloads the voice model (about 350 MB) from GitHub releases (`github.com/thewh1teagle/kokoro-onnx`) and caches it in `~/.cache/hyperframes/tts/`. If the network blocks that download, say so and offer the reel without a voice; do not retry in a loop.

## 1. Get the brief

You need four things. Take them from the request; ask one short question only for what is missing.

- **What it is about**, in one sentence.
- **Who it is for**, and the one thing they should do after watching.
- **The proof**: a real number, result, screen or quote. Never invent one. No proof means the reel makes a promise, not a claim.
- **The look**: brand colours and a handle, if they have them.

If ReelGenie is connected (`reelgenie_health` succeeds), read the workspace's saved profile with `list_reelgenie_workspaces` and `get_workspace_content_profile` first. It usually answers the second and fourth.

## 2. One thing moves, and it causes everything

This is what makes people keep watching, so decide it before the words.

One object is in motion for the whole reel: a ball. It never rests until the last frame. Nothing on screen changes on its own. The words change **because the pendulum's string passed over them**, the next line is lit **because the lamp swept across it**, a step appears **because the ball reached it**. After two swings the viewer has learned the rule and waits for the next one. That waiting is the reel.

- The pendulum does not pause between swings. A swing takes 1.1 seconds, which is the reading time for a two-line statement; shorten the words, not the swing.
- Each part gives the same ball a new job (pendulum, lamp, marker on a rail, the dot in the name), so the rule stays and the picture does not repeat.
- End by letting it stop. The stillness tells the viewer it is over.
- Words that fade or slide in by themselves break the rule. If you add a line, give the ball a reason to bring it.

## 3. Write the words

Write them before touching the file, and show them to the person in a short list. A reel is read, not heard: many people watch muted.

| Part | Seconds | What the ball does | Words |
| --- | --- | --- | --- |
| 1. Pendulum | 0 to 6.6 | Swings six times; each pass leaves the next statement behind the string, the last pass leaves the dark | Five statements of two lines, up to 13 characters a line. The first is the hook and is on screen at frame 0 |
| 2. Lamp | 6.6 to 11 | Flies up, lights a cone, sweeps it over the words, then lights the whole frame | One statement of three short lines |
| 3. How it works | 11 to 18.2 | Comes down a rail; each step appears when it arrives; it jumps onto the button | A title, three steps of two or three words, one small proof under each |
| 4. Close | 18.2 to 22 | Jumps up and lands as the dot in the name | A name with a dot in it, and one call to action |

- Cut words; never shrink the type to fit.
- The call to action is one thing the person can really do: "link in bio", "comment REEL", a URL. Ask which they use. "Comment REEL" only works if they have an auto-reply set up on that account.
- No tool names, file names or "draft" labels in the words, unless the tool is the subject of the reel.
- Never invent a number, a result or a screen. The proof under a step is what the person would really see.

## 4. Start from the starter

Copy `starter/` from this skill's folder to a new project folder and work there. It is a complete 22-second reel built on the rule above, so the motion, the timing, the safe areas and the sounds already work.

```bash
cp -R "<this skill's folder>/starter" ./my-reel && cd my-reel && sh get-sounds.sh
```

`get-sounds.sh` composes the soundtrack into `assets/score.wav` and copies two real sounds (typing, click) from HyperFrames' own bundled library into `assets/sfx/`. If the second part fails, delete those two `<audio>` tags and keep the score.

Then edit `index.html`:

1. **Statements**: the pendulum has two windows, `#mA` (everything left of the string) and `#mB` (everything right of it). Statements alternate between them: `#b1`, `#a2`, `#b3`, `#a4`, `#b5`, then `#aD` (the dark). `#a1` and `#b1` are the same hook in two colourings, so the first pass only recolours it. Change the text, keep the ids. Each window's words are swapped at the end of a swing, when that window is empty; the script's comments mark each swap.
2. **How the windows work**: each window turns with the string and its inner `.in` turns back by the same angle, so the edge follows the string while the words stay upright. Keep both tweens together if you change `SWING` or `ANGLE`. The lamp's `#cone` uses the same trick.
3. **Lamp words** are written twice, `#lt1` (inside the cone) and `#lt2` (shown once the frame is lit). Keep them identical.
4. **Steps**: text in `#s1` to `#s3` and the proofs `#u1`, `#u2-t`, `#u3`. `NODE` holds the three heights the ball stops at; `BX`, `BY` is where it lands on the button.
5. **Close**: `#name-a-t` and `#name-b-t` are the two halves of the name; `DX`, `DY` is where the ball lands as the dot between them. Snapshot the last second and move these until it sits like a full stop.
6. **Colours**: the three colours in `:root` and the defaults in `data-composition-variables` on `<html>`.
7. **Timing**: every move lands on a beat (one beat is 0.55 s; a swing is two beats). If you add or remove a swing or a step, move every later time in the script by whole beats, make the same change in `score.json`, and update both `data-duration` values and `duration` in `score.json`.

## 5. The soundtrack is written from the motion

The music is not a track laid under the reel. `score.mjs` synthesises it from `score.json`, a list of the reel's own moves, so each sound happens because something on screen happened. That is the same rule as the picture, and it is why the reel feels tight. Nothing is sampled or downloaded, so there is nothing to license.

- **The tempo is the pendulum.** A swing is two beats. The bass note and a bell land when the string crosses the words; the rush of air is loudest at the bottom of the swing and moves left and right with the ball.
- **The notes climb.** Each swing's bass note is higher than the last (`A1 A1 C2 D2 E2 G2`), so the opening builds without getting louder. Keep a rising line if you change the number of swings.
- **Then it drops.** A riser leads into the last swing, a low boom lands when the dark closes, and the lamp section is nearly empty: one soft chord that swells as the light sweeps. The quiet makes the next part hit.
- **The light brings the chord.** When the lamp fills the frame, a bright chord opens (`bloom`).
- **The steps have a groove.** Kick on each beat, a bell on each arrival that steps upward (`E5 G5 C6`), a three-note chime when the button is pressed.
- **It ends when the ball stops.** A rising glide follows the last jump and the final chord lands with the ball, then rings out.

Each line of `score.json` is one event: `swing`, `riser`, `boom`, `pad`, `bloom`, `groove`, `bell`, `chime`, `glide` or `final`, with its time `t` in seconds, and `gain` to make it louder or softer. After any timing change, edit the matching events and run `node score.mjs` again.

- **Mood** comes from the notes. The starter is in A minor resolving to C major (tense, then bright). For a calmer reel, lower `gain` on the `groove` and `boom` and keep the bells; for a harder one, raise the `groove` and shorten the bells' notes to a lower octave.
- **Check it by numbers**, since you cannot hear it: `ffmpeg -i reel.mp4 -af loudnorm=print_format=summary -f null -` should report about -16 to -14 LUFS and a true peak under -1 dBTP. To see that the events sit where the moves are: `ffmpeg -i assets/score.wav -lavfi showspectrumpic=s=1400x420 spec.png`.
- Say plainly to the person that the sound was composed and measured, not listened to, and ask them to listen once before posting.

## 5b. When the reel should speak: the voice starter

Use `starter-voice/` in place of `starter/` when the reel explains, teaches or advises (facts, tips, how something works), or when the person asks for a voiceover. Keep `starter/` for punchy announcements: its statements change every 1.1 seconds, faster than anyone can say them.

In the voice starter the voice sets the pace. A statement arrives on one swing, then the pendulum keeps passing over it while its line is spoken: on the second pass the key line takes the accent colour and the source line appears, and the statement only gives way when the line has finished. So every statement can be read in full, and the ball still never stops.

```bash
cp -R "<this skill's folder>/starter-voice" ./my-reel && cd my-reel && node voice.mjs
```

1. **Write each statement in `#facts`**, in order, the hook first: two lines of up to 13 characters, `class="key"` on the line that takes the accent, and an optional `<span class="src mono">` for the source of that statement.
2. **Write what the voice says** in `data-say` on each statement, on `#lt1` (the line in the lamp's light) and on `#close`. The voice says the statement in a full sentence; it does not read the screen word for word. One breath a line: about 8 to 12 words. A longer line holds its statement for more swings and makes the reel longer.
3. **Run `node voice.mjs`**. It speaks every line with HyperFrames' built-in local voice (no account), sets how many swings each statement stays, sets the reel's length, writes the `<audio>` tags, and rewrites the soundtrack so the music drops under each line. Run it again after any change to a `data-say`. It prints a table of when each line starts and how long it is.
4. **Choose the voice** with `--voice` (`af_heart`, `af_nova`, `am_adam`, `bf_emma`, `bm_george` and others; `npx hyperframes tts --list`) and the pace with `--speed` (1.0 to 1.1 reads well). Aim for a reel under 30 seconds; if the table shows more, cut words from the longest lines.
5. **Never edit `data-passes`, `data-extra`, `data-length`, the voice `<audio>` tags or `score.json` by hand** in this starter; `voice.mjs` writes them.
6. The words on screen must still carry the reel alone, because many people watch muted.

Content that makes health, money, legal or safety claims: check every claim against a named authority before writing it, put that authority in the statement's `src` line, keep the wording calm, put a sources line and "general information, not advice" in `#sources`, and give the person the list of claim and source. If a claim cannot be confirmed, leave it out.

`check` reports `rotation_pivot_drift` on `#mA` and `#mB` in this starter; that is the pendulum's windows turning about the pivot and is expected.

## 6. Rules the renderer depends on

HyperFrames renders by jumping to each frame on its own, so everything visible must depend only on the timeline's time.

- One paused timeline, registered last: `window.__timelines["main"] = tl`.
- Use `tl.fromTo(...)`, not `from` or `to` alone. No `Date.now()`, timers, unseeded `Math.random()`, network calls or `repeat: -1`.
- A timed element has `class="clip"`, `data-start` and `data-duration`. Never animate the `.clip` element's own `display` or `visibility`; animate a child.
- Set starting states once with `gsap.set` before the timeline, then give every later `fromTo` `immediateRender: false` (the starter's `later`), or a later move overwrites the first frame.
- Animate `x`, `y`, `scale`, `opacity`, `filter` and `clip-path`. Never `left`, `top`, `width` or `height`, and never put a CSS `transform` on something GSAP moves.
- Fonts that work by name: Archivo Black, Playfair Display, JetBrains Mono, Inter, Montserrat, Poppins, Oswald, Space Mono. HyperFrames carries these itself, but only in a few weights (Inter 400, 700 and 900; JetBrains Mono 400 and 700). Any other font or weight needs an `@font-face` pointing at a file in `assets/fonts/`, or it will look different from one machine to the next. Both starters already carry JetBrains Mono 500 this way (open licence, in the same folder); keep that folder when you copy a starter.
- Every `<audio>` has an `id`, and its sound has a cause on screen.
- Words stay inside the band the apps leave free on a 1080×1920 frame: below 168 px, above 1330 px, at least 120 px from the left and 180 px from the right.

## 7. Check it, then look at it

```bash
npx --yes hyperframes@0.10.29 check --json > check.json
npx --yes hyperframes@0.10.29 snapshot --at 0,0.55,1.65,2.75,4.95,6.05,7.5,8.7,10.5,12.5,15.5,17.6,21
```

- Fix every error in `check.json`, and every warning about text outside the safe area, overlapping text, low contrast or a line that is not on screen long enough to read. The two warnings about sub-compositions (`nested_structure_needs_subcomposition`, `timeline_track_too_dense`) are expected: the starter is one file on purpose. One low-contrast warning is also expected: `contrast_aa_failure` with a ratio of 1:1 during a swing, where the text colour and the background are the same dark colour. That is a statement being covered by the dark as the string passes over it, which is the effect. Any other low-contrast warning is real.
- Open the snapshot images and read them as a viewer would: spelling, line breaks, nothing cut off, the first frame already showing the hook, the ball sitting as the dot in the name at the end. Snapshot the middle of a swing too: old words on one side of the string, new on the other, both upright. Fix and repeat. Do not render a reel you have not looked at.

## 8. Render

```bash
npx --yes hyperframes@0.10.29 render --quality delivery --output reel.mp4
```

Confirm the file is 1080×1920 and as long as the root's `data-duration` (`ffprobe reel.mp4`). Pull two or three frames from the MP4 itself and look at them once more.

## 9. Save it to ReelGenie for review

Rendering is not posting. The reel goes to ReelGenie, the person watches the exact file on their phone, and only their approval sends it out.

1. `reelgenie_health`. If ReelGenie is not connected, say so, give them `https://reelgenie.app/claude`, and hand over `reel.mp4` as it is.
2. Write the caption: a first line that works on its own, one or two lines of context, the same call to action as the reel, and three to five relevant hashtags.
3. `begin_finished_video_post` → `get_finished_video_upload_url` → PUT the MP4 with `Content-Type: video/mp4` and `x-goog-if-generation-match: 0` → `finalize_finished_video_post`. The upload URL is secret: never print or store it.
4. Give the person the review link `https://reelgenie.app/app/posts/<post_id>` and stop. Publishing or scheduling needs their explicit yes to the exact accounts and time; the `reelgenie` skill has the steps.

## What to tell the person

Say what the reel says beat by beat, where the file is, that the sound was measured and not heard, and the review link. Never promise views, followers or growth.
