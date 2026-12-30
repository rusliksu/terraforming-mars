import {cast} from '../../../src/common/utils/utils';
import {OrOptions} from '../../../src/server/inputs/OrOptions';
import {Phase} from '../../../src/common/Phase';
import {IPlayer} from '../../../src/server/IPlayer';
import {Game} from '../../../src/server/Game';
import {expect} from 'chai';
import {TerraformingOffice} from '../../../src/server/cards/idesofmars/TerraformingOffice';
import {IGame} from '../../../src/server/IGame';
import {TestPlayer} from '../../TestPlayer';
import {testGame} from '../../TestGame';
import {setRulingParty, forcePartiesInPlay} from '../../TestingUtils';
import {PartyName} from '../../../src/common/turmoil/PartyName';

describe('TerraformingOffice', () => {
  let card: TerraformingOffice;
  let game: IGame;
  let player: TestPlayer;
  let restoreShuffle: () => void;

  beforeEach(() => {
    restoreShuffle = forcePartiesInPlay(PartyName.BUREAUCRATS);
    card = new TerraformingOffice();
    [game, player] = testGame(2, {turmoilExtension: true, idesOfMarsExpansion: true, morePartiesExpansion: true});
  });

  afterEach(() => {
    restoreShuffle();
  });

  it('cannot play without the Bureaucrats ruling or 2 delegates there', () => {
    expect(card.canPlay(player)).is.false;

    setRulingParty(game, PartyName.BUREAUCRATS);
    expect(card.canPlay(player)).is.true;
  });

  function interrupt() {
    const [, active] = game.players;
    game.phase = Phase.ACTION;
    game.generation = 2;
    game.activePlayer = active;
    active.actionsTakenThisRound = 1;
    player.playedCards.push(card);
    player.heat = 8;
    active.takeAction(false);
    return active;
  }

  function choose(owner: IPlayer, title: string) {
    const menu = cast(owner.getWaitingFor(), OrOptions);
    const index = menu.options.findIndex((o) => o.title === title);
    expect(index, title).greaterThan(-1);
    owner.process({type: 'or', index, response: {type: 'option'}});
  }

  it('lets the owner act between opponent actions without passing or taking their next turn', () => {
    const active = interrupt();
    expect(active.getWaitingFor()).is.undefined;
    const menu = cast(player.getWaitingFor(), OrOptions);
    expect(menu.title).contains('Terraforming Office');
    expect(menu.options.map((o) => o.title)).not.to.include.members(['Pass for this generation', 'End Turn']);
    const temperature = game.getTemperature();
    choose(player, 'Convert 8 heat into temperature');
    expect(player.heat).eq(0);
    expect(game.getTemperature()).eq(temperature + 2);
    expect(player.actionsThisGeneration.has(card.name)).is.true;
    expect(player.actionsTakenThisRound).eq(0);
    expect(player.getWaitingFor()).is.undefined;
    expect(game.activePlayer).eq(active);
    expect(active.actionsTakenThisRound).eq(1);
    expect(active.getWaitingFor()?.title).eq('Take your next action');
    active.clearWaitingFor();
    active.actionsTakenThisGame++;
    active.takeAction(false);
    expect(player.getWaitingFor()).is.undefined;
  });

  it('restores a pending decision and resumes exactly once if the owner declines', () => {
    interrupt();
    const restore = (g: IGame) => Game.deserialize(JSON.parse(JSON.stringify(g.serialize())), {simulation: true, resumeSavedAction: true});
    const restored = restore(game);
    const owner = restored.players[0];
    expect(owner.getWaitingFor()?.title).contains('Terraforming Office');
    choose(owner, 'Skip this opportunity');
    expect(owner.actionsThisGeneration.has(card.name)).is.false;
    const again = restore(restored);
    expect(again.players[0].getWaitingFor()).is.undefined;
    expect(again.activePlayer.getWaitingFor()?.title).eq('Take your next action');
  });

  it('can decline the rest of the generation and be offered the action next generation', () => {
    const active = interrupt();
    choose(player, 'Skip for the rest of this generation');
    active.clearWaitingFor();
    active.actionsTakenThisGame++;
    active.takeAction(false);
    expect(player.getWaitingFor()).is.undefined;
    active.clearWaitingFor();
    game.generation++;
    active.takeAction(false);
    expect(player.getWaitingFor()?.title).contains('Terraforming Office');
  });

  it('cannot interrupt after passing for the generation', () => {
    game.playerHasPassed(player);
    const active = interrupt();
    expect(player.getWaitingFor()).is.undefined;
    expect(active.getWaitingFor()?.title).eq('Take your next action');
  });
});
