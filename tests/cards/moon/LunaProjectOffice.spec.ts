import {newStandardDraft} from '../../../src/server/Draft';
import {expect} from 'chai';
import {finishGeneration, runAllActions} from '../../TestingUtils';
import {LunaProjectOffice} from '../../../src/server/cards/moon/LunaProjectOffice';
import {SelectCard} from '../../../src/server/inputs/SelectCard';
import {IProjectCard} from '../../../src/server/cards/IProjectCard';
import {testGame} from '../../TestGame';
import {cast} from '../../../src/common/utils/utils';

describe('LunaProjectOffice', () => {
  it('can play', () => {
    const [/* game */, player] = testGame(1);
    const card = new LunaProjectOffice();

    player.cardsInHand = [card];
    player.megaCredits = card.cost;

    player.tagsForTest = {science: 2};
    expect(player.getPlayableCards()).does.include(card);

    player.tagsForTest = {science: 1};
    expect(player.getPlayableCards()).does.not.include(card);
  });

  it('draws three cards immediately and leaves the next research phase alone', () => {
    const [game, player] = testGame(1, {expansions: {moon: true}});
    const card = new LunaProjectOffice();
    player.playedCards.push(card);
    const before = player.cardsInHand.length;
    card.play(player);
    runAllActions(game);
    expect(player.cardsInHand).to.have.length(before + 3);
    expect(card.getVictoryPoints(player)).eq(1);
    finishGeneration(game);
    expect(cast(player.getWaitingFor(), SelectCard<IProjectCard>).cards).to.have.length(4);
  });

  it('does not draw or keep extra cards in a multiplayer draft', () => {
    const [game, player, other] = testGame(2, {draftVariant: true, expansions: {moon: true}});
    player.playedCards.push(new LunaProjectOffice());
    game.draftRound = 1;
    const draft = newStandardDraft(game);
    for (const p of [player, other]) {
      expect(draft.draw(p)).to.have.length(4);
      expect(draft.cardsToKeep(p)).eq(1);
    }
  });
});
