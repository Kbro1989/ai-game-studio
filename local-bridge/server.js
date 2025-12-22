// file: local-bridge/server.js
// AI Game Studio - Local Bridge Server (Port 3041)
const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { exec, spawn } = require('child_process');
const { promisify } = require('util');
const http = require('http');
const WebSocket = require('ws');

const execAsync = promisify(exec);
const LOG_FILE = path.join(process.cwd(), 'bridge.log');

async function logBridge(msg) {
  const timestamp = new Date().toISOString();
  await fs.appendFile(LOG_FILE, `[${timestamp}] ${msg}\n`).catch(() => { });
}

logBridge("AI Game Studio Bridge Server Starting...");
const app = express();
const PORT = 3041; // Different port from cloudflare-code-agent (3040)

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// CORS with Private Network Access
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  else res.setHeader('Access-Control-Allow-Origin', '*');

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-Provider, Access-Control-Request-Private-Network');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '50mb' }));

// Workspace configuration
const DEFAULT_WORKSPACE = path.join(process.cwd(), 'workspace');
const WORKSPACE_ROOT = process.env.WORKSPACE_ROOT || DEFAULT_WORKSPACE;

fs.mkdir(WORKSPACE_ROOT, { recursive: true }).catch(err => console.error('Failed to create workspace:', err));
console.log(`🏠 Workspace Root: ${WORKSPACE_ROOT}`);

// --- Persistent PowerShell Session ---
let activeShell = null;
let shellOutputBuffer = '';

function getActiveShell() {
  if (activeShell && !activeShell.killed) return activeShell;

  console.log('🚀 Spawning Persistent PowerShell Session...');
  activeShell = spawn('powershell.exe', ['-NoLogo', '-ExecutionPolicy', 'Bypass', '-NoExit', '-Command', '-'], {
    cwd: WORKSPACE_ROOT,
    env: { ...process.env, TERM: 'xterm-256color' },
    shell: false
  });

  activeShell.stdout.on('data', (data) => {
    const str = data.toString();
    shellOutputBuffer += str;
    broadcastToTerminals({ type: 'output', data: str });
  });

  activeShell.stderr.on('data', (data) => {
    const str = data.toString();
    shellOutputBuffer += str;
    broadcastToTerminals({ type: 'output', data: str, isError: true });
  });

  activeShell.on('exit', (code) => {
    console.log(`⚠️ PowerShell exited with code ${code}`);
    broadcastToTerminals({ type: 'system', data: `Shell exited with code ${code}. Restarting...` });
    activeShell = null;
  });

  return activeShell;
}

function broadcastToTerminals(msg) {
  const payload = JSON.stringify(msg);
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

// WebSocket connections
wss.on('connection', (ws) => {
  console.log('🔌 Terminal UI Connected via WebSocket');
  ws.send(JSON.stringify({ type: 'output', data: shellOutputBuffer }));

  ws.on('message', (message) => {
    const shell = getActiveShell();
    try {
      const data = JSON.parse(message);
      if (data.type === 'input') {
        shell.stdin.write(data.command + '\n');
      }
    } catch (e) {
      shell.stdin.write(message.toString() + '\n');
    }
  });
});

// --- Routes ---

app.get('/', (req, res) => {
  res.send(`
    <html>
      <head>
        <title>AI Game Studio (Local Bridge)</title>
        <style>
          body { background: #0a0a0a; color: #4a9eff; font-family: 'Inter', sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; }
          h1 { margin-bottom: 1rem; }
          .btn { background: #1a1a1a; color: #4a9eff; padding: 1rem 2rem; border-radius: 0.5rem; text-decoration: none; border: 1px solid #4a9eff40; transition: all 0.2s; margin: 0.5rem; }
          .btn:hover { background: #4a9eff20; border-color: #4a9eff; }
          .info { color: #666; font-size: 0.875rem; margin-top: 2rem; }
        </style>
      </head>
      <body>
        <h1>🎮 AI Game Studio - Local Bridge</h1>
        <a href="/health" class="btn">Health Check</a>
        <a href="/api/fs/list" class="btn">List Files</a>
        <p class="info">Workspace: ${WORKSPACE_ROOT}</p>
        <p class="info">Port: ${PORT}</p>
      </body>
    </html>
  `);
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    mode: 'local',
    workspace: WORKSPACE_ROOT,
    version: '1.1.0',
    project: 'ai-game-studio'
  });
});

// FS API
app.get('/api/fs/list', async (req, res) => {
  try {
    const files = await listFilesRecursive(WORKSPACE_ROOT);
    res.json(files);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/fs/file', async (req, res) => {
  try {
    const name = req.query.name;
    if (!name || typeof name !== 'string') return res.status(400).json({ error: 'Missing name parameter' });
    const filePath = path.join(WORKSPACE_ROOT, name);
    if (!filePath.startsWith(WORKSPACE_ROOT)) return res.status(403).json({ error: 'Access denied' });

    const isBinary = name.match(/\.(png|jpg|jpeg|glb|gltf|gif|webp)$/i);
    if (isBinary) {
      const buffer = await fs.readFile(filePath);
      return res.send(buffer);
    }
    const content = await fs.readFile(filePath, 'utf-8');
    res.json({ content });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/fs/file', async (req, res) => {
  try {
    const { name, content, encoding } = req.body;
    const filePath = path.join(WORKSPACE_ROOT, name);
    if (!filePath.startsWith(WORKSPACE_ROOT)) return res.status(403).json({ error: 'Access denied' });

    await fs.mkdir(path.dirname(filePath), { recursive: true });
    if (encoding === 'base64') {
      await fs.writeFile(filePath, Buffer.from(content, 'base64'));
    } else {
      await fs.writeFile(filePath, content || '', 'utf-8');
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/fs/file', async (req, res) => {
  try {
    const { name } = req.body;
    const filePath = path.join(WORKSPACE_ROOT, name);
    if (!filePath.startsWith(WORKSPACE_ROOT)) return res.status(403).json({ error: 'Access denied' });
    await fs.unlink(filePath);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.all('/api/fs/search', async (req, res) => {
  try {
    const pattern = req.query.pattern || req.body.pattern;
    if (!pattern) return res.status(400).json({ error: 'Missing pattern' });
    const allFiles = await listFilesRecursive(WORKSPACE_ROOT);
    const results = [];
    for (const file of allFiles) {
      if (shouldIgnore(file.name)) continue;
      if (file.name.match(/\.(png|jpg|jpeg|glb|gltf|gif|webp|woff2|ttf|mp3|wav|ogg)$/i)) continue;
      try {
        const filePath = path.join(WORKSPACE_ROOT, file.name);
        const content = await fs.readFile(filePath, 'utf-8');
        const lines = content.split('\n');
        lines.forEach((line, index) => {
          if (line.toLowerCase().includes(pattern.toLowerCase())) {
            results.push({ file: file.name, line: index + 1, content: line.trim().substring(0, 200) });
          }
        });
      } catch (e) { }
      if (results.length > 100) break;
    }
    res.json({ results });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Command execution
app.post('/api/exec', async (req, res) => {
  try {
    const { command, persistent = false } = req.body;
    if (!command) return res.status(400).json({ error: 'Missing command' });

    await logBridge(`EXEC (persistent=${persistent}): ${command}`);
    console.log(`💻 Executing: ${command}`);

    if (persistent) {
      const shell = getActiveShell();
      const sentinel = `___SENTINEL_${Date.now()}___`;
      let output = '';

      const onData = (data) => {
        const str = data.toString();
        if (str.includes(sentinel)) {
          output += str.replace(sentinel, '');
          finish();
        } else {
          output += str;
        }
      };

      const cleanup = () => {
        shell.stdout.removeListener('data', onData);
        shell.stderr.removeListener('data', onData);
        clearTimeout(timeout);
      };

      const timeout = setTimeout(() => {
        cleanup();
        res.json({ success: false, error: 'Command timed out', stdout: output });
      }, 30000);

      const finish = () => {
        cleanup();
        res.json({ success: true, stdout: output.trim() });
      };

      shell.stdout.on('data', onData);
      shell.stderr.on('data', onData);
      shell.stdin.write(`${command}; echo "${sentinel}"\n`);
      return;
    }

    // Standard execution
    const shellCmd = process.platform === 'win32' ? 'powershell.exe' : '/bin/sh';
    const shellArgs = process.platform === 'win32' ? ['-NoLogo', '-NoProfile', '-Command', command] : ['-c', command];
    const { stdout, stderr } = await execAsync(`"${shellCmd}" ${shellArgs.slice(2).join(' ')}`, {
      cwd: WORKSPACE_ROOT,
      timeout: 30000,
      env: { ...process.env }
    });
    res.json({ stdout: stdout || '', stderr: stderr || '', success: true });
  } catch (error) {
    res.status(500).json({ error: error.message, stdout: error.stdout || '', stderr: error.stderr || '', success: false });
  }
});

app.post('/api/terminal', async (req, res) => {
  try {
    const { command } = req.body;
    if (!command) return res.status(400).json({ error: 'Missing command' });
    const shell = getActiveShell();
    shell.stdin.write(command + '\n');
    res.json({ output: 'Command sent to persistent shell...', success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Environment info
app.get('/api/env', (req, res) => {
  res.json({ env: process.env, platform: process.platform, nodeVersion: process.version });
});

// Helpers
async function listFilesRecursive(dir, baseDir = dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relativePath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    if (shouldIgnore(entry.name)) continue;
    if (entry.isDirectory()) {
      files.push(...(await listFilesRecursive(fullPath, baseDir)));
    } else {
      const stat = await fs.stat(fullPath);
      files.push({ name: relativePath, size: stat.size, uploaded: stat.mtime });
    }
  }
  return files;
}

function shouldIgnore(name) {
  return ['node_modules', '.git', 'dist', 'build', '.next', '.env', '.DS_Store'].includes(name) || name.startsWith('.');
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n🎮 AI Game Studio - Local Bridge running on http://127.0.0.1:${PORT}`);
  console.log(`🔌 WebSocket Stream Active on port ${PORT}`);
});

process.on('uncaughtException', (err) => console.error('💥 Uncaught Exception:', err));
process.on('unhandledRejection', (reason) => console.error('💥 Unhandled Rejection:', reason));
