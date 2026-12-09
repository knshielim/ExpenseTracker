/** Optional "bring your own key" LLM providers. Keys live only in this browser's localStorage. */
export interface LLMProvider {
  id: 'gemini';
  label: string;
  models: string[];
  ask(prompt: string, opts: { apiKey: string; model: string; signal?: AbortSignal }): Promise<string>;
}

const KEY_STORAGE = 'saku-ai-key';

export function getApiKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}
export function setApiKey(key: string) {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key);
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    /* ignore */
  }
}

export const gemini: LLMProvider = {
  id: 'gemini',
  label: 'Google Gemini',
  models: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro'],
  async ask(prompt, { apiKey, model, signal }) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 600 },
        }),
        signal,
      },
    );
    if (!res.ok)
      throw new Error(
        res.status === 400 || res.status === 403
          ? 'The API key was rejected.'
          : `Request failed (${res.status}).`,
      );
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  },
};

export const PROVIDERS: Record<LLMProvider['id'], LLMProvider> = { gemini };

export function buildPrompt(question: string, summary: string): string {
  return `You are Saku, a calm, supportive personal-finance assistant for a young adult. Use ONLY the aggregated data below.
Answer in at most 120 words, with concrete numbers, friendly tone, no judgement. Use markdown bold for key numbers.
This is general information, not financial advice.

DATA:
${summary}

QUESTION: ${question}`;
}
