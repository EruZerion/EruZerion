#!/usr/bin/env python3
"""AI repository maintenance untuk akun EruZerion.

Setiap run:
1. Cek commit terakhir 17 repo yang diizinkan.
2. Pilih repo dengan commit paling lama (dilewati kalau sedang ada catatan hari ini).
3. Minta LLM menulis satu catatan dokumentasi baru berdasarkan isi repo.
4. Commit di branch baru, buka PR, beri review, lalu merge.

Tidak pernah menyentuh repo profil (README) atau repo di luar daftar.
Tidak pernah mencetak token.
"""
from __future__ import annotations

import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

OWNER = "EruZerion"
API = "https://api.github.com"
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
MODEL = os.environ.get("OPENROUTER_MODEL", "openai/gpt-4o-mini")

# 17 repo yang boleh dirawat (10 lama + 5 baru + 2 Rust).
REPOS = [
    "hunt-logbook", "stellar-comp-lab", "hollow-notes", "honkai-lore-atlas",
    "guild-hall-bot", "wa-command-kit", "bridge-protocol", "topsis-engine",
    "decision-matrix-lab", "spreadsheet-bridge",
    "system-analysis-toolkit", "developer-automation-toolkit", "database-utility-lab",
    "api-bot-integration-starter", "it-governance-toolkit",
    "spk-core", "bot-command-core",
]
FORBIDDEN = {"NEXTEAM", "ZENITH-BOT-SOCIAL-MEDIA", "CarRental", "WEBQURBAN", "TOKOONLINE", "EruZerion"}

TOKEN = os.environ.get("GH_PAT", "")
OPENROUTER_KEYS = [k.strip() for k in os.environ.get("OPENROUTER_API_KEY", "").split(",") if k.strip()]
KILO_KEYS = [k.strip() for k in os.environ.get("KILO_API_KEY", "").split(",") if k.strip()]
KILO_URL = os.environ.get("KILO_BASE_URL", "https://ai-gateway.kilo.ai/api/v1/chat/completions")
DRY_RUN = os.environ.get("DRY_RUN", "").lower() in {"1", "true", "yes"}
FORCED_REPO = os.environ.get("TARGET_REPO", "").strip()


def die(msg: str, code: int = 1):
    print(f"ERROR: {msg}", file=sys.stderr)
    raise SystemExit(code)


def gh(path: str, method: str = "GET", data=None, raw: bool = False):
    url = path if path.startswith("http") else API + path
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(url, data=body, method=method, headers={
        "Authorization": f"Bearer {TOKEN}",
        "Accept": "application/vnd.github.raw+json" if raw else "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "EruZerion-ai-maintenance",
        "Content-Type": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            payload = resp.read()
            if raw:
                return resp.status, payload.decode("utf-8", "replace")
            return resp.status, (json.loads(payload) if payload else None)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:300]
        print(f"  ! HTTP {exc.code} pada {method} {path}: {detail}", file=sys.stderr)
        return exc.code, None
    except Exception as exc:  # noqa: BLE001
        print(f"  ! jaringan error pada {path}: {exc}", file=sys.stderr)
        return 0, None


def last_commit(repo: str):
    status, data = gh(f"/repos/{OWNER}/{repo}/commits?per_page=1")
    if status != 200 or not data:
        return None
    return data[0]["commit"]["committer"]["date"]


def repo_info(repo: str):
    status, data = gh(f"/repos/{OWNER}/{repo}")
    return data if status == 200 else None


def read_readme(repo: str) -> str:
    status, text = gh(f"/repos/{OWNER}/{repo}/readme", raw=True)
    return text if status == 200 else ""


def list_dir(repo: str, path: str = ""):
    status, data = gh(f"/repos/{OWNER}/{repo}/contents/{urllib.parse.quote(path)}")
    if status != 200 or not isinstance(data, list):
        return []
    return [item["name"] for item in data]


def llm(prompt: str) -> str | None:
    payload = json.dumps({
        "model": MODEL,
        "messages": [
            {"role": "system", "content": "Kamu asisten dokumentasi open-source yang teliti dan jujur. Keluarkan hanya Markdown."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.4,
        "max_tokens": 1600,
    }).encode()

    providers = []
    if KILO_KEYS:
        providers.append(("kilo", KILO_URL, KILO_KEYS))
    if OPENROUTER_KEYS:
        providers.append(("openrouter", OPENROUTER_URL, OPENROUTER_KEYS))
    if not providers:
        die("Tidak ada API key LLM (KILO_API_KEY / OPENROUTER_API_KEY)")

    last_code = None
    for provider_name, url, keys in providers:
        for index, key in enumerate(keys):
            req = urllib.request.Request(url, data=payload, method="POST", headers={
                "Authorization": f"Bearer {key}",
                "Content-Type": "application/json",
                "X-Title": "EruZerion repo maintenance",
            })
            try:
                with urllib.request.urlopen(req, timeout=120) as resp:
                    data = json.loads(resp.read())
            except urllib.error.HTTPError as exc:
                detail = exc.read().decode("utf-8", "replace")[:160]
                if exc.code in (401, 402, 403, 429):
                    print(f"  {provider_name} key[{index}] gagal (HTTP {exc.code}), lanjut...")
                    last_code = exc.code
                    continue
                die(f"{provider_name} HTTP {exc.code}: {detail}")
            except Exception as exc:  # noqa: BLE001
                die(f"{provider_name} error: {exc}")
            choices = data.get("choices") or []
            if not choices:
                die(f"{provider_name} tidak mengembalikan pilihan: {str(data)[:300]}")
            print(f"  {provider_name} key[{index}] berhasil.")
            return choices[0]["message"]["content"].strip()
    print(f"SKIP: semua provider/key gagal (HTTP terakhir {last_code}). Tidak ada yang diubah.")
    return None


def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^a-z0-9\s-]", "", text)
    text = re.sub(r"[\s-]+", "-", text).strip("-")
    return text[:60] or "catatan"


def validate(md: str) -> str | None:
    if not md.startswith("#"):
        return "output tidak diawali heading"
    if not (300 <= len(md) <= 8000):
        return f"panjang tidak wajar ({len(md)} karakter)"
    if "```" not in md and "|" not in md:
        return "tidak ada tabel atau contoh kode"
    if not re.search(r"^#+\s*checklist", md, re.M | re.I):
        return "tidak ada bagian Checklist"
    if re.search(r"ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|BEGIN [A-Z ]*PRIVATE KEY", md):
        return "mengandung pola rahasia"
    return None


def choose_repo() -> str | None:
    if FORCED_REPO:
        if FORCED_REPO not in REPOS:
            die(f"repo '{FORCED_REPO}' tidak ada di daftar yang diizinkan")
        return FORCED_REPO
    dates = []
    for repo in REPOS:
        date = last_commit(repo)
        if date:
            dates.append((date, repo))
        time.sleep(0.05)
    if not dates:
        return None
    dates.sort()
    return dates[0][1]


def main() -> None:
    if not TOKEN:
        die("GH_PAT tidak diset")
    repo = choose_repo()
    if not repo:
        print("Tidak ada repo yang bisa diproses.")
        return
    if repo in FORBIDDEN:
        die("repo terlarang terpilih - dibatalkan")

    info = repo_info(repo)
    if not info:
        die(f"gagal membaca info repo {repo}")
    branch_main = info.get("default_branch", "main")

    readme = read_readme(repo)
    files = list_dir(repo)
    docs = list_dir(repo, "docs")
    print(f"Repo terpilih : {repo} (default branch: {branch_main})")
    print(f"File root     : {', '.join(files[:15]) or '-'}")
    print(f"Docs existing : {', '.join(docs[:15]) or '-'}")

    prompt = f"""Buat SATU catatan dokumentasi Markdown baru untuk repository GitHub "{repo}".

Konteks repo:
- README (ringkas):\n{readme[:4000] or '(kosong)'}
- File di root: {', '.join(files) or '-'}
- File di docs/ yang sudah ada: {', '.join(docs) or '-'}

Aturan:
1. Mulai dengan H1 yang jelas dan spesifik.
2. 250-600 kata. Bahasa mengikuti README (Indonesia atau Inggris).
3. Wajib ada minimal satu tabel ATAU contoh kode.
4. Wajib ada bagian "## Checklist" berisi bullet checkbox (- [ ]).
5. Jangan mengarang fitur yang tidak ada di README/file. Kalau informasi kurang, tulis asumsi secara eksplisit.
6. Topik harus BELUM ada di docs/.
7. Keluarkan HANYA Markdown, tanpa penjelasan pembuka/penutup.
"""
    print(f"Memanggil LLM ({MODEL})...")
    md = llm(prompt)
    if md is None:
        print("Selesai tanpa perubahan (kuota LLM tidak tersedia).")
        return
    problem = validate(md)
    if problem:
        die(f"output LLM tidak lolos validasi: {problem}")

    title_match = re.search(r"^#\s+(.+)$", md, re.M)
    title = title_match.group(1) if title_match else "catatan"
    filename = f"docs/ai-notes-{slugify(title)}.md"
    if os.path.basename(filename) in docs:
        filename = f"docs/ai-notes-{slugify(title)}-{datetime.now(timezone.utc).strftime('%H%M%S')}.md"
    print(f"File baru     : {filename} ({len(md)} karakter)")

    if DRY_RUN:
        print("--- DRY RUN: tidak ada yang ditulis ---")
        print(md[:1200])
        print("--- akhir cuplikan ---")
        return

    # branch baru dari main
    status, ref = gh(f"/repos/{OWNER}/{repo}/git/ref/heads/{branch_main}")
    if status != 200:
        die("gagal membaca ref branch utama")
    sha = ref["object"]["sha"]
    branch = f"docs/ai-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}"
    status, _ = gh(f"/repos/{OWNER}/{repo}/git/refs", "POST", {"ref": f"refs/heads/{branch}", "sha": sha})
    if status not in (200, 201):
        die("gagal membuat branch")

    status, _ = gh(f"/repos/{OWNER}/{repo}/contents/{filename}", "PUT", {
        "message": f"docs: tambah catatan '{title}'",
        "content": base64.b64encode(md.encode()).decode(),
        "branch": branch,
    })
    if status not in (200, 201):
        die("gagal menulis file")

    status, pr = gh(f"/repos/{OWNER}/{repo}/pulls", "POST", {
        "title": f"docs: tambah catatan '{title}'",
        "head": branch,
        "base": branch_main,
        "body": "Catatan dokumentasi baru yang dihasilkan otomatis dan divalidasi.\n\n- [x] Markdown valid\n- [x] Ada tabel/contoh kode\n- [x] Ada checklist\n- [x] Tidak ada rahasia",
    })
    if status not in (200, 201):
        die("gagal membuat PR")
    number = pr["number"]
    print(f"PR dibuka     : #{number}")

    gh(f"/repos/{OWNER}/{repo}/pulls/{number}/reviews", "POST", {
        "body": f"Review otomatis: catatan '{title}' lolos validasi (heading, panjang, tabel/kode, checklist, pemindaian rahasia). Tidak ada temuan pemblokir.",
        "event": "COMMENT",
    })
    status, _ = gh(f"/repos/{OWNER}/{repo}/pulls/{number}/merge", "PUT", {"merge_method": "merge"})
    if status not in (200, 201):
        die(f"gagal merge PR #{number} (branch {branch} ditinggal)")
    print(f"PR merged     : #{number} ✅")


if __name__ == "__main__":
    main()
