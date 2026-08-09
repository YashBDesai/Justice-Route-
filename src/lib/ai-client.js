import Groq from "groq-sdk";

class AIClient {
  async getChatCompletion(options) {
    // Read keys fresh on every call (no singleton caching)
    const keys = [
      process.env.GROQ_API_KEY_PRIMARY,
      process.env.GROQ_API_KEY_FALLBACK,
      process.env.GROQ_CHATBOT_API_PRIMARY,  // extra pool keys as fallback
      process.env.GROQ_CHATBOT_API_SUB1,
      process.env.GROQ_CHATBOT_API_SUB2,
    ].filter(k => k && k.trim() && k.startsWith("gsk_"));

    if (keys.length === 0) {
      console.error("[AI] Available env keys:", Object.keys(process.env).filter(k => k.includes("GROQ")));
      throw new Error("No Groq API keys configured. Set GROQ_API_KEY_PRIMARY in .env");
    }

    console.log(`[AI] ${keys.length} valid key(s) available.`);
    let lastError;

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i].trim();
      console.log(`[AI] Trying key slot ${i + 1}/${keys.length} (${key.slice(0, 12)}...)...`);
      try {
        const client = new Groq({ apiKey: key });
        const result = await client.chat.completions.create(options);
        console.log(`[AI] Key slot ${i + 1} succeeded ✅`);
        return result;
      } catch (err) {
        const errStatus = err?.status ?? err?.statusCode ?? null;
        const errMsg    = err instanceof Error ? err.message : String(err?.message ?? err ?? "unknown error");
        console.warn(`[AI] Key slot ${i + 1} FAILED — status: ${errStatus}, msg: ${errMsg}`);
        // On first failure, dump raw error so we can see what Groq returns
        if (i === 0) {
          try { console.warn("[AI] Raw error:", JSON.stringify(err, Object.getOwnPropertyNames(err), 2)); }
          catch (_) { console.warn("[AI] (error not serializable)"); }
        }
        lastError = err instanceof Error ? err : new Error(errMsg);
        if (i < keys.length - 1) await new Promise(r => setTimeout(r, 500));
      }
    }

    console.error(`[AI] All ${keys.length} key(s) exhausted.`);
    throw lastError ?? new Error("All Groq API keys failed");
  }
}

const aiClient = new AIClient();
export default aiClient;
