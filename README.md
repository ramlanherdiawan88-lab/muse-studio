<p align="center">
  <img src="docs/assets/muse-banner.svg" alt="Muse Studio Banner" width="100%" />
</p>

<p align="center">
  <img src="docs/assets/muse-logo.png" alt="Muse AI Logo" width="110" />
</p>

<h1 align="center">Muse Studio</h1>

<p align="center">
  <a href="#key-features">Features</a> | <a href="#screenshots">Screenshots</a> | <a href="#quick-install">Quick Install</a> | <a href="#local-mcp-server">Local MCP</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/PLATFORM-WINDOWS%20DESKTOP-f7b731?style=for-the-badge" alt="Platform" />
  <img src="https://img.shields.io/badge/RUNTIME-BUN%20%2B%20ELECTRON-5865F2?style=for-the-badge" alt="Runtime" />
  <img src="https://img.shields.io/badge/AI%20POOL-MUSANGAPI-44cc11?style=for-the-badge" alt="MusangAPI" />
  <img src="https://img.shields.io/badge/LOCAL%20MCP-ENABLED-00b894?style=for-the-badge" alt="Local MCP" />
  <img src="https://img.shields.io/badge/BUILT%20BY-RAMLANHERDIAWAN88--LAB-8a2be2?style=for-the-badge" alt="Built By" />
</p>

The **local-first AI Creator & Coding Desktop Studio** powered by **Aura Dark Theme**, multi-account **Muse AI (`MusangAPI`)**, **Embedded Mihomo (FlClash Core)**, **Muse Brand Kit**, **7 Local Connectors**, and a **Local MCP Server** for **Cursor, Claude Desktop, and n8n**.

---

## Key Features

| Feature | What It Does |
| :--- | :--- |
| **Multi-Account Muse AI Pool** | Log in to Muse AI directly inside Muse Studio, rotate multiple accounts, test session health, delete accounts from Settings, and run **Muse Spark**, **Muse Image**, and **Muse Video** with automatic local **Studio Media Gallery** saving. |
| **Per-Account Proxy, VPN & Embedded Mihomo** | Configure `HTTP` / `SOCKS5` proxies per account, use presets for **Clash Verge / v2rayN / Nekoray**, launch an **SSH SOCKS5 Tunnel**, or run the built-in **Embedded Mihomo (FlClash Core)** with Subscription URL / YAML import, node selection, and latency testing. |
| **Preset Multi-Provider AI Support** | Works with **MusangAPI (Muse Spark / Image / Video)** as well as **Claude, OpenAI, DeepSeek, Z.ai (GLM), Kimi, Grok, Qwen, Gemini, and Magpie**. |
| **Muse Brand Kit & Social Action Bar** | Save your **Brand Name, Tone, Target Audience, Color Palette, and Default CTA/Hashtags** so every chat, image, and video stays on-brand. Export any reply in 1 click with **Save `.md`** or **GitHub Gist**. |
| **7 Local Connectors + Live Chat Bridge** | Encrypted local token storage (`safeStorage`) and OAuth 2.0 for **Facebook, Instagram, YouTube, Google Drive, Canva, Threads, and GitHub**, bridged live into Muse Spark chat so Muse can inspect your connected local accounts. |
| **Local MCP Server (Cursor / Claude / n8n)** | Runs at `http://127.0.0.1:18625/mcp` with 1-click config copy so **Cursor**, **Claude Desktop**, and **n8n** can call `muse_chat`, `muse_generate_image`, `muse_generate_video`, and local Connectors. |
| **Muse Live Preview & Browser Automation** | Side-by-side local web preview and `/browser` Chrome automation (`browser-use`). |
| **Parallel Git Worktrees & Opt-in Computer Use** | Spin up isolated **Git Worktrees** (`git_worktree_list`, `git_worktree_create`, `git_worktree_remove`) for parallel coding, **Save to File** on code blocks, plus opt-in **Windows Computer Use** for desktop screen capture and mouse/keyboard control. |
| **Claw Messaging & Creator Prompt Tools** | **WhatsApp & Telegram** integrations, **Quick-Start Prompts** (`Create Image`, `Create Video`, `Build UI & Code`, `Plan & Research`), **Prompt Library** (`{{variables}}`), and **Muse Playbooks**. |

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screen-welcome.jpg" alt="Welcome Screen" width="100%" />
      <br />
      <sub><b>Welcome Screen &amp; Quick-Start Prompts</b> — Aura Dark UI, Muse Mascot, and active account status pill</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screen-chat.jpg" alt="Chat & Social Action Bar" width="100%" />
      <br />
      <sub><b>Chat &amp; Social Action Bar</b> — 1-click <code>Save .md</code>, <code>GitHub Gist</code>, and Live Preview</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screen-musang-accounts.png" alt="Multi-Account Muse AI Pool" width="100%" />
      <br />
      <sub><b>Multi-Account Muse AI (MusangAPI)</b> — In-app login, session test, delete account, and per-account proxy</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screen-vpn-mihomo.png" alt="VPN, SSH Tunnel & Embedded Mihomo" width="100%" />
      <br />
      <sub><b>VPN, SSH Tunnel &amp; Embedded Mihomo</b> — Clash Verge/v2rayN/Nekoray presets, SSH SOCKS5, and FlClash Core</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screen-providers.png" alt="Preset AI Providers" width="100%" />
      <br />
      <sub><b>Preset Providers</b> — Claude, OpenAI, DeepSeek, GLM, Kimi, Grok, Qwen, Gemini, and Magpie</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screen-usage.png" alt="Usage Analytics" width="100%" />
      <br />
      <sub><b>Settings &amp; Token Usage Analytics</b> — Daily usage tracking, Connectors, Claw, and Knowledge Base</sub>
    </td>
  </tr>
</table>

---

## Quick Install

### Windows Portable (`.exe` Release)

1. Download **`Muse-Studio-0.6.43-win-x64.exe`** from the [Releases](https://github.com/ramlanherdiawan88-lab/muse-studio/releases) page and double-click to launch (no installation required).
2. You can immediately configure **Claude, OpenAI, DeepSeek, Gemini, Qwen, Grok, or Kimi** under **Settings → Models → Preset Providers**.
3. To use **Multi-Account Muse AI (`MusangAPI`)**, start your local `MusangAPI-main` server on port `18610` first, then click **Refresh** in **Settings → Models → Muse AI Accounts** until it shows **`MusangAPI Online`**:

```powershell
cd path\to\MusangAPI-main
.\.venv\Scripts\python.exe app.py
```

### Windows (From Source, PowerShell)

> **Heads up:** Muse Studio runs natively on Windows using **Bun** and **Node.js 20+**. Place `MusangAPI-main` in the sibling folder `../MusangAPI-main` to launch both together.

```powershell
git clone https://github.com/ramlanherdiawan88-lab/muse-studio.git
cd muse-studio
bun install
bun run dev:with-musang
```

Or run the Desktop app standalone:

```powershell
cd apps/desktop
bun run dev
```

---

## Local MCP Server

Enable **Local MCP Server** in **Settings → Connectors** and paste into **Cursor** (`~/.cursor/mcp.json`) or **n8n**:

```json
{
  "mcpServers": {
    "muse-studio": {
      "url": "http://127.0.0.1:18625/mcp"
    }
  }
}
```
