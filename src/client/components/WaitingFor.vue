<template>
  <div>
    <component v-if="waitingPresentation !== undefined && presentationBinding !== undefined" :is="waitingPresentation" :binding="presentationBinding" />
    <PresentationHost v-else :hosts="bodyHost" />
    <InputPortal :target="bodyHost.target.value">
      <div v-if="waitingfor === undefined || waitingfor.optional" class="wf-waiting-status">
        <template v-if="waitingfor === undefined">
          {{ $t('Not your turn to take any actions') }}
        </template>
        <template v-else>
          {{ $t('Waiting for other players') }}
        </template>
        <template v-if="playersWaitingFor.length > 0">
          (⌛ <span v-for="color in playersWaitingFor" class="log-player" :class="playerColorClass(color, 'bg')" :key="color">{{ getPlayerName(color) }}</span>)
        </template>
      </div>
      <div v-if="showTurnUndo()" class="wf-options wf-undo-controls">
        <AppButton title="Take back last action" type="submit" size="normal" @click="undoHandoff" />
      </div>
      <div v-if="showResearchPurchaseUndo()" v-show="waitingPresentation === undefined || presentationBinding === undefined" class="wf-options wf-undo-controls">
        <AppButton title="Undo card purchase (experimental)" type="submit" size="normal" @click="undoResearchPurchase" />
      </div>
      <div v-if="waitingfor !== undefined" class="wf-root">
        <template v-if="preferences().experimental_ui && playerView.game.phase === Phase.ACTION">
          <input type="checkbox" name="suspend" id="suspend-checkbox" v-model="suspend" @change="updateSuspend">
          <label for="suspend-checkbox">
            <span v-i18n>Pause updates</span>
          </label>
          <div v-if="showRefresh()">Refresh<span class="reset"></span></div>
        </template>
        <PlayerInputFactory :players="playerView.players"
          :playerView="playerView"
          :playerinput="playerinputWithStepBack()"
          :onsave="onsavePlayerInput"
          :showsave="true"
          :showtitle="true" />
      </div>
      <div v-if="showUndoFooter()" v-show="waitingPresentation === undefined || presentationBinding === undefined" class="wf-options wf-undo-controls">
        <label v-if="showUndoAction()" class="form-radio">
          <input v-model="undoChoice" type="radio" :name="undoRadioElementName" value="action">
          <i class="form-icon"></i>
          <span v-i18n>Undo action</span>
        </label>
        <label v-if="showStepBack()" class="form-radio">
          <input v-model="undoChoice" type="radio" :name="undoRadioElementName" value="step">
          <i class="form-icon"></i>
          <span v-i18n>Undo one step (experimental)</span>
        </label>
        <div v-if="undoChoice" style="margin: 5px 30px 10px" class="wf-action">
          <AppButton title="Undo" type="submit" size="normal" @click="undoSelected" />
        </div>
      </div>
    </InputPortal>
  </div>
</template>

<script lang="ts">
/* global RequestInit */

import {computed, defineComponent, markRaw, provide} from 'vue';
import {WAITING_UNDO, UndoMode, UndoPresentation} from '@/client/wrybit/inputs/undoPresentation';
import {createInputHosts} from '@/client/wrybit/shell/inputHosts';
import InputPortal from '@/client/wrybit/shell/InputPortal.vue';
import PresentationHost from '@/client/wrybit/inputs/PresentationHost.vue';
import {INPUT_FOOTER, ROOT_INPUT_FOOTER, InputPresentationBindings, useInputPresentation} from '@/client/wrybit/inputs/presentation';
import * as constants from '@/common/constants';
import raw_settings from '@/genfiles/settings.json';
import {vueRoot} from '@/client/components/vueRoot';
import {PlayerInputModel} from '@/common/models/PlayerInputModel';
import {playerColorClass} from '@/common/utils/utils';
import {PlayerViewModel, ViewModel} from '@/common/models/PlayerModel';
import {getPreferences} from '@/client/utils/PreferencesManager';
import {SoundManager} from '@/client/utils/SoundManager';
import {WaitingForModel} from '@/common/models/WaitingForModel';
import {Phase} from '@/common/Phase';
import {paths} from '@/common/app/paths';
import {GameRequest} from '@/client/utils/GameRequest';
import {statusCode} from '@/common/http/statusCode';
import {isPlayerId} from '@/common/Types';
import {InputResponse} from '@/common/inputs/InputResponse';
import {INVALID_REQUEST_ID, INVALID_RUN_ID, UNDO_REVEALED_HIDDEN_INFORMATION, AppErrorResponse} from '@/common/app/AppErrorId';
import {Color} from '@/common/Color';
import {gameDocumentTitle} from '../utils/documentTitle';
import {setFaviconStatus, setFaviconTurnFrame} from '@/client/utils/favicon';
import {getPlayerName} from '@/client/utils/modelUtils';
import {trySubmitGameShellInput} from '@/client/shell';
import {redirectToLogin} from '@/client/utils/loginRedirect';
import AppButton from '@/client/components/common/AppButton.vue';

let undoChoiceSequence = 0;
let failedPolls = 0;

// Failed polls in a row before the player is told. Enough to ride out a server restart.
const ALERT_AFTER_FAILED_POLLS = 30;
const POLL_TIMEOUT_MS = 5000;

// How often to refresh other players' status during simultaneous phases.
const OTHER_PLAYERS_INTERVAL = 3000;
// Phases where every player makes a choice at the same time.
const SIMULTANEOUS_PHASES: ReadonlyArray<Phase> = [Phase.INITIALDRAFTING, Phase.DRAFTING, Phase.RESEARCH];

// The spinning ◑◒◐◓ symbol used to indicate it's your turn.
const TURN_SEQUENCE = '◑◒◐◓';

// On a desktop browser the favicon is visible in the tab, so we spin it there
// rather than cluttering the document title. Mobile browsers don't show tab
// favicons, so they keep animating the title instead.
function isDesktopBrowser(): boolean {
  return !/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

type DataModel = {
  playersWaitingFor: Array<Color>
  suspend: boolean,
  savedPlayerView: PlayerViewModel | undefined;
  undoChoice: '' | 'action' | 'step';
  undoRadioElementName: string;
  timers: {
    update: number | undefined;
    otherPlayers: number | undefined;
    title: number | undefined;
  };
  animationFrame: number;
  pollingRevision: number;
  active: boolean;
}

const CANNOT_CONTACT_SERVER = 'Unable to reach the server. It may be restarting or down for maintenance.';
const WAITING_FOR_POLL_RETRY_MESSAGE = 'Waiting-for poll failed; retrying.';

export default defineComponent({
  name: 'WaitingFor',
  setup() {
    const footerHost = createInputHosts();
    provide(INPUT_FOOTER, footerHost.target);
    provide(ROOT_INPUT_FOOTER, footerHost.target);
    return {bodyHost: createInputHosts(), footerHost, waitingPresentation: useInputPresentation('waitingFor')};
  },
  provide() {
    return {[WAITING_UNDO as symbol]: computed(() => this.undoPresentation)};
  },
  props: {
    playerView: {
      type: Object as () => ViewModel,
      required: true,
    },
    waitingfor: {
      type: Object as () => PlayerInputModel | undefined,
      default: undefined,
    },
    requestId: {
      type: String as () => string | undefined,
      default: undefined,
    },
  },
  data(): DataModel {
    return {
      playersWaitingFor: [],
      suspend: false,
      savedPlayerView: undefined,
      undoChoice: '',
      undoRadioElementName: 'undo-choice-' + undoChoiceSequence++,
      timers: markRaw({update: undefined, otherPlayers: undefined, title: undefined}),
      animationFrame: 0,
      pollingRevision: 0,
      active: true,
    };
  },
  components: {
    AppButton,
    InputPortal,
    PresentationHost,
  },
  watch: {
    waitingfor() {
      if (!getPreferences().experimental_layout) {
        this.undoChoice = '';
      }
    },
    playerView() {
      this.startWaiting();
    },
  },
  methods: {
    startWaiting() {
      this.pollingRevision++;
      window.clearTimeout(this.timers.update);
      window.clearTimeout(this.timers.otherPlayers);
      window.clearInterval(this.timers.title);
      if (this.waitingfor === undefined || this.waitingfor.optional || this.playerView.turnMayBeTakenBack) {
        this.waitForUpdate();
      } else if (this.playerView.game.mode === 'multiplayer' && SIMULTANEOUS_PHASES.includes(this.playerView.game.phase)) {
        this.watchOtherPlayers();
      }
      if (this.playerView.game.mode === 'multiplayer' && this.waitingfor !== undefined && !this.waitingfor.optional) {
        this.timers.title = window.setInterval(() => this.animateTitle(), 1000);
      }
    },
    getPlayerName(color: Color): string {
      return getPlayerName(this.playerView, color) ?? color;
    },
    animateTitle() {
      if (!getPreferences().animated_title) {
        return;
      }

      this.animationFrame = (this.animationFrame + 1) % TURN_SEQUENCE.length;
      const experimental = getPreferences().experimental_ui;
      // The favicon annotation is an experimental feature.
      if (experimental) {
        setFaviconTurnFrame(this.animationFrame);
      }
      // Existing behavior spins the symbol in the document title. With
      // experimental UI on a desktop browser we show it only in the tab favicon
      // instead; otherwise keep animating the title.
      if (!(experimental && isDesktopBrowser())) {
        document.title = TURN_SEQUENCE[this.animationFrame] + ' ' + gameDocumentTitle(this.playerView.game);
      }
    },
    onsave(out: InputResponse) {
      // Default-off bridge: without a server-issued v2 bootstrap this returns
      // false and the legacy POST below stays byte-for-byte unchanged.
      if (trySubmitGameShellInput(this.playerView as PlayerViewModel, out)) {
        return;
      }
      const requestId = 'requestId' in this.playerView ? this.playerView.requestId : this.requestId;
      this.fetchPlayerInput(
        paths.PLAYER_INPUT + '?id=' + this.playerView.id,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({runId: this.playerView.runId, promptId: this.waitingfor?.promptId, requestId, ...out}),
        });
    },
    stepBack() {
      this.fetchPlayerInput(
        paths.RESET + '?id=' + this.playerView.id + '&mode=step',
        {method: 'GET'});
    },
    showTurnUndo(): boolean {
      return this.playerView.turnUndoId !== undefined && this.playerView.game.gameOptions?.turnBasedGame === true &&
        this.playerView.game.phase === Phase.ACTION && this.waitingfor === undefined;
    },
    undoHandoff() {
      if (!this.showTurnUndo() || !window.confirm(this.$t('Take back your last action? The next player will be notified via Telegram.'))) {
        return;
      }
      this.fetchPlayerInput(
        paths.RESET + '?id=' + this.playerView.id + '&mode=handoff&turnUndoId=' + this.playerView.turnUndoId,
        {method: 'POST'});
    },
    undoResearchPurchase() {
      this.fetchPlayerInput(
        paths.RESET + '?id=' + this.playerView.id + '&mode=research',
        {method: 'GET'});
    },
    reset() {
      this.fetchPlayerInput(
        paths.RESET + '?id=' + this.playerView.id,
        {method: 'GET'});
    },
    undoSelected() {
      if (this.undoChoice === 'step') {
        this.stepBack();
      } else if (this.undoChoice === 'action') {
        this.reset();
      }
    },
    runPresentationUndo(mode: UndoMode) {
      if (!this.active || this.waitingPresentation === undefined || this.presentationBinding === undefined ||
          !this.undoPresentation.actions.some((action) => action.mode === mode)) {
        return;
      }
      if (mode === 'research') {
        this.undoResearchPurchase();
      } else if (mode === 'step') {
        this.stepBack();
      } else {
        this.reset();
      }
    },
    onsavePlayerInput(out: InputResponse) {
      if (this.isStepBackResponse(out)) {
        this.stepBack();
        return;
      }
      this.onsave(out);
    },
    fetchPlayerInput(url: string, options: RequestInit) {
      if (!this.active) {
        return;
      }
      const root = vueRoot(this);
      if (root.isServerSideRequestInProgress) {
        console.warn('Server request in progress');
        return;
      }

      root.isServerSideRequestInProgress = true;
      root.refreshRevision++;
      const request = new GameRequest(options.method === 'POST' ? 'input' : 'reset');
      request.send(url, options)
        .then(async (response) => {
          if (!this.active) {
            return;
          }
          if (response.ok) {
            const model = await request.json(response);
            if (this.active) {
              this.updatePlayerView(model);
            }
            return;
          }

          if (response.status === statusCode.forbidden) {
            // The login expired. Fetching the player sends the browser to the login page.
            root.updatePlayer();
            return;
          }

          const showAlert = vueRoot(this).showAlert;
          if (response.status === statusCode.unauthorized || response.status === statusCode.forbidden) {
            const message = response.status === statusCode.unauthorized ?
              'Sign in with Discord to play this game.' :
              'This seat belongs to another Discord account. Sign in with the right account.';
            showAlert('Sign in required', message, () => redirectToLogin());
            return;
          }
          if (response.status === statusCode.badRequest) {
            const resp = await this.readAppError(response);
            if (resp.id === UNDO_REVEALED_HIDDEN_INFORMATION &&
                !url.includes('confirmHiddenInformation=true')) {
              if (window.confirm(resp.message)) {
                const separator = url.includes('?') ? '&' : '?';
                window.setTimeout(() => {
                  this.fetchPlayerInput(url + separator + 'confirmHiddenInformation=true', options);
                }, 0);
              }
              return;
            }
            const cb: () => void = () => {
              void root.updatePlayer();
            };
            if (resp.id === INVALID_RUN_ID || resp.id === INVALID_REQUEST_ID) {
              // The server has the authoritative state after a restart. Refresh it
              // immediately instead of waiting for an alert confirmation or replaying
              // the stale input from this page.
              void root.updatePlayer();
              return;
            }
            showAlert('Error with input', resp.message, cb);
          } else {
            showAlert('Error processing response', 'Unexpected response from server. Please try again.');
            console.error(response.statusText);
          }
        })
        .catch((e) => {
          if (!this.active) {
            return;
          }
          root.showAlert('Error sending input,', CANNOT_CONTACT_SERVER);
          console.error(e);
        })
        .finally(() => {
          root.isServerSideRequestInProgress = false;
          if (this.active) {
            this.startWaiting();
          }
        });
    },
    async readAppError(response: Response): Promise<AppErrorResponse> {
      try {
        return await response.clone().json() as AppErrorResponse;
      } catch (_err) {
        return {
          id: undefined,
          message: await response.text(),
        };
      }
    },
    updatePlayerView(playerView: PlayerViewModel | undefined) {
      if (!this.active) {
        return;
      }
      if (this.suspend === false) {
        const root = vueRoot(this);
        if (typeof root.applyPlayerView === 'function') {
          root.applyPlayerView(playerView, true);
        } else {
          root.playerView = playerView;
          root.playerkey++;
        }
        root.screen = 'player-home';
        if (playerView?.game.phase === 'end' && window.location.pathname !== '/' + paths.THE_END) {
          window.location = window.location as unknown as (string & Location);
        }
        this.savedPlayerView = undefined;
      } else {
        this.savedPlayerView = playerView;
      }
    },
    waitForUpdate() {
      const vueApp = this;
      const root = vueRoot(this);
      const revision = this.pollingRevision;
      const current = () => this.active && revision === this.pollingRevision;
      clearTimeout(this.timers.update);
      const pollFailed = (title: string, message: string) => {
        if (!current()) {
          return;
        }
        failedPolls++;
        if (failedPolls < ALERT_AFTER_FAILED_POLLS) {
          console.warn(`${WAITING_FOR_POLL_RETRY_MESSAGE} ${message}`);
          vueApp.waitForUpdate();
          return;
        }
        failedPolls = 0;
        root.showAlert(title, message, () => vueApp.waitForUpdate());
      };
      const askForUpdate = () => {
        if (!current()) {
          return;
        }
        const xhr = new XMLHttpRequest();
        xhr.open('GET', paths.API_WAITING_FOR + window.location.search + '&gameAge=' + this.playerView.game.gameAge + '&undoCount=' + this.playerView.game.undoCount);
        xhr.timeout = POLL_TIMEOUT_MS;
        new GameRequest('poll').observePoll(xhr);
        xhr.onerror = function() {
          pollFailed('Error fetching state', CANNOT_CONTACT_SERVER);
        };
        xhr.ontimeout = xhr.onerror;
        xhr.onload = async () => {
          if (!current()) {
            return;
          }
          if (xhr.status === statusCode.ok && xhr.response === null) {
            pollFailed('Error fetching state', CANNOT_CONTACT_SERVER);
            return;
          }
          if (xhr.status === statusCode.ok) {
            failedPolls = 0;
            const result = xhr.response as WaitingForModel;
            this.playersWaitingFor = result.waitingFor;
            if (result.result === 'GO' && this.playerView.turnMayBeTakenBack) {
              // The initial prompt is already open. Only a recall should replace it.
              vueApp.waitForUpdate();
              return;
            }
            if (result.result === 'GO') {
              // Will only apply to player, not spectator.
              const updated = root.updatePlayer();
              this.notify();
              // When the fetch works, root.playerView changes and the playerView watcher
              // calls startWaiting(), which decides whether to keep polling. When it fails
              // nothing changes, so poll again here.
              if (!await updated) {
                vueApp.waitForUpdate();
              }
              // We don't need to wait anymore - it's our turn
              return;
            } else if (result.result === 'REFRESH') {
              // Something changed, let's refresh UI
              if (isPlayerId(this.playerView.id)) {
                if (!await root.updatePlayer()) {
                  vueApp.waitForUpdate();
                }
              } else if (!await root.updateSpectator()) {
                vueApp.waitForUpdate();
              }

              return;
            }
            vueApp.waitForUpdate();
          } else if (xhr.status === statusCode.forbidden) {
            // As in `fetchPlayerInput`. Polling again could interrupt the trip to the login page.
            root.updatePlayer();
          } else {
            pollFailed('Error with input', `Received unexpected response from server (${xhr.status}). This is often due to the server restarting.`);
          }
        };
        xhr.responseType = 'json';
        xhr.send();
      };
      this.timers.update = window.setTimeout(askForUpdate, raw_settings.waitingForTimeout);
    },
    /**
     * While this player makes a simultaneous choice (e.g. drafting), keep the other
     * players' status current without redrawing the choice in progress.
     */
    watchOtherPlayers() {
      const playerView = this.playerView;
      window.clearTimeout(this.timers.otherPlayers);
      // Schedule the next poll only after this one finishes, so responses can't arrive out of order.
      const timer = window.setTimeout(async () => {
        try {
          const request = new GameRequest('player');
          const response = await request.send(paths.API_PLAYER + window.location.search);
          if (response.ok) {
            const latest: PlayerViewModel = await request.json(response);
            if (!this.active || this.timers.otherPlayers !== timer) {
              return;
            }
            playerView.players = latest.players;
          } else {
            console.warn('Unable to update other players', response.status, response.statusText);
            // Client errors (e.g. the game no longer exists) won't recover, so stop polling.
            if (response.status < 500) {
              return;
            }
          }
        } catch (e) {
          console.warn('Unable to update other players', e);
        }
        // Stop if the component unmounted or another poll started while this one was in flight.
        if (this.active && this.timers.otherPlayers === timer) {
          this.watchOtherPlayers();
        }
      }, OTHER_PLAYERS_INTERVAL);
      this.timers.otherPlayers = timer;
    },
    async notify() {
      if (getPreferences().enable_sounds) {
        SoundManager.playActivePlayerSound();
      }

      const notificationOptions = {
        icon: 'favicon.ico',
        body: 'It\'s your turn!',
      };
      const notificationTitle = constants.APP_NAME;

      if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        try {
          const permission = await Notification.requestPermission();
          if (permission !== 'granted') {
            return;
          }
        } catch (err) {
          console.warn('Failed to request notification permission', err);
          return;
        }
      }

      try {
        if (typeof Notification === 'undefined') {
          throw new Error('Notification API unavailable');
        }
        new Notification(notificationTitle, notificationOptions);
      } catch (e) {
        // ok so the native Notification doesn't work which will happen
        // try to use the service worker
        if (!window.isSecureContext || !navigator.serviceWorker) {
          return;
        }
        navigator.serviceWorker.ready.then((registration) => {
          return registration.showNotification(notificationTitle, notificationOptions);
        }).catch((err) => {
          // avoid promise going uncaught
          console.warn('Failed to display notification with serviceWorker', err);
        });
      }
    },
    updateSuspend() {
      if (this.suspend === false && this.savedPlayerView !== undefined) {
        this.updatePlayerView(this.savedPlayerView);
      }
    },
    showRefresh(): boolean {
      return this.suspend === true && this.savedPlayerView !== undefined;
    },
    showResearchPurchaseUndo(): boolean {
      return this.playerView.canUndoResearchPurchase === true && this.playerView.game.phase === Phase.RESEARCH;
    },
    showStepBack(): boolean {
      return this.playerView.game.gameOptions?.undoStepOption === true &&
        this.playerView.canStepBack === true &&
        this.waitingfor !== undefined &&
        this.playerView.thisPlayer?.isActive === true;
    },
    showStepBackOption(): boolean {
      return this.isMainActionPrompt() && this.showStepBack();
    },
    showUndoAction(): boolean {
      const phase = this.playerView.game.phase;
      const supportedPhase = phase === Phase.ACTION || phase === Phase.PRELUDES || phase === Phase.CEOS;
      const enabled = this.playerView.players.length === 1 ||
        this.playerView.game.gameOptions?.undoOption === true ||
        this.playerView.game.gameOptions?.undoStepOption === true;
      return supportedPhase && enabled && this.playerView.thisPlayer?.isActive === true;
    },
    showUndoFooter(): boolean {
      return !this.isMainActionPrompt() && (this.showUndoAction() || this.showStepBack());
    },
    playerinputWithStepBack(): PlayerInputModel {
      const playerinput = this.waitingfor;
      if (playerinput === undefined) {
        throw new Error('Missing player input');
      }
      if (!this.showStepBackOption() || playerinput.type !== 'or') {
        return playerinput;
      }
      return {
        ...playerinput,
        options: [...playerinput.options, {type: 'option', title: 'Undo one step (experimental)', buttonLabel: 'Undo'}],
      };
    },
    isStepBackResponse(out: InputResponse): boolean {
      const playerinput = this.waitingfor;
      return this.showStepBackOption() &&
        playerinput?.type === 'or' &&
        out.type === 'or' &&
        out.index === playerinput.options.length &&
        out.response.type === 'option';
    },
    isMainActionPrompt(): boolean {
      return this.waitingfor?.type === 'or' && this.waitingfor.buttonLabel === 'Take action';
    },
  },
  mounted() {
    document.title = gameDocumentTitle(this.playerView.game);
    if (getPreferences().experimental_ui) {
      setFaviconStatus(this.waitingfor !== undefined ? 'turn' : 'idle');
    }
    this.startWaiting();
  },
  beforeUnmount() {
    this.active = false;
    window.clearTimeout(this.timers.update);
    window.clearTimeout(this.timers.otherPlayers);
    window.clearInterval(this.timers.title);
  },
  computed: {
    undoPresentation(): UndoPresentation {
      const actions: Array<{mode: UndoMode, title: string}> = [];
      if (this.showResearchPurchaseUndo()) {
        actions.push({mode: 'research', title: 'Undo card purchase (experimental)'});
      }
      if (this.showUndoFooter()) {
        if (this.showUndoAction()) {
          actions.push({mode: 'action', title: 'Undo action'});
        }
        if (this.showStepBack()) {
          actions.push({mode: 'step', title: 'Undo one step (experimental)'});
        }
      }
      return {actions, run: this.runPresentationUndo};
    },
    presentationBinding(): InputPresentationBindings['waitingFor'] | undefined {
      if (this.waitingfor === undefined || this.playerView.thisPlayer === undefined) {
        return undefined;
      }
      // Pending inputs belong to our actor view; spectator views have no input.
      return {playerView: this.playerView as PlayerViewModel, playerinput: this.waitingfor,
        bodyHost: this.bodyHost, footerHost: this.footerHost};
    },
    Phase(): typeof Phase {
      return Phase;
    },
    preferences(): typeof getPreferences {
      return getPreferences;
    },
    playerColorClass(): typeof playerColorClass {
      return playerColorClass;
    },
  },
});

</script>
