// file: local-bridge/task-runner.js
// AI Game Studio - Task Queue Processor with Stateful Directory Tracking
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

// Configuration
const WORKER_URL = process.env.WORKER_URL || 'https://ai-game-studio.workers.dev';
const POLL_INTERVAL = 3000;
const WORKSPACE_ROOT = process.env.WORKSPACE_ROOT || path.join(process.cwd(), 'workspace');

// Stateful directory tracking
let currentDirectory = WORKSPACE_ROOT;

console.log(`🎮 AI Game Studio Task Runner`);
console.log(`📡 Polling: ${WORKER_URL}/api/tasks/poll`);
console.log(`📁 Workspace: ${WORKSPACE_ROOT}`);

async function pollAndExecute() {
  try {
    const response = await fetch(`${WORKER_URL}/api/tasks/poll`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });

    if (!response.ok) {
      if (response.status !== 404) {
        console.warn(`⚠️ Poll failed: ${response.status}`);
      }
      return;
    }

    const task = await response.json();
    if (!task || !task.id) return;

    console.log(`📥 Received task: ${task.id} - ${task.type}`);

    let result;
    switch (task.type) {
      case 'exec':
        result = await executeCommand(task.command, task.persistent);
        break;
      case 'fs_write':
        result = await writeFile(task.path, task.content, task.encoding);
        break;
      case 'fs_read':
        result = await readFile(task.path);
        break;
      case 'fs_delete':
        result = await deleteFile(task.path);
        break;
      case 'cd':
        result = await changeDirectory(task.path);
        break;
      default:
        result = { success: false, error: `Unknown task type: ${task.type}` };
    }

    // Report result back to worker
    await fetch(`${WORKER_URL}/api/tasks/result`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: task.id, result })
    });

    console.log(`✅ Task ${task.id} completed`);

  } catch (error) {
    if (!error.message.includes('ECONNREFUSED')) {
      console.error('❌ Task runner error:', error.message);
    }
  }
}

async function executeCommand(command, persistent = false) {
  try {
    console.log(`💻 Executing in ${currentDirectory}: ${command}`);

    // Handle cd commands specially
    if (command.trim().startsWith('cd ')) {
      const target = command.trim().slice(3).trim();
      return await changeDirectory(target);
    }

    const { stdout, stderr } = await execAsync(command, {
      cwd: currentDirectory,
      timeout: 60000,
      shell: process.platform === 'win32' ? 'powershell.exe' : '/bin/sh',
      env: { ...process.env }
    });

    return { success: true, stdout: stdout || '', stderr: stderr || '', cwd: currentDirectory };
  } catch (error) {
    return { success: false, error: error.message, stdout: error.stdout || '', stderr: error.stderr || '', cwd: currentDirectory };
  }
}

async function changeDirectory(target) {
  try {
    let newDir;
    if (path.isAbsolute(target)) {
      newDir = target;
    } else {
      newDir = path.resolve(currentDirectory, target);
    }

    // Verify directory exists
    const stat = await fs.stat(newDir);
    if (!stat.isDirectory()) {
      return { success: false, error: `Not a directory: ${newDir}` };
    }

    currentDirectory = newDir;
    console.log(`📂 Changed directory to: ${currentDirectory}`);
    return { success: true, cwd: currentDirectory };
  } catch (error) {
    return { success: false, error: `cd failed: ${error.message}`, cwd: currentDirectory };
  }
}

async function writeFile(filePath, content, encoding = 'utf-8') {
  try {
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(WORKSPACE_ROOT, filePath);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    if (encoding === 'base64') {
      await fs.writeFile(fullPath, Buffer.from(content, 'base64'));
    } else {
      await fs.writeFile(fullPath, content, 'utf-8');
    }

    return { success: true, path: fullPath };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function readFile(filePath) {
  try {
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(WORKSPACE_ROOT, filePath);
    const content = await fs.readFile(fullPath, 'utf-8');
    return { success: true, content };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function deleteFile(filePath) {
  try {
    const fullPath = path.isAbsolute(filePath) ? filePath : path.join(WORKSPACE_ROOT, filePath);
    await fs.unlink(fullPath);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Main loop
async function main() {
  console.log('🚀 Starting task runner loop...\n');

  while (true) {
    await pollAndExecute();
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
  }
}

main().catch(console.error);
