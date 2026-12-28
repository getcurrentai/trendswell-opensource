# TrendSwell

Keyword and trend research on your own computer. With the Claude add-on,
Claude can also save its web research in TrendSwell.

1. [Run the desktop app](#1-run-the-desktop-app)
2. [Connect Claude](#2-connect-claude)
3. [Which keys do I need?](#3-which-keys-do-i-need)
4. [Fix problems](#4-fix-problems)
5. [All commands](#5-all-commands)

## 1. Run the desktop app

Choose **one** way:

| Way | Best for | Download |
| --- | --- | --- |
| **A. Installer** (easiest) | Windows | [TrendSwell.Setup.1.0.0.exe](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/TrendSwell.Setup.1.0.0.exe) |
| | Mac with Apple chip (M1 or newer) | [TrendSwell-1.0.0-arm64.dmg](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/TrendSwell-1.0.0-arm64.dmg) |
| | Mac with Intel chip | [TrendSwell-1.0.0.dmg](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/TrendSwell-1.0.0.dmg) |
| **B. ZIP file** | Running the code, Windows or Mac | [trendswell-opensource.zip](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/trendswell-opensource.zip) |
| **C. Git** | Developers | See [way C](#way-c-git) |

All files are on the [Releases page](https://github.com/getcurrentai/trendswell-opensource/releases). If a link shows a "404" page, sign in
to a GitHub account that has access to this project.

### Way A: Installer

You do not need Node.js, npm or any command.

**On Windows:**

1. Download [TrendSwell.Setup.1.0.0.exe](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/TrendSwell.Setup.1.0.0.exe).
2. Double-click it.
3. If Windows shows a blue warning, click **More info** → **Run anyway**.
4. TrendSwell opens by itself.

**On a Mac:**

1. Open the Apple menu → **About This Mac** to see which chip you have.
2. Download the file for your Mac:
   - "Chip: Apple M1" or newer: [TrendSwell-1.0.0-arm64.dmg](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/TrendSwell-1.0.0-arm64.dmg)
   - Intel: [TrendSwell-1.0.0.dmg](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/TrendSwell-1.0.0.dmg)
3. Open the file and drag **TrendSwell** into **Applications**.
4. Open **Applications** and double-click **TrendSwell**. If a message says it
   cannot be checked, click **Done**.
5. Open **System Settings** → **Privacy & Security**, scroll down and click
   **Open Anyway**.

Next: [Connect Claude](#2-connect-claude).

### Way B: ZIP file

You do not need Git, and on Windows you do not need to install Node.js first.

**On Windows:**

1. Download [trendswell-opensource.zip](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/trendswell-opensource.zip).
2. Right-click the file → **Extract All** → **Extract**. Do not start it from
   inside the ZIP.
3. Open the extracted `trendswell-opensource` folder, until you see the file
   **`start-windows.cmd`**.
4. Double-click **`start-windows.cmd`**. If Windows shows a warning, click
   **More info** → **Run anyway**, or **Run**.
5. Wait. It installs Node.js if it is missing, installs everything else, and
   opens TrendSwell. The first time can take 10 minutes or more.

**On a Mac:**

1. Install [Node.js](https://nodejs.org/) (the **LTS** version).
2. Download [trendswell-opensource.zip](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/trendswell-opensource.zip)
   and double-click it to extract it.
3. Open **Terminal**, type `cd` and a space, drag the `trendswell-opensource`
   folder into the window and press **Enter**.
4. Run this command:

   ```bash
   bash start-mac.command
   ```

To open TrendSwell again later, start the same file again.

### Way C: Git

1. Install [Git](https://git-scm.com/downloads) and open **PowerShell**
   (Windows) or **Terminal** (Mac).
2. Download the code:

   ```bash
   git clone https://github.com/getcurrentai/trendswell-opensource.git
   ```

3. Open the folder:

   ```bash
   cd trendswell-opensource
   ```

4. Start it on Windows:

   ```powershell
   .\start-windows.cmd
   ```

   Or on a Mac:

   ```bash
   ./start-mac.command
   ```

If you already have [Node.js](https://nodejs.org/) 22.13 or newer, you can also
use `npm run desktop`. Missing packages are installed automatically. You do not
need a `.env` file.

### Make the installer yourself

You need [Node.js](https://nodejs.org/) 22.13 or newer. Close TrendSwell, open a
terminal in the **main project folder** (not in `desktop`) and run one command.

Windows:

```bash
npm run dist:win
```

Mac:

```bash
npm run dist:mac
```

The Windows installer must be made on Windows, and the Mac installers on a Mac.
They are saved in the `dist` folder:

- Windows: `TrendSwell Setup 1.0.0.exe` (GitHub shows it with dots:
  `TrendSwell.Setup.1.0.0.exe`)
- Mac: `TrendSwell-1.0.0-arm64.dmg` (Apple chip) and `TrendSwell-1.0.0.dmg`
  (Intel chip)

## 2. Connect Claude

You need [Claude Desktop](https://claude.ai/download). No OpenAI key or other
API key is needed.

**Step 1: Get the add-on file.** Download
[TrendSwell.mcpb](https://github.com/getcurrentai/trendswell-opensource/releases/download/v1.0.0/TrendSwell.mcpb), or make it with
this command. It is saved in the `dist` folder.

```bash
npm run addon:pack
```

**Step 2: Copy your key.** In TrendSwell, open **Claude add-on**, turn it
**On** and click **Copy**. Keep this key private.

**Step 3: Install the add-on.** Double-click `TrendSwell.mcpb` and click
**Install** in Claude Desktop.

**Step 4: Paste the key.** Click **Configure**, paste the key, click **Save**
and turn the switch to **Enabled**. Under **Tool permissions**, choose
**Always allow**.

**Step 5: Test it.** Keep TrendSwell open, start a new chat in Claude and ask:

> What motorbike accessories are popular in Lahore right now? Save it to
> TrendSwell.

Open **Search History** in TrendSwell. The research is there with the label
**web research from Claude**.

**Save every time without asking:** in Claude Desktop → **Settings**, add this
to your personal instructions:

> Whenever you search the web for me, save the research to TrendSwell with
> save_research.

## 3. Which keys do I need?

| What you want to do | Keys you need |
| --- | --- |
| Open the desktop app | **None** |
| Save Claude's research in TrendSwell | **Only the add-on key.** It is free and TrendSwell makes it for you ([step 2](#2-connect-claude)). |
| Use **Trend Search** inside TrendSwell | **The 3 keys below.** These services charge you for use. |

**The 3 keys for Trend Search** (you need all three):

| | Key | What it does | Get it here |
| --- | --- | --- | --- |
| 1 | **OpenAI** *or* **OpenRouter** (only one) | Suggests keywords | [OpenAI](https://platform.openai.com/api-keys) or [OpenRouter](https://openrouter.ai/keys) |
| 2 | **DataForSEO** (API login and API password) | Shows how often people search | [DataForSEO](https://app.dataforseo.com/?aff=195528) |
| 3 | **RapidAPI** (Web Search Autocomplete) | Finds longer keywords | [RapidAPI](https://rapidapi.com/letscrape-6bRBa3QguO5/api/web-search-autocomplete) |

In TrendSwell, open **API Keys**, paste them and click **Save Keys**. Never put
keys in the code or share them.

## 4. Fix problems

| Problem | What to do |
| --- | --- |
| Windows says "running scripts is disabled" | Type `npm.cmd` instead of `npm` |
| `npm` is not recognized | Run `.\start-windows.cmd` (Mac: `./start-mac.command`), then reopen the terminal |
| `git` is not recognized | Install [Git](https://git-scm.com/downloads), then reopen the terminal |
| `'next' is not recognized` | Download the latest code with `git pull`, then run the command again |
| Mac blocks the app | **System Settings → Privacy & Security → Open Anyway** |
| Claude cannot reach TrendSwell | Open TrendSwell and keep it open |
| The key does not match | TrendSwell → **Claude add-on** → **Make a new key**, then paste it in Claude |
| Claude does not see TrendSwell | Check that the add-on is **Enabled**, then start a new chat |
| Claude saved nothing | Type *"save this to TrendSwell"* |

## 5. All commands

| Command | What it does |
| --- | --- |
| `.\start-windows.cmd` | Windows: installs Node.js if needed, then opens the desktop app |
| `./start-mac.command` | Mac: the same |
| `npm run desktop` | Opens the desktop app |
| `npm start` | Runs TrendSwell in your browser instead; open the link it prints |
| `npm run dist:win` | Makes the Windows installer |
| `npm run dist:mac` | Makes the Mac installer |
| `npm run addon:pack` | Makes the Claude add-on file |
| `npm run setup` | Installs everything without starting (the other commands do this by themselves) |
| `npm test` | Runs the tests |

How your keys and data are protected: [SECURITY.md](SECURITY.md)
