import { callGroq, callGroqJSON } from "./providers/groq";
import { callOpenRouter, callOpenRouterJSON } from "./providers/openrouter";
import { callOllama, callOllamaJSON } from "./providers/ollama";

export type AIProvider = "groq" | "openrouter" | "ollama";

export type AITask =
  | "cv_parsing"
  | "job_analysis"
  | "resume_generation"
  | "cover_letter"
  | "interview_prep"
  | "question_answer"
  | "skill_extraction"
  | "classification"
  | "normalization"
  | "email_classify"
  | "email_generation"
  | "company_research"
  | "dedup_assist";

// Groq is the primary and default provider for all tasks.
// OpenRouter and Ollama are only used if explicitly configured via environment variables.
const DEFAULT_PROVIDER_ORDER: AIProvider[] = ["groq", "openrouter", "ollama"];

function getConfiguredProviders(): AIProvider[] {
  const available: AIProvider[] = [];
  if (process.env.GROQ_API_KEY) available.push("groq");
  if (process.env.OPENROUTER_API_KEY && process.env.AI_ALLOW_FALLBACK === "true") {
    available.push("openrouter");
  }
  if (process.env.OLLAMA_BASE_URL && process.env.AI_ALLOW_FALLBACK === "true") {
    available.push("ollama");
  }
  return available;
}

function selectProvider(): AIProvider {
  const available = getConfiguredProviders();
  if (available.includes("groq")) return "groq";
  if (available.length > 0) return available[0];
  throw new Error("No AI provider configured. Set GROQ_API_KEY in your environment.");
}

export type AIRouterResponse = {
  content: string;
  provider: AIProvider;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
};

export type AIRouterOptions = {
  maxTokens?: number;
  temperature?: number;
  model?: string;
  forceProvider?: AIProvider;
};

async function invokeText(
  provider: AIProvider,
  systemPrompt: string,
  userMessage: string,
  options?: AIRouterOptions
): Promise<{ content: string; inputTokens: number; outputTokens: number }> {
  switch (provider) {
    case "groq":
      return callGroq(systemPrompt, userMessage, options);
    case "openrouter":
      return callOpenRouter(systemPrompt, userMessage, options);
    case "ollama":
      return callOllama(systemPrompt, userMessage, options);
  }
}

async function invokeJSON<T>(
  provider: AIProvider,
  systemPrompt: string,
  userMessage: string,
  options?: AIRouterOptions
): Promise<{ data: T; inputTokens: number; outputTokens: number }> {
  switch (provider) {
    case "groq":
      return callGroqJSON<T>(systemPrompt, userMessage, options);
    case "openrouter":
      return callOpenRouterJSON<T>(systemPrompt, userMessage, options);
    case "ollama":
      return callOllamaJSON<T>(systemPrompt, userMessage, options);
  }
}

export async function routeAI(
  _task: AITask,
  systemPrompt: string,
  userMessage: string,
  options?: AIRouterOptions
): Promise<AIRouterResponse> {
  const provider = options?.forceProvider || selectProvider();
  const startTime = Date.now();
  const configured = getConfiguredProviders();

  try {
    const result = await invokeText(provider, systemPrompt, userMessage, options);
    return {
      ...result,
      provider,
      durationMs: Date.now() - startTime,
    };
  } catch (err) {
    const fallbacks = DEFAULT_PROVIDER_ORDER.filter(
      (p) => p !== provider && configured.includes(p)
    );
    for (const fallback of fallbacks) {
      try {
        const result = await invokeText(fallback, systemPrompt, userMessage, options);
        return { ...result, provider: fallback, durationMs: Date.now() - startTime };
      } catch {
        continue;
      }
    }
    throw err;
  }
}

export async function routeAIJSON<T = Record<string, unknown>>(
  _task: AITask,
  systemPrompt: string,
  userMessage: string,
  options?: AIRouterOptions
): Promise<{ data: T } & AIRouterResponse> {
  const provider = options?.forceProvider || selectProvider();
  const startTime = Date.now();
  const configured = getConfiguredProviders();

  try {
    const result = await invokeJSON<T>(provider, systemPrompt, userMessage, options);
    return {
      ...result,
      content: JSON.stringify(result.data),
      provider,
      durationMs: Date.now() - startTime,
    };
  } catch (err) {
    const fallbacks = DEFAULT_PROVIDER_ORDER.filter(
      (p) => p !== provider && configured.includes(p)
    );
    for (const fallback of fallbacks) {
      try {
        const result = await invokeJSON<T>(fallback, systemPrompt, userMessage, options);
        return {
          ...result,
          content: JSON.stringify(result.data),
          provider: fallback,
          durationMs: Date.now() - startTime,
        };
      } catch {
        continue;
      }
    }
    throw err;
  }
}
