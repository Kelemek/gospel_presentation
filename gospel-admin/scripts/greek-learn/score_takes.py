#!/usr/bin/env python3
import json
import os
import sys

VOWELS = set("aeiouyé")
LIMIT = 0.2
ONE_EDIT_MAX_PHONEMES = 4
MAP = {
    "ɔ": "o",
    "oʊ": "o",
    "oː": "o",
    "ɑ": "a",
    "ɑː": "a",
    "aː": "a",
    "ɐ": "a",
    "æ": "a",
    "ʌ": "a",
    "ɹ": "r",
    "iː": "i",
    "ɪ": "i",
    "uː": "u",
    "ʊ": "u",
    "eɪ": "e",
    "ɛ": "e",
    "eː": "e",
    "g": "ɡ",
    "ð": "θ",
    "aɪ": "ai",
    "aʊ": "au",
    "ɔɪ": "oi",
    "oɪ": "oi",
    ("a", "ɪ"): "ai",
    ("a", "ʊ"): "au",
    ("ɔ", "ɪ"): "oi",
    ("e", "ɪ"): "e",
}


def hiatus_joins(text):
    parts = text.split("-")
    joins = 0
    for left, right in zip(parts, parts[1:]):
        if not left or not right:
            continue
        left_vowel = left[-1] in VOWELS or (
            left[-1] == "h" and len(left) > 1 and left[-2] in VOWELS
        )
        if left_vowel and right[0] in VOWELS:
            joins += 1
    return joins


def edit_distance(heard, expected):
    cols = len(expected) + 1
    prev = list(range(cols))
    for i, heard_token in enumerate(heard, start=1):
        cur = [i]
        for j, expected_token in enumerate(expected, start=1):
            swap = 0 if heard_token == expected_token else 1
            cur.append(
                min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + swap)
            )
        prev = cur
    return prev[-1]


def phoneme_distance(heard, expected):
    if not expected:
        return 0.0 if not heard else 1.0
    return edit_distance(heard, expected) / len(expected)


def distance_ok(distance, class_count):
    if distance <= LIMIT:
        return True
    if class_count is None or class_count < 1 or class_count > ONE_EDIT_MAX_PHONEMES:
        return False
    return distance * class_count <= 1 + 1e-9


def passes(row):
    distance = row["distance"]
    nuclei = row["nuclei"]
    syllables = row["syllableCount"]
    joins = hiatus_joins(row["respellingPlain"])
    if not distance_ok(distance, row.get("classCount")):
        return False
    if syllables - joins <= nuclei <= syllables:
        return True
    return abs(nuclei - syllables) <= 1


def normalize(ipa):
    raw = [token for token in ipa.split() if token]
    out = []
    index = 0
    while index < len(raw):
        if index + 1 < len(raw):
            pair = MAP.get((raw[index], raw[index + 1]))
            if pair is not None:
                out.append(pair)
                index += 2
                continue
        token = raw[index]
        out.append(MAP.get(token, token))
        index += 1
    return out


def cmd_gate(path):
    with open(path, encoding="utf-8") as handle:
        rows = json.load(handle)
    json.dump([passes(row) for row in rows], sys.stdout)
    sys.stdout.write("\n")


def cmd_normalize(ipa):
    json.dump(normalize(ipa), sys.stdout)
    sys.stdout.write("\n")


def cmd_check():
    missing = []
    for name in ("numpy", "torch", "transformers", "librosa", "parselmouth", "scipy"):
        try:
            __import__(name)
        except Exception:
            missing.append(name)
    if missing:
        sys.stderr.write("missing " + ",".join(missing) + "\n")
        sys.exit(1)
    sys.stdout.write("ok\n")


def configure_threads(threads):
    if getattr(configure_threads, "done", False):
        return
    count = max(1, int(threads))
    for key in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
        os.environ[key] = str(count)
    import torch

    torch.set_num_threads(count)
    try:
        torch.set_num_interop_threads(1)
    except Exception:
        pass
    configure_threads.done = True


def score_fields(result):
    return {
        "classes": result["classes"],
        "nuclei": result["nuclei"],
        "stress": result["stress"],
    }


def dump_line(payload):
    json.dump(payload, sys.stdout)
    sys.stdout.write("\n")
    sys.stdout.flush()


def analyze_audio(path):
    if os.environ.get("SCORE_TAKES_STUB") == "1":
        return {"classes": ["θ", "e"], "nuclei": 1, "stress": None}
    import numpy as np
    import librosa
    import torch
    import parselmouth
    from scipy.signal import find_peaks
    from transformers import (
        Wav2Vec2FeatureExtractor,
        Wav2Vec2ForCTC,
        Wav2Vec2PhonemeCTCTokenizer,
    )

    if not hasattr(analyze_audio, "model"):
        configure_threads(getattr(analyze_audio, "threads", 4))
        mid = "facebook/wav2vec2-xlsr-53-espeak-cv-ft"
        tokenizer = Wav2Vec2PhonemeCTCTokenizer.from_pretrained(mid, do_phonemize=False)
        extractor = Wav2Vec2FeatureExtractor.from_pretrained(mid)
        model = Wav2Vec2ForCTC.from_pretrained(mid).eval()
        analyze_audio.model = (tokenizer, extractor, model)

    audio, _sample_rate = librosa.load(path, sr=16000)
    intervals = librosa.effects.split(audio, top_db=35)
    trimmed = audio if len(intervals) == 0 else audio[intervals[0][0] : intervals[-1][1]]
    tokenizer, extractor, model = analyze_audio.model
    pad = np.zeros(4800, dtype=np.float32)
    features = extractor(
        np.concatenate([pad, trimmed, pad]),
        sampling_rate=16000,
        return_tensors="pt",
    )
    with torch.no_grad():
        ids = torch.argmax(model(features.input_values).logits, -1)
    ipa = tokenizer.batch_decode(ids)[0]
    sound = parselmouth.Sound(trimmed.astype(np.float64), 16000)
    pitch = sound.to_pitch(time_step=0.01)
    frequency = pitch.selected_array["frequency"]
    times = pitch.xs()
    intensity = sound.to_intensity()
    envelope = np.interp(times, intensity.xs(), intensity.values[0])
    envelope[frequency <= 0] = 0
    peaks, _props = find_peaks(envelope, distance=8, prominence=3)
    nuclei = [
        (float(frequency[peak]), float(envelope[peak]))
        for peak in peaks
        if frequency[peak] < 450 and envelope[peak] > 70
    ]
    stress = None
    if nuclei:
        stress = int(np.argmax([energy + 0.05 * hz for hz, energy in nuclei]))
    return {"classes": normalize(ipa), "nuclei": len(nuclei), "stress": stress}


def cmd_serve(threads):
    count = max(1, int(threads))
    analyze_audio.threads = count
    for key in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
        os.environ[key] = str(count)
    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        try:
            request = json.loads(line)
        except json.JSONDecodeError:
            dump_line({"id": None, "error": "invalid json"})
            continue
        if not isinstance(request, dict):
            dump_line({"id": None, "error": "invalid json"})
            continue
        ident = request.get("id")
        audio = request.get("audio")
        try:
            if not isinstance(audio, str) or not audio:
                raise ValueError("audio path required")
            payload = score_fields(analyze_audio(audio))
            payload["id"] = ident
            dump_line(payload)
        except Exception as exc:
            dump_line({"id": ident, "error": str(exc)})


def cmd_parity():
    env = os.environ.copy()
    env["SCORE_TAKES_STUB"] = "1"
    script = os.path.abspath(__file__)
    audio = subprocess_run([sys.executable, script, "--audio", "fixture"], env)
    serve = subprocess_serve([sys.executable, script, "--serve", "--threads", "1"], env)
    cli = json.loads(audio)
    got = json.loads(serve)
    body = score_fields(got)
    if json.dumps(body) != json.dumps(cli):
        sys.stderr.write("serve score diverged from --audio\n")
        sys.exit(1)
    if audio.strip() != json.dumps(cli):
        sys.stderr.write("cli json was not canonical\n")
        sys.exit(1)
    sys.stdout.write("ok\n")


def subprocess_run(argv, env):
    import subprocess

    done = subprocess.run(argv, capture_output=True, text=True, env=env, check=False)
    if done.returncode != 0:
        sys.stderr.write(done.stderr)
        sys.exit(done.returncode or 1)
    return done.stdout


def subprocess_serve(argv, env):
    import subprocess

    proc = subprocess.Popen(
        argv,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env=env,
    )
    assert proc.stdin is not None
    assert proc.stdout is not None
    proc.stdin.write(json.dumps({"id": "1", "audio": "fixture"}) + "\n")
    proc.stdin.close()
    line = proc.stdout.readline()
    code = proc.wait(timeout=30)
    if code != 0:
        err = proc.stderr.read() if proc.stderr is not None else ""
        sys.stderr.write(err)
        sys.exit(code or 1)
    return line


def serve_threads(argv):
    if len(argv) == 2:
        return 1
    if len(argv) == 4 and argv[2] == "--threads":
        try:
            threads = int(argv[3])
        except ValueError:
            sys.exit(2)
        if threads < 1:
            sys.exit(2)
        return threads
    sys.exit(2)


def main():
    if len(sys.argv) < 2:
        sys.stderr.write(
            "usage: score_takes.py --gate FILE | --normalize IPA | --check | --audio FILE | --serve [--threads N] | --parity\n"
        )
        sys.exit(2)
    flag = sys.argv[1]
    if flag == "--check":
        cmd_check()
        return
    if flag == "--gate":
        if len(sys.argv) < 3:
            sys.exit(2)
        cmd_gate(sys.argv[2])
        return
    if flag == "--normalize":
        if len(sys.argv) < 3:
            sys.exit(2)
        cmd_normalize(sys.argv[2])
        return
    if flag == "--audio":
        if len(sys.argv) < 3:
            sys.exit(2)
        dump_line(score_fields(analyze_audio(sys.argv[2])))
        return
    if flag == "--serve":
        cmd_serve(serve_threads(sys.argv))
        return
    if flag == "--parity":
        cmd_parity()
        return
    sys.stderr.write("unknown flag\n")
    sys.exit(2)


if __name__ == "__main__":
    main()
