<p align="center">
  <img src="docs/assets/muse-banner.svg" alt="Muse Studio Banner" width="100%" />
</p>

# Muse Studio 🐱

<p align="center">
  <a href="#key-features">Features</a> | <a href="#quick-install">Quick Install</a> | <a href="#local-mcp-server">Local MCP</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/PLATFORM-WINDOWS%20DESKTOP-f7b731?style=for-the-badge" alt="Platform" />
  <img src="https://img.shields.io/badge/RUNTIME-BUN%20%2B%20ELECTRON-5865F2?style=for-the-badge" alt="Runtime" />
  <img src="https://img.shields.io/badge/AI%20POOL-MUSANGAPI-44cc11?style=for-the-badge" alt="MusangAPI" />
  <img src="https://img.shields.io/badge/BUILT%20BY-RAMLANHERDIAWAN88--LAB-8a2be2?style=for-the-badge" alt="Built By" />
</p>

The **local-first AI Creator & Coding Desktop Studio** powered by **Aura Dark Theme**, multi-account **Muse AI (`MusangAPI`)**, **Embedded Mihomo (FlClash Core)**, **Muse Brand Kit**, **7 Local Connectors**, and a **Local MCP Server** for **Cursor, Claude Desktop, and n8n**.

---

## Key Features

| Feature | What It Does |
| :--- | :--- |
| **Multi-Account Muse AI Pool** | Login directly inside Muse Studio, rotate multiple Muse accounts, verify session health, delete accounts from Settings, and run **Muse Spark**, **Muse Image**, and **Muse Video** with local **Studio Media Gallery** saving. |
| **Per-Account Proxy & Embedded Mihomo** | Configure `HTTP` / `SOCKS5` proxies per account, SSH Tunnel, or run **Mihomo (FlClash Core)** directly inside Muse Studio with Clash Subscription URL / YAML import, node selection, and latency tests. |
| **Muse Brand Kit & Social Action Bar** | Save your **Brand Name, Tone, Target Audience, Color Palette, and CTA/Hashtags** so every chat, image, and video stays on-brand. Export any reply in 1 click via **Save `.md`** or **GitHub Gist**. |
| **7 Local Connectors + Live Chat Bridge** | Encrypted local token storage (`safeStorage`) and OAuth 2.0 for **Facebook, Instagram, YouTube, Google Drive, Canva, Threads, and GitHub**, bridged live into Muse Spark chat. |
| **Local MCP Server (Cursor / Claude / n8n)** | Runs at `http://127.0.0.1:18625/mcp` with 1-click config copy so **Cursor**, **Claude Desktop**, and **n8n** can call `muse_chat`, `muse_generate_image`, `muse_generate_video`, and local Connectors. |
| **Muse Live Preview & Browser Automation** | Side-by-side local web preview and `/browser` Chrome automation (`browser-use`). |
| **Parallel Git Worktrees & Opt-in Computer Use** | Spin up isolated **Git Worktrees** (`git_worktree_list`, `git_worktree_create`, `git_worktree_remove`) for parallel coding, plus opt-in **Windows Computer Use** for desktop screen capture and mouse/keyboard control. |
| **Claw Messaging & Prompt Tools** | **WhatsApp & Telegram** integrations, **Quick-Start Prompts**, **Prompt Library** (`{{variables}}`), **Muse Playbooks**, and **Save to File** on code blocks. |

---

## Quick Install

### Windows (Native, PowerShell)

> **Heads up:** Muse Studio runs natively on Windows using **Bun** and **Node.js 20+**. Put `MusangAPI-main` in the sibling folder `../MusangAPI-main` to launch both together.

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
