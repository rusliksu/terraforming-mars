<template>
  <span
    v-if="eloText"
    class="player-elo-badge"
    :class="[tooltipCss, personaClass, {'player-elo-badge--compact': compact, 'player-elo-badge--with-delta': eloDeltaText}]"
    :data-tooltip="eloTooltip"
    :style="badgeStyle"
  >
    <span>{{ eloText }}</span>
    <span v-if="eloDeltaText" :class="eloDeltaClass">{{ eloDeltaText }}</span>
    <span v-if="reliabilityText" class="player-reliability-badge" :title="reliabilityTooltip">{{ reliabilityText }}</span>
  </span>
</template>

<script lang="ts">
import {defineComponent} from '@/client/vue3-compat';
import {EloEntry, ensureEloLoaded, fallbackEloEntry, lookupEloEntry, sharedEloState} from '@/client/utils/elo';
import {getPlayerIdentityByName} from '@/common/Color';

export default defineComponent({
  name: 'PlayerEloBadge',
  props: {
    playerName: {
      type: String,
      required: false,
      default: '',
    },
    playerUser: {
      type: String,
      required: false,
      default: '',
    },
    tooltipCss: {
      type: String,
      required: true,
    },
    compact: {
      type: Boolean,
      default: false,
    },
    eloDelta: {
      type: Number,
      required: false,
      default: undefined,
    },
  },
  mounted() {
    void ensureEloLoaded();
  },
  computed: {
    eloEntry(): EloEntry | null {
      return lookupEloEntry(sharedEloState.players, this.playerName, this.playerUser);
    },
    effectiveEloEntry(): EloEntry | null {
      if (this.eloEntry) {
        return this.eloEntry;
      }
      if (!sharedEloState.loaded && !sharedEloState.failed) {
        return null;
      }
      return fallbackEloEntry(this.playerName);
    },
    eloText(): string {
      const elo = this.effectiveEloEntry?.elo;
      return typeof elo === 'number' ? String(elo) : '';
    },
    eloTooltip(): string {
      const entry = this.effectiveEloEntry;
      if (!entry || typeof entry.elo !== 'number') {
        return '';
      }

      let text = 'Elo: ' + entry.elo;
      if (this.eloDeltaText) {
        text += ' | Change: ' + this.eloDeltaText;
      }
      if (typeof entry.games === 'number') {
        text += ' | Games: ' + entry.games;
      }
      if (typeof entry.games === 'number' && entry.games > 0 && typeof entry.avgPlaceScore === 'number') {
        text += ' | Avg place: ' + entry.avgPlaceScore.toFixed(2);
      }
      if (typeof entry.games === 'number' && entry.games > 0 && typeof entry.totalVP === 'number') {
        text += ' | Avg VP: ' + Math.round(entry.totalVP / entry.games);
      }
      if (this.reliabilityText) {
        text += ' | ' + this.reliabilityTooltip;
      }
      return text;
    },
    reliabilityText(): string {
      const reliability = this.effectiveEloEntry?.completionReliability;
      const games = Number(reliability?.games);
      const leaves = Number(reliability?.leaves);
      const rate = typeof reliability?.rate === 'number' ? reliability.rate : (games > 0 ? leaves / games : 0);
      if (!Number.isFinite(games) || !Number.isFinite(leaves) || !Number.isFinite(rate) ||
        reliability?.eligible === false || games < 10 || leaves < 3 || rate < 0.2) {
        return '';
      }
      return `Ливы ${Math.floor(leaves)}/${Math.floor(games)}`;
    },
    reliabilityTooltip(): string {
      const reliability = this.effectiveEloEntry?.completionReliability;
      const games = Number(reliability?.games);
      const leaves = Number(reliability?.leaves);
      const rate = typeof reliability?.rate === 'number' ? reliability.rate : (games > 0 ? leaves / games : 0);
      return `${this.reliabilityText} (${Math.round(rate * 100)}% за последние ${Math.floor(games)} рейтинговых партий)`;
    },
    eloDeltaText(): string {
      if (typeof this.eloDelta !== 'number') {
        return '';
      }
      if (this.eloDelta > 0) {
        return `+${this.eloDelta}`;
      }
      return String(this.eloDelta);
    },
    eloDeltaClass(): string {
      const classes = ['player-elo-badge-delta'];
      if (typeof this.eloDelta === 'number' && this.eloDelta > 0) {
        classes.push('player-elo-badge-delta--up');
      } else if (typeof this.eloDelta === 'number' && this.eloDelta < 0) {
        classes.push('player-elo-badge-delta--down');
      }
      return classes.join(' ');
    },
    badgeStyle(): Record<string, string> {
      if (this.personaClass !== '') {
        return {};
      }
      const elo = this.effectiveEloEntry?.elo ?? 0;
      let color = '#f44336';
      if (elo >= 1550) {
        color = '#4caf50';
      } else if (elo >= 1450) {
        color = '#ffc107';
      }

      return {
        color,
        borderColor: color,
      };
    },
    personaClass(): string {
      const identity = getPlayerIdentityByName(this.playerName);
      return identity ? 'player-elo-badge--' + identity.color : '';
    },
  },
});
</script>

<style scoped>
.player-elo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 38px;
  min-height: 18px;
  padding: 1px 6px;
  border-radius: 3px;
  border: 1px solid currentColor;
  background: rgba(26, 26, 46, 0.78);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 16px;
  opacity: 0.95;
  cursor: help;
}

.player-elo-badge--with-delta {
  gap: 3px;
  min-width: 0;
}

.player-elo-badge--compact {
  min-width: 34px;
  min-height: 16px;
  padding: 0 4px;
  font-size: 11px;
  line-height: 14px;
  border-radius: 3px;
}

.player-elo-badge-delta {
  font-size: 10px;
  line-height: 12px;
}

.player-elo-badge-delta--up {
  color: #7dff9a;
}

.player-elo-badge-delta--down {
  color: #ff9a9a;
}

.player-reliability-badge {
  color: #c8c8c8;
  border: 1px solid rgba(200, 200, 200, 0.55);
  border-radius: 3px;
  padding: 0 3px;
  font-size: 10px;
  font-weight: 600;
  line-height: 13px;
  white-space: nowrap;
}

.player-elo-badge--gold {
  color: #ffe47a;
  border-color: #ffe47a;
  background: rgba(26, 26, 46, 0.78);
  box-shadow: 0 0 7px rgba(255, 215, 0, 0.42);
}

.player-elo-badge--emerald {
  color: #d7fff0;
  border-color: #61ffc8;
  background: rgba(26, 26, 46, 0.78);
  box-shadow: 0 0 7px rgba(0, 255, 170, 0.32);
}

.player-elo-badge--ginger {
  color: #ffe1c8;
  border-color: #ff9a54;
  background: rgba(26, 26, 46, 0.78);
  box-shadow: 0 0 7px rgba(255, 103, 26, 0.35);
}

.player-elo-badge--hydro {
  color: #fff5f5;
  border-color: #ff9b9b;
  background: rgba(46, 18, 28, 0.78);
  box-shadow: 0 0 7px rgba(255, 102, 102, 0.42);
}

.player-elo-badge--pearl {
  color: #f2f8f8;
  border-color: #ffffff;
  background: rgba(28, 34, 42, 0.78);
  box-shadow: 0 0 7px rgba(242, 248, 248, 0.34);
}

.player-elo-badge--turquoise {
  color: #fff2f5;
  border-color: #ff9aae;
  background: rgba(46, 18, 28, 0.78);
  box-shadow: 0 0 7px rgba(224, 54, 105, 0.42);
}

.player-elo-badge--vanger {
  color: #b8ffb8;
  border-color: #00ff00;
  background: rgba(0, 32, 0, 0.78);
  box-shadow: 0 0 7px rgba(0, 255, 0, 0.42);
}

.player-elo-badge--saturnstorm {
  color: #ffe5e8;
  border-color: #ff8fa8;
  background: rgba(46, 18, 28, 0.78);
  box-shadow: 0 0 7px rgba(190, 31, 72, 0.42);
}
</style>
