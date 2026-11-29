import type { NluParseRequest, NluParseResponse } from '../../shared/types.js';
import { getAllStopEntries } from '../data/routes.js';
import { parseVoiceCommand } from './parser.js';

/**
 * Optional Gemini hybrid disambiguation when GEMINI_API_KEY is explicitly configured
 * and the local zero-key Hinglish NLU could not match a stop.
 */
export async function tryGeminiFallback(
  req: NluParseRequest,
  localResult: NluParseResponse
): Promise<NluParseResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || localResult.intent !== 'unknown' || !req.transcript.trim()) {
    return localResult;
  }

  const stopNames = getAllStopEntries()
    .map((e) => e.stop.name)
    .join(', ');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You map noisy Indian transit voice transcripts (English, Hindi, Hinglish, Marathi) to one exact stop name from this list: [${stopNames}]. If the user is asking current status, output STATUS_CHECK. If no stop matches, output UNKNOWN. Reply with ONLY the stop name or keyword.\nTranscript: "${req.transcript}"`
                }
              ]
            }
          ],
          generationConfig: { temperature: 0, maxOutputTokens: 32 }
        })
      }
    );

    if (!response.ok) return localResult;
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const answer = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!answer || answer.toUpperCase() === 'UNKNOWN') return localResult;

    const mappedQuery = answer.toUpperCase() === 'STATUS_CHECK' ? 'Where are we now?' : answer;
    const rerouted = parseVoiceCommand({ ...req, transcript: mappedQuery });
    if (rerouted.intent !== 'unknown') {
      return {
        ...rerouted,
        rawTranscript: req.transcript,
        engine: 'gemini-hybrid'
      };
    }
    return localResult;
  } catch {
    return localResult;
  } finally {
    clearTimeout(timeout);
  }
}
