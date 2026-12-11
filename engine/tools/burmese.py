#!/usr/bin/env python3
"""Burmese (Myanmar) helpers for the stick-figure video engine.  Only used in Burmese mode ("lang": "my").

Runs with any Python 3.9+. On first use it creates its own virtualenv in engine/.burmese/venv
(Python 3.12 via `uv` when available) and installs only what the chosen sub-command needs.
Models download once into engine/.burmese/models (override with BURMESE_HOME).

  python tools/burmese.py setup [--with tts,align,raj,nara-sar]   pre-install deps/models
  python tools/burmese.py tts   --text "..." --out gen/x [--voice shoon]        Nara Mini v1 voice -> x.wav
  python tools/burmese.py align --audio x.mp3 --text "..." --out x.words.json  syllable timings (Myanmar ASR, CTC)
  python tools/burmese.py align --jobs jobs.json                               batch: [{audio,text,out}]
  python tools/burmese.py asr   <audio> [--model auto|raj-0.6b|raj-1.7b|nara-sar|myanmar-asr] [--words out.json]
  python tools/burmese.py check <slug> [--model ...]   transcribe every scene's voice and compare to the script
  python tools/burmese.py syllables "..."             show the syllable split used for captions

Models (all Apache-2.0, see CREDITS.md):
  myanmar-asr  freococo/myanmar_asr      23.8M Conformer CTC, syllable output -> caption timing (forced alignment)
  raj-0.6b     aungzaythant/Raj-0.6B      Qwen3-ASR fine-tune, Burmese+English, GGUF via llama.cpp -> transcript QA
  raj-1.7b     aungzaythant/Raj-1.7B      bigger/more accurate Raj, same runtime (slower; ~2.2 GB)
  nara-sar     YeeNyunn/nara-sar          omniASR-CTC-300M fine-tune, ONNX int8 on CPU -> transcript QA
  nara-mini    YeeNyunn/nara-mini-v1      Kokoro-based Burmese TTS, 4 voices, ONNX on CPU -> offline voice-over
"""
from __future__ import annotations

import json
import os
import platform
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ENGINE = HERE.parent
HOME = Path(os.environ.get("BURMESE_HOME", ENGINE / ".burmese")).resolve()
VENV = HOME / "venv"
MODELS = HOME / "models"
IS_WIN = os.name == "nt"
VPY = VENV / ("Scripts/python.exe" if IS_WIN else "bin/python")


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# --------------------------------------------------------------------------- syllables (stdlib only)
# Burmese has no spaces between words. Captions are timed per SYLLABLE (the unit the Myanmar ASR
# model also uses) and grouped per space-separated phrase, so write narration with a space between
# phrases. Classic sylbreak rule (Ye Kyaw Thu): break before a consonant unless it is stacked
# (preceded by U+1039) or killed (followed by asat U+103A / U+1039), and before independent vowels,
# digits, punctuation and Latin chunks.
_CONS = "\u1000-\u1021"
_OTHER = "\u1023-\u102a\u103f\u104c-\u104f\u104a\u104b"
_BREAK = re.compile(r"((?<!\u1039)[" + _CONS + r"](?!\u1037?[\u103a\u1039])|[" + _OTHER + r"]|[\u1040-\u1049]+|[A-Za-z0-9]+)")
_PUNCT = "\u104a\u104b"  # ၊ ။


def syllables(phrase: str) -> list[str]:
    s = _BREAK.sub(lambda m: "\x00" + m.group(1), phrase.strip())
    parts = [p for p in s.split("\x00") if p.strip()]
    out: list[str] = []
    for p in parts:  # glue punctuation (and stray marks) onto the previous syllable
        if out and (all(c in _PUNCT + "!?.,\"' " for c in p) or not re.match(r"[\u1000-\u102a\u103f-\u1049A-Za-z0-9]", p)):
            out[-1] += p
        else:
            out.append(p)
    return out


def tokens_for(text: str) -> list[dict]:
    """[{t, j}] syllable tokens; j=True means 'glued to previous token' (same phrase, no space)."""
    toks = []
    for phrase in text.split():
        for i, syl in enumerate(syllables(phrase)):
            toks.append({"t": syl, "j": i > 0})
    return toks


def bare(s: str) -> str:
    return re.sub(r"[\s\u104a\u104b.,!?\"'()\[\]-]", "", s)


# --------------------------------------------------------------------------- environment bootstrap
DEPS = {
    "base": ["numpy>=1.26,<3", "soundfile>=0.12", "soxr>=0.3", "huggingface_hub>=0.24"],
    "tts": ["onnxruntime>=1.20", "phonemizer-fork==3.3.2", "espeakng-loader==0.2.4"],
    "tts-en": ["misaki==0.9.4"],  # only for English words inside Burmese text; needs Python <= 3.12
    "align": ["torch", "safetensors>=0.4"],
    "nara-sar": ["onnxruntime>=1.20"],
    "raj": [],  # llama.cpp binary, fetched separately
}


def in_venv() -> bool:
    return Path(sys.prefix).resolve() == VENV.resolve()


def ensure_venv():
    if in_venv():
        return
    if not VPY.exists():
        HOME.mkdir(parents=True, exist_ok=True)
        log(f"[burmese] creating Python env in {VENV} (one time)...")
        uv = shutil.which("uv")
        ok = False
        if uv:
            ok = subprocess.run([uv, "venv", "-q", "--python", "3.12", str(VENV)]).returncode == 0
        if not ok:
            if sys.version_info < (3, 9):
                sys.exit("Python 3.9+ is needed (3.10-3.12 recommended). Install it, or install uv: https://docs.astral.sh/uv/")
            subprocess.check_call([sys.executable, "-m", "venv", str(VENV)])
    os.execv(str(VPY), [str(VPY), str(Path(__file__).resolve()), *sys.argv[1:]])


def pip_install(pkgs: list[str], index: str | None = None):
    if not pkgs:
        return
    uv = shutil.which("uv")
    if uv:
        cmd = [uv, "pip", "install", "-q", "--python", str(VPY), *pkgs]
    else:
        cmd = [str(VPY), "-m", "pip", "install", "-q", "--disable-pip-version-check", *pkgs]
    if index:
        cmd += ["--index-url", index]
    log(f"[burmese] installing {' '.join(pkgs)} ...")
    subprocess.check_call(cmd)


def need(group: str):
    mark = HOME / f".deps-{group}"
    if mark.exists():
        return
    if not (HOME / ".deps-base").exists():
        pip_install(DEPS["base"])
        (HOME / ".deps-base").write_text("ok")
    if group == "align":
        try:
            import torch  # noqa: F401
        except ImportError:
            # CPU wheels on Linux without an NVIDIA GPU (avoids a ~2 GB CUDA download)
            gpu = shutil.which("nvidia-smi") is not None
            index = "https://download.pytorch.org/whl/cpu" if sys.platform.startswith("linux") and not gpu else None
            pip_install(["torch"], index)
        pip_install(["safetensors>=0.4"])
    elif group == "tts":
        pip_install(DEPS["tts"])
        if sys.version_info < (3, 13):
            try:
                pip_install(DEPS["tts-en"])
            except subprocess.CalledProcessError:
                log("[burmese] note: misaki not installed; English words inside Burmese text may be skipped by Nara Mini")
        else:
            log("[burmese] note: Python >= 3.13, misaki unavailable; keep Nara Mini text Burmese-only (or install uv for Python 3.12)")
    elif group != "base":
        pip_install(DEPS.get(group, []))
    mark.write_text("ok")


# --------------------------------------------------------------------------- models
REGISTRY = {
    "myanmar-asr": {"repo": "freococo/myanmar_asr", "ignore": ["checkpoints/*", "*.mp3"], "search": "myanmar_asr", "author": "freococo"},
    "nara-sar": {"repo": "YeeNyunn/nara-sar", "ignore": ["model.safetensors", "onnx/acoustic-fp32.onnx"], "search": "nara-sar", "author": "YeeNyunn"},
    "nara-mini": {"repo": "YeeNyunn/nara-mini-v1", "search": "nara-mini", "author": "YeeNyunn"},
    "raj-0.6b": {"repo": "aungzaythant/Raj-0.6B", "files": ["gguf/Raj-0.6B-Q8_0.gguf", "gguf/mmproj-Raj-0.6B-Q8_0.gguf"], "search": "Raj-0.6B", "author": "aungzaythant"},
    "raj-1.7b": {"repo": "aungzaythant/Raj-1.7B", "files": ["gguf/Raj-1.7B-Q8_0.gguf", "gguf/mmproj-Raj-1.7B-Q8_0.gguf"], "search": "Raj-1.7B", "author": "aungzaythant"},
}


class ModelUnavailable(RuntimeError):
    pass


def hf_search(term: str) -> list[str]:
    import urllib.parse
    import urllib.request
    try:
        url = "https://huggingface.co/api/models?limit=10&search=" + urllib.parse.quote(term)
        return [m["id"] for m in json.load(urllib.request.urlopen(url, timeout=20))]
    except Exception:
        return []


def model_dir(key: str, extra_allow: list[str] | None = None) -> Path:
    """Download (once) and return the local folder for a registry model. Never invents repo IDs:
    if the pinned repo is gone it searches Hugging Face and reports candidates instead."""
    need("base")
    from huggingface_hub import hf_hub_download, snapshot_download
    m = REGISTRY[key]
    local = MODELS / m["repo"].replace("/", "__")
    repo = os.environ.get(f"BURMESE_REPO_{key.upper().replace('-', '_').replace('.', '_')}", m["repo"])
    try:
        if "files" in m:
            for f in m["files"]:
                if not (local / f).exists():
                    log(f"[burmese] downloading {repo}/{f} (one time)...")
                    hf_hub_download(repo, f, local_dir=str(local))
        else:
            kw = {"ignore_patterns": m.get("ignore")} if m.get("ignore") else {}
            if extra_allow:
                kw = {"allow_patterns": extra_allow}
            stamp = local / (".complete-" + re.sub(r"\W+", "_", ",".join(extra_allow or ["all"])))
            if not stamp.exists():
                log(f"[burmese] downloading {repo} (one time)...")
                snapshot_download(repo, local_dir=str(local), **kw)
                stamp.write_text("ok")
    except Exception as e:  # repo renamed/removed/offline
        cands = [c for c in hf_search(m["search"]) if c.split("/")[0].lower() == m["author"].lower()] or hf_search(m["search"])
        hint = f" Hugging Face search for '{m['search']}' found: {', '.join(cands[:5])}." if cands else ""
        raise ModelUnavailable(f"{key}: could not download {repo} ({str(e).splitlines()[0][:160]}).{hint} "
                               f"If one of those is the right model, set BURMESE_REPO_{key.upper().replace('-', '_').replace('.', '_')}=<id>.")
    return local


# --------------------------------------------------------------------------- audio
def load_audio(path: str | Path, sr: int = 16000):
    need("base")
    import numpy as np
    import soundfile as sf
    try:
        data, rate = sf.read(str(path), dtype="float32", always_2d=True)
    except Exception:
        ff = shutil.which("ffmpeg")
        if not ff:
            raise
        raw = subprocess.run([ff, "-nostdin", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
                             capture_output=True, check=True).stdout
        return np.frombuffer(raw, dtype=np.float32).copy()
    data = data.mean(axis=1)
    if rate != sr:
        import soxr
        data = soxr.resample(data, rate, sr)
    return np.ascontiguousarray(data, dtype=np.float32)


def wav_bytes(samples, sr=16000) -> bytes:
    import io
    import wave
    import numpy as np
    b = io.BytesIO()
    with wave.open(b, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
    return b.getvalue()


# --------------------------------------------------------------------------- Myanmar ASR (freococo) + CTC alignment
_MA = {}


def myanmar_asr():
    if _MA:
        return _MA
    need("align")
    import torch
    d = model_dir("myanmar-asr")
    sys.path.insert(0, str(d))
    from model import load_model  # type: ignore  (freococo/myanmar_asr/model.py)
    vocab = json.loads((d / "vocab.json").read_text(encoding="utf-8"))
    cmvn = json.loads((d / "cmvn.json").read_text(encoding="utf-8"))
    torch.set_num_threads(max(1, min(8, os.cpu_count() or 2)))
    _MA.update(
        torch=torch,
        model=load_model(weights_path=str(d / "model.safetensors"), vocab_size=len(vocab), device="cpu").eval(),
        vocab=vocab,
        id2tok={v: k for k, v in vocab.items()},
        mean=torch.tensor(cmvn["mean"], dtype=torch.float32),
        std=torch.tensor(cmvn["std"], dtype=torch.float32),
        fb=_mel_fb(torch),
    )
    return _MA


def _mel_fb(torch, sr=16000, n_fft=400, n_mels=80):
    # identical to torchaudio.transforms.MelSpectrogram defaults (HTK mel, no norm) without needing torchaudio
    hz2mel = lambda f: 2595.0 * torch.log10(torch.tensor(1.0) + f / 700.0)
    mel2hz = lambda m: 700.0 * (10 ** (m / 2595.0) - 1.0)
    freqs = torch.linspace(0, sr // 2, n_fft // 2 + 1)
    m_pts = torch.linspace(float(hz2mel(torch.tensor(0.0))), float(hz2mel(torch.tensor(sr / 2.0))), n_mels + 2)
    f_pts = mel2hz(m_pts)
    f_diff = f_pts[1:] - f_pts[:-1]
    slopes = f_pts.unsqueeze(0) - freqs.unsqueeze(1)
    down = -slopes[:, :-2] / f_diff[:-1]
    up = slopes[:, 2:] / f_diff[1:]
    return torch.clamp(torch.min(down, up), min=0.0)  # (n_freqs, n_mels)


def ctc_logprobs(samples):
    """(T', V) log-probs, 40 ms per frame."""
    M = myanmar_asr()
    torch = M["torch"]
    with torch.inference_mode():
        x = torch.from_numpy(samples)
        spec = torch.stft(x, n_fft=400, hop_length=160, win_length=400, window=torch.hann_window(400), center=True,
                          pad_mode="reflect", return_complex=True).abs() ** 2  # (201, T)
        mel = torch.matmul(spec.T, M["fb"]).T  # (80, T)
        mel = torch.log(mel.clamp(min=1e-5))
        mel = (mel - M["mean"].unsqueeze(-1)) / (M["std"].unsqueeze(-1) + 1e-9)
        logits, lens = M["model"](mel.T.unsqueeze(0))
        lp = torch.log_softmax(logits[0, : int(lens[0])].float(), dim=-1)
    return lp.numpy()


FRAME = 0.04  # 4x subsampling of 10 ms hops


def greedy(lp) -> list[tuple[str, float, float]]:
    ids = lp.argmax(-1)
    out, prev, start = [], 0, 0
    for t, i in enumerate(list(ids) + [0]):
        if i != prev:
            if prev != 0:
                out.append((_MA["id2tok"].get(int(prev), "?"), start * FRAME, t * FRAME))
            start = t
        prev = i
    return out


def ctc_align(lp, targets: list[int | None]):
    """Viterbi CTC forced alignment. targets: vocab id per syllable, or None = wildcard (unknown syllable /
    English word: best non-blank token at each frame). Returns [(first_frame, last_frame)] per target."""
    import numpy as np
    T, V = lp.shape
    best_nb = lp[:, 1:].max(axis=1)
    emis = np.stack([best_nb if t is None else lp[:, t] for t in targets], axis=1) if targets else np.zeros((T, 0))
    N = len(targets)
    S = 2 * N + 1
    if N == 0 or T < N:
        raise ValueError(f"audio too short to align ({T} frames for {N} syllables)")
    NEG = -1e30
    blank = lp[:, 0]
    dp = np.full((T, S), NEG)
    bp = np.zeros((T, S), dtype=np.int8)
    def e(t, s):
        return blank[t] if s % 2 == 0 else emis[t, s // 2]
    dp[0, 0] = blank[0]
    dp[0, 1] = emis[0, 0]
    same = [False] + [targets[k] is not None and targets[k] == targets[k - 1] for k in range(1, N)]
    for t in range(1, T):
        prev = dp[t - 1]
        for s in range(S):
            c0 = prev[s]
            c1 = prev[s - 1] if s >= 1 else NEG
            c2 = prev[s - 2] if s >= 2 and s % 2 == 1 and not same[s // 2] else NEG
            if c0 >= c1 and c0 >= c2:
                dp[t, s], bp[t, s] = c0, 0
            elif c1 >= c2:
                dp[t, s], bp[t, s] = c1, 1
            else:
                dp[t, s], bp[t, s] = c2, 2
            dp[t, s] += e(t, s)
    s = S - 1 if dp[T - 1, S - 1] >= dp[T - 1, S - 2] else S - 2
    spans = [[None, None] for _ in range(N)]
    score = dp[T - 1, s]
    for t in range(T - 1, -1, -1):
        if s % 2 == 1:
            k = s // 2
            spans[k][1] = t if spans[k][1] is None else spans[k][1]
            spans[k][0] = t
        s -= bp[t, s]
    return [(a, b) for a, b in spans], float(score / T)


def align_text(audio: str | Path, text: str) -> dict:
    samples = load_audio(audio)
    lp = ctc_logprobs(samples)
    toks = tokens_for(text)
    vocab = myanmar_asr()["vocab"]
    targets = [vocab.get(bare(t["t"])) for t in toks]
    spans, score = ctc_align(lp, targets)
    words = []
    for t, (a, b) in zip(toks, spans):
        w = {"t": t["t"], "s": round(max(0.0, (a - 1) * FRAME), 3), "e": round((b + 1) * FRAME, 3)}
        if t["j"]:
            w["j"] = True
        words.append(w)
    for i in range(len(words) - 1):  # close tiny gaps inside a phrase so highlighting flows
        if words[i + 1].get("j") and words[i + 1]["s"] - words[i]["e"] < 0.25:
            words[i]["e"] = words[i + 1]["s"]
    known = sum(1 for x in targets if x is not None)
    return {"words": words, "score": round(score, 3), "known": known, "total": len(targets), "duration": round(len(samples) / 16000, 3)}


# --------------------------------------------------------------------------- Raj (llama.cpp) / Nara SAR transcription
def extract_runtime_tar(archive: Path, destination: Path):
    """Extract runtime files while keeping paths and links inside the runtime folder."""
    import tarfile
    destination = destination.resolve()
    with tarfile.open(archive) as tf:
        for member in tf:
            target = (destination / member.name).resolve()
            if not target.is_relative_to(destination):
                raise ModelUnavailable(f"Runtime archive path escapes its folder: {member.name}")
            if member.issym() or member.islnk():
                link_base = target.parent if member.issym() else destination
                link_target = (link_base / member.linkname).resolve()
                if not link_target.is_relative_to(destination):
                    raise ModelUnavailable(f"Runtime archive link escapes its folder: {member.name}")
            elif not (member.isfile() or member.isdir()):
                raise ModelUnavailable(f"Unsupported runtime archive entry: {member.name}")
            # Keep executable bits while stripping special permission bits on older Python builds.
            member.mode &= 0o755
            if hasattr(tarfile, "data_filter"):
                tf.extract(member, destination, filter="data")
            else:
                tf.extract(member, destination)


def llama_server() -> str:
    exe = "llama-server.exe" if IS_WIN else "llama-server"
    found = shutil.which(exe)
    if found:
        return found
    for p in sorted((HOME / "llama").glob(f"**/{exe}")):
        return str(p)
    import urllib.request
    import zipfile
    mach = platform.machine().lower()
    arch = "arm64" if mach in ("arm64", "aarch64") else "x64"
    plat = {"linux": f"bin-ubuntu-{arch}.tar.gz", "darwin": f"bin-macos-{arch}.tar.gz", "win32": f"bin-win-cpu-{arch}.zip"}.get(sys.platform)
    if not plat:
        raise ModelUnavailable("no prebuilt llama.cpp for this OS; install llama.cpp (llama-server) yourself")
    log("[burmese] fetching prebuilt llama.cpp (llama-server, ~20 MB, one time)...")
    rel = json.load(urllib.request.urlopen("https://api.github.com/repos/ggml-org/llama.cpp/releases/latest", timeout=30))
    assets = [a for a in rel.get("assets", []) if a["name"].endswith(plat) and a["name"].startswith("llama-")]
    if not assets:  # "latest" is sometimes a bare tag; walk recent releases
        for r in json.load(urllib.request.urlopen("https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=8", timeout=30)):
            assets = [a for a in r.get("assets", []) if a["name"].endswith(plat) and a["name"].startswith("llama-")]
            if assets:
                break
    if not assets:
        raise ModelUnavailable(f"no llama.cpp asset *{plat}; install llama.cpp (macOS: brew install llama.cpp)")
    dest = HOME / "llama"
    dest.mkdir(parents=True, exist_ok=True)
    arc = dest / assets[0]["name"]
    urllib.request.urlretrieve(assets[0]["browser_download_url"], arc)
    if arc.name.endswith(".zip"):
        zipfile.ZipFile(arc).extractall(dest)
    else:
        extract_runtime_tar(arc, dest)
    arc.unlink()
    for p in sorted(dest.glob(f"**/{exe}")):
        p.chmod(0o755)
        return str(p)
    raise ModelUnavailable("llama-server not found in the downloaded archive")


class Raj:
    """Raj 0.6B / 1.7B (Qwen3-ASR fine-tunes) served by llama.cpp on 127.0.0.1, CPU by default."""

    def __init__(self, size="0.6b"):
        import socket
        key = f"raj-{size}"
        d = model_dir(key)
        f = REGISTRY[key]["files"]
        exe = llama_server()
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        threads = str(max(2, min(8, os.cpu_count() or 2)))
        args = [exe, "-m", str(d / f[0]), "--mmproj", str(d / f[1]), "--host", "127.0.0.1", "--port", str(self.port),
                "-c", "4096", "-np", "1", "-t", threads, "--log-disable"]
        if os.environ.get("BURMESE_GPU") != "1":
            args += ["-ngl", "0"]
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        import urllib.request
        for _ in range(180):
            if self.proc.poll() is not None:
                raise ModelUnavailable("llama-server exited while loading Raj (old llama.cpp? it needs Qwen3-ASR audio support)")
            try:
                if urllib.request.urlopen(f"http://127.0.0.1:{self.port}/health", timeout=2).status == 200:
                    break
            except Exception:
                time.sleep(1)
        else:
            self.close()
            raise ModelUnavailable("llama-server did not become ready")

    def _one(self, samples) -> str:
        import base64
        import urllib.request
        body = {"messages": [{"role": "system", "content": ""}, {"role": "user", "content": [
            {"type": "input_audio", "input_audio": {"data": base64.b64encode(wav_bytes(samples)).decode(), "format": "wav"}}]}],
            "temperature": 0, "seed": 42, "max_tokens": 1100, "cache_prompt": False}
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}/v1/chat/completions", json.dumps(body).encode(), {"Content-Type": "application/json"})
        raw = json.load(urllib.request.urlopen(req, timeout=600))["choices"][0]["message"]["content"] or ""
        return raw.split("<asr_text>", 1)[1].strip() if "<asr_text>" in raw else raw.strip()

    def transcribe(self, path) -> str:
        import numpy as np
        x = load_audio(path)
        parts, sr, i = [], 16000, 0
        while i < len(x):  # <= 18 s chunks cut at the quietest 100 ms near the end (as in the official demo)
            end = min(len(x), i + 18 * sr)
            if end < len(x):
                cands = range(i + 15 * sr, end, sr // 10)
                end = min(cands, key=lambda k: float(np.sqrt(np.mean(x[k - sr // 10:k] ** 2))))
            seg = x[i:end]
            if len(seg) > sr // 5 and float(np.sqrt(np.mean(seg ** 2))) > 4e-4:
                parts.append(self._one(seg))
            i = end
        return " ".join(p for p in parts if p)

    def close(self):
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(10)
            except subprocess.TimeoutExpired:
                self.proc.kill()


class NaraSAR:
    def __init__(self):
        need("nara-sar")
        self.dir = model_dir("nara-sar")
        sys.path.insert(0, str(self.dir))

    def transcribe(self, path) -> str:
        import tempfile
        from transcribe import transcribe  # type: ignore  (YeeNyunn/nara-sar/transcribe.py)
        with tempfile.TemporaryDirectory() as td:  # its reader wants WAV/FLAC: convert anything else
            w = Path(td) / "a.wav"
            w.write_bytes(wav_bytes(load_audio(path)))
            return transcribe(w, self.dir, threads=max(2, min(8, os.cpu_count() or 2)))["text"]

    def close(self):
        pass


class MyanmarASR:
    def transcribe(self, path) -> str:
        return " ".join(t for t, _, _ in greedy(ctc_logprobs(load_audio(path))))

    def close(self):
        pass


def open_asr(model: str):
    order = {"auto": ["raj-0.6b", "nara-sar", "myanmar-asr"]}.get(model, [model])
    errs = []
    for m in order:
        try:
            log(f"[burmese] ASR model: {m}")
            if m.startswith("raj-"):
                return m, Raj(m.split("-", 1)[1])
            if m == "nara-sar":
                return m, NaraSAR()
            if m == "myanmar-asr":
                myanmar_asr()
                return m, MyanmarASR()
            raise ModelUnavailable(f"unknown model {m}")
        except Exception as e:
            errs.append(f"{m}: {e}")
            log(f"[burmese] {m} unavailable: {e}")
    raise SystemExit("No Burmese ASR model worked:\n  " + "\n  ".join(errs))


# --------------------------------------------------------------------------- Nara Mini TTS
NARA_VOICES = ["shoon", "thazin", "ko-banyar", "htet-myat"]


def nara_tts(text: str, out_base: str, voice: str = "shoon", threads: int = 4) -> str:
    need("tts")
    if voice not in NARA_VOICES:
        voice = "shoon"
    d = model_dir("nara-mini", extra_allow=["*.py", "*.json", "*.txt", "*.tsv", "LICENSE", "NOTICE", "frontend/*", f"onnx/{voice}/*"])
    sys.path.insert(0, str(d))
    cwd = os.getcwd()
    os.chdir(d)
    try:
        import wave
        from synthesize import synthesize  # type: ignore  (YeeNyunn/nara-mini-v1/synthesize.py)
        samples = synthesize(d / "onnx" / voice, text, threads)
    finally:
        os.chdir(cwd)
    out = Path(out_base + ".wav")
    out.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out), "wb") as w:
        w.setparams((1, 2, 24000, 0, "NONE", "not compressed"))
        w.writeframes((samples * 32767).astype("<i2").tobytes())
    return str(out)


# --------------------------------------------------------------------------- similarity for QA
def similarity(a: str, b: str) -> float:
    import difflib
    sa = [bare(x) for x in syllables(bare(a))]
    sb = [bare(x) for x in syllables(bare(b))]
    return round(difflib.SequenceMatcher(None, sa, sb).ratio(), 3) if sa and sb else 0.0


# --------------------------------------------------------------------------- CLI
def main():
    import argparse
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Burmese helpers for the stick-figure video engine")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("syllables"); p.add_argument("text")
    p = sub.add_parser("setup"); p.add_argument("--with", dest="with_", default="align")
    p = sub.add_parser("tts"); p.add_argument("--text", required=True); p.add_argument("--out", required=True); p.add_argument("--voice", default="shoon")
    p = sub.add_parser("align"); p.add_argument("--audio"); p.add_argument("--text"); p.add_argument("--out"); p.add_argument("--jobs")
    p = sub.add_parser("asr"); p.add_argument("audio", nargs="+"); p.add_argument("--model", default="auto"); p.add_argument("--words")
    p = sub.add_parser("check"); p.add_argument("slug"); p.add_argument("--model", default="auto"); p.add_argument("--min", type=float, default=0.8)
    a = ap.parse_args()

    if a.cmd == "syllables":  # stdlib only, no env needed
        print(json.dumps(tokens_for(a.text), ensure_ascii=False))
        return
    ensure_venv()

    if a.cmd == "setup":
        for w in a.with_.split(","):
            w = w.strip()
            if w == "align":
                myanmar_asr()
            elif w == "tts":
                nara_tts("မင်္ဂလာပါ", str(HOME / "selftest"), "shoon")
            elif w in ("raj", "raj-0.6b", "raj-1.7b"):
                r = Raj("1.7b" if w == "raj-1.7b" else "0.6b"); r.close()
            elif w == "nara-sar":
                NaraSAR(); model_dir("nara-sar")
        print(json.dumps({"ok": True, "home": str(HOME)}))
    elif a.cmd == "tts":
        f = nara_tts(a.text, a.out, a.voice)
        print(json.dumps({"file": f}))
    elif a.cmd == "align":
        jobs = json.loads(Path(a.jobs).read_text(encoding="utf-8")) if a.jobs else [{"audio": a.audio, "text": a.text, "out": a.out}]
        res = []
        for j in jobs:
            try:
                r = align_text(j["audio"], j["text"])
                if j.get("out"):
                    Path(j["out"]).write_text(json.dumps(r["words"], ensure_ascii=False, indent=1), encoding="utf-8")
                res.append({"out": j.get("out"), "ok": True, "score": r["score"], "known": r["known"], "total": r["total"], **({} if j.get("out") else {"words": r["words"]})})
            except Exception as e:
                res.append({"out": j.get("out"), "ok": False, "error": str(e)[:300]})
        print(json.dumps(res, ensure_ascii=False))
    elif a.cmd == "asr":
        name, eng = open_asr(a.model)
        try:
            out = []
            for f in a.audio:
                t0 = time.time()
                text = eng.transcribe(f)
                item = {"file": f, "model": name, "text": text, "seconds": round(time.time() - t0, 2)}
                if a.words:  # timestamps for captions from someone's own Burmese recording
                    r = align_text(f, text)
                    wp = a.words if len(a.audio) == 1 else str(Path(a.words).with_suffix("")) + f".{Path(f).stem}.json"
                    Path(wp).write_text(json.dumps(r["words"], ensure_ascii=False, indent=1), encoding="utf-8")
                    item["words"] = wp
                out.append(item)
                log(f"[{Path(f).name}] {text}")
            print(json.dumps(out, ensure_ascii=False, indent=1))
        finally:
            eng.close()
    elif a.cmd == "check":
        tl_path = ENGINE / "src" / "videos" / a.slug / "timeline.json"
        tl = json.loads(tl_path.read_text(encoding="utf-8"))
        name, eng = open_asr(a.model)
        rows = []
        try:
            for s in tl["scenes"]:
                if not s.get("audio"):
                    continue
                heard = eng.transcribe(ENGINE / "public" / s["audio"])
                sim = similarity(s["narration"], heard)
                rows.append({"id": s["id"], "similarity": sim, "script": s["narration"], "heard": heard})
                log(f"  {'ok ' if sim >= a.min else 'LOW'} {sim:.2f}  {s['id']}: {heard}")
        finally:
            eng.close()
        out = ENGINE / "renders" / a.slug / "asr-check.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps({"model": name, "scenes": rows}, ensure_ascii=False, indent=1), encoding="utf-8")
        low = [r["id"] for r in rows if r["similarity"] < a.min]
        print(json.dumps({"model": name, "report": str(out), "low": low, "mean": round(sum(r["similarity"] for r in rows) / max(1, len(rows)), 3)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
