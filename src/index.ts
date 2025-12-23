/**
 * AI Game Studio v2.1 - Elite DevOps Edition
 * Full Cloudflare Worker with 85+ AI Models & Enterprise Observability
 */

import { Ai } from '@cloudflare/ai';
import { Observability } from './observability';
import { MODELS, MODEL_GROUPS, selectModel, listAllModels, healthTracker, type ModelKey } from './modelRouter';
import { DASHBOARD_HTML } from './dashboard';

// =============================================================================
// ENVIRONMENT INTERFACE
// =============================================================================

interface Env {
  CACHE: KVNamespace;
  MEMORY: KVNamespace;
  R2_ASSETS: R2Bucket;
  AI: Ai;
  RATE_LIMITER: DurableObjectNamespace;
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  FIREWORKS_API_KEY?: string;
  MAX_FILE_SIZE: number;
  MAX_CACHE_SIZE: number;
  RATE_LIMIT_PER_MINUTE: number;
  AI_GATEWAY_ID: string;
  CLOUDFLARE_ACCOUNT_ID: string;
}

// =============================================================================
// DURABLE OBJECT: RATE LIMITER
// =============================================================================

export class RateLimiter {
  state: DurableObjectState;
  requests: Map<string, number[]> = new Map();

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const limit = parseInt(url.searchParams.get('limit') || '120');
    const window = parseInt(url.searchParams.get('window') || '60000');
    const now = Date.now();

    let timestamps = this.requests.get(ip) || [];
    timestamps = timestamps.filter(t => now - t < window);

    if (timestamps.length >= limit) {
      return new Response(JSON.stringify({ allowed: false, remaining: 0 }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    timestamps.push(now);
    this.requests.set(ip, timestamps);

    return new Response(JSON.stringify({ allowed: true, remaining: limit - timestamps.length }), {
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// =============================================================================
// OBSERVABILITY INSTANCE
// =============================================================================

const observability = new Observability({
  enabled: true,
  sampleRate: 1.0,
  thresholds: {
    errorRate: 1.0,
    latencyP95: 500,
    latencyP99: 1000,
    availability: 99.0,
  },
});

// =============================================================================
// AI EXECUTION WITH FALLBACKS
// =============================================================================

async function runAI(env: Env, model: string, input: any, provider = 'workers-ai'): Promise<any> {
  const startTime = Date.now();

  try {
    if (provider === 'workers-ai') {
      const ai = new Ai(env.AI);
      const result = await ai.run(model as any, input);
      healthTracker.workersAi.recordSuccess();
      return result;
    }

    if (provider === 'gemini' && env.GEMINI_API_KEY) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: input.prompt || input.messages?.[0]?.content }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 4096 },
          }),
        }
      );
      const data = await response.json() as any;
      healthTracker.gemini.recordSuccess();
      return { response: data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response' };
    }

    if (provider === 'openrouter' && env.OPENROUTER_API_KEY) {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${env.OPENROUTER_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'deepseek/deepseek-r1',
          messages: input.messages || [{ role: 'user', content: input.prompt }],
        }),
      });
      const data = await response.json() as any;
      healthTracker.openrouter.recordSuccess();
      return { response: data.choices?.[0]?.message?.content || 'No response' };
    }

    // Default to Workers AI
    const ai = new Ai(env.AI);
    return await ai.run(model as any, input);

  } catch (error: any) {
    const elapsed = Date.now() - startTime;
    console.error(`[AI Error] ${provider} failed after ${elapsed}ms:`, error.message);

    if (provider === 'workers-ai') healthTracker.workersAi.recordFailure();
    else if (provider === 'gemini') healthTracker.gemini.recordFailure();
    else if (provider === 'openrouter') healthTracker.openrouter.recordFailure();

    throw error;
  }
}

// =============================================================================
// CORS HEADERS
// =============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

// =============================================================================
// MAIN WORKER EXPORT
// =============================================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const startTime = Date.now();

    // Initialize observability
    await observability.initialize(env);

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // --- ROUTES ---

      // Dashboard (root)
      if (path === '/' || path === '/dashboard') {
        return new Response(DASHBOARD_HTML, {
          headers: { 'Content-Type': 'text/html', ...corsHeaders },
        });
      }

      // Health check
      if (path === '/api/health') {
        const health = observability.getHealthStatus();
        const metrics = observability.getAggregatedMetrics(60);
        return jsonResponse({
          ...health,
          models: Object.keys(MODELS).length,
          requestsPerMinute: metrics.requestsPerMinute,
          errorRate: metrics.errorRate,
          p95Latency: metrics.p95ResponseTime,
          version: '2.1.0',
        });
      }

      // List all models
      if (path === '/api/models') {
        return jsonResponse({
          count: Object.keys(MODELS).length,
          groups: MODEL_GROUPS,
          models: listAllModels(),
        });
      }

      // Metrics endpoint
      if (path === '/api/metrics') {
        return jsonResponse(observability.getDashboardData());
      }

      // Alerts endpoint
      if (path === '/api/alerts') {
        return jsonResponse(observability.getCurrentAlerts());
      }

      // Chat endpoint
      if (path === '/api/chat' && request.method === 'POST') {
        const body = await request.json() as any;
        const { message, model: preferredModel, history = [] } = body;

        if (!message) {
          return jsonResponse({ error: 'Message required' }, 400);
        }

        // Select best model for task
        const modelKey = selectModel(message, preferredModel);
        const modelId = MODELS[modelKey];

        // Build messages
        const messages = [
          { role: 'system', content: 'You are a helpful AI assistant for game development and creative coding.' },
          ...history,
          { role: 'user', content: message },
        ];

        const result = await runAI(env, modelId, { messages });
        const responseText = result.response || result.choices?.[0]?.message?.content || 'No response';

        // Record metric
        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/chat',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: modelKey,
        });

        return jsonResponse({
          response: responseText,
          model: modelKey,
          modelId,
          latency: elapsed,
        });
      }

      // Image generation
      if (path === '/api/generate' && request.method === 'POST') {
        const body = await request.json() as any;
        const { prompt, model = 'FLUX' } = body;

        if (!prompt) {
          return jsonResponse({ error: 'Prompt required' }, 400);
        }

        const modelId = MODELS[model as ModelKey] || MODELS.FLUX;
        const ai = new Ai(env.AI);
        const result = await ai.run(modelId as any, { prompt }) as any;

        // Record metric
        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/generate',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: model,
        });

        // Return image
        const imageData = result as ArrayBuffer;
        return new Response(imageData, {
          headers: { 'Content-Type': 'image/png', ...corsHeaders },
        });
      }

      // Speech-to-text
      if (path === '/api/stt' && request.method === 'POST') {
        const audioData = await request.arrayBuffer();
        const ai = new Ai(env.AI);
        const result = await ai.run(MODELS.STT as any, { audio: [...new Uint8Array(audioData)] });

        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/stt',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: 'STT',
        });

        return jsonResponse(result);
      }

      // Text-to-speech
      if (path === '/api/tts' && request.method === 'POST') {
        const body = await request.json() as any;
        const { text, voice = 'en' } = body;

        if (!text) {
          return jsonResponse({ error: 'Text required' }, 400);
        }

        const ai = new Ai(env.AI);
        const result = await ai.run(MODELS.AURA as any, { text }) as any;

        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/tts',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: 'AURA',
        });

        return new Response(result as ArrayBuffer, {
          headers: { 'Content-Type': 'audio/wav', ...corsHeaders },
        });
      }

      // Code completions
      if (path === '/api/completions' && request.method === 'POST') {
        const body = await request.json() as any;
        const { prefix, suffix, filename } = body;

        if (!prefix) {
          return jsonResponse({ error: 'Prefix required' }, 400);
        }

        const ai = new Ai(env.AI);
        const modelId = MODELS.CODER;
        const prompt = `Complete this code. Filename: ${filename || 'unknown'}\n\nPrefix:\n${prefix}\n\nSuffix:\n${suffix || ''}\n\nProvide 3 completions as JSON array with format: [{"text": "completion", "description": "what it does"}]`;

        const result = await ai.run(modelId as any, {
          messages: [{ role: 'user', content: prompt }]
        }) as any;

        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/completions',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: 'CODER',
        });

        // Try to parse completions from response
        let completions = [];
        try {
          const responseText = result.response || '';
          const jsonMatch = responseText.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            completions = JSON.parse(jsonMatch[0]);
          }
        } catch (e) {
          completions = [{ text: result.response || '', description: 'AI suggestion' }];
        }

        return jsonResponse({ completions, model: 'CODER', latency: elapsed });
      }

      // PM Review - project analysis
      if (path === '/api/review' && request.method === 'POST') {
        const body = await request.json() as any;
        const { files = [], sceneCount = 0, taskCount = 0 } = body;

        const ai = new Ai(env.AI);
        const modelId = MODELS.QWEN_TURBO;
        const prompt = `Analyze this game project and suggest 3 improvement tasks.

Files: ${JSON.stringify(files.slice(0, 20))}
Scene entities: ${sceneCount}
Current backlog: ${taskCount} tasks

Respond with a JSON array of tasks, each with: text, justification, category (code/asset/gameplay/optimization/vfx), priority (low/medium/high)`;

        const result = await ai.run(modelId as any, {
          messages: [{ role: 'user', content: prompt }]
        }) as any;

        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/review',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: 'QWEN_TURBO',
        });

        // Parse tasks from response
        let tasks = [];
        try {
          const responseText = result.response || '';
          const jsonMatch = responseText.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            tasks = JSON.parse(jsonMatch[0]);
          }
        } catch (e) {
          tasks = [];
        }

        return jsonResponse({ tasks, model: 'QWEN_TURBO', latency: elapsed });
      }

      // Code Audit - Analyze code for issues
      if (path === '/api/audit' && request.method === 'POST') {
        const body = await request.json() as any;
        const { code, filename } = body;

        if (!code) {
          return jsonResponse({ error: 'Code required' }, 400);
        }

        const ai = new Ai(env.AI);
        const modelId = MODELS.CODER;
        const prompt = `Analyze this code for potential issues. Filename: ${filename || 'unknown'}

Code:
\`\`\`
${code.slice(0, 8000)}
\`\`\`

Respond with a JSON array of issues. Each issue should have:
- line: number (line number where issue occurs)
- message: string (description of the issue)
- severity: "error" | "warning" | "info"
- codeSnippet: string (the problematic code snippet)
- suggestedFix: string (how to fix it)

Focus on: unused variables, potential bugs, performance issues, security vulnerabilities, and best practices.
Return ONLY the JSON array, no other text.`;

        const result = await ai.run(modelId as any, {
          messages: [{ role: 'user', content: prompt }]
        }) as any;

        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/audit',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: 'CODER',
        });

        let issues = [];
        try {
          const responseText = result.response || '';
          const jsonMatch = responseText.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            issues = JSON.parse(jsonMatch[0]);
          }
        } catch (e) {
          issues = [];
        }

        return jsonResponse({ issues, model: 'CODER', latency: elapsed });
      }

      // Code Refactor - Suggest improvements
      if (path === '/api/refactor' && request.method === 'POST') {
        const body = await request.json() as any;
        const { code, filename } = body;

        if (!code) {
          return jsonResponse({ error: 'Code required' }, 400);
        }

        const ai = new Ai(env.AI);
        const modelId = MODELS.CODER;
        const prompt = `Refactor this code to improve readability, performance, and maintainability. Filename: ${filename || 'unknown'}

Original Code:
\`\`\`
${code.slice(0, 8000)}
\`\`\`

Provide:
1. The refactored code
2. A brief explanation of changes made

Respond with JSON: { "refactoredCode": "...", "explanation": "..." }
Return ONLY the JSON, no other text.`;

        const result = await ai.run(modelId as any, {
          messages: [{ role: 'user', content: prompt }]
        }) as any;

        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/refactor',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: 'CODER',
        });

        let refactoredCode = code;
        let explanation = 'No changes suggested.';
        try {
          const responseText = result.response || '';
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            refactoredCode = parsed.refactoredCode || code;
            explanation = parsed.explanation || 'Refactoring applied.';
          }
        } catch (e) {
          // Keep original
        }

        return jsonResponse({ refactoredCode, explanation, model: 'CODER', latency: elapsed });
      }

      // Asset Optimization - Suggest mesh optimizations
      if (path === '/api/optimize-asset' && request.method === 'POST') {
        const body = await request.json() as any;
        const { assetType, polyCount, textureSize, lodLevels = 3 } = body;

        if (!assetType) {
          return jsonResponse({ error: 'Asset type required' }, 400);
        }

        const ai = new Ai(env.AI);
        const modelId = MODELS.QWEN_TURBO;
        const prompt = `Analyze this 3D asset and provide optimization recommendations.

Asset Details:
- Type: ${assetType}
- Polygon Count: ${polyCount || 'Unknown'}
- Texture Size: ${textureSize || 'Unknown'}
- Requested LOD Levels: ${lodLevels}

Provide optimization suggestions as JSON:
{
  "optimizations": [
    { "type": "poly_reduction", "target": <number>, "savings": "<percent>", "description": "<string>" },
    { "type": "texture_compression", "format": "<string>", "savings": "<percent>", "description": "<string>" },
    { "type": "lod_generation", "levels": [<distances>], "description": "<string>" }
  ],
  "estimatedPerformanceGain": "<percent>",
  "priority": "low" | "medium" | "high"
}
Return ONLY the JSON.`;

        const result = await ai.run(modelId as any, {
          messages: [{ role: 'user', content: prompt }]
        }) as any;

        const elapsed = Date.now() - startTime;
        observability.recordMetric({
          endpoint: '/api/optimize-asset',
          method: 'POST',
          statusCode: 200,
          responseTime: elapsed,
          modelUsed: 'QWEN_TURBO',
        });

        let optimizations = [];
        let estimatedPerformanceGain = '0%';
        let priority = 'low';
        try {
          const responseText = result.response || '';
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            optimizations = parsed.optimizations || [];
            estimatedPerformanceGain = parsed.estimatedPerformanceGain || '0%';
            priority = parsed.priority || 'low';
          }
        } catch (e) {
          // Return empty optimizations
        }

        return jsonResponse({ optimizations, estimatedPerformanceGain, priority, model: 'QWEN_TURBO', latency: elapsed });
      }

      // Model Registry Resolver
      if (path === '/api/registry/resolve' && request.method === 'POST') {
        const body = await request.json() as any;
        const { task, requirements = {}, preferredProvider } = body;

        if (!task) {
          return jsonResponse({ error: 'Task description required' }, 400);
        }

        // Use a lightweight LLM to determine the best model/provider for the task
        // requirements could be { visual: true, reasoning: 'high', maxLatency: 1000 }

        const registryPrompt = `
        You are the **Vault Model Registry**.
        Select the absolute best AI model for this game development task from the catalog.

        Catalog:
        - CODING: @cf/qwen/qwen2.5-coder-32b-instruct (Best for TypeScript/Lua/Shaders)
        - REASONING: @cf/deepseek-ai/deepseek-r1-distill-qwen-32b (Best for complex logic/math)
        - VISION: @cf/meta/llama-3.2-11b-vision-instruct (Best for analyzing screenshots/textures)
        - ART: @cf/black-forest-labs/flux-1-schnell (Best for textures/icons)
        - OMNI: gemini-2.0-flash (Best all-rounder/fast)

        Task: "${task}"
        Requirements: ${JSON.stringify(requirements)}

        Respond with JSON: { "modelKey": "KEY", "provider": "workers-ai"|"gemini", "reason": "Why this model?" }
        `;

        const result = await runAI(env, MODELS.AGENT, {
          messages: [{ role: 'system', content: registryPrompt }]
        });

        let resolution = { modelKey: 'DEFAULT', provider: 'workers-ai', reason: 'Fallback default' };
        try {
          const responseText = result.response || '';
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          if (jsonMatch) resolution = JSON.parse(jsonMatch[0]);
        } catch (e) { }

        return jsonResponse({
          success: true,
          resolution,
          resolvedModelId: MODELS[resolution.modelKey as ModelKey] || resolution.modelKey
        });
      }

      // 404
      return jsonResponse({ error: 'Not found', path }, 404);

    } catch (error: any) {
      console.error('[Worker Error]', error);

      const elapsed = Date.now() - startTime;
      observability.recordMetric({
        endpoint: path,
        method: request.method,
        statusCode: 500,
        responseTime: elapsed,
        error: error.message,
      });

      // Save metrics on error
      ctx.waitUntil(observability.saveMetricsToKV());

      return jsonResponse({ error: error.message || 'Internal server error' }, 500);
    }
  },
};
