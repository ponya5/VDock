# VDock setup and troubleshooting

[Back to VDock](../README.md) · [Troubleshooting](#privacy-and-troubleshooting) · [Build from source](#development)

## Get started

1. **Install on your computer.** [Download the latest release](https://github.com/ponya5/VDock/releases/latest) for Windows, macOS or Linux. Open VDock on your computer. VDock is free, [MIT licensed](../LICENSE) and requires no VDock account.
2. **Connect your agent.** On the computer, open **Settings → Agents & automation → AI agents → Agent hooks**. Select Claude Code, Codex, Grok Build or Antigravity and choose **Install**. Follow any trust prompt and restart the agent session. Hooks report activity to VDock.
3. **Add a scene.** Go to **Agents & automation → Scene templates**, find your app and choose **Add Scene**. A scene gives you a layout of controls. The hook supplies live status.
4. **Pair your phone or tablet.** On a trusted Wi-Fi network, open **Settings → Devices & network → Connect & security**. Turn on **Allow phone & tablet access**, enable **Require pairing** or set a deck password, then scan the QR code. Restart VDock if prompted.
5. **Try it.** Ask your agent to run a small test. Open its scene on the phone and watch the state change. Add the page to your home screen for a full-screen deck.

> **Keep the pairing QR code private.** It signs a device in. Phone access starts off. Without authentication, anyone who can reach the deck can press keys and respond to agents. Review or revoke devices under **Connect & security**.

### Browse the AI coding templates

![Scene templates for Antigravity, Grok Build, Claude Code, GitHub Copilot, Cline and Kilo Code with example shortcuts](assets/screens/v4/gallery.jpg)

## Privacy and troubleshooting

VDock runs on your computer and serves the deck to connected devices. Those devices can display project names, prompts and replies. Optional integrations, feeds and actions can contact external services. Only import profiles and enable actions you trust. See the [security policy](../SECURITY.md).

### Connection, agent and desktop issues

- **Phone cannot connect.** Check that both devices share a network. Run **Check connection** in **Connect & security** and review any firewall prompt.
- **Status is missing.** Check the hook under **AI agents** and restart the agent. For Codex, follow the hook trust instructions shown after installation.
- **A shortcut does nothing.** Check the selected session and focus the target app. On macOS, check **Privacy & Security → Accessibility** for the app that launched VDock. Spotify and Music may also need Automation permission.
- **GitHub keys are unavailable.** Install [GitHub CLI](https://cli.github.com) and sign in with `gh auth login`.
- **Port conflict on a source install.** Run `setup.bat --ports` or `./setup.sh --ports`. Rebuild the frontend after changing ports.
- **Windows touch lands on another screen.** Open **Tablet PC Settings → Display → Setup** and identify the touch display.
- **Still stuck?** Check **Settings → System → Session logs**. Remove sensitive details before sharing logs in an [issue](https://github.com/ponya5/VDock/issues).

### Configuration and uninstall

Server settings live in `backend/data/config.json`. For source installs see the [backend](../backend/.env.example) and [frontend](../frontend/.env.example) environment templates. Keep local secrets out of Git.

Remove agent hooks in Settings before uninstalling. Uninstall packaged builds through your OS. For source installs, run `uninstall.bat` or `./uninstall.sh` and choose whether to keep your profiles.

## Development

VDock uses Vue 3 and TypeScript, a Flask and Socket.IO backend, and Electron for desktop builds.

### Install from source or run the development servers

Use [Python 3.10–3.14](https://www.python.org/downloads/) and [Node.js 20+](https://nodejs.org/).

```bash
git clone https://github.com/ponya5/VDock.git
cd VDock
```

For the guided setup, run `setup.bat` on Windows or `./setup.sh` on macOS and Linux. To work on the code directly, start the backend from the repository root.

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
python -m pip install -r requirements.txt
python app.py
```

In a second terminal, start the frontend from the repository root.

```bash
cd frontend
npm install
npm run dev
```

The desktop and network deck use `frontend/dist`. Run `npm run build` inside `frontend` after UI changes.

For local checks, run `scripts/check.ps1` on Windows or `scripts/check.sh` on macOS and Linux. For individual suites, run `npm test` in `frontend` and `python -m pytest` in `backend` after installing `requirements-dev.txt` in the active virtual environment.

[Developer guide](development/DEVELOPER_GUIDE.md) · [App integrations](APP_INTEGRATION_GUIDE.md) · [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md)

Share a workflow or report a bug in [Issues](https://github.com/ponya5/VDock/issues). Report vulnerabilities [privately](../SECURITY.md#reporting-a-vulnerability).
