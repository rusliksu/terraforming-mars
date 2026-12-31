import {expect} from 'chai';
import {GlobalParameter} from '@/common/GlobalParameter';
import {EPIC_OVAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {Phase} from '@/common/Phase';
import {cast} from '@/common/utils/utils';
import {Game} from '@/server/Game';
import {OrOptions} from '@/server/inputs/OrOptions';
import {SelectSpace} from '@/server/inputs/SelectSpace';
import {fakeCard, runAllActions, setOxygenLevel, setTemperature, testGame} from '../TestingUtils';

describe('Epic Oval tracks', () => {
  it('grants TR and fires card events only for the steps available before the caps', () => {
    const [game, player, other] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS});
    const increases: Array<[GlobalParameter, number]> = [];
    other.playedCards.push(fakeCard({
      onGlobalParameterIncreaseByAnyPlayer: (_owner, _actor, parameter, steps) => {
        increases.push([parameter, steps]);
      },
    }));
    const tr = player.terraformRating;
    setTemperature(game, 8);
    setOxygenLevel(game, 14.5);

    game.increaseTemperature(player, 3);
    game.increaseOxygenLevel(player, 2);
    game.increaseTemperature(player, -1);
    game.increaseOxygenLevel(player, -1);

    expect(game.getTemperature()).eq(9);
    expect(game.getOxygenLevel()).eq(15);
    expect(player.terraformRating).eq(tr + 2);
    expect(increases).deep.eq([[GlobalParameter.TEMPERATURE, 1], [GlobalParameter.OXYGEN, 1]]);
  });

  it('records signed replay steps and clips decreases at the minima without changing TR', () => {
    const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS});
    const tr = player.terraformRating;
    game.phase = Phase.ACTION;
    game.logActionContext = {
      id: 'tracks', actor: player, generation: game.generation, phase: game.phase,
      ordinal: player.actionsTakenThisGame, firstMessage: true,
    };
    game.log('Change tracks');

    game.increaseTemperature(player, 2);
    game.increaseOxygenLevel(player, 2);
    expect(game.getTemperature()).eq(-28);
    expect(game.getOxygenLevel()).eq(1);

    game.increaseTemperature(player, -1);
    game.increaseOxygenLevel(player, -1);
    expect(game.getTemperature()).eq(-29);
    expect(game.getOxygenLevel()).eq(0.5);

    game.increaseTemperature(player, -2);
    game.increaseOxygenLevel(player, -2);
    expect(game.getTemperature()).eq(-30);
    expect(game.getOxygenLevel()).eq(0);
    expect(player.terraformRating).eq(tr + 4);

    expect(game.gameLog.flatMap((message) => message.replayGlobalEffects ?? [])).deep.eq([
      {kind: 'global', player: player.color, parameter: GlobalParameter.TEMPERATURE, amount: 2},
      {kind: 'global', player: player.color, parameter: GlobalParameter.OXYGEN, amount: 2},
      {kind: 'global', player: player.color, parameter: GlobalParameter.TEMPERATURE, amount: -1},
      {kind: 'global', player: player.color, parameter: GlobalParameter.OXYGEN, amount: -1},
      {kind: 'global', player: player.color, parameter: GlobalParameter.TEMPERATURE, amount: -1},
      {kind: 'global', player: player.color, parameter: GlobalParameter.OXYGEN, amount: -1},
    ]);
  });

  it('awards heat production at -24°C and -20°C, including when a raise crosses a mark', () => {
    const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS});
    const heat = player.production.heat;
    setTemperature(game, -25);

    game.increaseTemperature(player, 2);
    expect(game.getTemperature()).eq(-23);
    expect(player.production.heat).eq(heat + 1);

    game.increaseTemperature(player, 3);
    expect(game.getTemperature()).eq(-20);
    expect(player.production.heat).eq(heat + 2);

    game.increaseTemperature(player, 1);
    expect(player.production.heat).eq(heat + 2);
  });

  it('raises temperature at 6% oxygen and places an ocean upon reaching 0°C', () => {
    const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS});
    const tr = player.terraformRating;
    setOxygenLevel(game, 5.5);
    setTemperature(game, -1);

    game.increaseOxygenLevel(player, 2);
    expect(game.getOxygenLevel()).eq(6.5);
    expect(game.getTemperature()).eq(0);
    expect(player.terraformRating).eq(tr + 3);

    runAllActions(game);
    const input = cast(player.popWaitingFor(), SelectSpace);
    input.cb(input.spaces[0]);
    expect(game.board.getOceanSpaces()).to.have.length(1);
    expect(player.terraformRating).eq(tr + 4);

    game.increaseOxygenLevel(player, 2);
    game.increaseOxygenLevel(player, 2);
    expect(game.getOxygenLevel()).eq(8.5);
    expect(game.getTemperature()).eq(0);
  });

  it('applies the World Government oxygen and temperature cascade without granting TR', () => {
    const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS, solarPhaseOption: true});
    const tr = player.terraformRating;
    setOxygenLevel(game, 5.5);
    setTemperature(game, -1);
    game.phase = Phase.SOLAR;
    game.worldGovernmentTerraforming();
    const options = cast(player.getWaitingFor(), OrOptions);
    const index = options.options.findIndex((option) => option.annotation === GlobalParameter.OXYGEN);

    player.process({type: 'or', index, response: {type: 'option'}});
    expect(game.getOxygenLevel()).eq(6);
    expect(game.getTemperature()).eq(0);
    const input = cast(player.getWaitingFor(), SelectSpace);
    player.process({type: 'space', spaceId: input.spaces[0].id});
    expect(game.board.getOceanSpaces()).to.have.length(1);
    expect(player.terraformRating).eq(tr);
  });

  it('does not award heat production during World Government terraforming', () => {
    const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS, solarPhaseOption: true});
    const heat = player.production.heat;
    const tr = player.terraformRating;
    setTemperature(game, -25);
    game.phase = Phase.SOLAR;
    game.worldGovernmentTerraforming();
    const options = cast(player.getWaitingFor(), OrOptions);
    const index = options.options.findIndex((option) => option.annotation === GlobalParameter.TEMPERATURE);

    player.process({type: 'or', index, response: {type: 'option'}});
    expect(game.getTemperature()).eq(-24);
    expect(player.production.heat).eq(heat);
    expect(player.terraformRating).eq(tr);
  });

  it('keeps printed increments in a save without global parameter options', () => {
    const [original] = testGame(2);
    const game = Game.deserialize(JSON.parse(JSON.stringify(original.serialize())), {viewOnly: true});
    const [player] = game.players;

    game.increaseTemperature(player, 1);
    game.increaseOxygenLevel(player, 1);
    expect(game.getTemperature()).eq(-28);
    expect(game.getOxygenLevel()).eq(1);
  });
});
