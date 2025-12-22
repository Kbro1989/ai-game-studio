# 🎮 AI Game Studio v2.1 - Elite DevOps Edition

A production-ready Cloudflare Worker with **85+ AI models**, enterprise observability, and local-bridge integration.

## Quick Start

### 1. Install Dependencies
```powershell
cd ai-game-studio
npm install

cd local-bridge
npm install
cd ..
```

### 2. Local Development
```powershell
# Terminal 1: Start worker
npx wrangler dev

# Terminal 2: Start local bridge (port 3041)
node local-bridge/server.js

# Terminal 3: Start task runner (optional)
node local-bridge/task-runner.js
```

### 3. Deploy to Cloudflare
```powershell
npx wrangler deploy
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | DevOps Dashboard |
| `/api/health` | GET | Health check with metrics |
| `/api/models` | GET | List all 85+ AI models |
| `/api/chat` | POST | Chat with AI (auto model selection) |
| `/api/generate` | POST | Generate images |
| `/api/stt` | POST | Speech-to-text |
| `/api/tts` | POST | Text-to-speech |
| `/api/metrics` | GET | Observability metrics |

## Features

- **85+ AI Models** with intelligent task-based routing
- **Circuit Breakers** for resilient architecture
- **Real-time Metrics** (P50/P95/P99 latency, error rate, throughput)
- **DevOps Dashboard** with live charts
- **Local Bridge** for file system access and terminal
- **Provider Fallbacks** (Workers AI → Gemini → OpenRouter)

## Local Bridge (Port 3041)

```
http://localhost:3041/health    # Health check
http://localhost:3041/api/fs/list   # List workspace files
http://localhost:3041/api/exec      # Execute commands
```

## Project Structure

```
ai-game-studio/
├── src/
│   ├── index.ts           # Main worker
│   ├── observability.ts   # Metrics & monitoring
│   ├── modelRouter.ts     # 85+ AI models
│   └── dashboard.ts       # DevOps dashboard
├── local-bridge/
│   ├── server.js          # Express + WebSocket (3041)
│   ├── task-runner.js     # Task queue processor
│   └── package.json
├── public/
│   └── dashboard.html     # Full DevOps dashboard
├── package.json
├── wrangler.json
└── tsconfig.json
```
