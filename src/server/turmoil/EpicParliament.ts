import {Resource} from '@/common/Resource';
import {PlayerId} from '@/common/Types';
import {EPIC_TRACK_LIMIT} from '@/common/pathfinders/EpicPlanetaryTracks';
import {PLANETARY_TRACKS} from '@/common/pathfinders/PlanetaryTracks';
import {PartyName} from '@/common/turmoil/PartyName';
import {GOVERNMENT_SIZE, OPPOSITION_CAPACITY} from '@/common/turmoil/Types';
import {IGame} from '@/server/IGame';
import {IPlayer} from '@/server/IPlayer';
import {ChooseNewPartyAgenda} from '@/server/deferredActions/ChooseNewPartyAgenda';
import {SendDelegateToArea} from '@/server/deferredActions/SendDelegateToArea';
import {OrOptions} from '@/server/inputs/OrOptions';
import {SelectAmount} from '@/server/inputs/SelectAmount';
import {SelectOption} from '@/server/inputs/SelectOption';
import {SelectParty} from '@/server/inputs/SelectParty';
import {message} from '@/server/logs/MessageBuilder';
import {PLANETARY_TAGS} from '@/server/pathfinders/PathfindersData';
import {PathfindersExpansion} from '@/server/pathfinders/PathfindersExpansion';
import {PoliticalAgendas} from './PoliticalAgendas';
import type {Turmoil} from './Turmoil';
import {IGlobalEvent} from './globalEvents/IGlobalEvent';
import {IParty} from './parties/IParty';

const SEAT_REWARDS = {
  delegate: 'Send a delegate',
  card: 'Draw 1 card',
  income: 'Increase your M€ production 1 step',
  cash: 'Gain 4 M€',
  planet: 'Raise a planetary track 1 step',
};
type SeatReward = keyof typeof SEAT_REWARDS;

export type SerializedParliament = {
  opening: boolean;
  emerging?: PartyName;
  claimed: Array<[SeatReward, PlayerId]>;
};

/** The two rows of EPIC's parliament share a single, persisted order in Turmoil. */
export class EpicParliament {
  public opening: boolean;
  public emerging?: IParty;
  public readonly claimed: Map<SeatReward, PlayerId>;

  constructor(private readonly turmoil: Turmoil, data?: SerializedParliament) {
    this.opening = data?.opening ?? true;
    this.emerging = this.opposition.find((party) => party.name === data?.emerging);
    this.claimed = new Map(data?.claimed);
  }

  public serialize(): SerializedParliament {
    return {opening: this.opening, emerging: this.emerging?.name, claimed: Array.from(this.claimed)};
  }

  public seatRewards(game: IGame) {
    if (game.gameOptions.epicOptions?.seatRewards === false) {
      return [];
    }
    return (Object.keys(SEAT_REWARDS) as Array<SeatReward>)
      .filter((seat) => seat !== 'planet' || game.pathfindersData !== undefined)
      .map((seat) => {
        const owner = this.claimed.get(seat);
        return {title: SEAT_REWARDS[seat], owner: owner === undefined ? undefined : game.getPlayerById(owner)};
      });
  }

  public get opposition(): ReadonlyArray<IParty> {
    return this.turmoil.parties.slice(GOVERNMENT_SIZE);
  }

  public isOutside(party: IParty): boolean {
    return this.turmoil.parties.indexOf(party) >= GOVERNMENT_SIZE;
  }

  public canAddDelegates(party: IParty, count: number): boolean {
    return !this.isOutside(party) || party.delegates.size + count <= OPPOSITION_CAPACITY;
  }

  private swapSeats(inside: IParty, outside: IParty): void {
    this.turmoil.parties = this.turmoil.parties.map((p) => p === inside ? outside : p === outside ? inside : p);
  }

  /** Deals one pair per player. Unchosen seats keep the original shuffle. */
  public elect(game: IGame, done: () => void): void {
    const players = game.playersInGenerationOrder;
    players.forEach((player, index) => {
      const inside = this.turmoil.government[index];
      if (game.gameOptions.epicOptions?.partyDraft === false) {
        this.chooseAgenda(player, inside);
        return;
      }
      const outside = this.opposition[index];
      player.defer(() => new OrOptions(...[inside, outside].map((party) =>
        new SelectOption(message('Government: ${0} · Opposition: ${1}', (b) => b.party(party).party(party === inside ? outside : inside)))
          .andThen(() => {
            if (party === outside) {
              this.swapSeats(inside, outside);
            }
            this.chooseAgenda(player, party);
            return undefined;
          }),
      )).setTitle('Choose a party for the EPIC government'));
    });
    game.deferredActions.runAll(() => this.collectBids(game, players, done));
  }

  /** Replayed from the private initial research answers, never included in the public game model. */
  private collectBids(game: IGame, players: ReadonlyArray<IPlayer>, done: () => void): void {
    if (game.gameOptions.epicOptions?.openingBids === false) {
      this.startGovernment(game, this.turmoil.government[0]);
      game.deferredActions.runAll(done);
      return;
    }
    const bids = new Map<IPlayer, number>();
    players.forEach((player, index) => {
      const title = message('Secret bid for ${0} (M€). Others pay half the winning bid, rounded up.', (b) => b.party(this.turmoil.government[index]));
      player.setWaitingFor(new SelectAmount(title, 'Bid', 0, player.megaCredits).andThen((bid) => {
        bids.set(player, bid);
        if (bids.size === players.length) {
          this.resolveElection(game, players, bids);
          game.deferredActions.runAll(done);
        }
        return undefined;
      }));
    });
  }

  private resolveElection(game: IGame, players: ReadonlyArray<IPlayer>, bids: ReadonlyMap<IPlayer, number>): void {
    const amounts = players.map((player) => bids.get(player) ?? 0);
    const highest = Math.max(...amounts);
    const winner = amounts.lastIndexOf(highest);
    const party = this.turmoil.government[winner];
    players.forEach((player, index) => {
      const cost = index === winner ? highest : Math.min(player.megaCredits, Math.ceil(highest / 2));
      player.stock.deduct(Resource.MEGACREDITS, cost);
      game.log('${0} bid ${1} M€ and paid ${2} M€', (b) => b.player(player).number(amounts[index]).number(cost));
    });
    this.startGovernment(game, party);
  }

  private startGovernment(game: IGame, party: IParty): void {
    this.turmoil.rulingParty = party;
    this.turmoil.dominantParty = party;
    game.log('${0} are in power in the first generation.', (b) => b.party(party));
    this.turmoil.initGlobalEvent(game);
    this.opening = false;
    this.turmoil.startRulingPolicy(game);
  }

  private chooseAgenda(player: IPlayer, party: IParty): void {
    if (this.turmoil.politicalAgendasData.agendaStyle === 'Standard') {
      return;
    }
    const agenda = PoliticalAgendas.getAgenda(this.turmoil, party.name);
    player.game.defer(new ChooseNewPartyAgenda(player, party, 'both', (bonusId, policyId) => {
      if (bonusId !== undefined && policyId !== undefined) {
        agenda.bonusId = bonusId;
        agenda.policyId = policyId;
      }
    }));
  }

  /** Keeps the incumbent on ties, including after a saved game is restored. */
  public updateEmerging(): void {
    const outside = this.opposition;
    const max = Math.max(...outside.map((p) => p.delegates.size));
    if (max === 0) {
      this.emerging = undefined;
    } else if (this.emerging?.delegates.size !== max || !outside.includes(this.emerging)) {
      this.emerging = outside.find((p) => p.delegates.size === max);
    }
  }

  /** Resolves at most one exchange after the event and before the election. */
  public exchange(game: IGame): boolean {
    const incoming = this.emerging;
    if (incoming === undefined) {
      return false;
    }
    const turmoil = this.turmoil;
    const outgoing = turmoil.government.reduce((a, b) => a.delegates.size <= b.delegates.size ? a : b);
    if (incoming.delegates.size <= outgoing.delegates.size ||
        (game.beholdTheEmperor && outgoing === turmoil.rulingParty)) {
      return false;
    }

    outgoing.delegates.forEachMultiplicity((count, delegate) => turmoil.delegateReserve.add(delegate, count));
    outgoing.delegates.clear();
    outgoing.partyLeader = undefined;
    this.swapSeats(outgoing, incoming);
    if (turmoil.dominantParty === outgoing) {
      turmoil.dominantParty = incoming;
    }
    turmoil.checkDominantParty();
    game.log('${0} entered the government, replacing ${1}', (b) => b.party(incoming).party(outgoing));

    const leader = incoming.partyLeader;
    if (leader === 'NEUTRAL') {
      if (turmoil.politicalAgendasData.agendaStyle !== 'Standard') {
        turmoil.politicalAgendasData.agendas.set(incoming.name, PoliticalAgendas.getRandomAgenda(incoming, game.rng));
      }
    } else if (leader !== undefined) {
      this.chooseAgenda(leader, incoming);
      if (game.gameOptions.epicOptions?.seatRewards !== false) {
        leader.defer(() => this.chooseReward(leader));
      }
    }
    return true;
  }

  private chooseReward(player: IPlayer) {
    const options = new OrOptions().setTitle('Choose an unclaimed reward for entering the government');
    const add = (seat: SeatReward, grant: () => void) => {
      if (!this.claimed.has(seat)) {
        options.options.push(new SelectOption(SEAT_REWARDS[seat]).andThen(() => {
          this.claimed.set(seat, player.id);
          player.game.log('${0} claimed a government reward: ${1}', (b) => b.player(player).string(SEAT_REWARDS[seat]));
          grant();
          return undefined;
        }));
      }
    };
    if (this.turmoil.delegateReserve.has(player)) {
      add('delegate', () => player.game.defer(new SendDelegateToArea(player)));
    }
    add('card', () => player.drawCard());
    add('income', () => player.production.add(Resource.MEGACREDITS, 1, {log: true}));
    add('cash', () => player.stock.add(Resource.MEGACREDITS, 4, {log: true}));
    const data = player.game.pathfindersData;
    if (data) {
      const tracks = PLANETARY_TAGS.filter((tag) => data[tag] >= 0 && data[tag] < (player.game.gameOptions.epicOptions?.planetaryTracks ? EPIC_TRACK_LIMIT : PLANETARY_TRACKS[tag].spaces.length - 1));
      if (tracks.length > 0) {
        add('planet', () => player.defer(new OrOptions(...tracks.map((tag) =>
          new SelectOption(tag).andThen(() => {
            PathfindersExpansion.raiseTrack(tag, player);
            return undefined;
          }),
        )).setTitle('Raise a planetary track 1 step').reduce()));
      }
    }
    return options.reduce();
  }

  public chooseNeutralDelegate(game: IGame, event: IGlobalEvent): void {
    const parties = new Set([event.revealedDelegate, event.currentDelegate]);
    game.first.defer(() => {
      if (!this.turmoil.delegateReserve.has('NEUTRAL')) {
        return undefined;
      }
      const available = [...parties].filter((name) => this.canAddDelegates(this.turmoil.getPartyByName(name), 1));
      const send = (name: PartyName) => {
        if (this.turmoil.sendDelegateToParty('NEUTRAL', name, game)) {
          game.log('A neutral delegate was added to the ${0} party', (b) => b.partyName(name));
        }
        return undefined;
      };
      if (available.length < 2) {
        return available.length === 0 ? undefined : send(available[0]);
      }
      return new SelectParty('Choose a party for the coming event’s neutral delegate', 'Send delegate', available).andThen(send);
    });
  }
}
