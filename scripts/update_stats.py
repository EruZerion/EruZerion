"""Perbarui blok statistik GitHub di README profil secara otomatis.

Dijalankan oleh GitHub Actions tiap jam. Semua angka diambil dari REST API
resmi (tidak ada layanan pihak ketiga).
"""
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

TOKEN = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN", "")
OWNER = os.environ.get("GH_OWNER", "EruZerion")
README = os.environ.get("README_PATH", "README.md")
API = "https://api.github.com"
HEADERS = {
    "Accept": "application/vnd.github+json",
    "User-Agent": "zenith-profile-stats",
}
if TOKEN:
    HEADERS["Authorization"] = f"Bearer {TOKEN}"
START = "<!-- STATS:START -->"
END = "<!-- STATS:END -->"


def get(path: str, accept: str | None = None):
    headers = dict(HEADERS)
    if accept:
        headers["Accept"] = accept
    req = urllib.request.Request(API + path, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp), resp.headers


def safe(fn, default="-"):
    try:
        return fn()
    except Exception as exc:  # noqa: BLE001 - statistik tidak boleh menggagalkan workflow
        print(f"  ! lewati satu metrik: {exc}")
        return default


def list_repos() -> list[dict]:
    # The Actions GITHUB_TOKEN is an installation token, not a user token, so
    # /user/repos answers 403. The public per-user endpoint works with any token.
    repos, page = [], 1
    while True:
        batch, _ = get(f"/users/{OWNER}/repos?type=owner&per_page=100&page={page}")
        repos += batch
        if len(batch) < 100:
            return repos
        page += 1


def search_count(query: str) -> int:
    data, _ = get("/search/issues?q=" + urllib.parse.quote(query) + "&per_page=1")
    return int(data.get("total_count", 0))


def commit_search_count(query: str) -> int:
    data, _ = get("/search/commits?q=" + urllib.parse.quote(query) + "&per_page=1")
    return int(data.get("total_count", 0))


def total_commits() -> int:
    # Same source as commits_last_year so the all-time total is never smaller.
    return commit_search_count(f"author:{OWNER}")


def commits_last_year() -> int:
    since = (datetime.now(timezone.utc) - timedelta(days=365)).strftime("%Y-%m-%d")
    return commit_search_count(f"author:{OWNER} author-date:>{since}")


def main() -> None:
    repos = safe(list_repos, None)
    if repos is None:
        raise SystemExit("gagal mengambil daftar repo; README tidak diubah")
    stars = safe(lambda: sum(r.get("stargazers_count", 0) for r in repos), 0)
    commits = safe(total_commits, 0)
    prs = safe(lambda: search_count(f"is:pr author:{OWNER}"), 0)
    issues = safe(lambda: search_count(f"is:issue author:{OWNER}"), 0)
    year = safe(commits_last_year, 0)
    now = datetime.now(timezone.utc).strftime("%d %b %Y %H:%M UTC")

    block = f"""{START}
| Metrik | Nilai |
| --- | --- |
| ⭐ Total bintang | **{stars}** |
| 📝 Total commit | **{commits}** |
| 🔀 Pull request | **{prs}** |
| 🐛 Issue | **{issues}** |
| 📅 Commit 12 bulan terakhir | **{year}** |
| 📦 Repo publik | **{len([r for r in repos if not r.get('private')])}** |

<sub>Diperbarui otomatis tiap hari oleh GitHub Actions · terakhir: {now}</sub>
{END}"""

    with open(README, encoding="utf-8") as fh:
        text = fh.read()
    if START in text and END in text:
        text = re.sub(re.escape(START) + r".*?" + re.escape(END), block, text, flags=re.S)
    else:
        text = text.rstrip() + "\n\n" + block + "\n"
    with open(README, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    print(f"statistik diperbarui: stars={stars} commits={commits} prs={prs} issues={issues} year={year}")


if __name__ == "__main__":
    main()
