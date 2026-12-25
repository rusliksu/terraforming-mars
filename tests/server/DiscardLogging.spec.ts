import {expect} from 'chai';
import {readdirSync, readFileSync} from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function listServerSources(directory: string): Array<string> {
  const files: Array<string> = [];
  for (const entry of readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listServerSources(fullPath));
    } else if (entry.name.endsWith('.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

// These two cards log the sold/discarded cards themselves: Sell Patents keeps card names
// private to the player and spectator, and Ceres Tech Market uses LogHelper for its sale.
const CUSTOM_LOGGED_DISCARD_FILES = new Map<string, string>([
  ['src/server/cards/base/standardProjects/SellPatentsStandardProject.ts',
    "LogHelper.logCardAction(player, 'sold', cards, true)"],
  ['src/server/cards/prelude2/CeresTechMarket.ts',
    "LogHelper.logCardAction(player, 'discarded', cards, true)"],
]);

describe('Discard logging', () => {
  it('logs every direct discard from hand', () => {
    const violations: Array<string> = [];
    const customLoggingSeen = new Set<string>();
    const files = listServerSources(path.join(ROOT, 'src/server'));
    for (const file of files) {
      const relative = path.relative(ROOT, file).replace(/\\/g, '/');
      const source = readFileSync(file, 'utf8');
      const pattern = /\.discardCardFromHand\s*\(([^)]*)\)/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(source)) !== null) {
        if (/log:\s*true/.test(match[1])) {
          continue;
        }
        if (CUSTOM_LOGGED_DISCARD_FILES.has(relative)) {
          customLoggingSeen.add(relative);
          continue;
        }
        violations.push(relative + ': ' + match[0]);
      }
    }

    expect(violations).deep.eq([], 'every direct discardCardFromHand call must log or be explicitly allowlisted');
    for (const [relative, marker] of CUSTOM_LOGGED_DISCARD_FILES) {
      expect(customLoggingSeen.has(relative), 'expected a custom-logged discard call in ' + relative).is.true;
      const source = readFileSync(path.join(ROOT, relative), 'utf8');
      expect(source).to.include(marker, 'the allowlisted custom log must remain in ' + relative);
    }
    // Reads every server source file; on a loaded Windows runner this can exceed the 2 s default.
  }).timeout(15_000);
});
