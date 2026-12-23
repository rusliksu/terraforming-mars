import {expect} from 'chai';
import {getCards} from '@/client/cards/ClientCardManifest';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function isEffect(value: unknown): boolean {
  return isRecord(value) && value.is === 'effect';
}

function isCorpBox(value: unknown): value is Record<string, unknown> & {rows: unknown} {
  return isRecord(value) && typeof value.is === 'string' && value.is.startsWith('corp-box') && Array.isArray(value.rows);
}

describe('Card render layout', () => {
  it('keeps every effect box in its own row', () => {
    const violations: Array<string> = [];
    for (const card of getCards(() => true)) {
      const renderData = card.metadata.renderData;
      if (!isRecord(renderData) || !Array.isArray(renderData.rows)) {
        continue;
      }
      for (const row of renderData.rows) {
        if (!Array.isArray(row)) {
          continue;
        }
        if (row.filter(isEffect).length > 1) {
          violations.push(`${card.name} root`);
        }
        for (const item of row) {
          if (!isCorpBox(item)) {
            continue;
          }
          for (const corpRow of item.rows as Array<unknown>) {
            if (Array.isArray(corpRow) && corpRow.filter(isEffect).length > 1) {
              violations.push(`${card.name} corp`);
            }
          }
        }
      }
    }
    expect(violations).deep.equal([]);
  });
});
