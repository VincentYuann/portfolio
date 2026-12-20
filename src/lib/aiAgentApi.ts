import { supabase } from './supabase';

export interface TokenUsage {
  prompt_tokens?: number;
  candidates_tokens?: number;
  total_tokens?: number;
}

export interface ChatResponse {
  response: string;
  interaction_id?: string | null;
  user_type: 'Admin' | 'Logged-in User' | 'Guest' | string;
  user_email?: string | null;
  status: string;
  model?: string | null;
  usage?: TokenUsage | null;
}

export interface SendMessageOptions {
  message: string;
  previousInteractionId?: string | null;
  file?: File | null;
  stream?: boolean;
  onDelta?: (text: string) => void;
  onToolStart?: (toolName: string) => void;
  signal?: AbortSignal;
}

type StreamEvent =
  | { type: 'init'; user_type?: string; model?: string; user_email?: string }
  | { type: 'delta'; text?: string }
  | { type: 'tool_start'; name: string }
  | { type: 'error'; detail?: string }
  | { type: 'done'; interaction_id?: string; model?: string; usage?: TokenUsage };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseStreamEvent(raw: unknown): StreamEvent | null {
  if (!isRecord(raw) || typeof raw.type !== 'string') return null;
  switch (raw.type) {
    case 'init':
      return {
        type: 'init',
        user_type: typeof raw.user_type === 'string' ? raw.user_type : undefined,
        model: typeof raw.model === 'string' ? raw.model : undefined,
        user_email: typeof raw.user_email === 'string' ? raw.user_email : undefined,
      };
    case 'delta':
      return {
        type: 'delta',
        text: typeof raw.text === 'string' ? raw.text : undefined,
      };
    case 'tool_start':
      if (typeof raw.name !== 'string') return null;
      return { type: 'tool_start', name: raw.name };
    case 'error':
      return {
        type: 'error',
        detail: typeof raw.detail === 'string' ? raw.detail : undefined,
      };
    case 'done':
      return {
        type: 'done',
        interaction_id: typeof raw.interaction_id === 'string' ? raw.interaction_id : undefined,
        model: typeof raw.model === 'string' ? raw.model : undefined,
        usage: isRecord(raw.usage) ? (raw.usage as TokenUsage) : undefined,
      };
    default:
      return null;
  }
}

export function getAiAgentEndpoint(): string {
  const customUrl = import.meta.env.VITE_AI_AGENT_API_URL;
  if (customUrl && typeof customUrl === 'string' && customUrl.trim()) {
    return `${customUrl.trim().replace(/\/$/, '')}/api/v1/chat`;
  }
  return '/api/v1/chat';
}

export async function sendToAiAgent({
  message,
  previousInteractionId,
  file,
  stream,
  onDelta,
  onToolStart,
  signal,
}: SendMessageOptions): Promise<ChatResponse> {
  const formData = new FormData();
  formData.append('message', message.trim());

  if (previousInteractionId && previousInteractionId.trim()) {
    formData.append('previous_interaction_id', previousInteractionId.trim());
  }

  if (file) {
    formData.append('file', file);
  }

  const wantsStream = Boolean(stream || onDelta);
  if (wantsStream) {
    formData.append('stream', 'true');
  }

  const headers: Record<string, string> = {};
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const accessToken = data?.session?.access_token;
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }
    } catch {
    }
  }

  const primaryEndpoint = getAiAgentEndpoint();

  let response: Response;
  try {
    response = await fetch(primaryEndpoint, {
      method: 'POST',
      headers,
      body: formData,
      signal,
    });
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request was cancelled.');
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request was cancelled.');
    }
    throw new Error(
      'Unable to connect to the AI companion. Please check your connection and try again.'
    );
  }

  if (!response.ok) {
    let errorDetail = '';
    try {
      const errJson: unknown = await response.json();
      if (isRecord(errJson) && errJson.detail !== undefined) {
        const detail = errJson.detail;
        errorDetail =
          typeof detail === 'string'
            ? detail
            : Array.isArray(detail)
            ? detail
                .map((d: unknown) =>
                  isRecord(d) && typeof d.msg === 'string' ? d.msg : String(d)
                )
                .join(', ')
            : JSON.stringify(detail);
      }
    } catch {
    }

    if (errorDetail) {
      const clean = errorDetail
        .replace(/^HTTP\s*\d+:\s*/i, '')
        .replace(/^\d{3}\s+[a-zA-Z\s]+:\s*/, '')
        .trim();
      throw new Error(clean || 'The AI service encountered an issue. Please try again.');
    }

    const HTTP_STATUS_MESSAGES: Record<number, string> = {
      403: 'File uploads are restricted to administrators.',
      413: 'The attached file exceeds the 50 MB size limit.',
      415: 'The attached file type is not supported.',
      429: 'Message limit reached. Please wait a moment and try again.',
    };

    throw new Error(
      HTTP_STATUS_MESSAGES[response.status] ||
      'The AI service is temporarily unavailable. Please try again shortly.'
    );
  }

  if (wantsStream && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulatedText = '';
    let finalInteractionId = previousInteractionId || null;
    let resolvedUserType = 'Guest';
    let resolvedUserEmail: string | null = null;
    let resolvedModel = 'gemini-3.5-flash-lite';
    let resolvedUsage: TokenUsage | null = null;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data:')) {
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const event = parseStreamEvent(JSON.parse(jsonStr));
              if (!event) continue;
              switch (event.type) {
                case 'init':
                  if (event.user_type) resolvedUserType = event.user_type;
                  if (event.model) resolvedModel = event.model;
                  if (event.user_email) resolvedUserEmail = event.user_email;
                  break;
                case 'delta':
                  if (event.text) {
                    accumulatedText += event.text;
                    onDelta?.(event.text);
                  }
                  break;
                case 'tool_start':
                  onToolStart?.(event.name);
                  break;
                case 'error':
                  throw new Error(event.detail || 'An error occurred during streaming.');
                case 'done':
                  if (event.interaction_id) finalInteractionId = event.interaction_id;
                  if (event.model) resolvedModel = event.model;
                  if (event.usage) resolvedUsage = event.usage;
                  break;
                default: {
                  const _exhaustive: never = event;
                  return _exhaustive;
                }
              }
            } catch (jsonErr: unknown) {
              if (jsonErr instanceof Error && jsonStr.includes('"type": "error"')) {
                throw jsonErr;
              }
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    if (!accumulatedText.trim()) {
      throw new Error('Rate limit or quota reached. Please check your Gemini plan/billing or wait a moment.');
    }

    return {
      status: 'success',
      response: accumulatedText,
      interaction_id: finalInteractionId,
      user_type: resolvedUserType,
      user_email: resolvedUserEmail,
      model: resolvedModel,
      usage: resolvedUsage,
    };
  }

  const data: ChatResponse = await response.json();
  return data;
}
