import {expect} from 'chai';
import {ColonyName} from '../../src/common/colonies/ColonyName';
import {Thermophiles} from '../../src/server/cards/venusNext/Thermophiles';
import {Colony} from '../../src/server/colonies/Colony';
import {formatMessage, runAllActions} from '../TestingUtils';
import {testGame} from '../TestGame';

describe('Colony log attribution', () => {
  it('names the colony when a colony bonus adds resources to a card', () => {
    const [game, player] = testGame(1, {
      expansions: {colonies: true, venus: true},
      customColoniesList: [ColonyName.ENCELADUS, ColonyName.LUNA, ColonyName.TRITON, ColonyName.MIRANDA],
    });
    const enceladus = game.colonies.find((colony) => colony.name === ColonyName.ENCELADUS) as Colony;
    player.playedCards.push(new Thermophiles());

    enceladus.giveColonyBonus(player, true);
    runAllActions(game);

    expect(game.gameLog.map(formatMessage)).to.include('blue added 1:cr:microbe: to Thermophiles from Enceladus');
  });

  it('names the colony when trade income adds resources to a card', () => {
    const [game, player] = testGame(1, {
      expansions: {colonies: true, venus: true},
      customColoniesList: [ColonyName.ENCELADUS, ColonyName.LUNA, ColonyName.TRITON, ColonyName.MIRANDA],
    });
    const enceladus = game.colonies.find((colony) => colony.name === ColonyName.ENCELADUS) as Colony;
    player.playedCards.push(new Thermophiles());

    // Finish the game setup's own deferred actions so only the trade's remain.
    runAllActions(game);
    enceladus.trackPosition = 6;
    enceladus.trade(player, {giveColonyBonuses: false, usesTradeFleet: false});
    runAllActions(game);

    expect(game.gameLog.map(formatMessage)).to.include('blue added 5:cr:microbe: to Thermophiles from Enceladus');
  });
});
