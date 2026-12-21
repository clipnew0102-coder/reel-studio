# 🎬 Reel Studio

Apna AI video studio, apne VPS par. Claude khud **script likhta hai, voice banata hai, 3D video
banata aur check karta hai, render karta hai**, phir waqt par **YouTube + Instagram par post karta hai**
aur **har comment ka reply** deta hai. Ek baar setup karo, phir sab automatic.

## Kya kya karta hai

| Feature | Detail |
|---|---|
| Full Auto | Roz ke times chuno (jaise 1 PM, 7 PM). Har slot se 3 ghante pehle video banna shuru, time par post. |
| Votes → agla part | A/B reels ke comments se votes ginta hai, jeetne wale option ka Part 2/3 khud banata hai. Votes na hon to nayi story. |
| Do series | **Dream town** (A/B cliffhanger + emotional "We Live On A…") aur **WhatIfLabs** (science "What if…?"). |
| Quality check | Doosra Claude har video ke frames dekhta hai; ghalti ho to video agent se theek karwata hai. |
| Auto-retry | Video fail ho to khud dobara banata hai. |
| Comments | Har 10 min: YouTube + Instagram ke naye comments ka reply, sirf saaf spam hide. |
| Seekhna | Views/likes Zernio se laata hai; best videos ka style agli videos mein use hota hai. |
| Kharcha control | Har video ka max budget (USD), 30 din ka kharcha dashboard par. |
| Approve mode | Full Auto OFF ho to har video dashboard par dekh kar Approve / Dobara / Reject. |
| WhatIfLabs | Download kar ke khud upload, ya YouTube API se seedha channel par (optional). |

## Install (fresh Ubuntu 22.04/24.04 VPS, 4–8 GB RAM)

```bash
curl -fsSL https://raw.githubusercontent.com/clipnew0102-coder/reel-studio/main/install.sh | sudo REPO_URL=https://github.com/clipnew0102-coder/reel-studio.git bash
```

Installer poochega: domain (optional), SSL ke liye email, dashboard password. Baaki sab khud:
Node, ffmpeg, Python voice (Kokoro) + captions (Whisper), render browser, HyperFrames skills,
service, Nginx + free SSL, firewall.

Phir dashboard → **Settings**:
1. Claude API key (console.anthropic.com → API keys)
2. Zernio API key + Profile ID + YouTube account ID + Instagram account ID
3. **System health** sab ✅ → **Schedule** mein times → **Full Auto ON**.

Update: `sudo reel-studio-update` · Logs: `sudo journalctl -u reel-studio -f`

## Kharcha (andaza)

- VPS: $10–25/mahina.
- Claude: ~$2–8 har video (model, effort aur quality-check rounds par depend). Comment replies: cents.
- Voice (Kokoro) aur captions (Whisper) free, server par chalte hain.

## Structure

```
server/    index.js (web + API) · worker.js (queue, schedule, publish) · agent.js (Claude Agent SDK)
           review.js (quality gate) · comments.js (auto replies) · analytics.js · publish/ (Zernio, YouTube)
public/    dashboard
agent/     PLAYBOOK.md (agent rules) · series/*.md · templates/ (3D project starters) · tools/ (tts, align, snap, render)
install.sh · scripts/update.sh
```

Keys sirf server ke database mein rehti hain (dashboard par masked). Kabhi chat ya email mein mat bhejo.
