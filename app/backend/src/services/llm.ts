import { env } from '../env';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ProviderConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}

function resolveProvider(): ProviderConfig | null {
  const p = env.llm.provider;
  if (p === 'openai' && env.llm.openaiApiKey) {
    return {
      apiKey: env.llm.openaiApiKey,
      model: env.llm.openaiModel,
      baseUrl: 'https://api.openai.com/v1',
    };
  }
  if (p === 'deepseek' && env.llm.deepseekApiKey) {
    return {
      apiKey: env.llm.deepseekApiKey,
      model: env.llm.deepseekModel,
      baseUrl: env.llm.deepseekBaseUrl.replace(/\/$/, '') + '/v1',
    };
  }
  // Prefer DeepSeek, then OpenAI, if provider key missing.
  if (env.llm.deepseekApiKey) {
    return {
      apiKey: env.llm.deepseekApiKey,
      model: env.llm.deepseekModel,
      baseUrl: env.llm.deepseekBaseUrl.replace(/\/$/, '') + '/v1',
    };
  }
  if (env.llm.openaiApiKey) {
    return {
      apiKey: env.llm.openaiApiKey,
      model: env.llm.openaiModel,
      baseUrl: 'https://api.openai.com/v1',
    };
  }
  return null;
}

export function llmConfigured(): boolean {
  return resolveProvider() !== null;
}

/** OpenAI-compatible chat completion. Returns assistant text. */
export async function chatCompletion(
  messages: ChatMessage[],
  options: { temperature?: number; json?: boolean } = {},
): Promise<string> {
  const provider = resolveProvider();
  if (!provider) throw new Error('No LLM API key configured');

  const body: Record<string, unknown> = {
    model: provider.model,
    messages,
    temperature: options.temperature ?? 0.2,
  };
  if (options.json) body.response_format = { type: 'json_object' };

  const res = await fetch(`${provider.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 400)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('LLM returned empty content');
  return content;
}
