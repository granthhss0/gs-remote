const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { spawn } = require('child_process');
const inputHandler = require('./input');

const PORT   = 3000;
const WIDTH  = 1280;
const HEIGHT = 720;
const FPS    = 20;
const FFMPEG = process.env.REMOTE_FFMPEG || 'ffmpeg';

const httpServer = http.createServer((req, res) => {
  const file = path.join(__dirname, '..', 'client', 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server: httpServer });

wss.on('connection', (ws) => {
  console.log('[server] Client connected');
  let ffmpeg = null;
  let ready = true;

  // Give input handler a way to send real mouse position back to client
  inputHandler.sendPosition = (x, y) => {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ type: 'mousepos', x, y }));
    }
  };

  ffmpeg = spawn(FFMPEG, [
    '-f', 'gdigrab',
    '-framerate', String(FPS),
    '-i', 'desktop',
    '-vf', `scale=${WIDTH}:${HEIGHT}`,
    '-c:v', 'mjpeg',
    '-q:v', '5',
    '-f', 'mjpeg',
    'pipe:1',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let buf = Buffer.alloc(0);

  ffmpeg.stdout.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);

    while (true) {
      const start = buf.indexOf(Buffer.from([0xFF, 0xD8]));
      if (start === -1) { buf = Buffer.alloc(0); break; }
      const end = buf.indexOf(Buffer.from([0xFF, 0xD9]), start + 2);
      if (end === -1) break;

      const frame = buf.slice(start, end + 2);
      buf = buf.slice(end + 2);

      if (ws.readyState === ws.OPEN && ready) {
        ready = false;
        ws.send(frame, { binary: true }, () => {});
      }
    }
  });

  ffmpeg.stderr.on('data', () => {});
  ffmpeg.on('error', (e) => console.error('[ffmpeg]', e.message));
  ffmpeg.on('exit', (code) => { if (code) console.error('[ffmpeg] exited', code); });

  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'ready') {
        ready = true;
      } else {
        inputHandler.handle(msg);
      }
    } catch {}
  });

  ws.on('close', () => {
    console.log('[server] Client disconnected');
    inputHandler.sendPosition = null;
    if (ffmpeg) { ffmpeg.kill(); ffmpeg = null; }
  });

  ws.on('error', () => {
    inputHandler.sendPosition = null;
    if (ffmpeg) { ffmpeg.kill(); ffmpeg = null; }
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎮 Remote Gaming Server`);
  console.log(`   Local:     http://localhost:${PORT}`);
  console.log(`   Tailscale: http://<tailscale-ip>:${PORT}\n`);
});