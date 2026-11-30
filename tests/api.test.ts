import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../server/index.js';

test('HTTP API: /api/health, /api/routes, and /api/nlu/parse work without API keys', async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; nluEngine: string };
    assert.equal(health.status, 'ok');
    assert.match(health.nluEngine, /built-in-hinglish-nlu/);

    const routesRes = await fetch(`${baseUrl}/api/routes`);
    assert.equal(routesRes.status, 200);
    const routesBody = (await routesRes.json()) as { routes: unknown[] };
    assert.ok(routesBody.routes.length >= 5);

    const parseRes = await fetch(`${baseUrl}/api/nlu/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: 'Mujhe Kurla station utarna hai',
        routeId: 'mumbai-central-local',
        currentStopIndex: 0
      })
    });
    assert.equal(parseRes.status, 200);
    const parsed = (await parseRes.json()) as { intent: string; matchedStop?: { id: string } };
    assert.equal(parsed.intent, 'set_destination');
    assert.equal(parsed.matchedStop?.id, 'kurla');

    const placesRes = await fetch(`${baseUrl}/api/places/search?q=`);
    assert.equal(placesRes.status, 200);
    const placesBody = (await placesRes.json()) as { places: unknown[] };
    assert.ok(Array.isArray(placesBody.places));

    const langRes = await fetch(`${baseUrl}/api/translate/languages`);
    assert.equal(langRes.status, 200);
    const langBody = (await langRes.json()) as { languages: unknown[] };
    assert.ok(langBody.languages.length >= 12);

    const transRes = await fetch(`${baseUrl}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'Stop here please',
        sourceLang: 'en-IN',
        targetLang: 'ja-JP'
      })
    });
    assert.equal(transRes.status, 200);
    const transBody = (await transRes.json()) as { translatedText: string };
    assert.ok(transBody.translatedText.length > 0);

    const revPlacesRes = await fetch(`${baseUrl}/api/reviews/places`);
    assert.equal(revPlacesRes.status, 200);
    const revPlacesBody = (await revPlacesRes.json()) as { places: Array<{ id: string }> };
    assert.ok(revPlacesBody.places.length >= 5);

    const newRevRes = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        placeId: revPlacesBody.places[0].id,
        authorName: 'Test Rider',
        rating: 5,
        text: 'Great stop and quick chai right outside the station.',
        tags: ['Must Visit']
      })
    });
    assert.equal(newRevRes.status, 201);
    const newRevBody = (await newRevRes.json()) as { review: { id: string; rating: number } };
    assert.equal(newRevBody.review.rating, 5);

    const voteRes = await fetch(`${baseUrl}/api/reviews/${newRevBody.review.id}/helpful`, {
      method: 'POST'
    });
    assert.equal(voteRes.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
