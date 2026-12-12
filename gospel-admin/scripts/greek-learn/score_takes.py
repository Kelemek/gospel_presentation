#!/usr/bin/env python3
import json
import sys

VOWELS = set("aeiouyé")
LIMIT = 0.2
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


def passes(row):
    distance = row["distance"]
    nuclei = row["nuclei"]
    syllables = row["syllableCount"]
    joins = hiatus_joins(row["respellingPlain"])
    if distance > LIMIT:
        return False
    if not (syllables - joins <= nuclei <= syllables):
        return False
    if row["stressContradicted"]:
        return False
    return True


def normalize(ipa):
    return [MAP.get(token, token) for token in ipa.split() if token]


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


def analyze_audio(path):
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
        torch.set_num_threads(4)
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


def main():
    if len(sys.argv) < 2:
        sys.stderr.write("usage: score_takes.py --gate FILE | --normalize IPA | --check | --audio FILE\n")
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
        json.dump(analyze_audio(sys.argv[2]), sys.stdout)
        sys.stdout.write("\n")
        return
    sys.stderr.write("unknown flag\n")
    sys.exit(2)


if __name__ == "__main__":
    main()
