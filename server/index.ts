import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HealthResponse, NluParseRequest } from '../shared/types.js';
import { TRANSIT_ROUTES } from './data/routes.js';
import { tryGeminiFallback } from './nlu/geminiFallback.js';
import { parseVoiceCommand } from './nlu/parser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // In-memory trip log for demo telemetry & accuracy monitoring
  const recentLogs: Array<{
    timestamp: string;
    transcript: string;
    intent: string;
    language: string;
    confidence: number;
  }> = [];

  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const payload: HealthResponse = {
      status: 'ok',
      service: 'BoliSetu Voice-First Transit Companion',
      version: '1.0.0',
      nluEngine: geminiConfigured ? 'built-in-hinglish-nlu + gemini-hybrid' : 'built-in-hinglish-nlu (offline-ready)',
      geminiConfigured,
      timestamp: new Date().toISOString()
    };
    res.json(payload);
  });

  app.get('/api/routes', (_req, res) => {
    res.json({ routes: TRANSIT_ROUTES });
  });

  app.post('/api/nlu/parse', async (req, res) => {
    const body = req.body as NluParseRequest;
    if (!body || typeof body.transcript !== 'string') {
      res.status(400).json({ error: 'Request body must include a string "transcript".' });
      return;
    }

    const localResult = parseVoiceCommand(body);
    const result = await tryGeminiFallback(body, localResult);

    recentLogs.unshift({
      timestamp: new Date().toISOString(),
      transcript: body.transcript.slice(0, 120),
      intent: result.intent,
      language: result.detectedLanguage,
      confidence: result.confidence
    });
    if (recentLogs.length > 25) recentLogs.pop();

    res.json(result);
  });

  app.get('/api/telemetry', (_req, res) => {
    res.json({
      totalParsed: recentLogs.length,
      recentLogs
    });
  });

  // Serve built Vite client in production / Docker
  const clientDistDir = path.resolve(__dirname, '..', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number(process.env.PORT ?? 3000);
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`BoliSetu server running on http://0.0.0.0:${port}`);
  });
}
