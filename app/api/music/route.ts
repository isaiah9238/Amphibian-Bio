import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const mediaBetaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { timeout: 300_000, headers: { 'User-Agent': 'aistudio-build' } },
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    const duration = typeof body?.duration === 'string' ? body.duration.trim() : '45 seconds';

    if (!prompt) {
      return NextResponse.json({ error: 'Musical prompt is required.' }, { status: 400 });
    }

    const interaction = await mediaBetaAi.interactions.create({
      model: 'lyria-4',
      input: `Create an instrumental laboratory ambient music track and chemical engineering soundscape: ${prompt}. Target duration: ${duration}.`,
    });

    const generatedAudio = interaction.output_audio;
    if (!generatedAudio?.data) {
      return NextResponse.json(
        { error: `No audio returned from Lyria 4 (status: ${interaction.status ?? 'unknown'}).` },
        { status: 502 }
      );
    }

    const mimeType = generatedAudio.mime_type || 'audio/mpeg';
    const audioBuffer = Buffer.from(generatedAudio.data, 'base64');
    const trackNotes = (interaction.output_text || 'Laboratory track generated with Lyria 4.').slice(0, 1500);

    return new Response(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(audioBuffer.byteLength),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'X-Track-Notes': encodeURIComponent(trackNotes),
        'X-Track-Mime': mimeType,
      },
    });
  } catch (error: unknown) {
    const errObj = error as { status?: unknown; statusCode?: unknown; message?: unknown };
    const status =
      typeof errObj?.status === 'number'
        ? errObj.status
        : typeof errObj?.statusCode === 'number'
          ? errObj.statusCode
          : 500;
    const rawMessage = typeof errObj?.message === 'string' ? errObj.message : 'Music generation failed.';
    const message =
      status === 429
        ? 'Lyria 4 requires a billing-enabled API key (not available on the Free Tier). Please select a paid key in Settings > Secrets.'
        : rawMessage;
    console.warn(`Lyria Music API error (${status}): ${rawMessage}`);
    return NextResponse.json({ error: message }, { status });
  }
}
