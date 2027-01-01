import * as crypto from 'crypto';
import {CardModel} from '@/common/models/CardModel';

function normalizeStable(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(normalizeStable);
  }
  const source = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const key of Object.keys(source).sort()) {
    output[key] = normalizeStable(source[key]);
  }
  return output;
}

export function stableHash(value: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(normalizeStable(value))).digest('hex').slice(0, 16);
}

function withoutPromptId(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }
  const source = value as Record<string, unknown>;
  if (!('promptId' in source)) {
    return value;
  }
  const output: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (key !== 'promptId') {
      output[key] = source[key];
    }
  }
  return output;
}

// A projected balance is display data. Journals saved before it was added
// must still match the same playable cards, prices and payment options.
function withoutStockPreviews(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if ('options' in value && Array.isArray(value.options)) {
    return {...value, options: value.options.map(withoutStockPreviews)};
  }
  if ('type' in value && value.type === 'projectCard' && 'cards' in value && Array.isArray(value.cards)) {
    const cards = value.cards.map((card: CardModel) => card?.stockChanges || card?.stockChoices || card?.boardChanges ?
      {...card, stockChanges: undefined, stockChoices: undefined, boardChanges: undefined} : card);
    return {...value, cards};
  }
  return value;
}

export function promptFingerprintFromWaitingFor(waitingFor: unknown): string {
  // promptId is derived metadata stamped by the view model builder; the fingerprint
  // must describe the prompt itself so the same prompt hashes the same through every
  // model-building path (raw toModel, simulation host, action replay).
  const prompt = withoutPromptId(waitingFor ?? {});
  return `prompt:${stableHash(withoutStockPreviews(prompt))}`;
}
