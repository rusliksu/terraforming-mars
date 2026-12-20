import {expect} from 'chai';
import {BoardName} from '@/common/boards/BoardName';
import {SpaceName} from '@/common/boards/SpaceName';
import {Phase} from '@/common/Phase';
import {TileType} from '@/common/TileType';
import {MarsNomads} from '@/server/cards/promo/MarsNomads';
import {Venus} from '@/server/cards/community/Venus';
import {Game} from '@/server/Game';
import {toReplayFrame} from '@/server/replay/ReplayFrame';
import {testGame} from '@tests/TestGame';
import {formatMessage, runAllActions, setTemperature, setVenusScaleLevel} from '@tests/TestingUtils';

describe('Game effect logs across saves', () => {
  it('attributes the Mars Nomads payment to E5 on Vastitas Borealis', () => {
    const [game, player] = testGame(2, {boardName: BoardName.VASTITAS_BOREALIS});
    game.phase = Phase.ACTION;
    // Public pre-action replay (save 266); the nomads' origin is not exported.
    game.nomadSpace = '32';
    player.megaCredits = 37;
    player.oceanBonus = 3;
    player.terraformRating = 35;
    setTemperature(game, -12);
    for (const id of ['04', '10', '18', '24', '25', '40', '42'] as const) {
      game.board.getSpaceOrThrow(id).tile = {tileType: TileType.OCEAN};
    }

    const restored = Game.deserialize(game.serialize(), {viewOnly: true});
    const mover = restored.players[0];
    const destination = restored.board.getSpaceOrThrow(SpaceName.VASTITAS_BOREALIS_NORTH_POLE);
    const move = new MarsNomads().action(mover);
    expect(move.spaces).to.include(destination);
    const logStart = toReplayFrame(restored.serialize()).logs.length;
    move.process({type: 'space', spaceId: destination.id});
    runAllActions(restored);

    const replay = toReplayFrame(restored.serialize());
    expect(replay.view.players[0].megacredits).to.eq(42);
    expect(replay.view.players[0].terraformRating).to.eq(36);
    expect(replay.view.game.temperature).to.eq(-10);
    expect(replay.logs.slice(logStart).map(formatMessage)).to.deep.eq([
      'blue gained 9:r:mc: from 3 :i:ocean:',
      'blue paid for the temperature placement bonus at 33 [ -4:r:mc: ]',
      'blue raised the :i:temperature: 1 step(s)',
    ]);
  });

  for (const {before, after, tr, priorColonies} of [
    // Public before/after replay pairs: 358–359 and 416–417.
    {before: 16, after: 18, tr: 40, priorColonies: 0},
    {before: 26, after: 28, tr: 45, priorColonies: 1},
  ]) {
    it(`logs one Venus step for colony placement from ${before}%`, () => {
      const [game, player] = testGame(2, {expansions: {colonies: true, venus: true}});
      game.phase = Phase.ACTION;
      setVenusScaleLevel(game, before);
      player.terraformRating = tr;
      const venus = new Venus();
      venus.isActive = true;
      venus.trackPosition = 2;
      if (priorColonies > 0) {
        venus.colonies.push(player.id);
      }
      game.colonies = [venus];

      const restored = Game.deserialize(game.serialize(), {viewOnly: true});
      const logStart = toReplayFrame(restored.serialize()).logs.length;
      restored.colonies[0].addColony(restored.players[0]);

      const replay = toReplayFrame(restored.serialize());
      expect(replay.view.game.venusScaleLevel).to.eq(after);
      expect(replay.view.players[0].terraformRating).to.eq(tr + 1);
      expect(replay.view.game.colonies?.[0].colonies).to.deep.eq(Array(priorColonies + 1).fill(player.color));
      expect(replay.logs.slice(logStart).map(formatMessage)).to.deep.eq([
        'blue built a colony on Venus',
        'blue raised the :i:venus: scale 1 step(s)',
      ]);
    });
  }
});
