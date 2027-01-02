import {expect} from 'chai';
import {CHAIRMAN_REWARDS, ChairmanRewardKind} from '@/common/turmoil/ChairmanReward';
import {cast} from '@/common/utils/utils';
import {Game} from '@/server/Game';
import {TempestConsultancy} from '@/server/cards/moon/TempestConsultancy';
import {OrOptions} from '@/server/inputs/OrOptions';
import {getTurmoilModel} from '@/server/models/TurmoilModel';
import {BUREAUCRATS_BONUS_2} from '@/server/turmoil/parties/Bureaucrats';
import {testGame} from '../TestGame';
import {runAllActions} from '../TestingUtils';

const options = {expansions: {turmoil: true}, epicOptions: {chairmanRewards: true}};

function setup() {
  const [game, player, other] = testGame(2, options);
  const turmoil = game.turmoil!;
  const rewards = turmoil.chairmanRewards!;
  function appoint() {
    turmoil.setNewChairman(player, game, false);
    runAllActions(game);
    return cast(player.popWaitingFor(), OrOptions);
  }
  function claim(kind: ChairmanRewardKind) {
    const prompt = appoint();
    const reward = CHAIRMAN_REWARDS.find((r) => r.kind === kind)!;
    const title = reward.tiers[rewards.claims[kind] ? 1 : 0].title;
    const index = prompt.options.findIndex((o) => o.title === title);
    expect(index).to.be.at.least(0);
    prompt.process({type: 'or', index, response: {type: 'option'}}, player);
    runAllActions(game);
  }
  return {game, player, other, turmoil, rewards, appoint, claim};
}

describe('EPIC chairman rewards', () => {
  it('requires Turmoil, works without the extended government and preserves legacy TR', () => {
    expect(() => testGame(2, {epicOptions: {chairmanRewards: true}})).to.throw('require Turmoil');
    const [game, player] = testGame(2, {expansions: {turmoil: true}});
    const tr = player.terraformRating;
    game.turmoil!.setNewChairman(player, game, false);
    runAllActions(game);
    expect(player.terraformRating).eq(tr + 1);
    expect(getTurmoilModel(game)?.chairmanClaims).is.undefined;
    expect(setup().turmoil.parliament).is.undefined;
  });

  it('offers the six inner rewards after an election, without automatically granting TR', () => {
    const {game, player, turmoil} = setup();
    const tr = player.terraformRating;
    const party = turmoil.rulingParty;
    turmoil.sendDelegateToParty(player, party.name, game);
    turmoil.dominantParty = party;
    turmoil.setRulingParty(game);
    runAllActions(game);
    expect(turmoil.chairman).eq(player);
    expect(player.terraformRating).eq(tr);
    expect(cast(player.popWaitingFor(), OrOptions).options.map((o) => o.title)).deep.eq([
      '+2 M€ production', 'Draw 3 project cards', '+1 permanent influence', '2 VP at game end', '+1 TR', 'Gain 8 M€',
    ]);
  });

  it('restricts each outer space to the owner of the inner one and rejects a stale choice', () => {
    const {player, other, rewards, claim} = setup();
    const stale = cast(rewards.choose(other), OrOptions);
    const cash = player.megaCredits;
    claim('cash');
    expect(player.megaCredits).eq(cash + 8);
    expect(() => stale.options[5].cb()).to.throw('no longer available');
    expect(cast(rewards.choose(other), OrOptions).options).has.length(5);
    claim('cash');
    expect(player.megaCredits).eq(cash + 26);
    expect(cast(rewards.choose(player), OrOptions).options).has.length(5);
    expect(rewards.count(player)).eq(2);
    expect(rewards.count(other)).eq(0);
  });

  it('grants each production, project and TR amount once', () => {
    const {player, claim} = setup();
    const production = player.production.megacredits;
    const cards = player.cardsInHand.length;
    const tr = player.terraformRating;
    claim('production');
    expect(player.production.megacredits).eq(production + 2);
    claim('production');
    expect(player.production.megacredits).eq(production + 8);
    claim('cards');
    expect(player.cardsInHand).has.length(cards + 3);
    claim('cards');
    expect(player.cardsInHand).has.length(cards + 8);
    claim('tr');
    expect(player.terraformRating).eq(tr + 1);
    claim('tr');
    expect(player.terraformRating).eq(tr + 3);
  });

  it('retains influence, points and cubes after losing the chair and reloading', () => {
    const {game, player, turmoil, rewards, claim} = setup();
    claim('influence');
    claim('influence');
    claim('points');
    expect(rewards.points(player)).eq(2);
    claim('points');
    turmoil.setNewChairman('NEUTRAL', game, false);
    runAllActions(game);
    const restored = Game.deserialize(JSON.parse(JSON.stringify(game.serialize())), {simulation: true});
    const owner = restored.players[0];
    const board = restored.turmoil!;
    expect(board.getVictoryPoints(owner)).eq(5);
    expect(board.getInfluence(owner)).eq(4);
    expect(board.chairmanRewards!.count(owner)).eq(4);
    expect(BUREAUCRATS_BONUS_2.getScore(owner)).eq(8);
    const cash = owner.megaCredits;
    BUREAUCRATS_BONUS_2.grantForPlayer(owner);
    expect(owner.megaCredits).eq(cash + 16);
    expect(getTurmoilModel(restored)?.chairmanClaims).deep.eq({
      influence: {color: owner.color, level: 2}, points: {color: owner.color, level: 2},
    });
  });

  it('keeps additional corporation TR and skips appointments that grant no base TR', () => {
    const {game, player, turmoil, claim} = setup();
    turmoil.setNewChairman(player, game, false, false);
    runAllActions(game);
    expect(player.popWaitingFor()).is.undefined;
    player.playedCards.push(new TempestConsultancy());
    const tr = player.terraformRating;
    claim('cash');
    expect(player.terraformRating).eq(tr + 1);
  });

  it('resolves a forced reward and ends cleanly when no legal space remains', () => {
    const {game, player, other, turmoil, rewards} = setup();
    for (const reward of CHAIRMAN_REWARDS) {
      rewards.claims[reward.kind] = {owner: other.id, level: 1};
    }
    const tr = player.terraformRating;
    turmoil.setNewChairman(player, game, false);
    runAllActions(game);
    expect(player.popWaitingFor()).is.undefined;
    expect(player.terraformRating).eq(tr);
    rewards.claims.cash = {owner: player.id, level: 1};
    const cash = player.megaCredits;
    expect(rewards.choose(player)).is.undefined;
    expect(player.megaCredits).eq(cash + 18);
    expect(rewards.choose(player)).is.undefined;
    expect(player.megaCredits).eq(cash + 18);
  });
});
