# 🎮 Remote Gaming

Stream your Windows desktop to any browser, anywhere in the world — no port forwarding, no client installs.

Built with **ffmpeg** (screen capture), **Cloudflare Tunnel** (zero-config networking), **nut-js** (keyboard/mouse input), and a custom WebSocket streaming protocol.

---

## How it works

```
Your PC
  └── ffmpeg captures desktop → MJPEG frames
  └── Node.js WebSocket server streams frames to browser
  └── cloudflared creates a public HTTPS/WSS tunnel
  └── nut-js replays keyboard + mouse input

Any browser (phone, Chromebook, laptop)
  └── Opens the trycloudflare.com link
  └── Receives video stream
  └── Sends input back over WebSocket
```

---

## Quickstart (development)

### Requirements

| Tool | Download |
|------|----------|
| Node.js 18+ | https://nodejs.org |
| ffmpeg | https://ffmpeg.org/download.html — add `bin/` to PATH |
| cloudflared | https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/ |

### Run

```bash
npm install
npm start
```

The launcher will start the server, spawn the cloudflared tunnel, then print:

```
  ──────────────────────────────────────────────────────────

  ✅  READY — share this link with your client:

      https://some-random-name.trycloudflare.com

  Local:  http://localhost:3000
  ──────────────────────────────────────────────────────────
```

---

## Build a standalone `.exe`

### Build

```bat
build.bat
```

Or manually:

```bash
npm install
npm install -g pkg
npx pkg launcher.js --targets node18-win-x64 --config pkg.config.json --out-path dist --output remote-gaming.exe
```

### dist\ folder (what to ship)

```
dist\
  remote-gaming.exe   ← double-click to run
  ffmpeg.exe          ← copy here from ffmpeg.org
  cloudflared.exe     ← copy here from Cloudflare
```

The launcher looks for `ffmpeg.exe` and `cloudflared.exe` next to the `.exe` first, then falls back to PATH.

> **Note on native modules**: `nut-js` uses native `.node` binaries. After bundling, copy `node_modules/@nut-tree-fork/libnut-win32/build/Release/` next to the exe if keyboard/mouse input stops working.

---

## Controls

| Action | How |
|--------|-----|
| Lock mouse | Click the video stream |
| Release mouse | `Escape` |
| Keyboard | Works while mouse is locked |
| Right-click / scroll | Works normally |
| Sensitivity | Hover bottom-right → slider |
| Disconnect | Hover top-right → ✕ |

---

## Configuration

Edit `server/index.js`:

```js
const WIDTH  = 1280;  // stream width
const HEIGHT = 720;   // stream height
const FPS    = 20;    // target framerate
```

---

## Project structure

```
remote-gaming/
  launcher.js       ← starts server + cloudflared tunnel
  build.bat         ← builds dist\remote-gaming.exe
  pkg.config.json
  package.json
  server/
    index.js        ← WebSocket server + ffmpeg capture
    input.js        ← keyboard + mouse replay via nut-js
  client/
    index.html      ← browser client (single file)
```

---

## Troubleshooting

**Black screen** — run `ffmpeg -f gdigrab -i desktop -t 3 test.mp4` to verify ffmpeg capture works.

**cloudflared not found** — place `cloudflared.exe` next to the launcher or add to PATH.

**Input not working after building** — run as Administrator, and ensure the nut-js native `.node` files are alongside the exe.

**High latency** — lower `WIDTH`/`HEIGHT`, use wired ethernet on the host PC.
