[![Play the 42-second VDock video showing Claude CLI and Codex on a phone and tablet](docs/assets/vdock-showcase.jpg)](https://github.com/ponya5/VDock/releases/download/v4.0.0/vdock-showcase.mp4)

**[Watch the video · 42 seconds](https://github.com/ponya5/VDock/releases/download/v4.0.0/vdock-showcase.mp4)** · [Download VDock](https://github.com/ponya5/VDock/releases/latest) · [Get started](#get-started)

**Keep your editor full screen. Run your agents from the screen beside it.**

VDock turns a phone, tablet or touch panel into a control deck for your computer. See which agent needs you, review a command and respond without searching through terminal tabs. VDock is free and open source. You can use it without an account.

<sub>The video uses simulated agent sessions in VDock. The six tests ran in a local sample project.</sub>

## Follow Claude CLI and Codex

Say you're reviewing a pull request. Codex is checking payment webhooks when Claude Code asks to run the cart tests. Open [Mission Control](docs/assets/screens/v4/mission.png) to see who needs an answer and which projects are still running.

**Claude CLI · Lightfall**

Check the project and [review the command](docs/assets/screens/v4/agent-landscape.png) before approving or denying it. While Claude works, [queue a draft](docs/assets/screens/v4/phone.jpg) for the next turn. Read the last reply when the tests finish.

[![Claude Code CLI testing cart totals in landscape with the animated Lightfall background](docs/assets/screens/v4/lightfall.webp)](docs/assets/screens/v4/claude-landscape.jpg)

**Codex · Iridescence**

Switch to Codex to check recent activity. Pin the terminal you intend to control, then open [session shortcuts](docs/assets/screens/v4/codex-shortcuts.jpg) to interrupt, continue or resume a session. Available actions depend on the agent and its current state.

[![Codex checking payment webhooks in landscape with the animated Iridescence background](docs/assets/screens/v4/iridescence.webp)](docs/assets/screens/v4/codex-landscape.jpg)

## Use a phone, tablet or touch panel

![A tablet and two phones running VDock side by side on a desk](docs/assets/screens/mobile-tablet-devices.png)

<sub>An earlier VDock setup with two phones and a tablet. See the [current Codex tablet layout](docs/assets/screens/v4/codex-tablet.jpg).</sub>

- **On a phone**, use portrait for one-handed control. Rotate to landscape to keep the command and response buttons side by side. Swipe between scenes or scroll the scene bar.
- **On a tablet or desk panel**, keep more shortcuts visible beside your editor. Link scenes to apps so the controls follow the active window.

## Make the deck yours

Start with a [scene template](docs/assets/screens/v4/gallery.jpg) or build a grid from scratch. Put frequent actions within thumb reach, merge cells for a wide volume slider and save separate arrangements for portrait and landscape.

Choose a background for each scene. [Preview button styles, press effects and icon animations](docs/assets/screens/v4/buttons.jpg) together before applying them. Give a single key its own highlight color and motion so you can spot it quickly.

## Wingy and the screensavers

![Wingy types at a laptop, waves and dances with headphones beside the clock](docs/assets/screens/wingy.gif)

Wingy types while an agent works and dances when music plays. If a request comes in while the deck is idle, the alert can appear over the screensaver.

In **Settings → Appearance → Screen saver**, pick Wingy, a widget dashboard, live system stats or a music visualizer. You can also shuffle the four modes.

<details>
<summary>See all four screensavers and more of Wingy’s reactions</summary>

![Robot buddy, widget dashboard, system stats and music spectrum visualizer](docs/assets/screens/screensaver-modes.png)

![Wingy reacting to music, weather, system load and coding activity](docs/assets/screens/robot-buddy/showcase-grid.png)

</details>

## Get started

1. **Install VDock** on [Windows, macOS or Linux](https://github.com/ponya5/VDock/releases/latest). Open **Settings → Agents & automation** on your computer.
2. **Connect your agent.** Under **AI agents → Agent hooks**, install the hook and restart the agent session. In **Scene templates**, choose **Add Scene** for your agent.
3. **Pair your device.** On trusted Wi-Fi, open **Settings → Devices & network → Connect & security**. Enable **Allow phone & tablet access** and **Require pairing**, then scan the QR code with your phone or tablet. Keep the code private.

[Setup and troubleshooting](docs/DECK_SETUP.md) · [Build from source](docs/DECK_SETUP.md#development) · [Contributing](docs/CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE) · Built by [Daniel Shalom](https://github.com/ponya5)
