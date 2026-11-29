import assert from 'node:assert/strict';
import test from 'node:test';
import { parseVoiceCommand } from '../server/nlu/parser.js';

test('Step 1: Sets destination from Indian English voice command', () => {
  const res = parseVoiceCommand({
    transcript: 'Notify me when we reach Dadar Station.',
    routeId: 'mumbai-central-local',
    currentStopIndex: 0
  });
  assert.equal(res.intent, 'set_destination');
  assert.equal(res.matchedStop?.id, 'dadar-central');
  assert.match(res.spokenReply, /Setting alert for Dadar Central/i);
  assert.equal(res.visualBanner, 'Destination: Dadar Central | Alert: Active');
});

test('Code-switching: Handles Hinglish MG Road and Bhaiya Dadar phrases', () => {
  const mg = parseVoiceCommand({
    transcript: 'Mujhe MG Road station utarna hai',
    routeId: 'mumbai-central-local'
  });
  assert.equal(mg.intent, 'set_destination');
  assert.equal(mg.detectedLanguage, 'hinglish');
  assert.equal(mg.matchedStop?.id, 'mg-road');

  const bhaiya = parseVoiceCommand({
    transcript: 'Bhaiya Dadar aane pe bata dena',
    routeId: 'mumbai-central-local'
  });
  assert.equal(bhaiya.intent, 'set_destination');
  assert.equal(bhaiya.detectedLanguage, 'hinglish');
  assert.ok(bhaiya.disambiguationOptions && bhaiya.disambiguationOptions.length === 2);
});

test('Marathi support: Handles Marathi utterance for Dadar', () => {
  const res = parseVoiceCommand({
    transcript: 'Dadar la utraycha ahe, sangshil ka?',
    routeId: 'mumbai-central-local'
  });
  assert.equal(res.detectedLanguage, 'mr-IN');
  assert.equal(res.intent, 'set_destination');
  assert.ok(res.disambiguationOptions?.length === 2);
});

test('Ambiguity resolution: "Dadar" prompts 1 for Central, 2 for Western and resolves "1"', () => {
  const step1 = parseVoiceCommand({
    transcript: 'Dadar',
    routeId: 'mumbai-central-local'
  });
  assert.equal(step1.intent, 'set_destination');
  assert.equal(step1.disambiguationOptions?.length, 2);
  assert.match(step1.spokenReply, /Speak 1 for/i);

  const step2 = parseVoiceCommand({
    transcript: '1',
    pendingOptions: step1.disambiguationOptions
  });
  assert.equal(step2.intent, 'disambiguate_choice');
  assert.equal(step2.matchedStop?.id, 'dadar-central');
});

test('Step 2: In-transit status check reports approaching stop and remaining count', () => {
  const res = parseVoiceCommand({
    transcript: 'Where are we now?',
    routeId: 'mumbai-central-local',
    currentStopIndex: 4, // Sion
    destinationStopId: 'ghatkopar' // index 6 -> 2 stops remaining, approaching Kurla (index 5)
  });
  assert.equal(res.intent, 'status_check');
  assert.match(res.spokenReply, /Approaching Kurla Station/i);
  assert.match(res.spokenReply, /2 stops remaining until Ghatkopar Station/i);
});

test('Next stop shortcut: "Agle bus stop pe bata dena" selects immediate next stop', () => {
  const res = parseVoiceCommand({
    transcript: 'Agle bus stop pe bata dena',
    routeId: 'mumbai-best-37',
    currentStopIndex: 1
  });
  assert.equal(res.intent, 'next_stop_alert');
  assert.equal(res.matchedStop?.id, 'kings-circle');
});

test('Arrival alert dismissal via voice', () => {
  const res = parseVoiceCommand({
    transcript: 'Band karo',
    alertRinging: true
  });
  assert.equal(res.intent, 'dismiss_alert');
});
