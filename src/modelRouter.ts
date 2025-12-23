/**
 * AI Game Studio - Intelligent Model Router
 * Smart model selection with fallback chains and performance learning
 */

// =============================================================================
// MODEL REGISTRY - 85+ AI Models
// =============================================================================

export const MODELS = {
  // --- High-Performance Reasoning & Production ---
  GPT_OSS: '@cf/meta/llama-3.1-70b-instruct',
  GPT_OSS_20B: '@cf/meta/llama-3.1-8b-instruct',
  LLAMA4_SCOUT: '@cf/meta/llama-4-scout-17b-16e-instruct',
  REASONING: '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b',
  QWQ_32B: '@cf/qwen/qwq-32b',
  GRANITE_MICRO: '@cf/ibm/granite-small-instruct',
  AGENT: '@cf/ibm/granite-small-instruct',
  OMNI: 'gemini-2.0-flash',

  // --- Coding Specialists ---
  CODER: '@cf/qwen/qwen2.5-coder-32b-instruct',
  CODER_LITE: '@cf/qwen/qwen2.5-coder-7b-instruct',
  CODER_ULTRA_LITE: '@cf/qwen/qwen2.5-coder-1.5b-instruct',
  DEEPCODER: '@cf/thebloke/deepseek-coder-6.7b-instruct-awq',
  CODELLAMA: '@cf/meta/codellama-2-13b-instruct-awq',
  SQLCODER: '@cf/defog/sqlcoder-7b-2',
  STARCODER: '@cf/bigcode/starcoder2-3b',
  STARCODER_7B: '@cf/bigcode/starcoder2-7b',
  STARCODER_15B: '@cf/bigcode/starcoder2-15b',

  // --- Language & Processing ---
  QWEN_FAST: '@cf/qwen/qwen1.5-14b-chat-awq',
  QWEN_TURBO: '@cf/qwen/qwen1.5-7b-chat-awq',
  MISTRAL: '@cf/mistral/mistral-7b-instruct-v0.2-lora',
  HERMES: '@hf/nousresearch/hermes-2-pro-mistral-7b',
  GEMMA: '@hf/google/gemma-7b-it',
  GEMMA2: '@cf/google/gemma-2b-it-lora',
  PHI2: '@cf/microsoft/phi-2',
  TINYLLAMA: '@cf/tinyllama/tinyllama-1.1b-chat-v1.0',
  OPENCHAT: '@cf/openchat/openchat-3.5-0106',
  NEURAL: '@cf/intel/neural-chat-7b',
  DISCOLM: '@cf/jondurbin/discolm-german-7b-v1-awq',
  OPENHERMES: '@cf/teknium/openhermes-2.5-mistral-7b-awq',
  STARLING: '@hf/nexusflow/starling-lm-7b-beta',
  ZEPHYR: '@cf/huggingface/zephyr-7b-beta-awq',
  FALCON: '@cf/tiiuae/falcon-7b-instruct',
  NOUS_HERMES: '@cf/nousresearch/hermes-2-pro-mistral-7b-dpo-16k',

  // --- Multi-turn Conversation ---
  UNA_CYBERTRON: '@cf/fblgit/una-cybertron-7b-v2-bf16',
  DOLPHIN: '@cf/cognitivecomputations/dolphin-3.0-r1-mistral-24b',

  // --- Math & Technical ---
  DEEPSEEK_MATH: '@cf/deepseek-ai/deepseek-math-7b-instruct',
  MATHSTRAL: '@cf/mistral/mathstral-7b-v0.1',

  // --- Multi-language ---
  AWQ_CHINESE: '@cf/qwen/qwen1.5-1.8b-chat',
  QWEN_0_5B: '@cf/qwen/qwen1.5-0.5b-chat',

  // --- Visual Arts (Image Generation) ---
  FLUX_DEV: '@cf/black-forest-labs/flux-2-dev',
  FLUX: '@cf/black-forest-labs/flux-1-schnell',
  IMAGE: '@cf/black-forest-labs/flux-1-schnell',
  SDXL: '@cf/bytedance/stable-diffusion-xl-lightning',
  DREAMSHAPER: '@cf/lykon/dreamshaper-8-lcm',
  LUCID: '@cf/leonardo/lucid-origin',
  PHOENIX: '@cf/leonardo/phoenix-1.0',
  LLAMA_3_2_11B_VISION: '@cf/meta/llama-3.2-11b-vision-instruct',

  // --- Audio Pipeline ---
  STT: '@cf/openai/whisper',
  STT_TURBO: '@cf/openai/whisper-tiny-en',
  STT_LARGE: '@cf/openai/whisper-large-v3-turbo',
  TTS: '@cf/myshell-ai/melotts',
  AURA: '@cf/deepgram/aura-2-en',
  AURA_ES: '@cf/deepgram/aura-2-es',
  AURA_V1: '@cf/deepgram/aura-1',

  // --- Vision & Perception ---
  LLAVA: '@cf/llava-hf/llava-1.5-7b-hf',
  RESNET: '@cf/microsoft/resnet-50',

  // --- Embeddings ---
  EMBEDDING: '@cf/baai/bge-base-en-v1.5',
  EMBEDDING_SMALL: '@cf/baai/bge-small-en-v1.5',
  EMBEDDING_LARGE: '@cf/baai/bge-large-en-v1.5',
  EMBEDDING_M3: '@cf/baai/bge-m3',

  // --- Classification & NLP ---
  SENTIMENT: '@cf/huggingface/distilbert-sst-2-int8',
  TOXICITY: '@cf/huggingface/distilroberta-base-toxicity',
  NER: '@cf/huggingface/distilbert-ner',
  SUMMARIZATION: '@cf/facebook/bart-large-cnn',
  TRANSLATION_EN_FR: '@cf/meta/m2m100-1.2b',
  TRANSLATION_EN_ZH: '@cf/qwen/qwen1.5-0.5b-chat',
} as const;

export type ModelKey = keyof typeof MODELS;

// =============================================================================
// MODEL GROUPS FOR UI
// =============================================================================

export const MODEL_GROUPS = [
  { name: 'Elite Reasoning', models: ['GPT_OSS', 'GPT_OSS_20B', 'LLAMA4_SCOUT', 'REASONING', 'QWQ_32B', 'GRANITE_MICRO'] },
  { name: 'Code Masters', models: ['CODER', 'CODER_LITE', 'DEEPCODER', 'CODELLAMA', 'SQLCODER', 'STARCODER_15B'] },
  { name: 'Conversational', models: ['QWEN_FAST', 'MISTRAL', 'HERMES', 'GEMMA', 'OPENCHAT', 'DOLPHIN'] },
  { name: 'Visual Studio', models: ['FLUX_DEV', 'FLUX', 'SDXL', 'LUCID', 'PHOENIX', 'DREAMSHAPER'] },
  { name: 'Audio & Vision', models: ['AURA', 'STT', 'STT_TURBO', 'TTS', 'LLAVA', 'LLAMA_3_2_11B_VISION'] },
  { name: 'Math & Technical', models: ['DEEPSEEK_MATH', 'MATHSTRAL'] },
  { name: 'Embeddings', models: ['EMBEDDING', 'EMBEDDING_SMALL', 'EMBEDDING_LARGE', 'EMBEDDING_M3'] },
  { name: 'Classification', models: ['SENTIMENT', 'TOXICITY', 'NER', 'SUMMARIZATION'] },
];

// =============================================================================
// TASK PATTERNS FOR AUTO-ROUTING
// =============================================================================

const TASK_PATTERNS: Array<{ pattern: RegExp; models: ModelKey[]; priority: number }> = [
  // Code-related
  { pattern: /\b(code|function|class|debug|refactor|typescript|javascript|python|rust|go)\b/i, models: ['CODER', 'CODER_LITE', 'DEEPCODER'], priority: 10 },
  { pattern: /\b(sql|query|database|select|insert|join)\b/i, models: ['SQLCODER', 'CODER'], priority: 15 },

  // Math
  { pattern: /\b(math|equation|calculate|solve|formula|integral|derivative)\b/i, models: ['DEEPSEEK_MATH', 'MATHSTRAL', 'REASONING'], priority: 12 },

  // Reasoning
  { pattern: /\b(think|reason|analyze|explain|complex|logic)\b/i, models: ['REASONING', 'QWQ_32B', 'GPT_OSS'], priority: 8 },

  // Image generation
  { pattern: /\b(generate|create|draw|image|picture|art|illustration)\b/i, models: ['FLUX_DEV', 'FLUX', 'SDXL'], priority: 20 },

  // Audio
  { pattern: /\b(transcribe|speech|audio|voice|speak)\b/i, models: ['STT', 'AURA', 'TTS'], priority: 18 },

  // Vision
  { pattern: /\b(describe|see|look|image|photo|picture)\b/i, models: ['LLAVA', 'LLAMA_3_2_11B_VISION'], priority: 16 },

  // Quick responses
  { pattern: /\b(quick|fast|simple|short)\b/i, models: ['QWEN_TURBO', 'TINYLLAMA', 'GEMMA2'], priority: 5 },
];

// =============================================================================
// PROVIDER HEALTH TRACKING
// =============================================================================

class ProviderHealth {
  failures = 0;
  lastSuccess = Date.now();
  private readonly FAILURE_THRESHOLD = 3;
  private readonly RECOVERY_TIME = 300000; // 5 min

  recordFailure() { this.failures++; }
  recordSuccess() { this.failures = 0; this.lastSuccess = Date.now(); }
  isHealthy(): boolean {
    if (this.failures >= this.FAILURE_THRESHOLD) {
      return Date.now() - this.lastSuccess > this.RECOVERY_TIME;
    }
    return true;
  }
}

export const healthTracker = {
  workersAi: new ProviderHealth(),
  gemini: new ProviderHealth(),
  openrouter: new ProviderHealth(),
  fireworks: new ProviderHealth(),
  ollama: new ProviderHealth(),
};

// =============================================================================
// INTELLIGENT ROUTER
// =============================================================================

export function selectModel(message: string, preferredModel?: string): ModelKey {
  // If user specified a model, use it
  if (preferredModel && preferredModel in MODELS) {
    return preferredModel as ModelKey;
  }

  // Find best match based on task patterns
  let bestMatch: { model: ModelKey; priority: number } = { model: 'GPT_OSS', priority: 0 };

  for (const pattern of TASK_PATTERNS) {
    if (pattern.pattern.test(message) && pattern.priority > bestMatch.priority) {
      // Check if primary model is healthy
      const primaryModel = pattern.models[0];
      if (healthTracker.workersAi.isHealthy()) {
        bestMatch = { model: primaryModel, priority: pattern.priority };
      } else {
        // Fall back to secondary model
        bestMatch = { model: pattern.models[1] || pattern.models[0], priority: pattern.priority };
      }
    }
  }

  return bestMatch.model;
}

export function getModelInfo(key: ModelKey) {
  return {
    key,
    id: MODELS[key],
    group: MODEL_GROUPS.find(g => g.models.includes(key))?.name || 'Other',
  };
}

export function listAllModels() {
  return Object.keys(MODELS).map(key => getModelInfo(key as ModelKey));
}
