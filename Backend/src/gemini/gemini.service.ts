import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';

export interface CatalogProductSummary {
  id: string;
  nameEn: string;
  nameAm: string;
  aliases: string[];
  unit: string;
  unitAm: string | null;
}

export interface ExtractedQuoteItem {
  productId: string | null;
  itemText: string;
  quantity: number | null;
  unit: string | null;
  ambiguous: boolean;
  clarifyingQuestionEn?: string;
  clarifyingQuestionAm?: string;
}

export interface GeminiExtractionResult {
  items: ExtractedQuoteItem[];
  discountRequested: boolean;
  isNonsense: boolean;
  summaryMessage?: string;
}

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function validateExtractionPayload(
  raw: unknown,
  validProductIds: Set<string>,
): GeminiExtractionResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new UnprocessableEntityException(
      'AI returned an unexpected format. Please rephrase your request.',
    );
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) {
    throw new UnprocessableEntityException(
      'AI output did not include an items list. Please rephrase your request.',
    );
  }

  const items: ExtractedQuoteItem[] = obj.items.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new UnprocessableEntityException(
        'AI returned an invalid item entry. Please rephrase your request.',
      );
    }
    const item = entry as Record<string, unknown>;
    const rawProductId =
      typeof item.productId === 'string' && item.productId.trim().length > 0
        ? item.productId.trim()
        : null;
    // Never trust an invented productId outside the real shop catalog.
    const productId =
      rawProductId && validProductIds.has(rawProductId) ? rawProductId : null;

    const itemText =
      typeof item.itemText === 'string' ? item.itemText.trim() : '';
    if (!itemText) {
      throw new UnprocessableEntityException(
        'AI returned an empty item description. Please rephrase your request.',
      );
    }

    const quantity =
      item.quantity === null || item.quantity === undefined
        ? null
        : typeof item.quantity === 'number' && Number.isFinite(item.quantity)
          ? item.quantity
          : null;

    const unit =
      typeof item.unit === 'string' && item.unit.trim().length > 0
        ? item.unit.trim()
        : null;

    const ambiguous = Boolean(item.ambiguous);

    return {
      productId,
      itemText,
      quantity,
      unit,
      ambiguous,
      clarifyingQuestionEn:
        typeof item.clarifyingQuestionEn === 'string' &&
        item.clarifyingQuestionEn.trim()
          ? item.clarifyingQuestionEn.trim()
          : undefined,
      clarifyingQuestionAm:
        typeof item.clarifyingQuestionAm === 'string' &&
        item.clarifyingQuestionAm.trim()
          ? item.clarifyingQuestionAm.trim()
          : undefined,
    };
  });

  return {
    items,
    discountRequested: Boolean(obj.discountRequested),
    isNonsense: Boolean(obj.isNonsense),
    summaryMessage:
      typeof obj.summaryMessage === 'string' && obj.summaryMessage.trim()
        ? obj.summaryMessage.trim()
        : undefined,
  };
}

@Injectable()
export class GeminiService {
  private getApiKey(): string {
    const apiKey =
      process.env.OPENROUTER_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'your_gemini_api_key') {
      throw new ServiceUnavailableException(
        'AI service is not configured right now. Please add a valid GEMINI_API_KEY or OPENROUTER_API_KEY and retry.',
      );
    }
    return apiKey;
  }

  private isOpenRouterKey(apiKey: string): boolean {
    return apiKey.startsWith('sk-or-');
  }

  private getClient(): GoogleGenAI {
    return new GoogleGenAI({ apiKey: this.getApiKey() });
  }

  private getModel(): string {
    return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  }

  private async callOpenRouterChat(
    apiKey: string,
    prompt: string,
    _jsonMode: boolean,
  ): Promise<string> {
    const configured = process.env.GEMINI_MODEL?.trim();
    const candidates = configured
      ? [configured.includes('/') ? configured : `google/${configured}`]
      : [
          'google/gemma-4-31b-it:free',
          'google/gemma-4-26b-a4b-it:free',
          'openrouter/free',
        ];

    let lastStatus = 503;
    for (const model of candidates) {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.FRONTEND_URL ?? 'http://localhost:3000',
          'X-Title': 'Waga Quote',
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        return data.choices?.[0]?.message?.content ?? '';
      }

      lastStatus = res.status;
      if (res.status !== 429 && res.status !== 404 && res.status !== 503) {
        break;
      }
    }

    throw new ServiceUnavailableException(
      `AI service returned HTTP ${lastStatus}. Please retry in a moment.`,
    );
  }

  async extractItems(
    userMessage: string,
    products: CatalogProductSummary[],
    clarifications?: string[],
  ): Promise<GeminiExtractionResult> {
    const apiKey = this.getApiKey();
    const validProductIds = new Set(products.map((p) => p.id));

    const catalogJson = JSON.stringify(
      products.map((p) => ({
        id: p.id,
        nameEn: p.nameEn,
        nameAm: p.nameAm,
        aliases: p.aliases,
        unit: p.unit,
        unitAm: p.unitAm,
      })),
    );

    const extraContext =
      clarifications && clarifications.length > 0
        ? `\nCustomer follow-up clarifications:\n${clarifications.map((c, i) => `${i + 1}. ${c}`).join('\n')}`
        : '';

    const systemPrompt = `You extract construction material quote requests in Amharic, English, or mixed Amharic/English.
STRICT RULES:
1. NEVER output prices, totals, discounts, or stock promises.
2. Only set productId to an exact "id" from the provided catalog. If an item is unknown or has no confident match, set productId to null.
3. Units must match STRICTLY. In Ethiopia, "ጆንያ" (jonya) and "ከረጢት" both mean "bag" (a "50 kg bag"), whereas "ኩንታል" means "quintal (100 kg)". A "50 kg bag" (ጆንያ / ከረጢት) is NOT a "quintal (100 kg)" (ኩንታል). If the customer specifies a different unit or leaves it ambiguous (e.g. just says "cement" when Dangote, Derba, and Bulk Quintal exist, or "rebar" without diameter, or "block" without 15cm/20cm), set ambiguous=true and include clarifyingQuestionEn and clarifyingQuestionAm.
4. If quantity is missing, set quantity=null and ambiguous=true.
5. Set discountRequested=true if the user asks for a discount, lower price, wholesale deal, "ቅናሽ", "ቀንስልኝ", etc.
6. Set isNonsense=true ONLY if the message has no construction material request at all (e.g. random characters, "hello", unrelated chat).
7. Return STRICT JSON ONLY matching:
{
  "items": [
    {
      "productId": string | null,
      "itemText": string,
      "quantity": number | null,
      "unit": string | null,
      "ambiguous": boolean,
      "clarifyingQuestionEn": string,
      "clarifyingQuestionAm": string
    }
  ],
  "discountRequested": boolean,
  "isNonsense": boolean,
  "summaryMessage": string
}`;

    const prompt = `${systemPrompt}\n\nShop catalog:\n${catalogJson}\n\nCustomer request:\n${userMessage}${extraContext}`;

    try {
      let text: string | undefined;
      if (this.isOpenRouterKey(apiKey)) {
        text = await this.callOpenRouterChat(apiKey, prompt, true);
      } else {
        const ai = this.getClient();
        const response = await ai.models.generateContent({
          model: this.getModel(),
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        });
        text = response.text;
      }
      if (!text) {
        throw new UnprocessableEntityException(
          'AI returned an empty response. Please rephrase your request.',
        );
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(extractJsonText(text));
      } catch {
        throw new UnprocessableEntityException(
          'AI returned invalid JSON output. Please rephrase your request.',
        );
      }

      return validateExtractionPayload(parsed, validProductIds);
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof UnprocessableEntityException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'AI service is temporarily unavailable. Please retry in a moment.',
      );
    }
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType: string,
  ): Promise<string> {
    const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
    if (!cleanMime.startsWith('audio/') && cleanMime !== 'video/webm') {
      throw new BadRequestException(
        `Unsupported audio mimeType "${mimeType}". Send audio/webm, audio/ogg, audio/mp4, audio/mpeg, or audio/wav.`,
      );
    }

    const base64Body = audioBase64.includes(',')
      ? audioBase64.split(',')[1].trim()
      : audioBase64.trim();

    if (!base64Body) {
      throw new BadRequestException('Audio data is empty.');
    }

    const approxBytes = Math.floor((base64Body.length * 3) / 4);
    if (approxBytes > MAX_AUDIO_BYTES) {
      throw new BadRequestException(
        'Audio recording is too large (max 10 MB). Please send a shorter voice message.',
      );
    }

    const ai = this.getClient();

    try {
      const response = await ai.models.generateContent({
        model: this.getModel(),
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcribe this customer voice message verbatim. It may be in Amharic (use Ge’ez script), English, or mixed Amharic and English about construction materials (cement, rebar, blocks, sand, gravel, nails, binding wire, units like bags/quintal/pieces/m³). Preserve all numbers, brands, sizes, and units accurately. Return ONLY the transcript text, with no quotes or commentary. If the audio is silent or unintelligible, return EMPTY.',
              },
              {
                inlineData: {
                  mimeType: cleanMime === 'video/webm' ? 'audio/webm' : cleanMime,
                  data: base64Body,
                },
              },
            ],
          },
        ],
        config: {
          temperature: 0,
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript || transcript.toUpperCase() === 'EMPTY') {
        throw new UnprocessableEntityException(
          'Could not hear a clear request in the voice message. Please try speaking again or type your request.',
        );
      }
      return transcript;
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof UnprocessableEntityException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'Voice transcription service is temporarily unavailable. Please retry or type your request.',
      );
    }
  }
}
