/**
 * Remote Gaming Launcher
 * Starts the WebSocket/HTTP server and cloudflared tunnel,
 * then prints the shareable link to the console window.
 */

const { spawn, execSync } = require('child_process');
const path = require('path');
const fs   = require('fs');
const os   = require('os');

// ── Resolve bundled binary paths (works both in dev and as pkg exe) ──────────
function binPath(name) {
  // When running as a pkg bundle, __dirname is the virtual fs root.
  // Binaries are extracted next to the exe at runtime.
  const candidates = [
    path.join(path.dirname(process.execPath), name + '.exe'),
    path.join(path.dirname(process.execPath), name),
    path.join(__dirname, 'bin', name + '.exe'),
    path.join(__dirname, 'bin', name),
    name, // fall back to PATH
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {}
  }
  return name; // let the OS find it
}

const FFMPEG     = binPath('ffmpeg');
const CLOUDFLARED = binPath('cloudflared');

// ── ANSI colours for the console ─────────────────────────────────────────────
const C = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
  cyan:   '\x1b[36m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
  magenta:'\x1b[35m',
  white:  '\x1b[37m',
};

function banner() {
  console.clear();
  console.log(`${C.cyan}${C.bold}`);
  console.log('  ██████╗ ███████╗███╗   ███╗ ██████╗ ████████╗███████╗');
  console.log('  ██╔══██╗██╔════╝████╗ ████║██╔═══██╗╚══██╔══╝██╔════╝');
  console.log('  ██████╔╝█████╗  ██╔████╔██║██║   ██║   ██║   █████╗  ');
  console.log('  ██╔══██╗██╔══╝  ██║╚██╔╝██║██║   ██║   ██║   ██╔══╝  ');
  console.log('  ██║  ██║███████╗██║ ╚═╝ ██║╚██████╔╝   ██║   ███████╗');
  console.log('  ╚═╝  ╚═╝╚══════╝╚═╝     ╚═╝ ╚═════╝    ╚═╝   ╚══════╝');
  console.log(`${C.reset}${C.dim}  Remote Gaming  •  Stream your screen, play from anywhere${C.reset}`);
  console.log();
}

function log(icon, label, msg, color = C.white) {
  const ts = new Date().toLocaleTimeString();
  console.log(`${C.dim}${ts}${C.reset}  ${icon}  ${C.bold}${color}${label}${C.reset}  ${msg}`);
}

// ── Start the WebSocket/HTTP server ──────────────────────────────────────────
function startServer() {
  return new Promise((resolve) => {
    const serverPath = path.join(__dirname, 'server', 'index.js');

    // Patch environment so server knows ffmpeg binary location
    const env = { ...process.env, REMOTE_FFMPEG: FFMPEG };

    const server = spawn(process.execPath, [serverPath], {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    server.stdout.on('data', (d) => {
      const line = d.toString().trim();
      if (line) log('🖥 ', 'server', line, C.cyan);
      if (line.includes('localhost:')) resolve(server);
    });

    server.stderr.on('data', (d) => {
      const line = d.toString().trim();
      if (line) log('⚠ ', 'server', line, C.yellow);
    });

    server.on('exit', (code) => {
      log('💀', 'server', `exited with code ${code}`, C.red);
    });

    // Resolve after 2 s even if we didn't see the ready message
    setTimeout(() => resolve(server), 2000);
  });
}

// ── Start cloudflared and extract the tunnel URL ──────────────────────────────
function startCloudflared() {
  return new Promise((resolve, reject) => {
    log('🌐', 'tunnel', `starting cloudflared…`, C.magenta);

    const cf = spawn(CLOUDFLARED, ['tunnel', '--url', 'http://localhost:3000'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let found = false;

    function tryExtract(data) {
      if (found) return;
      const text = data.toString();
      const match = text.match(/https:\/\/[a-z0-9\-]+\.trycloudflare\.com/i);
      if (match) {
        found = true;
        resolve({ proc: cf, url: match[0] });
      }
    }

    cf.stdout.on('data', tryExtract);
    cf.stderr.on('data', tryExtract);  // cloudflared writes to stderr

    cf.on('exit', (code) => {
      if (!found) reject(new Error(`cloudflared exited ${code} before providing a URL`));
    });

    setTimeout(() => {
      if (!found) reject(new Error('cloudflared timed out — is it installed?'));
    }, 30000);
  });
}

// ── Check cloudflared is available ───────────────────────────────────────────
function checkCloudflared() {
  try {
    execSync(`"${CLOUDFLARED}" --version`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  banner();

  log('🚀', 'launcher', 'starting…', C.green);
  console.log();

  // Check cloudflared
  if (!checkCloudflared()) {
    log('❌', 'cloudflared', 'not found!', C.red);
    console.log();
    console.log(`  ${C.yellow}Download cloudflared from:${C.reset}`);
    console.log(`  ${C.cyan}https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/${C.reset}`);
    console.log(`  ${C.dim}Place cloudflared.exe in the same folder as this launcher.${C.reset}`);
    console.log();
    process.stdin.resume(); // keep window open
    return;
  }

  // Start HTTP/WS server
  log('🖥 ', 'server', 'starting…', C.cyan);
  await startServer();
  log('✅', 'server', 'ready on http://localhost:3000', C.green);
  console.log();

  // Start cloudflared
  let tunnelUrl;
  try {
    const { url } = await startCloudflared();
    tunnelUrl = url;
  } catch (e) {
    log('❌', 'tunnel', e.message, C.red);
    console.log();
    console.log(`  ${C.yellow}You can still connect locally at:${C.reset}`);
    console.log(`  ${C.cyan}http://localhost:3000${C.reset}`);
    console.log();
    process.stdin.resume();
    return;
  }

  // ── Print the shareable link ─────────────────────────────────────────────
  console.log();
  console.log(`  ${'─'.repeat(58)}`);
  console.log();
  console.log(`  ${C.bold}${C.green}✅  READY — share this link with your client:${C.reset}`);
  console.log();
  console.log(`  ${C.bold}${C.cyan}  ${tunnelUrl}  ${C.reset}`);
  console.log();
  console.log(`  ${C.dim}Local:  http://localhost:3000${C.reset}`);
  console.log(`  ${'─'.repeat(58)}`);
  console.log();
  console.log(`  ${C.dim}Press Ctrl+C to stop.${C.reset}`);
  console.log();

  // Keep process alive and handle Ctrl+C cleanly
  process.on('SIGINT', () => {
    console.log();
    log('👋', 'launcher', 'shutting down…', C.yellow);
    process.exit(0);
  });

  // Optionally open browser on host machine
  try {
    const open = os.platform() === 'win32' ? 'start' : 'open';
    require('child_process').exec(`${open} http://localhost:3000`);
  } catch {}
}

main().catch((e) => {
  console.error(e);
  process.stdin.resume();
});
