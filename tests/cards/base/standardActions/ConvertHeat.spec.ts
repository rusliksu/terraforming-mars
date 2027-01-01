import {expect} from 'chai';
import {ConvertHeat} from '../../../../src/server/cards/base/standardActions/ConvertHeat';
import {SistemasSeebeck} from '../../../../src/server/cards/pathfinders/SistemasSeebeck';
import {Phase} from '../../../../src/common/Phase';
import {churn, formatMessage, setTemperature} from '../../../TestingUtils';
import {TestPlayer} from '../../../TestPlayer';
import {PoliticalAgendas} from '../../../../src/server/turmoil/PoliticalAgendas';
import {Reds} from '../../../../src/server/turmoil/parties/Reds';
import {MAX_TEMPERATURE} from '../../../../src/common/constants';
import {testGame} from '../../../TestGame';
import {IGame} from '../../../../src/server/IGame';
import {cast} from '../../../../src/common/utils/utils';
import {Resource} from '../../../../src/common/Resource';

describe('ConvertHeat', () => {
  let card: ConvertHeat;
  let player: TestPlayer;
  let game: IGame;

  beforeEach(() => {
    card = new ConvertHeat();
    [game, player] = testGame(2, {expansions: {turmoil: true}});
  });

  function heatAndTemperatureLogs() {
    return game.gameLog.map(formatMessage).filter((message) => message.includes(':r:heat:') || message.includes(':i:temperature:') || message.includes(':g:temp:'));
  }

  it('Can not act without heat', () => {
    expect(card.canAct(player)).eq(false);
    player.heat = 7;
    expect(card.canAct(player)).eq(false);
  });

  it('Can not act with reds', () => {
    player.heat = 8;
    game.phase = Phase.ACTION;
    game.turmoil!.rulingParty = new Reds();
    PoliticalAgendas.setNextAgenda(game.turmoil!, game);
    expect(card.canAct(player)).eq(false);
    player.megaCredits = 2;
    expect(card.canAct(player)).eq(false);
    player.megaCredits = 3;
    expect(card.canAct(player)).eq(true);
  });

  it('Should play', () => {
    player.heat = 8;
    expect(card.canAct(player)).eq(true);
    expect(churn(card.action(player), player)).eq(undefined);
    expect(game.getTemperature()).eq(-28);
  });

  it('Logs the heat paid and the temperature step in one line', () => {
    player.heat = 8;
    expect(churn(card.action(player), player)).eq(undefined);

    expect(heatAndTemperatureLogs()).deep.eq(['blue spent 8:r:heat: to raise :i:temperature: 1 step']);
    const costMessage = game.gameLog.find((message) => message.effect?.kind === 'resource');
    expect(costMessage?.effect).deep.eq({
      kind: 'resource', resource: Resource.HEAT, production: false, amount: -8, player: 'blue',
    });
  });

  it('Logs the step without a heat payment when Sistemas Seebeck pays entirely with energy', () => {
    player.playedCards.push(new SistemasSeebeck());
    player.energy = 8;
    expect(churn(card.action(player), player)).eq(undefined);

    expect(player.energy).eq(0);
    expect(game.getTemperature()).eq(-28);
    expect(heatAndTemperatureLogs()).deep.eq(['blue +1 :g:temp:']);
  });

  it('Spending heat when the global parameter is at its goal is a valid stall action', () => {
    player.heat = 8;

    expect(card.canAct(player)).eq(true);

    setTemperature(game, MAX_TEMPERATURE);

    expect(player.terraformRating).eq(20);
    expect(card.canAct(player)).eq(true);

    cast(card.action(player), undefined);

    expect(game.getTemperature()).eq(MAX_TEMPERATURE);
    expect(player.heat).eq(0);
    expect(player.terraformRating).eq(20);
    expect(heatAndTemperatureLogs()).deep.eq(['blue spent 8:r:heat:']);
  });

  it('canAct adds maxtemp warning at MAX_TEMPERATURE', () => {
    player.heat = 8;
    setTemperature(game, MAX_TEMPERATURE);

    expect(card.warnings.has('maxtemp')).is.false;
    expect(card.canAct(player)).eq(true);
    expect(card.warnings.has('maxtemp')).is.true;
  });
});
