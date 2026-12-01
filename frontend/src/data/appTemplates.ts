import type { AgentCategoryId } from '@/utils/agentCategories'
export interface TemplateButton {
  label: string
  icon: string[]
  action: { type: string; config: Record<string, unknown> }
  style?: { backgroundColor?: string; textColor?: string }
  tooltip?: string
  /** Text under the name (the shortcut the key sends); derived from the action / tooltip when absent. */
  secondary?: string
  /** DL-166: agent-scene category override, for actions whose type alone can't say (generic hotkeys, empty prompts). */
  category?: AgentCategoryId
}
export interface AppTemplate {
  id: string
  name: string
  description: string
  icon: string[]
  logo?: string
  color: string
  buttons: TemplateButton[]
}
export interface TemplateCategory {
  id: string
  name: string
  icon: string[]
  templates: AppTemplate[]
}
const hk = (keys: string[]) => ({ type: "hotkey", config: { keys } })
const cmd = (command: string) => ({ type: "command", config: { command } })
const url = (u: string) => ({ type: "url", config: { url: u } })
// Launches an installed app by common name (e.g. "photoshop") via the OS's
// own app-name resolution (Windows `start "" "name"`, macOS `open -a name`).
// Not the "program" action type — that one requires a full, existing
// filesystem path (validated with Path.exists()), which a template can never
// supply since install locations vary per machine.
const prog = (program: string) => ({ type: "cross_platform", config: { action: "open_app", path: program } })
const aiAssistants: AppTemplate[] = [
  { id: "chatgpt", name: "ChatGPT", description: "OpenAI ChatGPT shortcuts", icon: ["fas","robot"], logo: "/logos/openai.png", color: "#10a37f", buttons: [
    { label: "New Chat", icon: ["fas","plus"], action: hk(["ctrl","shift","o"]), tooltip: "Start a new conversation" },
    { label: "Search", icon: ["fas","magnifying-glass"], action: hk(["ctrl","k"]), tooltip: "Search chats" },
    { label: "Open ChatGPT", icon: ["fas","arrow-up-right-from-square"], action: url("https://chat.openai.com"), tooltip: "Open in browser" },
    { label: "GPT-4o", icon: ["fas","brain"], action: url("https://chat.openai.com/?model=gpt-4o"), tooltip: "Open GPT-4o" },
    { label: "DALL-E", icon: ["fas","image"], action: url("https://chat.openai.com/?model=dall-e-3"), tooltip: "Open image generation" },
    { label: "Browse GPTs", icon: ["fas","puzzle-piece"], action: url("https://chat.openai.com/gpts"), tooltip: "Browse GPTs" },
    { label: "Sora", icon: ["fas","video"], action: url("https://sora.com"), tooltip: "OpenAI Sora video generation" },
    { label: "API Platform", icon: ["fas","code"], action: url("https://platform.openai.com"), tooltip: "OpenAI API platform" },
  ]},
  { id: "claude-cowork", name: "Claude Cowork", description: "Claude Cowork: agentic tasks on your files, scheduling, connectors and plugins", icon: ["fas","people-group"], logo: "/logos/claudecowork-color.png", color: "#d97757", buttons: [
    // Cowork is Claude's knowledge-work agent (files, schedules, connectors), not a coding terminal - so this scene is about
    // launching/steering tasks and the places Cowork is configured. Anthropic publishes no official Cowork hotkeys; the chords
    // below are the common desktop-app ones, so check them in the app's menus.
    { label: "Open Claude", icon: ["fas","window-maximize"], action: prog("Claude Desktop"), tooltip: "Launch the Claude desktop app, then pick the Cowork tab" },
    { label: "New Task", icon: ["fas","plus"], action: hk(["mod","n"]), tooltip: "Start a new task (Ctrl+N)" },
    { label: "Quick Entry", icon: ["fas","bolt"], action: hk(["mod","shift","space"]), tooltip: "Summon Claude from any app (Ctrl+Shift+Space; the chord is set in Claude desktop settings)" },
    { label: "Stop", icon: ["fas","hand"], action: hk(["escape"]), tooltip: "Stop the current task (Esc)" },
    { label: "Scheduled", icon: ["fas","clock"], action: url("https://claude.ai/scheduled"), tooltip: "View and manage scheduled tasks" },
    { label: "Connectors", icon: ["fas","plug"], action: url("https://claude.ai/settings/connectors"), tooltip: "Slack, Drive, Notion, Gmail and other connectors" },
    { label: "Plugins", icon: ["fas","puzzle-piece"], action: url("https://claude.com/plugins"), tooltip: "Browse plugins (skills, connectors, sub-agents)" },
    { label: "Projects", icon: ["fas","folder-open"], action: url("https://claude.ai/projects"), tooltip: "Workspaces with their own files, instructions and memory" },
    { label: "Cowork Settings", icon: ["fas","gear"], action: url("https://claude.ai/settings/cowork"), tooltip: "Global instructions, browser, permissions" },
    { label: "Usage", icon: ["fas","gauge-high"], action: url("https://claude.ai/settings/usage"), tooltip: "Check your usage limits (Cowork tasks use a lot)" },
  ]},
  { id: "gemini", name: "Gemini", description: "Google Gemini shortcuts", icon: ["fas","gem"], logo: "/logos/gemini-color.png", color: "#4285f4", buttons: [
    { label: "Open Gemini", icon: ["fas","arrow-up-right-from-square"], action: url("https://gemini.google.com"), tooltip: "Open Gemini" },
    // Real deep link — the web app has no new-chat keyboard shortcut, but
    // /app always lands on a fresh conversation.
    { label: "New Chat", icon: ["fas","plus"], action: url("https://gemini.google.com/app"), tooltip: "New conversation" },
    { label: "Gems", icon: ["fas","gem"], action: url("https://gemini.google.com/gems"), tooltip: "Custom Gem manager" },
    { label: "Gemini Advanced", icon: ["fas","star"], action: url("https://gemini.google.com/advanced"), tooltip: "Open Gemini Advanced" },
    { label: "AI Studio", icon: ["fas","flask"], action: url("https://aistudio.google.com"), tooltip: "Open AI Studio" },
    { label: "Studio Prompt", icon: ["fas","wand-magic-sparkles"], action: url("https://aistudio.google.com/prompts/new_chat"), tooltip: "New AI Studio prompt" },
    { label: "API Key", icon: ["fas","key"], action: url("https://aistudio.google.com/apikey"), tooltip: "Get a Gemini API key" },
    { label: "Activity", icon: ["fas","clock-rotate-left"], action: url("https://myactivity.google.com/product/gemini"), tooltip: "Gemini Apps activity" },
  ]},
  { id: "grok", name: "Grok", description: "xAI Grok shortcuts", icon: ["fas","robot"], logo: "/logos/grok.png", color: "#1da1f2", buttons: [
    { label: "Open Grok", icon: ["fas","arrow-up-right-from-square"], action: url("https://grok.com"), tooltip: "Open Grok" },
    { label: "New Chat", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "New conversation" },
    { label: "Grok 3", icon: ["fas","brain"], action: url("https://grok.com"), tooltip: "Open Grok 3" },
    { label: "Grok on X", icon: ["fab","x-twitter"], action: url("https://x.com/i/grok"), tooltip: "Grok inside X" },
    { label: "Console", icon: ["fas","gauge-high"], action: url("https://console.x.ai"), tooltip: "xAI API console" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://docs.x.ai"), tooltip: "xAI API docs" },
    { label: "Models", icon: ["fas","brain"], action: url("https://docs.x.ai/docs/models"), tooltip: "Available models" },
    { label: "Status", icon: ["fas","heart-pulse"], action: url("https://status.x.ai"), tooltip: "Service status" },
  ]},
  { id: "deepseek", name: "DeepSeek", description: "DeepSeek AI shortcuts", icon: ["fas","robot"], logo: "/logos/deepseek-color.png", color: "#4f6ef7", buttons: [
    { label: "Open DeepSeek", icon: ["fas","arrow-up-right-from-square"], action: url("https://chat.deepseek.com"), tooltip: "Open DeepSeek" },
    { label: "New Chat", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "New conversation" },
    { label: "DeepThink R1", icon: ["fas","brain"], action: url("https://chat.deepseek.com"), tooltip: "DeepThink R1 mode" },
    { label: "API Platform", icon: ["fas","code"], action: url("https://platform.deepseek.com"), tooltip: "DeepSeek API platform" },
    { label: "API Docs", icon: ["fas","book-open"], action: url("https://api-docs.deepseek.com"), tooltip: "API documentation" },
    { label: "Usage", icon: ["fas","chart-line"], action: url("https://platform.deepseek.com/usage"), tooltip: "API usage" },
    { label: "API Keys", icon: ["fas","key"], action: url("https://platform.deepseek.com/api_keys"), tooltip: "Manage API keys" },
    { label: "Top Up", icon: ["fas","credit-card"], action: url("https://platform.deepseek.com/top_up"), tooltip: "Add credit" },
    { label: "Status", icon: ["fas","heart-pulse"], action: url("https://status.deepseek.com"), tooltip: "Service status" },
  ]},
  { id: "notebooklm", name: "NotebookLM", description: "Google NotebookLM shortcuts", icon: ["fas","book"], logo: "/logos/notebooklm.png", color: "#1a73e8", buttons: [
    { label: "Open NotebookLM", icon: ["fas","arrow-up-right-from-square"], action: url("https://notebooklm.google.com"), tooltip: "Open NotebookLM" },
    { label: "New Notebook", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "Create new notebook" },
    { label: "Audio Overview", icon: ["fas","headphones"], action: hk(["ctrl","shift","a"]), tooltip: "Generate audio overview" },
    { label: "Help", icon: ["fas","circle-question"], action: url("https://support.google.com/notebooklm"), tooltip: "NotebookLM help" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
  ]},
  { id: "manus", name: "Manus", description: "Manus AI agent shortcuts", icon: ["fas","robot"], logo: "/logos/manus.png", color: "#6c63ff", buttons: [
    { label: "Open Manus", icon: ["fas","arrow-up-right-from-square"], action: url("https://manus.im"), tooltip: "Open Manus" },
    { label: "New Task", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "Start new task" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://manus.im/docs"), tooltip: "Manus docs" },
    { label: "Help", icon: ["fas","circle-question"], action: url("https://help.manus.im"), tooltip: "Help center" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
  ]},
]
const aiCoding: AppTemplate[] = [
  { id: "antigravity", name: "Antigravity", description: "Google Antigravity IDE agent controls", icon: ["fas","rocket"], logo: "/logos/antigravity-color.png", color: "#8b5cf6", buttons: [
    // Live controls: keystrokes into the focused Antigravity window.
    { label: "Agent Panel", icon: ["fas","comments"], action: { type: "antigravity_agent", config: {} }, tooltip: "Show/hide the agent panel (Ctrl+L)" },
    { label: "New Chat", icon: ["fas","plus"], action: { type: "antigravity_new_thread", config: {} }, tooltip: "New conversation thread (Ctrl+Shift+L)" },
    { label: "Submit", icon: ["fas","paper-plane"], action: { type: "antigravity_submit", config: {} }, tooltip: "Send the typed prompt" },
    { label: "Continue", icon: ["fas","forward"], action: { type: "antigravity_followup", config: { text: "continue" } }, tooltip: "Type \"continue\" and send it" },
    { label: "Stop", icon: ["fas","hand"], action: { type: "antigravity_stop", config: {} }, tooltip: "Halt the running agent (Esc)" },
    { label: "Manager", icon: ["fas","table-columns"], action: { type: "antigravity_manager", config: {} }, tooltip: "Toggle Editor ? Agent Manager (Ctrl+E)" },
    { label: "Inline Cmd", icon: ["fas","wand-magic-sparkles"], action: { type: "antigravity_inline", config: {} }, tooltip: "Inline AI command (Ctrl+I)" },
    { label: "Terminal", icon: ["fas","terminal"], action: { type: "antigravity_toggle_terminal", config: {} }, tooltip: "Toggle terminal (Ctrl+`)" },
    { label: "Quick Open", icon: ["fas","magnifying-glass"], action: { type: "antigravity_quick_open", config: {} }, tooltip: "Jump to a file (Ctrl+P)" },
    { label: "Open Antigravity", icon: ["fas","window-maximize"], action: prog("antigravity"), tooltip: "Launch the Antigravity app" },
  ]},
  { id: "cursor", name: "Grok Build", description: "Grok Build AI editor agent controls", icon: ["fas","i-cursor"], logo: "/logos/cursor.png", color: "#000000", buttons: [
    // Live controls: keystrokes into the focused Cursor window.
    { label: "New Agent", icon: ["fas","paper-plane"], action: { type: "cursor_prompt", config: {} }, tooltip: "New agent chat + prompt (Ctrl+Shift+L)", category: "session" },
    { label: "Continue", icon: ["fas","forward"], action: { type: "cursor_followup", config: { text: "continue" } }, tooltip: "Type \"continue\" and send it" },
    { label: "Submit", icon: ["fas","check"], action: { type: "cursor_submit", config: {} }, tooltip: "Send the typed prompt" },
    { label: "Stop", icon: ["fas","hand"], action: { type: "cursor_cancel", config: {} }, tooltip: "Cancel generation (Ctrl+Shift+Backspace)" },
    { label: "Chat", icon: ["fas","comments"], action: { type: "cursor_chat", config: {} }, tooltip: "Toggle chat pane (Ctrl+L)" },
    { label: "Composer", icon: ["fas","wand-magic-sparkles"], action: { type: "cursor_composer", config: {} }, tooltip: "Open Composer (Ctrl+I)" },
    { label: "Inline Edit", icon: ["fas","pen"], action: { type: "cursor_inline_edit", config: {} }, tooltip: "Edit selection with AI (Ctrl+K)" },
    { label: "Accept", icon: ["fas","check-double"], action: { type: "cursor_accept", config: {} }, tooltip: "Accept diff (Ctrl+Enter)" },
    { label: "Reject", icon: ["fas","xmark"], action: { type: "cursor_reject", config: {} }, tooltip: "Reject diff (Ctrl+Shift+Backspace)" },
    { label: "Terminal", icon: ["fas","terminal"], action: { type: "cursor_toggle_terminal", config: {} }, tooltip: "Toggle terminal (Ctrl+`)" },
    { label: "Mode", icon: ["fas","arrows-rotate"], action: hk(["shift","tab"]), tooltip: "Rotate agent modes (Shift+Tab)", category: "control" },
    { label: "Agent Layout", icon: ["fas","table-columns"], action: hk(["mod","e"]), tooltip: "Toggle the agent layout (Ctrl+E)", category: "tools" },
    { label: "Models", icon: ["fas","brain"], action: hk(["mod","/"]), tooltip: "Loop between AI models (Ctrl+/)", category: "control" },
    { label: "Palette", icon: ["fas","terminal"], action: { type: "cursor_command_palette", config: {} }, tooltip: "Command palette (Ctrl+Shift+P)" },
  ]},
  { id: "claude-code", name: "Claude Code", description: "Anthropic Claude Code CLI shortcuts", icon: ["fas","terminal"], logo: "/logos/claudecode-color.png", color: "#d97757", buttons: [
    // Live-session controls: keystrokes into the terminal running Claude Code.
    { label: "Submit", icon: ["fas","paper-plane"], action: { type: "cc_submit", config: {} }, tooltip: "Send the prompt you typed (Enter)" },
    { label: "Continue", icon: ["fas","forward"], action: { type: "cc_prompt", config: { text: "continue" } }, tooltip: "Type \"continue\" and send it" },
    { label: "Interrupt", icon: ["fas","hand"], action: { type: "cc_interrupt", config: {} }, tooltip: "Stop the current response (Esc)" },
    { label: "New Session", icon: ["fas","plus"], action: { type: "cc_clear", config: {} }, tooltip: "/clear — fresh session" },
    { label: "Resume", icon: ["fas","rotate-right"], action: { type: "cc_resume", config: {} }, tooltip: "/resume — pick up a session" },
    { label: "Mode", icon: ["fas","arrows-rotate"], action: { type: "cc_mode", config: {} }, tooltip: "Cycle permission mode" },
    { label: "Model", icon: ["fas","brain"], action: { type: "cc_model", config: {} }, tooltip: "/model — model picker" },
    { label: "Add File", icon: ["fas","paperclip"], action: { type: "cc_add_file", config: {} }, tooltip: "@ file mention picker" },
    // One-shot runs: these spawn their own claude process, no session needed.
    { label: "Open Claude", icon: ["fas","window-maximize"], action: { type: "claude_continue", config: {} }, tooltip: "Open a new terminal session" },
    { label: "Review Diff", icon: ["fas","code-pull-request"], action: cmd('claude -p "review the current git diff"'), tooltip: "Review changes" },
    { label: "Queue", icon: ["fas","hourglass-half"], action: { type: "cc_queue", config: {} }, tooltip: "Run the typed message after the current turn (Ctrl+X, Enter)" },
    { label: "Compact", icon: ["fas","compress"], action: { type: "cc_compact", config: {} }, tooltip: "/compact - free up context" },
    { label: "Rewind", icon: ["fas","backward"], action: { type: "cc_rewind", config: {} }, tooltip: "Rewind to an earlier message (Esc Esc)" },
    { label: "Thinking", icon: ["fas","lightbulb"], action: { type: "cc_thinking", config: {} }, tooltip: "Toggle extended thinking (Alt+T)" },
    { label: "Transcript", icon: ["fas","scroll"], action: { type: "cc_transcript", config: {} }, tooltip: "Detailed tool-use transcript (Ctrl+O)" },
  ]},
  { id: "github-copilot", name: "GitHub Copilot", description: "GitHub Copilot shortcuts", icon: ["fas","code"], logo: "/logos/githubcopilot.png", color: "#6e40c9", buttons: [
    { label: "Accept", icon: ["fas","check"], action: hk(["tab"]), tooltip: "Accept suggestion" },
    { label: "Dismiss", icon: ["fas","xmark"], action: hk(["escape"]), tooltip: "Dismiss suggestion" },
    { label: "Next", icon: ["fas","chevron-right"], action: hk(["alt","]"]), tooltip: "Next suggestion" },
    { label: "Prev", icon: ["fas","chevron-left"], action: hk(["alt","["]), tooltip: "Previous suggestion" },
    { label: "Chat", icon: ["fas","comments"], action: { type: "copilot_chat", config: {} }, tooltip: "Open the Copilot Chat view (Ctrl+Alt+I)" },
    { label: "Inline Chat", icon: ["fas","comment-dots"], action: { type: "copilot_inline", config: {} }, tooltip: "Inline chat (Ctrl+I)" },
    { label: "Trigger", icon: ["fas","wand-magic-sparkles"], action: hk(["alt","\\"]), tooltip: "Trigger an inline suggestion" },
    { label: "Accept Word", icon: ["fas","forward-step"], action: hk(["mod","right"]), tooltip: "Accept the next word of a suggestion" },
    { label: "Quick Chat", icon: ["fas","bolt"], action: hk(["mod","shift","alt","l"]), tooltip: "Copilot quick chat (Ctrl+Shift+Alt+L)" },
    { label: "Explain", icon: ["fas","circle-question"], action: { type: "copilot_explain", config: {} }, tooltip: "/explain - explain the selected code in Chat" },
    { label: "Fix", icon: ["fas","screwdriver-wrench"], action: { type: "copilot_fix", config: {} }, tooltip: "/fix - fix the selected code or error" },
    { label: "Tests", icon: ["fas","vial"], action: { type: "copilot_tests", config: {} }, tooltip: "/tests - generate tests" },
    { label: "Document", icon: ["fas","file-lines"], action: { type: "copilot_doc", config: {} }, tooltip: "/doc - add documentation" },
    { label: "New Chat", icon: ["fas","plus"], action: hk(["mod","n"]), tooltip: "New chat with the Chat view focused (Ctrl+N)" },
  ]},
  { id: "cline", name: "Cline", description: "Cline AI coding assistant shortcuts", icon: ["fas","terminal"], logo: "/logos/cline.png", color: "#7c3aed", buttons: [
    { label: "Open Cline", icon: ["fas","sidebar"], action: hk(["mod","shift","p"]), tooltip: "Open Cline panel" },
    { label: "New Task", icon: ["fas","plus"], action: hk(["mod","shift","n"]), tooltip: "New Cline task" },
    { label: "Approve", icon: ["fas","check"], action: hk(["enter"]), tooltip: "Approve action" },
    { label: "Reject", icon: ["fas","xmark"], action: hk(["escape"]), tooltip: "Reject action" },
    { label: "Add to Cline", icon: ["fas","circle-plus"], action: hk(["mod","'"]), tooltip: "Add selection to Cline" },
    { label: "Terminal", icon: ["fas","terminal"], action: hk(["ctrl","`"]), tooltip: "Toggle terminal" },
    { label: "Quick Open", icon: ["fas","magnifying-glass"], action: hk(["mod","p"]), tooltip: "Jump to a file" },
    { label: "Save", icon: ["fas","floppy-disk"], action: hk(["mod","s"]), tooltip: "Save file" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://docs.cline.bot"), tooltip: "Cline documentation" },
    { label: "Settings", icon: ["fas","gear"], action: hk(["mod",","]), tooltip: "Open settings" },
  ]},
  { id: "kilo-code", name: "Kilo Code", description: "Kilo Code AI assistant shortcuts", icon: ["fas","code"], logo: "/logos/kilocode.png", color: "#0ea5e9", buttons: [
    { label: "Open Panel", icon: ["fas","sidebar"], action: hk(["mod","shift","k"]), tooltip: "Open Kilo Code" },
    { label: "New Task", icon: ["fas","plus"], action: hk(["mod","shift","n"]), tooltip: "New task" },
    { label: "Command Palette", icon: ["fas","terminal"], action: hk(["mod","shift","p"]), tooltip: "Command palette" },
    { label: "Terminal", icon: ["fas","terminal"], action: hk(["ctrl","`"]), tooltip: "Toggle terminal" },
    { label: "Quick Open", icon: ["fas","magnifying-glass"], action: hk(["mod","p"]), tooltip: "Jump to a file" },
    { label: "Save", icon: ["fas","floppy-disk"], action: hk(["mod","s"]), tooltip: "Save file" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://kilo.ai/docs"), tooltip: "Kilo Code documentation" },
    { label: "Settings", icon: ["fas","gear"], action: hk(["mod",","]), tooltip: "Open settings" },
  ]},
  { id: "codex", name: "Codex", description: "OpenAI Codex CLI shortcuts", icon: ["fas","terminal"], logo: "/logos/codex-color.png", color: "#10a37f", buttons: [
    { label: "Interrupt", icon: ["fas","hand"], action: { type: "codex_interrupt", config: {} }, tooltip: "Stop the current turn (Esc)" },
    { label: "Continue", icon: ["fas","forward"], action: { type: "codex_prompt", config: { text: "continue" } }, tooltip: "Type \"continue\" and send it" },
    { label: "Submit", icon: ["fas","paper-plane"], action: { type: "codex_submit", config: {} }, tooltip: "Send the typed prompt (Enter)" },
    { label: "Approve", icon: ["fas","circle-check"], action: { type: "codex_approve", config: {} }, tooltip: "Approve the pending command (y)" },
    { label: "Deny", icon: ["fas","xmark"], action: { type: "codex_deny", config: {} }, tooltip: "Deny the pending command (n)" },
    { label: "Approvals", icon: ["fas","shield"], action: { type: "codex_approvals", config: {} }, tooltip: "/approvals - change the approval mode" },
    { label: "Compact", icon: ["fas","compress"], action: { type: "codex_compact", config: {} }, tooltip: "/compact - free up context" },
    { label: "Start Codex", icon: ["fas","play"], action: cmd("codex"), tooltip: "Start Codex CLI" },
    { label: "Full Auto", icon: ["fas","bolt"], action: cmd("codex --approval-mode full-auto"), tooltip: "Full auto mode" },
    { label: "Quiet Mode", icon: ["fas","volume-xmark"], action: cmd("codex -q"), tooltip: "Quiet mode" },
    { label: "Resume", icon: ["fas","rotate-right"], action: cmd("codex resume"), tooltip: "Resume a previous session" },
    { label: "Auto Edit", icon: ["fas","pen"], action: cmd("codex --approval-mode auto-edit"), tooltip: "Auto-apply edits, ask before commands" },
    { label: "Suggest", icon: ["fas","lightbulb"], action: cmd("codex --approval-mode suggest"), tooltip: "Suggest-only mode" },
    { label: "Review Diff", icon: ["fas","code-pull-request"], action: cmd("codex exec \"review the current git diff\""), tooltip: "One-shot review of uncommitted changes" },
    { label: "Login", icon: ["fas","key"], action: cmd("codex login"), tooltip: "Sign in to Codex" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://developers.openai.com/codex"), tooltip: "Codex documentation" },
  ]},
  { id: "openclaw", name: "OpenClaw", description: "OpenClaw AI shortcuts", icon: ["fas","robot"], logo: "/logos/openclaw-color.png", color: "#f59e0b", buttons: [
    { label: "Open OpenClaw", icon: ["fas","arrow-up-right-from-square"], action: url("https://openclaw.ai"), tooltip: "Open OpenClaw" },
    { label: "Onboard", icon: ["fas","rocket"], action: cmd("openclaw onboard"), tooltip: "First-run setup wizard" },
    { label: "Gateway", icon: ["fas","tower-broadcast"], action: cmd("openclaw gateway"), tooltip: "Start the gateway" },
    { label: "Dashboard", icon: ["fas","gauge-high"], action: cmd("openclaw dashboard"), tooltip: "Open the control dashboard" },
    { label: "Status", icon: ["fas","heart-pulse"], action: cmd("openclaw status"), tooltip: "Show status" },
    { label: "Doctor", icon: ["fas","stethoscope"], action: cmd("openclaw doctor"), tooltip: "Diagnose problems" },
    { label: "Logs", icon: ["fas","scroll"], action: cmd("openclaw logs"), tooltip: "Tail the logs" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://docs.openclaw.ai"), tooltip: "OpenClaw documentation" },
  ]},
]
const aiImageVideo: AppTemplate[] = [
  { id: "midjourney", name: "Midjourney", description: "Midjourney image generation shortcuts", icon: ["fas","image"], logo: "/logos/midjourney.png", color: "#000000", buttons: [
    { label: "Open MJ", icon: ["fas","arrow-up-right-from-square"], action: url("https://www.midjourney.com"), tooltip: "Open Midjourney" },
    { label: "Discord", icon: ["fab","discord"], action: url("https://discord.com/channels/@me"), tooltip: "Open Discord for MJ" },
    { label: "/imagine", icon: ["fas","wand-magic-sparkles"], action: { type: "text", config: { text: "/imagine prompt: " } }, tooltip: "Type /imagine" },
    { label: "/describe", icon: ["fas","align-left"], action: { type: "text", config: { text: "/describe " } }, tooltip: "Describe an image" },
    { label: "Upscale", icon: ["fas","up-right-and-down-left-from-center"], action: { type: "text", config: { text: "U1" } }, tooltip: "Upscale option 1" },
    { label: "Variation", icon: ["fas","shuffle"], action: { type: "text", config: { text: "V1" } }, tooltip: "Variation option 1" },
    { label: "Explore", icon: ["fas","compass"], action: url("https://www.midjourney.com/explore"), tooltip: "Explore community creations" },
    { label: "Create", icon: ["fas","wand-magic-sparkles"], action: url("https://www.midjourney.com/imagine"), tooltip: "Create images" },
    { label: "Archive", icon: ["fas","box-archive"], action: url("https://www.midjourney.com/archive"), tooltip: "Your archive" },
  ]},
  { id: "ideogram", name: "Ideogram", description: "Ideogram AI image shortcuts", icon: ["fas","image"], logo: "/logos/ideogram.png", color: "#6366f1", buttons: [
    { label: "Open Ideogram", icon: ["fas","arrow-up-right-from-square"], action: url("https://ideogram.ai"), tooltip: "Open Ideogram" },
    { label: "New Image", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "Generate new image" },
    { label: "Remix", icon: ["fas","shuffle"], action: hk(["ctrl","r"]), tooltip: "Remix image" },
    { label: "Explore", icon: ["fas","compass"], action: url("https://ideogram.ai/explore"), tooltip: "Explore creations" },
    { label: "Pricing", icon: ["fas","credit-card"], action: url("https://ideogram.ai/pricing"), tooltip: "Plans" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
  ]},
  { id: "recraft", name: "Recraft", description: "Recraft AI design shortcuts", icon: ["fas","pen-nib"], logo: "/logos/recraft.png", color: "#f43f5e", buttons: [
    { label: "Open Recraft", icon: ["fas","arrow-up-right-from-square"], action: url("https://www.recraft.ai"), tooltip: "Open Recraft" },
    { label: "New Canvas", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "New canvas" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
    { label: "Fullscreen", icon: ["fas","expand"], action: hk(["f11"]), tooltip: "Toggle fullscreen" },
    { label: "Zoom In", icon: ["fas","magnifying-glass-plus"], action: hk(["ctrl","="]), tooltip: "Zoom in" },
  ]},
  { id: "flux", name: "Flux", description: "Black Forest Labs Flux shortcuts", icon: ["fas","image"], logo: "/logos/flux.png", color: "#0f172a", buttons: [
    { label: "Open Flux", icon: ["fas","arrow-up-right-from-square"], action: url("https://flux1.ai"), tooltip: "Open Flux" },
    { label: "Flux Pro", icon: ["fas","star"], action: url("https://flux1.ai/flux-pro"), tooltip: "Flux Pro" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
    { label: "Fullscreen", icon: ["fas","expand"], action: hk(["f11"]), tooltip: "Toggle fullscreen" },
    { label: "Zoom In", icon: ["fas","magnifying-glass-plus"], action: hk(["ctrl","="]), tooltip: "Zoom in" },
  ]},
  { id: "sora", name: "Sora", description: "OpenAI Sora video generation", icon: ["fas","video"], logo: "/logos/sora-color.png", color: "#10a37f", buttons: [
    { label: "Open Sora", icon: ["fas","arrow-up-right-from-square"], action: url("https://sora.com"), tooltip: "Open Sora" },
    { label: "New Video", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "Create new video" },
    { label: "Explore", icon: ["fas","compass"], action: url("https://sora.com/explore"), tooltip: "Explore videos" },
    { label: "Library", icon: ["fas","photo-film"], action: url("https://sora.com/library"), tooltip: "Your library" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
  ]},
  { id: "runway", name: "Runway", description: "Runway ML video generation shortcuts", icon: ["fas","film"], logo: "/logos/runway.png", color: "#1a1a2e", buttons: [
    { label: "Open Runway", icon: ["fas","arrow-up-right-from-square"], action: url("https://runwayml.com"), tooltip: "Open Runway" },
    { label: "Gen-3 Alpha", icon: ["fas","video"], action: url("https://app.runwayml.com/video-tools/teams/me/ai-tools/gen3a"), tooltip: "Gen-3 Alpha" },
    { label: "Img to Video", icon: ["fas","images"], action: url("https://app.runwayml.com"), tooltip: "Image to video" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
    { label: "Fullscreen", icon: ["fas","expand"], action: hk(["f11"]), tooltip: "Toggle fullscreen" },
  ]},
  { id: "lightricks", name: "Lightricks", description: "Lightricks AI creative tools", icon: ["fas","wand-magic-sparkles"], logo: "/logos/lightricks.png", color: "#ff6b6b", buttons: [
    { label: "Open Lightricks", icon: ["fas","arrow-up-right-from-square"], action: url("https://www.lightricks.com"), tooltip: "Open Lightricks" },
    { label: "LTX Studio", icon: ["fas","film"], action: url("https://ltx.studio"), tooltip: "Open LTX Studio" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
    { label: "Fullscreen", icon: ["fas","expand"], action: hk(["f11"]), tooltip: "Toggle fullscreen" },
    { label: "Zoom In", icon: ["fas","magnifying-glass-plus"], action: hk(["ctrl","="]), tooltip: "Zoom in" },
  ]},
  { id: "minimax", name: "MiniMax", description: "MiniMax AI video generation", icon: ["fas","video"], logo: "/logos/minimax-color.png", color: "#7c3aed", buttons: [
    { label: "Open MiniMax", icon: ["fas","arrow-up-right-from-square"], action: url("https://hailuoai.video"), tooltip: "Open MiniMax" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
    { label: "Fullscreen", icon: ["fas","expand"], action: hk(["f11"]), tooltip: "Toggle fullscreen" },
    { label: "Zoom In", icon: ["fas","magnifying-glass-plus"], action: hk(["ctrl","="]), tooltip: "Zoom in" },
    { label: "Zoom Out", icon: ["fas","magnifying-glass-minus"], action: hk(["ctrl","-"]), tooltip: "Zoom out" },
  ]},
  { id: "suno", name: "Suno", description: "Suno AI music generation", icon: ["fas","music"], logo: "/logos/suno.png", color: "#f59e0b", buttons: [
    { label: "Open Suno", icon: ["fas","arrow-up-right-from-square"], action: url("https://suno.com"), tooltip: "Open Suno" },
    { label: "Create Song", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "Create new song" },
    { label: "My Songs", icon: ["fas","list"], action: url("https://suno.com/me"), tooltip: "My songs" },
    { label: "Explore", icon: ["fas","compass"], action: url("https://suno.com/explore"), tooltip: "Explore songs" },
    { label: "Create", icon: ["fas","wand-magic-sparkles"], action: url("https://suno.com/create"), tooltip: "Create a song" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
  ]},
]
const designCreative: AppTemplate[] = [
  { id: "figma", name: "Figma", description: "Figma design shortcuts", icon: ["fab","figma"], logo: "/logos/figma-color.png", color: "#f24e1e", buttons: [
    { label: "Frame", icon: ["fas","square"], action: hk(["f"]), tooltip: "Create frame" },
    { label: "Rectangle", icon: ["fas","vector-square"], action: hk(["r"]), tooltip: "Draw rectangle" },
    { label: "Text", icon: ["fas","font"], action: hk(["t"]), tooltip: "Add text" },
    { label: "Pen", icon: ["fas","pen-nib"], action: hk(["p"]), tooltip: "Pen tool" },
    { label: "Component", icon: ["fas","cube"], action: hk(["ctrl","alt","k"]), tooltip: "Create component" },
    { label: "Auto Layout", icon: ["fas","table-columns"], action: hk(["shift","a"]), tooltip: "Add auto layout" },
    { label: "Group", icon: ["fas","object-group"], action: hk(["ctrl","g"]), tooltip: "Group selection" },
    { label: "Ungroup", icon: ["fas","object-ungroup"], action: hk(["ctrl","shift","g"]), tooltip: "Ungroup" },
    { label: "Zoom Fit", icon: ["fas","expand"], action: hk(["shift","1"]), tooltip: "Zoom to fit" },
    { label: "Preview", icon: ["fas","play"], action: hk(["ctrl","alt","enter"]), tooltip: "Present" },
  ]},
  { id: "adobe-cc", name: "Adobe CC", description: "Adobe Creative Cloud shortcuts", icon: ["fas","palette"], logo: "/logos/adobe-color.png", color: "#ff0000", buttons: [
    { label: "Photoshop", icon: ["fas","image"], action: prog("photoshop"), tooltip: "Open Photoshop" },
    { label: "Illustrator", icon: ["fas","pen-nib"], action: prog("illustrator"), tooltip: "Open Illustrator" },
    { label: "Premiere", icon: ["fas","film"], action: prog("premiere"), tooltip: "Open Premiere Pro" },
    { label: "After Effects", icon: ["fas","wand-magic-sparkles"], action: prog("aftereffects"), tooltip: "Open After Effects" },
    { label: "CC Desktop", icon: ["fas","grid-2"], action: prog("adobe creative cloud"), tooltip: "Open CC Desktop" },
    { label: "Lightroom", icon: ["fas","camera"], action: prog("lightroom"), tooltip: "Open Lightroom" },
    { label: "InDesign", icon: ["fas","newspaper"], action: prog("indesign"), tooltip: "Open InDesign" },
    { label: "Acrobat", icon: ["fas","file-pdf"], action: prog("acrobat"), tooltip: "Open Acrobat" },
    { label: "Firefly", icon: ["fas","wand-magic-sparkles"], action: url("https://firefly.adobe.com"), tooltip: "Adobe Firefly" },
    { label: "Express", icon: ["fas","bolt"], action: url("https://new.express.adobe.com"), tooltip: "Adobe Express" },
  ]},
  { id: "v0", name: "v0", description: "Vercel v0 UI generation shortcuts", icon: ["fas","code"], logo: "/logos/v0.png", color: "#000000", buttons: [
    { label: "Open v0", icon: ["fas","arrow-up-right-from-square"], action: url("https://v0.dev"), tooltip: "Open v0" },
    { label: "New Project", icon: ["fas","plus"], action: hk(["ctrl","shift","n"]), tooltip: "New project" },
    { label: "Chats", icon: ["fas","comments"], action: url("https://v0.dev/chat"), tooltip: "Your chats" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://v0.dev/docs"), tooltip: "v0 documentation" },
    { label: "Find", icon: ["fas","magnifying-glass"], action: hk(["ctrl","f"]), tooltip: "Find on page" },
    { label: "Reload", icon: ["fas","rotate-right"], action: hk(["f5"]), tooltip: "Reload the page" },
    { label: "Back", icon: ["fas","arrow-left"], action: hk(["alt","left"]), tooltip: "Go back" },
    { label: "New Tab", icon: ["fas","plus"], action: hk(["ctrl","t"]), tooltip: "Open a new browser tab" },
  ]},
]
const automationDev: AppTemplate[] = [
  { id: "n8n", name: "n8n", description: "n8n workflow automation shortcuts", icon: ["fas","diagram-project"], logo: "/logos/n8n-color.png", color: "#ea4b71", buttons: [
    { label: "Open n8n", icon: ["fas","arrow-up-right-from-square"], action: url("http://localhost:5678"), tooltip: "Open n8n local" },
    { label: "New Workflow", icon: ["fas","plus"], action: hk(["ctrl","alt","n"]), tooltip: "New workflow" },
    { label: "Execute", icon: ["fas","play"], action: hk(["ctrl","enter"]), tooltip: "Execute workflow" },
    { label: "Save", icon: ["fas","floppy-disk"], action: hk(["ctrl","s"]), tooltip: "Save workflow" },
    { label: "Zoom Fit", icon: ["fas","expand"], action: hk(["ctrl","shift","h"]), tooltip: "Fit to screen" },
    { label: "Add Node", icon: ["fas","circle-plus"], action: hk(["tab"]), tooltip: "Open the node picker" },
    { label: "Deactivate", icon: ["fas","power-off"], action: hk(["d"]), tooltip: "Toggle selected node on/off" },
    { label: "Pin Data", icon: ["fas","thumbtack"], action: hk(["p"]), tooltip: "Pin node output" },
    { label: "Rename", icon: ["fas","pen"], action: hk(["f2"]), tooltip: "Rename selected node" },
    { label: "Tidy Up", icon: ["fas","broom"], action: hk(["shift","alt","t"]), tooltip: "Tidy up the canvas" },
  ]},
  { id: "zapier", name: "Zapier", description: "Zapier automation shortcuts", icon: ["fas","bolt"], logo: "/logos/zapier-color.png", color: "#ff4a00", buttons: [
    { label: "Open Zapier", icon: ["fas","arrow-up-right-from-square"], action: url("https://zapier.com/app/dashboard"), tooltip: "Open Zapier" },
    { label: "New Zap", icon: ["fas","plus"], action: url("https://zapier.com/app/zaps/new"), tooltip: "Create new Zap" },
    { label: "My Zaps", icon: ["fas","list"], action: url("https://zapier.com/app/zaps"), tooltip: "View all Zaps" },
    { label: "Tables", icon: ["fas","table"], action: url("https://tables.zapier.com"), tooltip: "Zapier Tables" },
    { label: "Interfaces", icon: ["fas","window-maximize"], action: url("https://interfaces.zapier.com"), tooltip: "Zapier Interfaces" },
    { label: "History", icon: ["fas","clock-rotate-left"], action: url("https://zapier.com/app/history"), tooltip: "Zap run history" },
    { label: "Connections", icon: ["fas","plug"], action: url("https://zapier.com/app/assets/connections"), tooltip: "App connections" },
    { label: "Agents", icon: ["fas","robot"], action: url("https://agents.zapier.com"), tooltip: "Zapier Agents" },
  ]},
  { id: "github", name: "GitHub", description: "GitHub shortcuts", icon: ["fab","github"], logo: "/logos/github.png", color: "#24292e", buttons: [
    { label: "Open GitHub", icon: ["fas","arrow-up-right-from-square"], action: url("https://github.com"), tooltip: "Open GitHub" },
    { label: "Pull Requests", icon: ["fas","code-pull-request"], action: url("https://github.com/pulls"), tooltip: "My pull requests" },
    { label: "Issues", icon: ["fas","circle-dot"], action: url("https://github.com/issues"), tooltip: "My issues" },
    { label: "Notifications", icon: ["fas","bell"], action: url("https://github.com/notifications"), tooltip: "Notifications" },
    { label: "Copilot", icon: ["fas","robot"], action: url("https://github.com/copilot"), tooltip: "GitHub Copilot" },
    { label: "Dashboard", icon: ["fas","gauge-high"], action: url("https://github.com/dashboard"), tooltip: "Your dashboard" },
    { label: "New Repo", icon: ["fas","plus"], action: url("https://github.com/new"), tooltip: "Create a repository" },
    { label: "Gists", icon: ["fas","file-code"], action: url("https://gist.github.com"), tooltip: "Gists" },
    { label: "Codespaces", icon: ["fas","cloud"], action: url("https://github.com/codespaces"), tooltip: "Codespaces" },
    { label: "Marketplace", icon: ["fas","store"], action: url("https://github.com/marketplace"), tooltip: "Marketplace" },
    { label: "Stars", icon: ["fas","star"], action: url("https://github.com/stars"), tooltip: "Starred repos" },
  ]},
  { id: "crewai", name: "CrewAI", description: "CrewAI multi-agent framework shortcuts", icon: ["fas","users"], logo: "/logos/crewai-color.png", color: "#e11d48", buttons: [
    { label: "Open CrewAI", icon: ["fas","arrow-up-right-from-square"], action: url("https://crewai.com"), tooltip: "Open CrewAI" },
    { label: "Docs", icon: ["fas","book"], action: url("https://docs.crewai.com"), tooltip: "CrewAI docs" },
    { label: "Run Crew", icon: ["fas","play"], action: cmd("crewai run"), tooltip: "Run crew" },
    { label: "Train", icon: ["fas","graduation-cap"], action: cmd("crewai train"), tooltip: "Train crew" },
    { label: "Create Crew", icon: ["fas","users"], action: cmd("crewai create crew my_crew"), tooltip: "Scaffold a new crew" },
    { label: "Install", icon: ["fas","download"], action: cmd("crewai install"), tooltip: "Install dependencies" },
    { label: "Test", icon: ["fas","vial"], action: cmd("crewai test"), tooltip: "Test the crew" },
    { label: "Version", icon: ["fas","circle-info"], action: cmd("crewai version"), tooltip: "Show version" },
  ]},
  { id: "langgraph", name: "LangGraph", description: "LangGraph agent framework shortcuts", icon: ["fas","diagram-project"], logo: "/logos/langgraph-color.png", color: "#1c7ed6", buttons: [
    { label: "Open LangGraph", icon: ["fas","arrow-up-right-from-square"], action: url("https://langchain-ai.github.io/langgraph"), tooltip: "LangGraph docs" },
    { label: "LangSmith", icon: ["fas","chart-line"], action: url("https://smith.langchain.com"), tooltip: "Open LangSmith" },
    { label: "Dev Server", icon: ["fas","play"], action: cmd("langgraph dev"), tooltip: "Run the local dev server" },
    { label: "Up", icon: ["fas","arrow-up"], action: cmd("langgraph up"), tooltip: "Launch via Docker" },
    { label: "Build", icon: ["fas","hammer"], action: cmd("langgraph build"), tooltip: "Build the image" },
    { label: "New", icon: ["fas","plus"], action: cmd("langgraph new"), tooltip: "Scaffold a new app" },
    { label: "Studio", icon: ["fas","palette"], action: url("https://smith.langchain.com/studio"), tooltip: "LangGraph Studio" },
    { label: "Concepts", icon: ["fas","book-open"], action: url("https://langchain-ai.github.io/langgraph/concepts/"), tooltip: "LangGraph concepts" },
  ]},
  { id: "aws-bedrock", name: "AWS Bedrock", description: "AWS Bedrock AI shortcuts", icon: ["fab","aws"], logo: "/logos/bedrock-color.png", color: "#ff9900", buttons: [
    { label: "Open Bedrock", icon: ["fas","arrow-up-right-from-square"], action: url("https://console.aws.amazon.com/bedrock"), tooltip: "Open AWS Bedrock" },
    { label: "Playground", icon: ["fas","flask"], action: url("https://console.aws.amazon.com/bedrock/home#/text-playground"), tooltip: "Text playground" },
    { label: "Model Access", icon: ["fas","key"], action: url("https://console.aws.amazon.com/bedrock/home#/modelaccess"), tooltip: "Request model access" },
    { label: "Agents", icon: ["fas","robot"], action: url("https://console.aws.amazon.com/bedrock/home#/agents"), tooltip: "Bedrock Agents" },
    { label: "Knowledge Bases", icon: ["fas","database"], action: url("https://console.aws.amazon.com/bedrock/home#/knowledge-bases"), tooltip: "Knowledge bases" },
    { label: "Guardrails", icon: ["fas","shield-halved"], action: url("https://console.aws.amazon.com/bedrock/home#/guardrails"), tooltip: "Guardrails" },
    { label: "Chat", icon: ["fas","comments"], action: url("https://console.aws.amazon.com/bedrock/home#/chat-playground"), tooltip: "Chat playground" },
    { label: "Catalog", icon: ["fas","layer-group"], action: url("https://console.aws.amazon.com/bedrock/home#/model-catalog"), tooltip: "Model catalog" },
  ]},
]
const aiPlatforms: AppTemplate[] = [
  { id: "huggingface", name: "HuggingFace", description: "HuggingFace platform shortcuts", icon: ["fas","robot"], logo: "/logos/huggingface-color.png", color: "#ff9d00", buttons: [
    { label: "Open HF", icon: ["fas","arrow-up-right-from-square"], action: url("https://huggingface.co"), tooltip: "Open HuggingFace" },
    { label: "Models", icon: ["fas","brain"], action: url("https://huggingface.co/models"), tooltip: "Browse models" },
    { label: "Spaces", icon: ["fas","rocket"], action: url("https://huggingface.co/spaces"), tooltip: "Browse Spaces" },
    { label: "Datasets", icon: ["fas","database"], action: url("https://huggingface.co/datasets"), tooltip: "Browse datasets" },
    { label: "Docs", icon: ["fas","book-open"], action: url("https://huggingface.co/docs"), tooltip: "Documentation" },
    { label: "Tokens", icon: ["fas","key"], action: url("https://huggingface.co/settings/tokens"), tooltip: "Access tokens" },
    { label: "Endpoints", icon: ["fas","server"], action: url("https://huggingface.co/inference-endpoints"), tooltip: "Inference endpoints" },
    { label: "Papers", icon: ["fas","file-lines"], action: url("https://huggingface.co/papers"), tooltip: "Daily papers" },
    { label: "Leaderboard", icon: ["fas","ranking-star"], action: url("https://huggingface.co/spaces/open-llm-leaderboard/open_llm_leaderboard"), tooltip: "Open LLM leaderboard" },
  ]},
  { id: "ollama", name: "Ollama", description: "Ollama local LLM shortcuts", icon: ["fas","server"], logo: "/logos/ollama.png", color: "#1a1a1a", buttons: [
    { label: "Run Llama", icon: ["fas","play"], action: cmd("ollama run llama3.2"), tooltip: "Run Llama 3.2" },
    { label: "Run Mistral", icon: ["fas","play"], action: cmd("ollama run mistral"), tooltip: "Run Mistral" },
    { label: "Run Gemma", icon: ["fas","play"], action: cmd("ollama run gemma3"), tooltip: "Run Gemma 3" },
    { label: "List Models", icon: ["fas","list"], action: cmd("ollama list"), tooltip: "List local models" },
    { label: "Pull Model", icon: ["fas","download"], action: cmd("ollama pull llama3.2"), tooltip: "Pull a model" },
    { label: "Open WebUI", icon: ["fas","globe"], action: url("http://localhost:3000"), tooltip: "Open Ollama WebUI" },
    { label: "Running", icon: ["fas","microchip"], action: cmd("ollama ps"), tooltip: "Models currently loaded" },
    { label: "Serve", icon: ["fas","server"], action: cmd("ollama serve"), tooltip: "Start the Ollama server" },
    { label: "Stop Model", icon: ["fas","stop"], action: cmd("ollama stop llama3.2"), tooltip: "Unload Llama 3.2" },
    { label: "Library", icon: ["fas","book"], action: url("https://ollama.com/library"), tooltip: "Browse model library" },
  ]},
  { id: "microsoft-ai", name: "Microsoft AI", description: "Microsoft AI tools shortcuts", icon: ["fab","microsoft"], logo: "/logos/microsoft-color.png", color: "#0078d4", buttons: [
    { label: "Copilot", icon: ["fas","robot"], action: url("https://copilot.microsoft.com"), tooltip: "Open Microsoft Copilot" },
    { label: "Azure AI", icon: ["fas","cloud"], action: url("https://ai.azure.com"), tooltip: "Open Azure AI Studio" },
    { label: "Bing AI", icon: ["fas","magnifying-glass"], action: url("https://www.bing.com/chat"), tooltip: "Bing AI Chat" },
    { label: "Copilot Studio", icon: ["fas","screwdriver-wrench"], action: url("https://copilotstudio.microsoft.com"), tooltip: "Build custom copilots" },
    { label: "Image Creator", icon: ["fas","image"], action: url("https://www.bing.com/create"), tooltip: "Bing Image Creator" },
    { label: "Azure OpenAI", icon: ["fas","cloud"], action: url("https://oai.azure.com"), tooltip: "Azure OpenAI Studio" },
    { label: "Designer", icon: ["fas","palette"], action: url("https://designer.microsoft.com"), tooltip: "Microsoft Designer" },
    { label: "M365 Copilot", icon: ["fas","comments"], action: url("https://m365.cloud.microsoft/chat"), tooltip: "Microsoft 365 Copilot chat" },
    { label: "GitHub Models", icon: ["fas","brain"], action: url("https://github.com/marketplace/models"), tooltip: "GitHub Models" },
  ]},
  { id: "google-ai", name: "Google AI", description: "Google AI platform shortcuts", icon: ["fab","google"], logo: "/logos/google-color.png", color: "#4285f4", buttons: [
    { label: "AI Studio", icon: ["fas","flask"], action: url("https://aistudio.google.com"), tooltip: "Google AI Studio" },
    { label: "New Prompt", icon: ["fas","wand-magic-sparkles"], action: url("https://aistudio.google.com/prompts/new_chat"), tooltip: "New AI Studio prompt" },
    { label: "API Key", icon: ["fas","key"], action: url("https://aistudio.google.com/apikey"), tooltip: "Get a Gemini API key" },
    { label: "Gemini API", icon: ["fas","code"], action: url("https://ai.google.dev"), tooltip: "Gemini API docs" },
    { label: "Vertex AI", icon: ["fas","cloud"], action: url("https://console.cloud.google.com/vertex-ai"), tooltip: "Vertex AI" },
    { label: "Model Garden", icon: ["fas","layer-group"], action: url("https://console.cloud.google.com/vertex-ai/model-garden"), tooltip: "Vertex AI Model Garden" },
    { label: "Google Labs", icon: ["fas","flask-vial"], action: url("https://labs.google"), tooltip: "Experimental AI tools (ImageFX, VideoFX, Whisk)" },
    { label: "Colab", icon: ["fas","flask"], action: url("https://colab.research.google.com"), tooltip: "Google Colab" },
    { label: "NotebookLM", icon: ["fas","book"], action: url("https://notebooklm.google.com"), tooltip: "NotebookLM" },
  ]},
]
export const templateCategories: TemplateCategory[] = [
  { id: "ai-coding", name: "AI Coding", icon: ["fas","terminal"], templates: aiCoding },
  { id: "ai-assistants", name: "AI Assistants", icon: ["fas","robot"], templates: aiAssistants },
  { id: "ai-image-video", name: "AI Image & Video", icon: ["fas","image"], templates: aiImageVideo },
  { id: "design-creative", name: "Design & Creative", icon: ["fas","pen-nib"], templates: designCreative },
  { id: "automation-dev", name: "Automation & Dev", icon: ["fas","diagram-project"], templates: automationDev },
  { id: "ai-platforms", name: "AI Models & Platforms", icon: ["fas","brain"], templates: aiPlatforms },
]
