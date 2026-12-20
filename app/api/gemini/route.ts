import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function formatApiError(error: unknown) {
  const errObj = error as { status?: unknown; statusCode?: unknown; message?: unknown };
  const status =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.statusCode === 'number'
        ? errObj.statusCode
        : 500;
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : 'Failed to generate content';
  const message =
    status === 429
      ? 'This model requires a billing-enabled API key or higher quota. Please check Settings > Secrets.'
      : rawMessage;
  return { status, rawMessage, message };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required.' }, { status: 400 });
    }

    const model = typeof body?.model === 'string' && body.model.trim() ? body.model.trim() : 'gemini-helium';
    const highThinking = Boolean(body?.highThinking);
    const shouldStream = Boolean(body?.stream);

    if (shouldStream) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          let emittedAny = false;
          try {
            const stream = await ai.interactions.create({
              model,
              input: prompt,
              ...(highThinking ? { generation_config: { thinking_level: 'high' as const } } : {}),
              stream: true,
              store: false,
            });

            for await (const event of stream) {
              if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
                emittedAny = true;
                controller.enqueue(encoder.encode(event.delta.text));
              }
            }
            if (!emittedAny) {
              controller.enqueue(encoder.encode('No response text was returned by the model.'));
            }
          } catch (error: unknown) {
            const { status, rawMessage, message } = formatApiError(error);
            console.warn(`Gemini API stream error (${status}): ${rawMessage}`);
            controller.enqueue(encoder.encode(`${emittedAny ? '\n\n' : ''}Error: ${message}`));
          } finally {
            controller.close();
          }
        },
      });

      return new Response(readable, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    const interaction = await ai.interactions.create({
      model,
      input: prompt,
      ...(highThinking ? { generation_config: { thinking_level: 'high' as const } } : {}),
      store: false,
    });

    return NextResponse.json({ text: interaction.output_text ?? '' });
  } catch (error: unknown) {
    const { status, rawMessage, message } = formatApiError(error);
    console.warn(`Gemini API error (${status}): ${rawMessage}`);
    return NextResponse.json({ error: message }, { status });
  }
}
