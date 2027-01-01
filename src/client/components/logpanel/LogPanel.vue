<template>
  <div class="log-container">
    <LogGenerationList
      :max="generation"
      :selected="selectedGeneration"
      :lastSoloGeneration="lastSoloGeneration"
      @selected="selectGeneration">
      <template #title>
        <h2 :class="getTitleClasses()">
          <span v-i18n>Game log</span>
        </h2>
      </template>
      <template #after-generations>
        <div :class="getClassesRecentLogs()" @click.prevent="selectRecentLogs()" v-i18n>
          Last 100
        </div>
      </template>
    </LogGenerationList>
    <LogSearch v-model="searchQuery" :messages="filteredMessages"
      :players="viewModel.players" @select="selectMatch" />
    <div class="panel log-panel">
      <div id="logpanel-scrollable" class="panel-body" @scroll="handleScroll">
        <ul>
          <LogMessageComponent v-for="(message, index) in filteredMessages" :key="message.timestamp + '-' + index"
            v-memo="[message, message === activeMatch]"
            :class="{'log-match': message === activeMatch}" :aria-current="message === activeMatch || undefined"
            :data-generation="generationStarted(message)"
            :message="message" :viewModel="viewModel" @click="messageClicked(message)" @aiRate="rateAi(message, $event)" @spaceClicked="$emit('spaceClicked', $event)" />
        </ul>
      </div>
      <button
        v-show="showScrollToBottomButton"
        type="button"
        class="log-latest-button"
        aria-label="Latest logs"
        title="Latest logs"
        data-test="log-latest"
        @click="showLatestLogs"
      >
        <svg class="log-latest-button-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path d="M12 5v14M19 12l-7 7-7-7" />
        </svg>
      </button>
      <div class="debugid">(debugid {{ step }})</div>
    </div>
    <div class="log-player-filters">
      <template v-if="players.length > 1">
        <button
          type="button"
          class="log-player-filter"
          :class="getClassesPlayerFilter(undefined)"
          :aria-pressed="selectedPlayerColor === undefined"
          data-test="log-player-filter-all"
          @click="selectPlayer(undefined)"
          v-i18n
        >All</button>
        <button
          v-for="player in players"
          :key="player.color"
          type="button"
          class="log-player-filter"
          :class="getClassesPlayerFilter(player.color)"
          :aria-pressed="selectedPlayerColor === player.color"
          :data-test="'log-player-filter-' + player.color"
          @click="selectPlayer(player.color)"
        >{{ player.name }}</button>
      </template>
    </div>
    <LogMessageInspector ref="messageInspector" :viewModel="viewModel" />
    <AiDecisionDialog />
    <AiAnalysisWelcome :player-view="viewModel" />
  </div>
</template>

<script lang="ts">

import {defineComponent} from '@/client/vue3-compat';
import {ClientLog} from '@/client/utils/ClientLog';
import {fetchLogs} from '@/client/utils/fetchLogs';
import {LogMessage} from '@/common/logs/LogMessage';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {LogMessageType} from '@/common/logs/LogMessageType';
import {PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import {playerColorClass} from '@/common/utils/utils';
import {Color} from '@/common/Color';
import {ParticipantId} from '@/common/Types';
import LogMessageComponent from '@/client/components/logpanel/LogMessageComponent.vue';
import LogMessageInspector from '@/client/components/logpanel/LogMessageInspector.vue';
import LogGenerationList from '@/client/components/logpanel/LogGenerationList.vue';
import {SoundManager} from '@/client/utils/SoundManager';
import {getPreferences} from '@/client/utils/PreferencesManager';
import LogSearch from '@/client/components/logpanel/LogSearch.vue';
import AiDecisionDialog from '@/client/components/logpanel/aiAnalysis/AiDecisionDialog.vue';
import AiAnalysisWelcome from '@/client/components/logpanel/aiAnalysis/AiAnalysisWelcome.vue';
import {decisionSummaries, loadAiFeedback, openAiDecision, targetOf, AiLogTarget} from '@/client/components/logpanel/aiAnalysis/aiFeedbackState';
import {AiFeedbackRating} from '@/common/ai/AiFeedback';

type LogPanelViewState = {
  searchQuery: string,
  selectedGeneration: number,
  selectedRecentLimit: number | undefined,
  selectedPlayerColor: Color | undefined,
  scrollTop: number,
  stickToBottom: boolean,
};

const logPanelViewStates = new Map<ParticipantId, LogPanelViewState>();

type LogPanelModel = {
  activeMatch: LogMessage | undefined,
  searchQuery: string,
  log: ClientLog,
  clickedScrollTop: number | undefined,
  selectedGeneration: number,
  selectedRecentLimit: number | undefined,
  selectedPlayerColor: Color | undefined,
  stickToBottom: boolean,
  showScrollToBottomButton: boolean,
  isRestoringScrollPosition: boolean,
  resizeObserver: ResizeObserver | undefined,
};

type Refs = {
  messageInspector: InstanceType<typeof LogMessageInspector>;
};

export default defineComponent({
  name: 'LogPanel',
  props: {
    viewModel: {
      type: Object as () => ViewModel,
      required: true,
    },
    step: {
      type: Number,
      required: false,
      default: 0,
    },
  },
  data(): LogPanelModel {
    return {
      searchQuery: '',
      activeMatch: undefined,
      log: ClientLog.for(this.viewModel.id),
      clickedScrollTop: undefined,
      selectedGeneration: this.viewModel.game.generation,
      selectedRecentLimit: undefined,
      selectedPlayerColor: undefined,
      stickToBottom: true,
      showScrollToBottomButton: false,
      isRestoringScrollPosition: false,
      resizeObserver: undefined,
    };
  },
  components: {
    LogSearch,
    LogMessageComponent,
    LogMessageInspector,
    LogGenerationList,
    AiDecisionDialog,
    AiAnalysisWelcome,
  },
  emits: ['spaceClicked'],
  methods: {
    selectMatch(message: LogMessage | undefined): void {
      this.activeMatch = message;
      if (message === undefined) {
        return;
      }
      this.stickToBottom = false;
      this.$nextTick(() => {
        this.$el.querySelector('[aria-current="true"].log-match')?.scrollIntoView?.({block: 'center', inline: 'nearest'});
      });
    },
    aiTargets(): ReadonlyArray<AiLogTarget> {
      return this.log.messages.map(targetOf).filter((target): target is AiLogTarget => target !== undefined);
    },
    messageClicked(message: LogMessage) {
      if (this.viewModel.game?.gameOptions?.aiAnalysis === true) {
        const target = targetOf(message);
        if (target !== undefined) {
          this.openRating(target);
          return;
        }
      }
      this.typedRefs.messageInspector.show(message);
    },
    rateAi(message: LogMessage, rating: AiFeedbackRating) {
      if (this.viewModel.game?.gameOptions?.aiAnalysis !== true) {
        return;
      }
      const target = targetOf(message);
      if (target !== undefined) {
        this.openRating(target, rating);
      }
    },
    openRating(target: AiLogTarget, rating?: AiFeedbackRating) {
      const summaries = decisionSummaries(this.log.messages);
      const decision = target.decisionId === undefined ? undefined : summaries.get(target.decisionId);
      openAiDecision(target, decision, this.viewModel, rating, this.aiTargets(), summaries);
    },
    /* The generation `message` starts, if it starts one. */
    generationStarted(message: LogMessage): number | undefined {
      return message.type === LogMessageType.NEW_GENERATION ? Number(message.data[0]?.value) : undefined;
    },
    generationElements(): Array<HTMLElement> {
      return Array.from(this.getScrollablePanel()?.querySelectorAll<HTMLElement>('[data-generation]') ?? []);
    },
    selectGeneration(gen: number): void {
      const wasLimited = this.selectedRecentLimit !== undefined;
      this.selectedRecentLimit = undefined;
      this.selectedGeneration = gen;
      if (wasLimited) {
        this.$nextTick(() => this.selectGeneration(gen));
        return;
      }
      const panel = this.getScrollablePanel();
      if (panel === null) {
        return;
      }
      if (gen === 1) {
        panel.scrollTop = 0;
      } else {
        const element = this.generationElements().find((e) => Number(e.dataset.generation) === gen);
        if (element !== undefined) {
          panel.scrollTop += element.getBoundingClientRect().top - panel.getBoundingClientRect().top;
        }
      }
      this.clickedScrollTop = panel.scrollTop;
      this.stickToBottom = this.isNearBottom();
      this.showScrollToBottomButton = !this.stickToBottom;
    },
    /* The generation of the lowest message on the screen. */
    lowestVisibleGeneration(): number {
      const panel = this.getScrollablePanel();
      if (panel === null || this.log.messages.length === 0) {
        return this.generation;
      }
      const bottom = panel.getBoundingClientRect().bottom;
      const element = this.generationElements().findLast((e) => {
        const rect = e.getBoundingClientRect();
        // A message counts once at least half of it is showing.
        return rect.top + rect.height / 2 <= bottom;
      });
      return element === undefined ? 1 : Number(element.dataset.generation);
    },
    selectRecentLogs(): void {
      if (this.selectedRecentLimit !== 100) {
        this.selectedGeneration = -1;
        this.selectedRecentLimit = 100;
        this.stickToBottom = true;
        this.$nextTick(() => this.scrollToEnd());
      }
    },
    showLatestLogs(): void {
      this.searchQuery = '';
      this.selectedGeneration = -1;
      this.selectedRecentLimit = 100;
      this.selectedPlayerColor = undefined;
      this.stickToBottom = true;
      this.$nextTick(() => this.scrollToEnd());
    },
    selectPlayer(color: Color | undefined): void {
      this.selectedPlayerColor = color;
    },
    async updateLog(restored?: LogPanelViewState): Promise<void> {
      const log = this.log;
      const panel = this.getScrollablePanel();
      const previousTop = restored?.scrollTop ?? panel?.scrollTop ?? 0;
      const follow = !this.searchQuery.trim() && (restored?.stickToBottom ?? this.isNearBottom());
      const update = await fetchLogs(log.id, log.cursor);
      if (update === undefined || log !== this.log) {
        return;
      }
      const changed = log.apply(update);
      if (!changed && restored === undefined) {
        return;
      }
      if (changed && getPreferences().enable_sounds && window.location.search.includes('experimental=1')) {
        SoundManager.newLog();
      }
      this.clickedScrollTop = undefined;
      this.stickToBottom = follow;
      this.isRestoringScrollPosition = !follow;
      await this.$nextTick();
      if (follow) {
        this.scrollToEnd();
      } else {
        this.restoreScrollTop(previousTop);
        if (restored === undefined && this.selectedRecentLimit === undefined && log.messages.length > 0) {
          this.selectedGeneration = this.lowestVisibleGeneration();
        }
        this.showScrollToBottomButton = !this.isNearBottom();
      }
      this.isRestoringScrollPosition = false;
    },
    handleScroll() {
      if (this.isRestoringScrollPosition) {
        return;
      }
      this.stickToBottom = this.isNearBottom();
      this.showScrollToBottomButton = !this.stickToBottom;
      if (this.selectedRecentLimit !== undefined || this.clickedScrollTop === this.getScrollablePanel()?.scrollTop) {
        return;
      }
      this.clickedScrollTop = undefined;
      this.selectedGeneration = this.lowestVisibleGeneration();
    },
    getScrollablePanel(): HTMLElement | null {
      return document.getElementById('logpanel-scrollable');
    },
    isNearBottom(): boolean {
      const scrollablePanel = this.getScrollablePanel();
      if (scrollablePanel === null) {
        return true;
      }
      const remaining = scrollablePanel.scrollHeight - scrollablePanel.clientHeight - scrollablePanel.scrollTop;
      return remaining <= 24;
    },
    installAutoScrollObserver() {
      this.teardownAutoScrollObserver();
      const scrollablePanel = this.getScrollablePanel();
      const list = scrollablePanel?.querySelector('ul');
      if (!scrollablePanel || !list) {
        return;
      }
      if (typeof ResizeObserver === 'undefined') {
        return;
      }

      this.resizeObserver = new ResizeObserver(() => {
        if (this.stickToBottom) {
          this.scrollToEnd();
        }
      });
      this.resizeObserver.observe(list);
    },
    teardownAutoScrollObserver() {
      this.resizeObserver?.disconnect();
      this.resizeObserver = undefined;
    },
    scrollToEnd() {
      const scrollablePanel = this.getScrollablePanel();
      if (scrollablePanel !== null) {
        scrollablePanel.scrollTop = scrollablePanel.scrollHeight;
        this.clickedScrollTop = undefined;
        if (this.selectedRecentLimit === undefined) {
          this.selectedGeneration = this.generation;
        }
        this.showScrollToBottomButton = false;
      }
    },
    restoreScrollTop(scrollTop: number) {
      const scrollablePanel = this.getScrollablePanel();
      if (scrollablePanel !== null) {
        scrollablePanel.scrollTop = scrollTop;
      }
    },
    getClassesRecentLogs(): string {
      const classes = ['log-recent-indicator'];
      if (this.selectedRecentLimit !== undefined) {
        classes.push('log-recent-indicator--selected');
      }
      return classes.join(' ');
    },
    getClassesPlayerFilter(color: Color | undefined): string {
      const classes = [];
      if (color !== undefined) {
        classes.push('log-player-filter--player', playerColorClass(color, 'bg'));
      }
      if (color === this.selectedPlayerColor) {
        classes.push('log-player-filter--selected');
        if (color === undefined) {
          classes.push('log-player-filter--selected-all');
        }
      }
      return classes.join(' ');
    },
    getTitleClasses(): string {
      const classes = ['log-title'];
      classes.push(playerColorClass(this.viewModel.color, 'shadow'));
      return classes.join(' ');
    },
  },
  computed: {
    typedRefs(): Refs {
      return this.$refs as unknown as Refs;
    },
    generation(): number {
      return this.viewModel.game.generation;
    },
    lastSoloGeneration(): number | undefined {
      const {game} = this.viewModel;
      return game.mode === 'multiplayer' ? undefined : game.lastSoloGeneration;
    },
    players(): Array<PublicPlayerModel> {
      return this.viewModel.players;
    },
    id(): ParticipantId | undefined {
      return this.viewModel.id;
    },
    filteredMessages(): Array<LogMessage> {
      const player = this.players.find((player) => player.color === this.selectedPlayerColor);
      const messages = this.selectedRecentLimit === undefined ? this.log.messages : this.log.messages.slice(-this.selectedRecentLimit);
      return messages.filter((message) => {
        if (this.selectedPlayerColor === undefined) {
          return true;
        }
        if (message.type === LogMessageType.NEW_GENERATION) {
          return true;
        }
        if (player?.id !== undefined && message.playerId === player.id) {
          return true;
        }
        return message.data.some((datum) => datum.type === LogMessageDataType.PLAYER && datum.value === this.selectedPlayerColor);
      });
    },
  },
  watch: {
    searchQuery(query: string) {
      if (query.trim()) {
        this.selectedRecentLimit = undefined;
      }
    },
    viewModel() {
      if (this.viewModel.id !== this.log.id) {
        this.log = ClientLog.for(this.viewModel.id);
        this.selectedPlayerColor = undefined;
        this.selectedRecentLimit = undefined;
        this.searchQuery = '';
        this.scrollToEnd();
      }
      void this.updateLog();
    },
  },
  mounted() {
    if (this.viewModel.game?.gameOptions?.aiAnalysis === true && this.id !== undefined) {
      void loadAiFeedback(this.id);
    }
    const restoredState = this.id === undefined ? undefined : logPanelViewStates.get(this.id);
    if (restoredState !== undefined) {
      this.searchQuery = restoredState.searchQuery;
      this.selectedGeneration = restoredState.selectedGeneration;
      this.selectedRecentLimit = restoredState.selectedRecentLimit;
      this.selectedPlayerColor = restoredState.selectedPlayerColor;
      this.stickToBottom = restoredState.stickToBottom;
    }
    this.installAutoScrollObserver();
    if (this.stickToBottom) {
      this.scrollToEnd();
    } else if (restoredState !== undefined) {
      this.restoreScrollTop(restoredState.scrollTop);
    }
    void this.updateLog(restoredState);
  },
  beforeUnmount() {
    const scrollablePanel = this.getScrollablePanel();
    if (this.id !== undefined) {
      logPanelViewStates.set(this.id, {
        searchQuery: this.searchQuery,
        selectedGeneration: this.selectedGeneration,
        selectedRecentLimit: this.selectedRecentLimit,
        selectedPlayerColor: this.selectedPlayerColor,
        scrollTop: scrollablePanel?.scrollTop ?? 0,
        stickToBottom: this.stickToBottom,
      });
    }
    this.teardownAutoScrollObserver();
  },
});

</script>
