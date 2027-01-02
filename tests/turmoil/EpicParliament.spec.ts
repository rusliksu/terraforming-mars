import {expect} from 'chai';
import {Phase} from '@/common/Phase';
import {CardName} from '@/common/cards/CardName';
import {PartyName} from '@/common/turmoil/PartyName';
import {cast, toName} from '@/common/utils/utils';
import {Game} from '@/server/Game';
import {IGame} from '@/server/IGame';
import {IPlayer} from '@/server/IPlayer';
import {Zan} from '@/server/cards/ceos/Zan';
import {ChooseNewPartyAgenda} from '@/server/deferredActions/ChooseNewPartyAgenda';
import {SendDelegateToArea} from '@/server/deferredActions/SendDelegateToArea';
import {OrOptions} from '@/server/inputs/OrOptions';
import {SelectParty} from '@/server/inputs/SelectParty';
import {getTurmoilModel} from '@/server/models/TurmoilModel';
import {ChooseRulingPartyDeferred} from '@/server/turmoil/ChooseRulingPartyDeferred';
import {Turmoil} from '@/server/turmoil/Turmoil';
import {Revolution} from '@/server/turmoil/globalEvents/Revolution';
import {testGame} from '../TestGame';

const expansions = {turmoil: true, moreParties: true, moon: true};

function setup() {
  const [game, player, other] = testGame(2, {expansions, politicalAgendasExtension: 'Epic'});
  const turmoil = Turmoil.getTurmoil(game);
  const parliament = turmoil.parliament!;
  parliament.opening = false;
  turmoil.globalEventDealer.deck.drawPile.length = 0;
  return {game, player, other, turmoil, parliament};
}

function reload(game: IGame) {
  return Game.deserialize(JSON.parse(JSON.stringify(game.serialize())), {simulation: true});
}

function choose(player: IPlayer, index: number = 0) {
  player.process({type: 'or', index, response: {type: 'option'}});
}

describe('EPIC parliament', () => {
  it('allows the draft without bids or agenda choices and keeps switches on reload', () => {
    const epicOptions = {openingBids: false, partyAgendas: false, seatRewards: false, emergingInfluence: false};
    const [game, first, second] = testGame(2, {
      expansions, politicalAgendasExtension: 'Epic', epicOptions, skipInitialCardSelection: false,
      startingCorporations: 1, customCorporationsList: [CardName.CREDICOR, CardName.HELION],
    });
    const party = game.turmoil!.parliament!.opposition[0];
    for (const player of [first, second]) {
      player.process({type: 'initialCards', responses: [
        {type: 'card', cards: [player.dealtCorporationCards[0].name]},
        {type: 'card', cards: []},
      ]});
    }
    const cash = game.players.map((p) => p.megaCredits);
    choose(first, 1);
    choose(second);
    expect(game.phase).eq(Phase.ACTION);
    expect(game.players.map((p) => p.megaCredits)).deep.eq(cash);
    expect(game.turmoil!.rulingParty).eq(party);
    const resumed = reload(game);
    expect(resumed.gameOptions.epicOptions).deep.eq(epicOptions);
    const turmoil = Turmoil.getTurmoil(resumed);
    expect(turmoil.politicalAgendasData.agendaStyle).eq('Standard');
    expect(getTurmoilModel(resumed)?.governmentRewards).deep.eq([]);
    const outside = turmoil.parliament!.opposition.find((p) => p.delegates.size === 0)!;
    turmoil.sendDelegateToParty(resumed.players[0], outside.name, resumed);
    turmoil.sendDelegateToParty(resumed.players[0], outside.name, resumed);
    expect(turmoil.getInfluence(resumed.players[0])).eq(0);
    expect(turmoil.parliament!.exchange(resumed)).is.true;
    expect(resumed.deferredActions.length).eq(0);
  });

  it('warns on the last free delegate and can leave all seven in opposition', () => {
    const {game, player, other, turmoil, parliament} = setup();
    for (const party of turmoil.government) {
      for (const delegate of [other, 'NEUTRAL', 'NEUTRAL'] as const) {
        expect(turmoil.sendDelegateToParty(delegate, party.name, game)).is.true;
      }
    }
    const send = () => cast(new SendDelegateToArea(player).execute(), SelectParty);
    for (let i = 0; i < 7; i++) {
      const input = send();
      expect(input.toModel().lastDelegate).eq(i === 6);
      input.process({type: 'party', partyName: parliament.opposition[Math.floor(i / 3)].name});
    }
    expect(parliament.exchange(game)).is.false;
    expect(turmoil.delegateReserve.get(player)).eq(0);
    expect(new SendDelegateToArea(player).execute()).is.undefined;
  });

  it('only uses twelve seats in the selected multiplayer variant with all parties available', () => {
    const {game, turmoil, parliament} = setup();
    expect(turmoil.government).has.length(6);
    expect(parliament.opposition).has.length(6);
    expect(turmoil.parties.map(toName)).to.have.members(Object.values(PartyName));
    expect(getTurmoilModel(game)?.parties).has.length(6);
    expect(getTurmoilModel(game)?.opposition).has.length(6);
    expect(() => testGame(1, {expansions, politicalAgendasExtension: 'Epic'})).to.throw('EPIC parliament requires');
    for (const option of ['moon', 'turmoil', 'moreParties']) {
      expect(() => testGame(2, {expansions: {...expansions, [option]: false}, politicalAgendasExtension: 'Epic'})).to.throw('EPIC parliament requires');
    }

    const [regular] = testGame(2, {expansions, politicalAgendasExtension: 'PartyLeaders'});
    expect(regular.turmoil!.parties).has.length(6);
    expect(getTurmoilModel(regular)?.opposition).is.undefined;
    expect(regular.turmoil!.chairman).eq('NEUTRAL');
  });

  it('replays the party choices and sealed bids and breaks a tie in reverse turn order', () => {
    const [game, first, second] = testGame(2, {
      expansions, politicalAgendasExtension: 'Epic', skipInitialCardSelection: false,
      startingCorporations: 1, customCorporationsList: [CardName.CREDICOR, CardName.HELION],
    });
    const turmoil = Turmoil.getTurmoil(game);
    const chosen = turmoil.parliament!.opposition.slice(0, 2).map(toName);
    expect(getTurmoilModel(game)?.ruling).is.undefined;
    for (const player of [first, second]) {
      player.process({type: 'initialCards', responses: [
        {type: 'card', cards: [player.dealtCorporationCards[0].name]},
        {type: 'card', cards: []},
      ]});
    }
    choose(first, 1);
    const resumed = reload(game);
    choose(resumed.players[1], 1);
    for (let i = 0; i < 4; i++) {
      const current = resumed.players.find((p) => p.getWaitingFor()?.type === 'or')!;
      choose(current);
    }
    expect(resumed.turmoil!.government.slice(0, 2).map(toName)).deep.eq(chosen);
    const cash = resumed.players.map((p) => p.megaCredits);
    const model = getTurmoilModel(resumed);
    const logSize = resumed.gameLog.length;
    expect(() => resumed.players[1].process({type: 'amount', amount: cash[1] + 1})).to.throw('too high');
    resumed.players[1].process({type: 'amount', amount: 5});
    expect(resumed.players.map((p) => p.megaCredits)).deep.eq(cash);
    expect(getTurmoilModel(resumed)).deep.eq(model);
    expect(resumed.gameLog).has.length(logSize);

    const bidding = reload(resumed);
    expect(bidding.players[1].getWaitingFor()).is.undefined;
    expect(bidding.players[0].getWaitingFor()?.type).eq('amount');
    bidding.players[0].process({type: 'amount', amount: 5});
    expect(bidding.phase).eq(Phase.ACTION);
    expect(bidding.players.map((p) => p.megaCredits)).deep.eq([cash[0] - 3, cash[1] - 5]);
    expect(bidding.turmoil!.rulingParty.name).eq(chosen[1]);
    expect(bidding.turmoil!.chairman).is.undefined;
    expect(bidding.turmoil!.parties.reduce((n, p) => n + p.delegates.size, 0)).eq(2);
    expect(bidding.serialize().initialResearch).is.undefined;
    expect(reload(bidding).turmoil!.chairman).is.undefined;
  });

  it('changes the opening policy without paying a ruling bonus before the first chairman', () => {
    const {game, player, turmoil} = setup();
    const change = new ChooseRulingPartyDeferred(player).execute();
    expect(change.parties).deep.eq(turmoil.government.map(toName));
    const next = turmoil.government[1];
    change.process({type: 'party', partyName: next.name});
    expect(turmoil.rulingParty).eq(next);
    expect(turmoil.chairman).is.undefined;
    expect(game.gameLog.some((entry) => entry.message === 'The ruling policy is: ${0}')).is.true;
    expect(game.gameLog.some((entry) => entry.message === 'The ruling bonus is: ${0}')).is.false;
  });

  it('limits the whole placement to three outside seats and still permits replacements', () => {
    const {game, player, turmoil, parliament} = setup();
    const outside = parliament.opposition[0];
    const send = (count: number) => cast(new SendDelegateToArea(player, 'Place', {count}).execute(), SelectParty);
    expect(send(3).parties).to.include(outside.name);
    send(2).process({type: 'party', partyName: outside.name});
    expect(send(2).parties).not.to.include(outside.name);
    expect(send(1).parties).to.include(outside.name);
    const pending = cast(new SendDelegateToArea(player, 'Place', {cost: 5}).execute(), SelectParty);
    turmoil.sendDelegateToParty('NEUTRAL', outside.name, game);
    const reserve = turmoil.delegateReserve.get(player);
    expect(() => pending.process({type: 'party', partyName: outside.name})).to.throw('Invalid party');
    expect(() => send(1).process({type: 'party', partyName: outside.name})).to.throw('Invalid party');
    expect(turmoil.sendDelegateToParty(player, outside.name, game)).is.false;
    expect(turmoil.delegateReserve.get(player)).eq(reserve);
    expect(player.totalDelegatesPlaced).eq(2);
    const replace = cast(new SendDelegateToArea(player, 'Replace', {replace: 'NEUTRAL'}).execute(), SelectParty);
    replace.process({type: 'party', partyName: outside.name});
    expect(outside.delegates.get(player)).eq(3);
    expect(game.deferredActions.length).eq(0);
  });

  it('keeps the emerging token across a tie and a save, and grants only its leader influence', () => {
    const {game, player, other, turmoil, parliament} = setup();
    const [a, b] = parliament.opposition;
    turmoil.sendDelegateToParty(player, b.name, game);
    turmoil.sendDelegateToParty(other, a.name, game);
    expect(parliament.emerging).eq(b);
    expect(turmoil.government).includes(turmoil.dominantParty);
    expect(turmoil.getInfluence(player)).eq(1);
    expect(turmoil.getInfluence(other)).eq(0);
    const saved = reload(game);
    expect(getTurmoilModel(saved)?.emerging).eq(b.name);
    expect(getTurmoilModel(saved)?.opposition).deep.eq(getTurmoilModel(game)?.opposition);
    saved.turmoil!.removeDelegateFromParty(saved.players[0], b.name, saved);
    expect(getTurmoilModel(saved)?.emerging).eq(a.name);
    saved.turmoil!.removeDelegateFromParty(saved.players[1], a.name, saved);
    expect(getTurmoilModel(saved)?.emerging).is.undefined;
  });

  it('uses a strict lead, evicts the leftmost weakest party and returns its delegates', () => {
    const {game, player, turmoil, parliament} = setup();
    const [first, second] = turmoil.government;
    const incoming = parliament.opposition[0];
    for (const party of turmoil.government) {
      turmoil.sendDelegateToParty('NEUTRAL', party.name, game);
    }
    turmoil.sendDelegateToParty(player, incoming.name, game);
    expect(parliament.exchange(game)).is.false;
    turmoil.sendDelegateToParty(player, incoming.name, game);
    const neutral = turmoil.delegateReserve.get('NEUTRAL');
    expect(parliament.exchange(game)).is.true;
    expect(turmoil.government.slice(0, 2)).deep.eq([incoming, second]);
    expect(parliament.opposition[0]).eq(first);
    expect(first.delegates.size).eq(0);
    expect(first.partyLeader).is.undefined;
    expect(turmoil.delegateReserve.get('NEUTRAL')).eq(neutral + 1);
    expect(turmoil.dominantParty).eq(incoming);
    expect(incoming.delegates.get(player)).eq(2);
    expect(parliament.emerging).is.undefined;
  });

  it('waits for the global event and the incoming leader before electing the government', () => {
    const {game, player, turmoil, parliament} = setup();
    const [first, second] = parliament.opposition;
    turmoil.sendDelegateToParty(player, first.name, game);
    turmoil.currentGlobalEvent = {
      name: new Revolution().name, revealedDelegate: first.name, currentDelegate: first.name,
      renderData: new Revolution().renderData,
      description: 'Change the emerging party',
      resolve: () => player.defer(() => {
        turmoil.sendDelegateToParty(player, second.name, game);
        turmoil.sendDelegateToParty(player, second.name, game);
      }),
    };
    let finished = false;
    turmoil.runTurmoilPhase(game, () => finished = true);
    expect(finished).is.false;
    expect(turmoil.government).includes(second);
    expect(parliament.opposition).includes(first);
    expect(parliament.emerging).eq(first);
    expect(turmoil.rulingParty).not.eq(second);
    choose(player);
    // Pick the cash seat and the policy, in the order offered by the action queue.
    for (let i = 0; i < 2; i++) {
      const prompt = cast(player.getWaitingFor(), OrOptions);
      const cash = prompt.options.findIndex((option) => option.title === 'Gain 4 M€');
      choose(player, Math.max(0, cash));
    }
    expect(finished).is.true;
    expect(turmoil.rulingParty).eq(second);
    expect(turmoil.chairman).eq(player);
    expect(parliament.claimed.get('cash')).eq(player.id);
    expect(getTurmoilModel(game)?.governmentRewards?.find((r) => r.title === 'Gain 4 M€')?.claimedBy).eq(player.color);
    expect(reload(game).turmoil!.parliament!.claimed.get('cash')).eq(player.id);
  });

  it('can skip the extra delegate while keeping the normal event reveal', () => {
    const [game, player] = testGame(2, {expansions, politicalAgendasExtension: 'Epic', epicOptions: {neutralDelegate: false}});
    const turmoil = Turmoil.getTurmoil(game);
    turmoil.parliament!.opening = false;
    const [a, b] = turmoil.parliament!.opposition;
    const event = new Revolution();
    const next = {
      name: event.name, renderData: event.renderData, description: event.description,
      revealedDelegate: a.name, currentDelegate: b.name, resolve: () => {},
    };
    turmoil.globalEventDealer.deck.drawPile.splice(0, turmoil.globalEventDealer.deck.drawPile.length, next);
    turmoil.distantGlobalEvent = {...next};
    turmoil.runTurmoilPhase(game);
    game.deferredActions.runAll(() => {});
    expect(player.getWaitingFor()?.type).not.eq('party');
    expect(turmoil.distantGlobalEvent).eq(next);
    expect(a.delegates.get('NEUTRAL')).eq(1);
    expect(b.delegates.get('NEUTRAL')).eq(0);
  });

  it('places neutral delegates without an immediate swap, including the first player’s choice', () => {
    const {game, player, turmoil, parliament} = setup();
    const [a, b] = parliament.opposition;
    const event = new Revolution();
    const next = {
      name: event.name, renderData: event.renderData, description: event.description,
      revealedDelegate: a.name, currentDelegate: b.name, resolve: () => {},
    };
    turmoil.globalEventDealer.deck.drawPile.push(next);
    const original = turmoil.government.map(toName);
    turmoil.distantGlobalEvent = {...next};
    turmoil.runTurmoilPhase(game);
    game.deferredActions.runAll(() => {});
    expect(cast(player.getWaitingFor(), SelectParty).parties).deep.eq([a.name, b.name]);
    expect(turmoil.distantGlobalEvent).is.undefined;
    player.process({type: 'party', partyName: b.name});
    expect(turmoil.distantGlobalEvent).eq(next);
    expect(a.delegates.get('NEUTRAL')).eq(1);
    expect(b.delegates.get('NEUTRAL')).eq(1);
    expect(turmoil.government.map(toName)).deep.eq(original);
    expect(parliament.emerging).eq(b);
  });

  it('stops Zan at the opposition cap and counts only successful placements', () => {
    const {game, player, turmoil, parliament} = setup();
    const reds = turmoil.getPartyByName(PartyName.REDS);
    if (!parliament.isOutside(reds)) {
      const outside = parliament.opposition[0];
      turmoil.parties = turmoil.parties.map((p) => p === reds ? outside : p === outside ? reds : p);
    }
    turmoil.sendDelegateToParty('NEUTRAL', reds.name, game);
    const cash = player.megaCredits;
    new Zan().action(player);
    expect(reds.delegates.size).eq(3);
    expect(player.totalDelegatesPlaced).eq(2);
    expect(player.megaCredits).eq(cash + 2);
  });

  it('lets an incumbent leader revise the bonus and unlocks the policy only upon re-election', () => {
    const {game, player, turmoil} = setup();
    const party = turmoil.rulingParty;
    for (let i = 0; i < 2; i++) {
      turmoil.sendDelegateToParty(player, party.name, game);
      expect(cast(game.deferredActions.peek(), ChooseNewPartyAgenda).choice).eq('bonus');
      game.deferredActions.runAll(() => {});
      choose(player);
      expect(player.getWaitingFor()).is.undefined;
    }
    turmoil.setRulingParty(game);
    expect(turmoil.chairman).eq(player);
    expect(cast(game.deferredActions.peek(), ChooseNewPartyAgenda).choice).eq('policy');
  });
});
