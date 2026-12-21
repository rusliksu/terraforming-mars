import {expect} from 'chai';
import {ConvertPlants} from '../../../../src/server/cards/base/standardActions/ConvertPlants';
import {Phase} from '../../../../src/common/Phase';
import {formatMessage, setOxygenLevel} from '../../../TestingUtils';
import {TestPlayer} from '../../../TestPlayer';
import {Game} from '../../../../src/server/Game';
import {PoliticalAgendas} from '../../../../src/server/turmoil/PoliticalAgendas';
import {Reds} from '../../../../src/server/turmoil/parties/Reds';
import {MAX_OXYGEN_LEVEL} from '../../../../src/common/constants';
import {DEFAULT_EXPANSIONS} from '@/common/cards/GameModule';
import {Resource} from '@/common/Resource';

describe('ConvertPlants', () => {
  let card: ConvertPlants;
  let player: TestPlayer;

  beforeEach(() => {
    card = new ConvertPlants();
    player = TestPlayer.BLUE.newPlayer();
    const player2 = TestPlayer.RED.newPlayer();
    Game.newInstance('gameid', [player, player2], player.id, 'spectatorid', {expansions: {...DEFAULT_EXPANSIONS, turmoil: true}});
  });

  it('Can not act without plants', () => {
    expect(card.canAct(player)).eq(false);
    player.plants = 7;
    expect(card.canAct(player)).eq(false);
  });

  it('Can not act with reds', () => {
    player.plants = 8;
    player.game.phase = Phase.ACTION;
    player.game.turmoil!.rulingParty = new Reds();
    PoliticalAgendas.setNextAgenda(player.game.turmoil!, player.game);
    expect(card.canAct(player)).eq(false);
    player.megaCredits = 2;
    expect(card.canAct(player)).eq(false);
    player.megaCredits = 3;
    expect(card.canAct(player)).eq(true);
  });

  it('Should play', () => {
    player.plants = 8;

    expect(card.canAct(player)).eq(true);
    const action = card.action(player);
    expect(action).not.eq(undefined);
    action.cb(action.spaces[0]);

    expect(player.game.getOxygenLevel()).eq(1);
  });

  it('Logs the plants paid and the tile in one line, without the generic placement line', () => {
    player.plants = 8;
    const action = card.action(player);
    action.cb(action.spaces[0]);

    const messages = player.game.gameLog.map(formatMessage);
    expect(messages).to.include(`blue spent -8:r:plants: to place a :i:greenery: at ${action.spaces[0].id}`);
    expect(messages.filter((message) => message.includes(':i:greenery:'))).to.have.length(1);
    expect(player.plants).eq(0);
  });

  it('Records the plant cost as a negative resource effect', () => {
    player.plants = 8;
    const action = card.action(player);
    action.cb(action.spaces[0]);

    const costMessage = player.game.gameLog.find((message) => message.effect?.kind === 'resource');
    expect(costMessage?.effect).deep.eq({
      kind: 'resource', resource: Resource.PLANTS, production: false, amount: -8, player: 'blue',
    });
  });

  it('Can act when maximized', () => {
    player.plants = 8;
    expect(card.canAct(player)).eq(true);
    setOxygenLevel(player.game, MAX_OXYGEN_LEVEL);
    expect(card.canAct(player)).eq(true);
  });
});
