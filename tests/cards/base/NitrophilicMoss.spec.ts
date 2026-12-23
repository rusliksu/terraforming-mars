import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {NitrophilicMoss} from '../../../src/server/cards/base/NitrophilicMoss';
import {ViralEnhancers} from '../../../src/server/cards/base/ViralEnhancers';
import {Manutech} from '../../../src/server/cards/venusNext/Manutech';
import {maxOutOceans} from '../../TestingUtils';
import {TestPlayer} from '../../TestPlayer';

describe('NitrophilicMoss', () => {
  let card: NitrophilicMoss;
  let player: TestPlayer;

  beforeEach(() => {
    card = new NitrophilicMoss();
    [/* game */, player] = testGame(2);
  });

  it('Can not play without enough oceans', () => {
    maxOutOceans(player, 2);
    player.plants = 2;
    expect(card.canPlay(player)).is.not.true;
  });

  it('Can not play if not enough plants', () => {
    maxOutOceans(player, 3);
    player.plants = 1;
    expect(card.canPlay(player)).is.not.true;
  });

  it('Should play', () => {
    maxOutOceans(player, 3);
    player.plants = 2;
    expect(card.canPlay(player)).is.true;

    card.play(player);
    const log = player.game.gameLog.at(-1);
    expect(log?.message).to.eq('${0} lost ${1}${2}');
    expect(log?.data).to.deep.equal([
      {type: 2, value: player.color},
      {type: 1, value: '-2'},
      {type: 15, value: 'plants'},
    ]);
    expect(player.plants).to.eq(0);
    expect(player.production.plants).to.eq(2);
  });

  it('Can play with 1 plant if have Viral Enhancers', () => {
    // setup player with viral enhancers in play and 1 plant
    const viralEnhancers = new ViralEnhancers();
    player.playedCards.push(viralEnhancers);
    maxOutOceans(player, 3);
    player.plants = 1;

    expect(card.canPlay(player)).is.true;
    card.play(player);

    expect(player.plants).to.eq(-1);
    viralEnhancers.onCardPlayed(player, card);
    expect(player.plants).to.eq(0);
    expect(player.production.plants).to.eq(2);
  });

  it('Should play', () => {
    maxOutOceans(player, 3);
    player.playedCards.push(new Manutech());
    expect(card.canPlay(player)).is.true;
  });
});
