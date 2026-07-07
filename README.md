# ai-game-studio — Multi-Model AI Router

> Cloudflare Workers · TypeScript · Workers AI · Gemini · OpenRouter · Fireworks

**AI Game Studio v2.1** — Unified Cloudflare Worker API across 85+ AI models with intelligent
routing, observability, and a per-IP rate-limiting Durable Object.

## Model Registry (selected)

| Category | Models |
|---|---|
| Reasoning | deepseek-r1-distill-qwen-32b · qwq-32b · llama-4-scout-17b |
| Coding | qwen2.5-coder-32b · starcoder2-15b · codellama · sqlcoder |
| Vision | llama-3.2-11b-vision-instruct |
| Image | flux-2-dev · flux-1-schnell · sdxl-lightning · dreamshaper |
| Audio | whisper · whisper-tiny-en |
| Math | deepseek-math · mathstral |

## Architecture

```
src/
├── index.ts          # Worker entry + RateLimiter DO
├── modelRouter.ts    # 85+ model registry + task-based selection
├── dashboard.ts      # Built-in HTML status dashboard
└── observability.ts  # p95/p99 latency + error rate + availability
```

## Providers

Workers AI · Gemini (`gemini-2.0-flash`) · OpenRouter · Fireworks AI

```bash
wrangler deploy
```
