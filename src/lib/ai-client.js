import Groq from "groq-sdk";

// Cache for recent completions to prevent redundant API calls
const responseCache = new Map();
const MAX_CACHE_SIZE = 50;

// Working Groq models in order of preference
const DEFAULT_MODELS = [
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
];

class AIClient {
  getAvailableKeys() {
    const rawKeys = [
      process.env.suggestions,
      process.env.chatbot,
      process.env.GROQ_API_KEY,
      process.env.GROQ_API_KEY_PRIMARY,
      process.env.GROQ_API_KEY_FALLBACK,
      process.env.GROQ_CHATBOT_API_PRIMARY,
      process.env.GROQ_CHATBOT_API_SUB1,
      process.env.GROQ_CHATBOT_API_SUB2,
    ];

    const uniqueKeys = new Set();
    for (const k of rawKeys) {
      if (typeof k === "string") {
        const trimmed = k.trim();
        if (trimmed && (trimmed.startsWith("gsk_") || trimmed.length > 20)) {
          uniqueKeys.add(trimmed);
        }
      }
    }

    return Array.from(uniqueKeys);
  }

  async getChatCompletion(options) {
    const keys = this.getAvailableKeys();

    if (keys.length === 0) {
      console.warn("[AI] No valid Groq API keys found in environment.");
      throw new Error("No Groq API keys configured. Set suggestions, chatbot, or GROQ_API_KEY in .env");
    }

    // Determine candidate models
    const requestedModel = options.model;
    const candidateModels = [];
    if (requestedModel && !requestedModel.includes("llama-3.1-8b")) {
      candidateModels.push(requestedModel);
    }
    for (const m of DEFAULT_MODELS) {
      if (!candidateModels.includes(m)) {
        candidateModels.push(m);
      }
    }

    // Check simple cache for identical messages
    const cacheKey = JSON.stringify({
      messages: options.messages,
      response_format: options.response_format,
    });
    if (responseCache.has(cacheKey)) {
      console.log("[AI] Cache hit for prompt");
      return responseCache.get(cacheKey);
    }

    let lastError = null;

    // Try keys in round-robin fashion with model fallbacks
    for (let k = 0; k < keys.length; k++) {
      const apiKey = keys[k];
      const client = new Groq({ apiKey });

      for (let m = 0; m < candidateModels.length; m++) {
        const modelToTry = candidateModels[m];
        try {
          // Timeout protection (15 seconds)
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`AI Request timed out for model ${modelToTry}`)), 15000)
          );

          const callPromise = client.chat.completions.create({
            ...options,
            model: modelToTry,
          });

          const result = await Promise.race([callPromise, timeoutPromise]);
          console.log(`[AI] Key slot ${k + 1}/${keys.length} with model "${modelToTry}" succeeded ✅`);

          // Cache result
          if (responseCache.size >= MAX_CACHE_SIZE) {
            const firstKey = responseCache.keys().next().value;
            responseCache.delete(firstKey);
          }
          responseCache.set(cacheKey, result);

          return result;
        } catch (err) {
          const errMsg = err?.message || String(err);
          const errStatus = err?.status || err?.statusCode || null;
          console.warn(`[AI] Key slot ${k + 1} with model "${modelToTry}" failed (status ${errStatus}): ${errMsg}`);
          lastError = err;

          // If it's a model not found error, try the next model with the same key
          if (errMsg.includes("model_not_found") || errMsg.includes("does not exist")) {
            continue;
          }
          // If rate limit (429), break out of models loop and switch to next key immediately
          if (errStatus === 429 || errMsg.includes("rate limit") || errMsg.includes("429")) {
            break;
          }
        }
      }
    }

    throw lastError || new Error("All Groq API keys and models exhausted");
  }
}

const aiClient = new AIClient();
export default aiClient;
