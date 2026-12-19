import {expect} from 'chai';
import {EnergyMarket} from '../../../src/server/cards/promo/EnergyMarket';
import {OrOptions} from '../../../src/server/inputs/OrOptions';
import {SelectAmount} from '../../../src/server/inputs/SelectAmount';
import {Resource} from '../../../src/common/Resource';
import {TestPlayer} from '../../TestPlayer';
import {formatMessage, runAllActions} from '../../TestingUtils';
import {Payment} from '@/common/inputs/Payment';
import {SelectPayment} from '@/server/inputs/SelectPayment';
import {testGame} from '../../TestGame';
import {cast} from '../../../src/common/utils/utils';

describe('EnergyMarket', () => {
  let card: EnergyMarket;
  let player: TestPlayer;

  beforeEach(() => {
    card = new EnergyMarket();
    [/* game */, player] = testGame(1, {expansions: {prelude: true}});
  });

  it('Can not act', () => {
    player.stock.add(Resource.MEGACREDITS, 1);
    expect(card.canAct(player)).is.not.true;
  });

  it('Can act when sufficient MC resources available', () => {
    player.stock.add(Resource.MEGACREDITS, 2);
    expect(card.canAct(player)).is.true;
  });

  it('Can act when sufficient MC (using heat) resources available', () => {
    player.canUseHeatAsMegaCredits = true;
    player.stock.add(Resource.MEGACREDITS, 1);
    player.stock.add(Resource.HEAT, 3);
    expect(card.canAct(player)).is.true;
  });

  it('Can act when energy production available', () => {
    player.production.add(Resource.ENERGY, 1);
    expect(card.canAct(player)).is.true;
  });

  it('Should act and provide options when enough MC resources and energy production available', () => {
    player.stock.add(Resource.MEGACREDITS, 2);
    player.production.add(Resource.ENERGY, 1);
    expect(card.canAct(player)).is.true;

    cast(card.action(player), OrOptions);
  });

  it('Should act when sufficient MC resources available', () => {
    player.stock.add(Resource.MEGACREDITS, 8);
    const selectAmount = cast(card.action(player), SelectAmount);
    expect(selectAmount.max).eq(4);
    const next = selectAmount.cb(3);
    expect(next).is.undefined;
    runAllActions(player.game);
    cast(player.getWaitingFor(), undefined);
    expect(player.megaCredits).eq(2);
    expect(player.energy).eq(3);
  });

  it('logs the resources actually paid when buying energy', () => {
    player.canUseHeatAsMegaCredits = true;
    player.megaCredits = 8;
    player.heat = 3;
    const logStart = player.game.gameLog.length;
    cast(card.action(player), SelectAmount).cb(2);
    runAllActions(player.game);
    const payment = cast(player.popWaitingFor(), SelectPayment);
    payment.process({type: 'payment', payment: Payment.of({megacredits: 1, heat: 3})}, player);

    expect(player.megaCredits).to.eq(7);
    expect(player.heat).to.eq(0);
    expect(player.energy).to.eq(2);
    expect(player.game.gameLog.slice(logStart).map(formatMessage)).to.deep.eq([
      'blue paid for energy from Energy Market [ -1:r:mc: -3:r:heat: ]',
      'blue gained 2:r:energy:',
    ]);
  });

  it('Should act when energy production available', () => {
    player.production.add(Resource.ENERGY, 1);
    const result = card.action(player);
    expect(result).is.undefined;

    expect(player.production.energy).to.eq(0);
    expect(player.megaCredits).to.eq(8);
  });
});
