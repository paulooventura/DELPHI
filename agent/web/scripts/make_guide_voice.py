"""Cut the Pythia guide clips (Kokoro-82M ONNX q8, af_bella) for Pneuma Mundi.

Settings follow HOMEBASE/staging/delphi/PYTHIA-VOICE.md section 6.3, with one fix (Dec 2 2026):
IPA overrides carry the stress mark on the vowel (dˈɛlfI), the way misaki writes its own words.
A stress mark at the start of a word (ˈdɛlfI) was voiced as a schwa: "a Delphi", "a Pythia".

usage: python make_guide_voice.py <out_dir> [id ...]
"""
import json, os, re, subprocess, sys, difflib
import numpy as np, soundfile as sf, onnxruntime as ort
from misaki import en

M = os.environ.get("KOKORO_DIR", r"I:/PVP/homebase-index/models/kokoro-onnx")
SR = 24000
SPEED = 0.92
GAP = 0.70
POST = ("asetrate=24000*0.917004,aresample=24000,atempo=1.090508,highpass=f=75,"
        "bass=g=2.5:f=140:w=0.7,equalizer=f=6500:t=q:w=1.2:g=-2.0,"
        "acompressor=threshold=-22dB:ratio=2.5:attack=20:release=180:knee=6")

IPA = {
    "Delphi": "dˈɛlfI",
    "Laniakea": "lˌɑniəkˈAə", "Parnassus": "pɑɹnˈæsəs", "Pneuma": "nˈumə", "Castalian": "kæstˈAliən",
    "Pythia": "pˈɪθiə", "pelanos": "pˈɛlənɑs", "Aether": "ˈiθəɹ", "Heliodrome": "hˈiliədɹˌOm",
    "Mouseion": "mjuzˈiən", "Agon": "ˈæɡɑn", "Psyche": "sˈIki", "Omphalos": "ˈɑmfəlɑs",
    "verified": "vˈɛɹəfˌId", "Adyton": "ˈædɪtˌɑn", "Orisha": "ˌɔɹɪʃˈɑ",
}

# id -> list of segments (each spoken with GAP silence between). Displayed text = " ".join(segments).
LINES = {
    "guide.01.pythia": [
        "Arriving at Delphi.",
        "Pilgrims travelled for days, by road or by sea, to reach Delphi on the slopes of Parnassus. The oracle spoke only on set days, it's said once a month, so many waited their turn.",
        "You've arrived too: Pneuma is a living map of the sky and of time.",
    ],
    "guide.02.pythia": [
        "The Castalian spring.",
        "Before going up, pilgrims purified themselves at the Castalian spring, washing their hands and hair. It's said the Pythia bathed there too before she spoke.",
        "Pause here. A clear mind and one honest question are all you need to bring.",
    ],
    "guide.03.pythia": [
        "The Sacred Way.",
        "The Sacred Way wound uphill past treasuries and gifts from many cities to the temple of Apollo. At its entrance was carved: Know thyself.",
        "Pneuma's chambers line your way: Aether's sky, Heliodrome's clock, Mouseion's learning, Agon's gathering, and Psyche, your own chart, kept on this device.",
    ],
    "guide.04.pythia": [
        "The offering.",
        "To consult the oracle, pilgrims offered a sacred cake, the pelanos, at the altar as their fee. A goat was sprinkled with cold water; if it trembled, the day was right and the question could be asked.",
        "Here you bring attention and a question, nothing more. A Cast reading is a mirror to reflect with, not a prediction.",
    ],
    "pronaos.1.pythia": [
        "This is the Omphalos, the centre of the world.",
        "Above it, carved at Delphi: Know thyself.",
    ],
    "pronaos.2.pythia": [
        "The gem is a compass.",
        "Above, Aether, the living sky. To the right, Heliodrome, the clocks of the world. Below, Agon, the gathering. To the left, Mouseion, the library.",
        "Hold the gem and drag toward a door, or tap a silver bow.",
    ],
    "pronaos.3.pythia": [
        "Tap the centre to meet yourself.",
        "Psyche reads who you are. What you enter stays on this device, unless you turn on encrypted backup.",
    ],
    # Store demo: what a locked room holds, ending on the choice (Paulo, 2026-12-02).
    "preview.aether.pythia": [
        "Aether, the living sky.",
        "Hold up your phone and the real heavens appear where they truly are: planets, stars, satellites and aircraft, named as you point. Pull back into the Orrery to watch the solar system turn, or fly down to the Earth itself.",
        "Aether opens with the full temple.",
    ],
    "preview.psyche.pythia": [
        "Psyche, your own chart.",
        "Enter the day and place you were born, and the moment you arrived is read across the world's calendars, folded into the chord of now. It stays on your device.",
        "Psyche opens with the full temple.",
    ],
    "preview.cast.pythia": [
        "The divinations.",
        "Draw from the tarot, toss the coins of the I Ching, pull a rune, or cast the cowries of the Orisha, each by true chance and each in its own way. A cast is a mirror to reflect with, not a prediction.",
        "The divinations open with the full temple.",
    ],
    "preview.instruments.pythia": [
        "The Treasury's instruments.",
        "The Atlas of the world's calendars, the senses of your device, and why this chord sounds as it does.",
        "They open with the full temple.",
    ],
    # Agon: how to find your way, on first entry (also from a shared /agon link).
    "agon.guide.pythia": [
        "Welcome to Agon, the gathering.",
        "Venues, promoters, backers and crew show themselves here. Choose the box that fits you, and fill in a short form to enroll. Nothing is shared until you send it.",
        "Privacy. After you send the form, we keep your answers to review the enrollment and to reach you for work. Email and phone stay private. If you are approved, the directory can show your name, city, headline, about, and link. An anonymous backer shows only as Anonymous backer. Nothing is sold, and this form never asks for a social security number, a tax form, or bank details. The Privacy link opens the full page.",
        "To bring someone in, tap Share this link. The guide button plays this again.",
    ],
}


# The guided tour (public/agon-tour.json) is the single source for its spoken lines: one clip per part.
_TOUR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "agon-tour.json")
if os.path.exists(_TOUR):
    for _c in json.load(open(_TOUR, encoding="utf-8"))["clips"]:
        LINES[f"agon.tour.{_c['id']}.pythia"] = [_s["t"] for _s in _c["segments"]]


# The room guides (lib/roomGuideSteps.json): one clip per step, title then text. They need no word timings.
_ROOMS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib", "roomGuideSteps.json")
for _room, _steps in json.load(open(_ROOMS, encoding="utf-8")).items():
    for _n, _s in enumerate(_steps, 1):
        LINES[f"room.{_room}.{_n}.pythia"] = [_s["title"] if _s["title"][-1] in ".?!" else _s["title"] + ".", _s["text"]]


def mark(text):
    for word, ipa in IPA.items():
        text = re.sub(rf"\b{word}\b", f"[{word}](/{ipa}/)", text)
    return text


def main():
    out = sys.argv[1]
    ids = sys.argv[2:] or list(LINES)
    vocab = json.load(open(f"{M}/base/config.json", encoding="utf-8"))["vocab"]
    voice = np.fromfile(f"{M}/voices/af_bella.bin", dtype=np.float32).reshape(-1, 1, 256)
    sess = ort.InferenceSession(f"{M}/onnx/model_quantized.onnx")
    g2p = en.G2P(trf=False, british=False, fallback=None)
    asr = None
    if any(not lid.startswith("room.") for lid in ids):
        from faster_whisper import WhisperModel
        asr = WhisperModel("base.en", device="cpu", compute_type="int8", local_files_only=True)
    report = []
    for lid in ids:
        segs = LINES[lid]
        audio = []
        for i, seg in enumerate(segs):
            ps, _ = g2p(mark(seg))
            if "❓" in ps:
                raise SystemExit(f"{lid}: unknown word in {ps!r}")
            toks = [vocab[c] for c in ps if c in vocab]
            assert len(toks) <= 510, (lid, len(toks))
            ref = voice[len(toks)]
            wav = sess.run(None, {"input_ids": np.array([[0, *toks, 0]], dtype=np.int64),
                                  "style": ref, "speed": np.array([SPEED], dtype=np.float32)})[0][0]
            if i:
                audio.append(np.zeros(int(GAP * SR), dtype=np.float32))
            audio.append(wav.astype(np.float32))
        raw = os.path.join(out, "_raw.wav")
        sf.write(raw, np.concatenate(audio), SR)
        stem = lid.replace(".", "-")
        dst = os.path.join(out, f"{stem}.m4a")
        # Two-pass loudnorm to -20 LUFS / -1 dBTP: every clip lands at the same level.
        p1 = subprocess.run(["ffmpeg", "-hide_banner", "-y", "-i", raw, "-af",
                             POST + ",loudnorm=I=-20:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                            capture_output=True, text=True).stderr
        m = json.loads(p1[p1.rindex("{"):p1.rindex("}") + 1])
        ln = (f"loudnorm=I=-20:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
              f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-af", POST + "," + ln,
                        "-ar", "48000", "-ac", "1", "-c:a", "aac", "-b:a", "64k", dst], check=True)
        chk = subprocess.run(["ffmpeg", "-hide_banner", "-i", dst, "-af", "ebur128=peak=true", "-f", "null", "-"],
                             capture_output=True, text=True).stderr
        lufs = re.findall(r"I:\s+(-?[\d.]+) LUFS", chk)[-1]
        peak = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", chk)[-1]
        if lid.startswith("room."):
            secs = sum(len(a) for a in audio) / SR
            report.append(f"{stem}: {secs:.2f}s  {lufs} LUFS  peak {peak} dBFS\n  {' | '.join(g2p(mark(x))[0] for x in segs)}")
            os.remove(raw)
            continue
        # Word timings: Whisper timestamps mapped onto the displayed words.
        text = " ".join(segs)
        shown = text.split()
        segs_asr, info = asr.transcribe(dst, word_timestamps=True, language="en")
        heard = [w for s in segs_asr for w in s.words]
        norm = lambda w: re.sub(r"[^a-z']", "", w.lower())
        sm = difflib.SequenceMatcher(a=[norm(w) for w in shown], b=[norm(w.word) for w in heard], autojunk=False)
        times = [None] * len(shown)
        for tag, a0, a1, b0, b1 in sm.get_opcodes():
            if tag == "equal" or (tag == "replace" and a1 - a0 == b1 - b0):
                for k in range(a1 - a0):
                    times[a0 + k] = (heard[b0 + k].start, heard[b0 + k].end)
        # Fill gaps by interpolating between known neighbours.
        dur = float(info.duration)
        i = 0
        while i < len(times):
            if times[i] is None:
                j = i
                while j < len(times) and times[j] is None:
                    j += 1
                lo = times[i - 1][1] if i else 0.0
                hi = times[j][0] if j < len(times) else dur
                step = (hi - lo) / (j - i)
                for k in range(i, j):
                    times[k] = (lo + step * (k - i), lo + step * (k - i + 1))
                i = j
            i += 1
        # Whisper sometimes stamps a function word with start == end, or clips it
        # into the pause before it. Give each word a visible slice without
        # crossing the next word.
        MIN_W = 0.12
        for i, t in enumerate(times):
            s, e = t
            prev_e = times[i - 1][1] if i else 0.0
            nxt_s = times[i + 1][0] if i + 1 < len(times) else dur
            nxt_e = times[i + 1][1] if i + 1 < len(times) else dur
            if e < s:
                e = s
            if s - prev_e > 0.05 and e - s < MIN_W:
                s = max(prev_e, e - MIN_W)
            if e - s < MIN_W and nxt_e - nxt_s > MIN_W:
                give = min(MIN_W - (e - s), (nxt_e - nxt_s) * 0.45)
                e = s + (e - s) + give
                times[i + 1] = (e, nxt_e)
                nxt_s = e
            if e > nxt_s:
                e = nxt_s
            if e < s:
                e = s
            times[i] = (s, e)
        words = [{"w": re.sub(r"^[^\w']+|[^\w']+$", "", w) or w, "s": round(t[0], 2), "e": round(t[1], 2)}
                 for w, t in zip(shown, times)]
        json.dump({"id": lid, "text": text, "duration": round(dur, 3), "words": words},
                  open(os.path.join(out, f"{stem}.words.json"), "w", encoding="utf-8"), indent=2, ensure_ascii=False)
        matched = sum(1 for tag, a0, a1, *_ in sm.get_opcodes() if tag == "equal" for _ in range(a1 - a0))
        heard_txt = " ".join(w.word.strip() for w in heard)
        report.append(f"{stem}: {dur:.2f}s  {lufs} LUFS  peak {peak} dBFS  words {matched}/{len(shown)} matched\n  heard: {heard_txt}")
        os.remove(raw)
    print("\n".join(report))


if __name__ == "__main__":
    main()
