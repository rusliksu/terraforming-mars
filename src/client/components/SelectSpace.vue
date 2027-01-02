<template>
  <div class="select_space_cont" v-bind="$attrs">
    <div v-if="showtitle" class="wf-select-space">
      {{ $t(playerinput.title) }}
      <GoToMap :playerinput="playerinput" />
    </div>
    <div v-if="warning" class="nes-container is-rounded">
      <span class="nes-text is-warning" v-i18n>{{ warning }}</span>
      <GoToMap :playerinput="playerinput" />
    </div>
  </div>
  <ConfirmDialog
    message="Place your tile here?"
    :enableDontShowAgainCheckbox="true"
    ref="confirmation"
    @accept="confirmPlacement"
    @dismiss="cancelPlacement"
    @hide="hideDialog" />
</template>

<script lang="ts">
import type {SaveAttempt} from '@/client/components/saveAttempt';

import {defineComponent} from 'vue';
import {SelectSpaceModel} from '@/common/models/PlayerInputModel';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {getPreferences, PreferencesManager} from '@/client/utils/PreferencesManager';
import {SelectSpaceResponse} from '@/common/inputs/InputResponse';
import ConfirmDialog from '@/client/components/common/ConfirmDialog.vue';
import GoToMap from '@/client/components/waitingFor/GoToMap.vue';
import {SpaceId} from '@/common/Types';

type Refs = {
  confirmation: InstanceType<typeof ConfirmDialog>;
};

type DataModel = {
  spaces: Set<SpaceId>;
  selectedTile: HTMLElement | undefined,
  selectedSpaceId: SpaceId | undefined;
  boundTiles: Array<{tile: HTMLElement, handler: () => void}>;
  spaceId: SpaceId | undefined;
  warning: string | undefined;
};

export default defineComponent({
  name: 'SelectSpace',
  inheritAttrs: false,
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
    playerinput: {
      type: Object as () => SelectSpaceModel,
      required: true,
    },
    onsave: {
      type: Function as unknown as () => (out: SelectSpaceResponse) => void,
      required: true,
    },
    showsave: {
      type: Boolean,
      required: true,
    },
    showtitle: {
      type: Boolean,
      required: true,
    },
  },
  data(): DataModel {
    return {
      spaces: new Set(this.playerinput.spaces),
      selectedTile: undefined,
      selectedSpaceId: undefined,
      boundTiles: [],
      spaceId: undefined,
      warning: undefined,
    };
  },
  components: {
    ConfirmDialog,
    GoToMap,
  },
  computed: {
    typedRefs(): Refs {
      return this.$refs as unknown as Refs;
    },
  },
  methods: {
    clearBoardHandlers() {
      for (const {tile, handler} of this.boundTiles) {
        if (tile.onclick === handler) {
          tile.onclick = null;
        }
        tile.classList.remove('board-space--available', 'board-space--selected');
      }
      this.boundTiles = [];
    },
    bindBoard() {
      this.clearBoardHandlers();
      const tiles = this.getSelectableSpaces();
      this.disableAnimation();
      this.animateSpaces(tiles);
      for (const tile of tiles) {
        const spaceId = tile.getAttribute('data_space_id') as SpaceId | null;
        if (spaceId === null || !this.spaces.has(spaceId)) {
          continue;
        }
        const handler = () => this.onTileSelected(tile);
        tile.onclick = handler;
        this.boundTiles.push({tile, handler});
      }
    },
    animateSpace(tile: Element, activate: boolean) {
      if (activate) {
        tile.classList.add('board-space--available');
      } else {
        tile.classList.remove('board-space--available');
      }
    },
    animateSpaces(tiles: Array<Element>) {
      tiles.forEach((tile: Element) => {
        const spaceId = tile.getAttribute('data_space_id') as SpaceId;
        if (spaceId !== null && this.spaces.has(spaceId)) {
          this.animateSpace(tile, true);
        }
      });
    },
    cancelPlacement() {
      if (this.selectedTile === undefined) {
        throw new Error('unexpected, no tile selected!');
      }
      this.animateSpace(this.selectedTile, false);
      this.selectedTile = undefined;
      this.selectedSpaceId = undefined;
      this.animateSpaces(this.getSelectableSpaces());
    },
    confirmPlacement() {
      this.clearBoardHandlers();

      if (this.selectedTile === undefined) {
        throw new Error('unexpected, no tile selected!');
      }
      const spaceId = this.selectedTile.getAttribute('data_space_id') as SpaceId;
      if (spaceId === null) {
        throw new Error('unexpected, space has no id');
      }
      this.spaceId = spaceId;
      this.selectedTile.classList.add('board-space--selected');
      this.saveData();
    },
    disableAnimation() {
      const tiles = this.getSelectableSpaces();
      tiles.forEach((tile) => {
        tile.classList.remove('board-space--available', 'board-space--selected');
      });
    },
    getSelectableSpaces(): Array<HTMLElement> {
      const spaces: Array<HTMLElement> = [];

      const regions = ['main_board', 'moon_board', 'colony_spaces', 'moon_board_outer_spaces', 'venus_board', 'venus_board_outer_spaces'];
      for (const region of regions) {
        const board = document.getElementById(region);
        if (board !== null) {
          const array = board.getElementsByClassName('board-space-selectable');
          for (let i = 0, length = array.length; i < length; i++) {
            spaces.push(array[i] as HTMLElement);
          }
        }
      }

      return spaces;
    },
    hideDialog(hide: boolean) {
      PreferencesManager.INSTANCE.set('hide_tile_confirmation', hide);
    },
    onTileSelected(tile: HTMLElement) {
      this.selectedTile = tile;
      this.selectedSpaceId = tile.getAttribute('data_space_id') as SpaceId;
      this.disableAnimation();
      this.animateSpace(tile, true);
      tile.classList.remove('board-space--available');
      if (getPreferences().hide_tile_confirmation) {
        this.confirmPlacement();
      } else {
        this.typedRefs.confirmation.show();
      }
    },
    saveData(_attempt?: SaveAttempt, respond?: (response: SelectSpaceResponse) => void) {
      const reply = respond ?? this.onsave;
      if (this.spaceId === undefined) {
        this.warning = 'Must select a space';
        return;
      }
      reply({type: 'space', spaceId: this.spaceId});
    },
  },
  mounted() {
    this.bindBoard();
  },
  beforeUnmount() {
    this.clearBoardHandlers();
    this.disableAnimation();
    for (const tile of this.getSelectableSpaces()) {
      tile.onclick = null;
    }
  },
});

</script>
