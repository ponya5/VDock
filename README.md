<div align="center">

<img src="docs/assets/vdock-banner.svg" alt="VDock, Virtual Stream Deck" width="880" />

### Your development wingman, on any screen you already own.

**VDock tells you the moment Claude Code, Grok Build (formerly Cursor) or Codex needs you, and lets you approve, prompt, review and ship with one tap from a touch panel, tablet, phone or browser tab. Free, open source, and 100% local.**

https://github.com/user-attachments/assets/fd467aec-f5a0-4614-b37c-757e29974d23

<sub>Click the preview to watch the full video</sub>

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/ponya5/VDock?color=6ea8ff)](https://github.com/ponya5/VDock/releases/latest)
[![Stars](https://img.shields.io/github/stars/ponya5/VDock?color=f5c542)](https://github.com/ponya5/VDock/stargazers)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)](#-install-in-1-minute)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#-join-the-community)

**[Download](https://github.com/ponya5/VDock/releases/latest)** · [AI agents](#-a-deck-that-knows-your-ai-agents) · [Any screen](#-any-screen-is-a-deck) · [Design it](#-a-dashboard-you-design) · [Wingy and screensavers](#-wingy-and-the-screensavers) · [Install](#-install-in-1-minute) · [Contribute](#-join-the-community)

</div>

---

## 👋 Why VDock

Coding with AI agents changed the job. The agent works, then it **waits** for a permission, an answer, a "continue". Meanwhile you're in another window, and you only find out ten minutes later.

**VDock is your wingman for that loop.** It's a deck of buttons and live tiles that runs beside your editor on a spare screen: a cheap USB touch panel, an old tablet, your phone, or a browser tab. No vendor hardware, no account, no subscription.

<div align="center">
<img src="docs/assets/screens/panel-on-desk.jpg" alt="A 7-inch touch panel above a keyboard showing VDock's ambient screensaver with clock, weather, headlines and market prices" width="760" />
<br /><em>A 7-inch panel above the keyboard.</em>
</div>

| | |
|---|---|
| 🔔 **[Knows when your agent needs you](#-a-deck-that-knows-your-ai-agents)** | A full-screen alert on your deck and your phone the moment Claude Code, Grok Build, Copilot, Codex or Devin waits for you. Approve, deny or answer in one tap. |
| 📱 **[Any screen is a deck](#-any-screen-is-a-deck)** | Phone, tablet, touch panel or browser, all from one QR code. No app store. |
| 🎨 **[Yours to design](#-a-dashboard-you-design)** | Lay out every scene, key, background and font yourself, or start from a ready-made app template. |
| 🤖 **[Alive when idle](#-wingy-and-the-screensavers)** | Wingy the robot buddy, an ambient dashboard, a music spectrum visualizer and live system stats. |
| 🔒 **[Local and private](#-security-and-privacy)** | Everything runs on your PC. No cloud, no account, no telemetry. MIT licensed. |

---

## 🧭 A deck that knows your AI agents

Plenty of tools give you buttons. VDock **watches your AI agents and your repo, and meets you there**.

<img src="docs/assets/screens/claude-alert.jpg" alt="VDock showing a branded Claude Code alert: 'Claude Code needs you', the permission request, the project name and a Got it button" width="820" />

- **Alerts the moment an agent waits.** Agents report in through their official hooks, so the alert shows up on the deck, on your phone, and on top of the screensaver.
- **Approve from the couch.** Approve, deny, send a preset prompt ("Continue", "Write tests"), run a slash command or dictate. Input goes into your **live** session, not a new one.
- **Scenes follow your work.** Open Grok Build and the Grok Build scene appears. Jump to your terminal and Claude Code takes over. Prefer manual? Turn auto-switching off.
- **Mission Control.** Every agent session in one place: working, waiting, done.
- **Knows your repo.** Branch, changed files and diffs, test runs, dev servers, Docker, PRs and CI checks as live buttons.
- **Keys never land in the wrong window.** Keystroke actions only fire when the target app is focused.
- **Agents can drive the deck too.** A built-in [MCP server](docs/mcp.md) lets Claude Desktop, Grok Build or your own agent press buttons, switch scenes, push notifications and read what's playing.

<table>
<tr>
<td width="50%"><img src="docs/assets/screens/scene-claude-code.jpg" alt="VDock's Claude Code scene: a live READY status tile, the auto-picked session, Submit, Continue, Mode, New Session and Compact in the header, and Open Claude, Interrupt, Continue and Queue keys, with a 'Claude Code is waiting for input' banner" /></td>
<td width="50%"><img src="docs/assets/screens/mission-control.jpg" alt="VDock Mission Control: one Claude Code session needing approval with Approve, Deny and Open buttons, and a second one working" /></td>
</tr>
<tr>
<td align="center"><em>The Claude Code scene: live status, session keys, and a banner when it waits</em></td>
<td align="center"><em>Mission Control: approve or deny any session</em></td>
</tr>
</table>

---

## 📱 Any screen is a deck

<div align="center">
<img src="docs/assets/screens/mobile-tablet-devices.png" alt="A tablet and two phones on a desk: the tablet and one phone show the Claude Code scene with Submit, Continue and Interrupt, the other phone shows the Media scene with volume controls" width="760" />
<br /><em>Media on one phone, Claude Code on a phone and a tablet. Same VDock, same QR code.</em>
</div>

**No touchscreen? You probably already own one.** VDock is served from your PC to any browser on your Wi-Fi.

- **Phone = a remote.** A portrait Claude Code console and an **approval remote**.
- **Tablet = a full deck.** Portrait and landscape grids, on-device editing, screen stays awake.
- **Stays in sync.** Reconnects on its own, resumes on the right scene, and edits show up on every device.
- **Install it as an app** on the Home Screen for a full-screen deck with no browser bars.
- **Pair by scanning, no typing.** The QR code carries a one-time token that expires within minutes. Each phone gets its own login you can rename or revoke.

<details>
<summary><strong>How to connect a phone or tablet</strong></summary>
<br />

Open **Settings > Devices & network > Connect & security**, turn on **Allow phone & tablet access**, choose **Require pairing** (or set a deck password), and scan the QR code. **Check connection** walks through the address, phone access and firewall if a phone can't connect.

<img src="docs/assets/screens/connect-security.jpg" alt="VDock Settings, Connect & security: Require pairing and password options, the deck QR code, a Check connection button and the Connected devices list with Rename and Revoke" width="820" />

</details>

> **Security:** LAN access is off by default. Anyone on your Wi-Fi who can reach the deck can press your keys, so turn on pairing or a deck password with it.

---

## 🎨 A dashboard you design

<img src="docs/assets/screens/dashboard-live.gif" alt="VDock's Media scene: translucent glass keys and a volume slider over a slowly swirling red-and-blue animated background" width="820" />

Every scene is a grid you lay out yourself: any size, any mix of buttons, sliders and live widgets.

- **Ten key designs**, from Glass and Gem to Neon Rim and Deck Key, per key or applied to all.
- **Dozens of animated backgrounds**, or your own image, with see-through keys on top.
- **Edit in place.** Tap the pencil, tap a **+** to search every action, drag to reorder, resize, add pages.
- **Docked sidebar** for keys that stay put on every scene.
- **Profiles** you can export and import, images included.

<div align="center">
<img src="docs/assets/screens/key-designs.png" alt="The ten VDock key designs: Classic, Glass, Glow Glass, Gem, Neon Rim, Watermark, Deck Key, Status Key, Full Art and Folder" width="620" />
</div>

<details>
<summary><strong>See edit mode</strong></summary>
<br />
<img src="docs/assets/screens/dashboard-edit-mode.png" alt="VDock edit mode: each key shows remove, edit and duplicate badges, empty cells show a plus, and a searchable Button Actions panel lists actions" width="820" />
</details>

### Popular apps, ready out of the box

Start from an **app template** instead of a blank grid: Claude Code, Claude Cowork, Grok Build, Copilot, Codex, Devin, VS Code, JetBrains, GitHub, OBS, ChatGPT, Figma, n8n and dozens more, or import a scene pack someone shared. Built-in actions cover hotkeys, media, system controls, webhooks and anything with an HTTP endpoint (Home Assistant, Zapier).

<table>
<tr>
<td width="50%"><img src="docs/assets/screens/scene-github.jpg" alt="VDock's GitHub scene: the scene bar with live dots on running apps, and keys for Open PRs, Review Me, CI, Inbox, New PR, PR Checks, Issues, Runs and Rerun Failed" /></td>
<td width="50%"><img src="docs/assets/screens/scene-media.jpg" alt="VDock's Media scene: Mute, Volume keys, a volume slider, Previous, Play and Next keys, and a Now Playing card with album art" /></td>
</tr>
<tr>
<td align="center"><em>GitHub: PRs, checks and reruns through <code>gh</code></em></td>
<td align="center"><em>Media: volume slider and a live Now Playing card</em></td>
</tr>
</table>

---

## 🤖 Wingy and the screensavers

When the deck is idle it comes alive. If an agent needs you, the alert appears on top.

<div align="center">
<img src="docs/assets/screens/wingy.gif" alt="Wingy, VDock's robot screensaver, next to a large clock: it types on a laptop while an agent codes, puts on headphones and dances while music plays, and squints happily when the pointer pets it" width="820" />
</div>

**Wingy** is a robot buddy that shares the screen with a big clock and shows what your PC is up to:

- **Coding agents:** types along while Claude Code or Grok Build works, waves a phone at you when the agent is waiting, and puts on a party hat when it's done.
- **Music:** headphones on and dancing while something plays.
- **System, time and weather:** sweats through CPU spikes, sips morning coffee, wears sunglasses on sunny days.
- **Poke it:** its eyes follow your finger. Tickle it and it giggles, circle around it and it gets dizzy.
- **Pick a personality:** Funny, Grumpy, Sarcastic, Sweet, or a random one each day.

<details>
<summary><strong>More of Wingy's moods</strong></summary>
<br />
<img src="docs/assets/screens/robot-buddy/showcase-grid.png" alt="Nine Wingy scenes: typing frenzy, bored at the desk, nodding off, jamming to music, rain umbrella, snow, heavy load, brain overload and thumbs up" width="820" />
</details>

### Four screensavers, or shuffle them all

<div align="center">
<img src="docs/assets/screens/screensaver-modes.png" alt="The four VDock screensavers in a 2x2 grid: Wingy the robot buddy, the widget dashboard, the system stats board and the Iso Field spectrum visualizer with a Now Playing card" width="820" />
</div>

| Screensaver | What it shows |
|---|---|
| 🤖 **Robot buddy** | Wingy and a big clock, reacting to agents, music, load and time of day. |
| 📰 **Widget dashboard** | Clock, weather, news and sports headlines, stock and crypto quotes, world clocks. Drag and resize every widget. No API keys required. |
| 🎵 **Spectrum visualizer** | 16 skins, from Winamp bars to Iso Field and Neon Flight, that follow the music itself, not your volume knob. Optional Now Playing card with media controls. |
| 📊 **System stats** | Full-screen CPU, memory, disk and network gauges plus the busiest processes. |

Choose one in **Settings > Appearance > Screen saver**. **Test** shows it right away.

---

## 🔒 Security and privacy

VDock can press keys and type into your terminal, so trust matters. **Everything runs on your own machine.**

- **No cloud, no account, no telemetry.** Your prompts, repo details and session activity never leave your PC.
- **Locked down by default.** LAN access is off until you turn it on. Pairing tokens are single-use and expire after 3 minutes, each phone gets its own revocable login, and repeated pairing attempts are rate-limited.
- **Agents report in locally**, through their official hooks to a localhost-only endpoint. You install or remove each hook from Settings, and only VDock's own entry is touched.
- **Keys stay on the PC.** API keys are saved to a local `.env`, accepted only from the PC itself, and never shown again or sent to other devices.
- **Works offline.** Only the optional screensaver feeds and GitHub (when you add a token) use the network.
- **Open source (MIT).** Startup refuses unsafe combinations. See [SECURITY.md](SECURITY.md).

Settings opens on an **Overview** of what's set up and what needs attention:

<img src="docs/assets/screens/settings-overview.jpg" alt="VDock Settings, Overview: a Needs attention list (LAN without a deck password, GitHub token not set, 3 of 4 agents hooked) and four quick switches" width="820" />

---

## 🚀 Install in 1 minute

**You need:** a Windows, macOS or Linux PC. A second screen is optional: the PC screen works too.

1. **Download** the installer for your OS from the **[latest release](https://github.com/ponya5/VDock/releases/latest)** (Windows `.exe`, macOS `.dmg`, Linux `.AppImage` / `.deb`) and run it.
2. **Open VDock.** A short tour drops you into working **Media** and **Claude Code** scenes with no configuration.
3. **Add your phone or tablet** (optional): see [Any screen is a deck](#-any-screen-is-a-deck).

> The builds aren't code-signed with a paid certificate yet, so your OS warns once:
> - **Windows:** choose **More info > Run anyway**.
> - **macOS:** open the app, click **Done**, then **System Settings > Privacy & Security > Open Anyway**. If that button is missing, run `xattr -dr com.apple.quarantine /Applications/VDock.app`.

**Optional tools** unlock extra actions (buttons stay greyed out with the reason until installed): [Claude Code](https://claude.com/product/claude-code), [GitHub CLI](https://cli.github.com) for PRs and CI, and Git.

<details>
<summary><strong>Build from source</strong></summary>

You need [Python 3.10–3.14](https://www.python.org/downloads/) (3.13 recommended) and [Node.js 20+](https://nodejs.org/):

```bash
git clone https://github.com/ponya5/VDock.git
cd VDock
```

- **Windows:** double-click **`setup.bat`**
- **macOS / Linux:** `./setup.sh`

Press **Enter** for the recommended full setup. It finds a supported Python, installs dependencies, picks free ports and adds VDock to your apps.

</details>

<details>
<summary><strong>Troubleshooting</strong></summary>

- **Python/Node not found:** reinstall with PATH enabled, restart the terminal
- **Port in use:** run `setup.bat --ports` / `./setup.sh --ports`
- **Blank white window on macOS:** AirPlay Receiver uses port 5000. Run `./setup.sh --ports`, then `cd frontend && npm run build`
- **Desktop window doesn't open:** open **http://localhost:3000** in a browser
- **macOS blocks the launcher:** right-click `VDock.app` and choose **Open**, first time only
- **Claude / GitHub buttons greyed out:** hover for the reason, usually the CLI isn't installed or `gh auth login` hasn't run
- **Keystroke actions do nothing:** they only fire when the target editor is focused. On macOS, allow the app that starts VDock under **System Settings > Privacy & Security** (**Accessibility** for hotkeys and windows, **Automation** for Spotify/Music, **Screen & System Audio Recording** for screenshots), then relaunch
- **Phone can't reach VDock:** turn on **Allow phone & tablet access** in **Settings > Devices & network > Connect & security** and press **Check connection**, or relaunch, allow the Windows firewall prompt for `python.exe`, and check both devices are on the same Wi-Fi
- **UI looks like an old build:** hard-refresh once
- **Something else:** **Settings > Logs** to tail or export logs, and include them with your issue

</details>

<details>
<summary><strong>Touchscreen as a second monitor (Windows)</strong>: fixing touch landing on the wrong screen</summary>

Windows often routes every tap to your *primary* display. Open **Tablet PC Settings**, go to **Display > Setup**, and tap the touchscreen when prompted. If that doesn't stick, run `multidigimon -touch` from a Command Prompt (as Administrator if it appears to do nothing).

</details>

<details>
<summary><strong>Configuration</strong></summary>

Almost everything lives in **Settings**. Server config is `backend/data/config.json` (created on first run, gitignored). Environment settings go in `.env` files copied from the committed templates ([`backend/.env.example`](backend/.env.example), [`frontend/.env.example`](frontend/.env.example)). Never commit the real ones. Secrets never reach the frontend and are stripped from logs and notifications.

</details>

<details>
<summary><strong>Uninstall</strong></summary>

For the installed app, remove it like any other app (your profiles are kept; remove agent hooks in Settings first). For a source checkout, run `uninstall.bat` / `./uninstall.sh`. It asks whether to keep your profiles and settings or remove everything.

</details>

---

## 🛠️ For developers

```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate         # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py

# Frontend (second terminal)
cd frontend
npm install
npm run dev
```

```bash
# Tests (or everything CI runs: scripts/check.ps1 on Windows, scripts/check.sh elsewhere)
cd backend && pip install -r requirements-dev.txt && pytest
cd frontend && npm test
```

**Architecture:** Vue 3 + TypeScript front end, Python Flask + Socket.IO back end, Electron shell for the desktop build. Integrations are self-detecting plugin packs under `backend/integrations/`. See the [developer guide](docs/development/DEVELOPER_GUIDE.md) and the [MCP server docs](docs/mcp.md). Run `npm run build` after UI changes, since Flask serves `frontend/dist`.

---

## 🤝 Join the community

VDock is built in the open, and **you are welcome here**, whether you've never opened a pull request or you've shipped a hundred.

- ⭐ **Star the repo** so others can find it
- 💡 **Share an idea** or report a bug in [Issues](https://github.com/ponya5/VDock/issues) (attach **Settings > Logs > Export**)
- 🧩 **Add an app template**: a scene for the tool you use every day
- 🔌 **Write an integration pack**: teach VDock a new app or agent
- 🎨 **Design a background, key style or screensaver skin**
- 🌍 **Translate or improve the docs**

**How:** fork, branch, open a PR. Read [CONTRIBUTING.md](docs/CONTRIBUTING.md) and the [developer guide](docs/development/DEVELOPER_GUIDE.md), and please follow our [Code of Conduct](docs/CODE_OF_CONDUCT.md). Not sure where to start? Open an issue and say hello.

Found a security problem? Please report it privately per [SECURITY.md](SECURITY.md).

---

## License

MIT, see [LICENSE](LICENSE).

<div align="center">
<br />

**VDock** | built by [Daniel Shalom (@ponya5)](https://github.com/ponya5)

If VDock is useful to you, a star on the repo helps other people find it.

</div>
