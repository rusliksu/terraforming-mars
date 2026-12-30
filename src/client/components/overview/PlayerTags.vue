<template>
  <div class="player-tags">
    <div class="player-tags-main">
      <TagCount tag="vp" :count="hideVpCount ? '?' : player.victoryPointsBreakdown.total" :size="'big'" :type="'main'" />
      <div v-if="isEscapeVelocityOn" :class="tooltipCss" :data-tooltip="$t('Escape Velocity penalty')">
        <TagCount tag="escape" :count="escapeVelocityPenalty" :size="'big'" :type="'main'" :showWhenZero="true" />
      </div>
      <TagCount tag="tr" :count="player.terraformRating" :size="'big'" :type="'main'" />
      <TagCount v-if="player.handicap !== undefined" :tag="'handicap'" :count="player.handicap" :size="'big'" :type="'main'" :showWhenZero="true" />
      <div class="tag-and-discount">
        <HandDiscount v-if="tagDetails.discounts.length || conditionalDiscounts.length || tagDetails.rebates.length"
          :amount="all.discount" :conditional="conditionalDiscounts" :sources="tagDetails.discounts" :rebates="tagDetails.rebates" data-test="discount-all">
          <TagCount tag="cards" :count="cardsInHandCount" :size="'big'" :type="'main'" />
        </HandDiscount>
        <TagCount v-else tag="cards" :count="cardsInHandCount" :size="'big'" :type="'main'" />
      </div>
    </div>
    <div class="player-tags-secondary">
      <div class="tag-count-container" v-for="tagDetail in tags" :key="tagDetail.name">
        <template v-if="tagDetail.name === SpecialTags.UNDERGROUND_TOKEN_COUNT">
          <div class="tag-and-discount">
            <TagCount :tag="tagDetail.name" :undergroundToken="player.underworldData.activeBonus" :count="tagDetail.count" :size="'big'" :type="'secondary'" />
          </div>
        </template>
        <div v-else-if="tagDetail.name === 'separator'" class="tag-separator"></div>
        <template v-else-if="tagDetail.name === 'all'"></template>
        <TagBuffs v-else class="tag-and-discount" :buffs="buffsFor(tagDetail.name)" :label="buffsLabel(tagDetail.name)"
          :score="tagDetail.score" :fleet="tagDetail.fleet" :hasBadge="tagDetail.discount > 0 || !!tagDetail.rebate">
          <span v-if="tagDetail.rebate" class="tag-rebate" :data-test="'rebate-' + tagDetail.name"
            :title="$t('Rebates after play')">+{{ tagDetail.rebate }}</span>
          <div v-if="tagDetail.discount > 0" class="player-tag-discount">
            <PlayerTagDiscount :amount="tagDetail.discount" :hasHint="buffsFor(tagDetail.name).some(needsTagHint)" :data-test="'discount-' + tagDetail.name" />
          </div>
          <PlayerTagSubstitution v-if="tagDetail.substitution !== undefined" :tag="tagDetail.substitution" :data-test="'substitution-' + tagDetail.name" />
          <TagCount :tag="tagDetail.name" :count="tagDetail.count" :size="'big'" :type="'secondary'"
            :showWhenZero="!!tagDetail.score || !!tagDetail.fleet || buffsFor(tagDetail.name).length > 0" />
        </TagBuffs>
      </div>
    </div>
  </div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import TagCount from '@/client/components/TagCount.vue';
import {ViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {SpecialTags} from '@/client/cards/SpecialTags';
import HandDiscount from '@/client/components/overview/HandDiscount.vue';
import {getConditionalDiscounts} from '@/client/components/overview/discounts';
import PlayerTagDiscount from '@/client/components/overview/PlayerTagDiscount.vue';
import PlayerTagSubstitution from '@/client/components/overview/PlayerTagSubstitution.vue';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {buildTagBuffs, needsTagHint, TagBuffMap} from '@/client/components/overview/tagBuffs';
import {vueRoot} from '@/client/components/vueRoot';
import {buildTagDetails, TagDetails, TagDetail, InterfaceTagsType, isTagInGame, isVictoryPointCountHidden} from './playerTagDetails';

export default defineComponent({
  name: 'PlayerTags',
  props: {
    playerView: {
      type: Object as () => ViewModel,
      required: true,
    },
    player: {
      type: Object as () => PublicPlayerModel,
      required: true,
    },
    hideZeroTags: {
      type: Boolean,
    },
    isTopBar: {
      type: Boolean,
      default: false,
    },
    conciseTagsViewDefaultValue: {
      type: Boolean,
      required: false,
      default: true,
    },
  },

  components: {
    TagCount,
    HandDiscount,
    PlayerTagDiscount,
    PlayerTagSubstitution,
    TagBuffs,
  },
  computed: {
    tagDetails(): TagDetails {
      return buildTagDetails(this.player, this.playerView);
    },
    tagBuffs(): TagBuffMap {
      return buildTagBuffs(this.player, this.playerView);
    },
    all(): TagDetail {
      return this.tagDetails.all;
    },
    tagsInOrder(): Array<TagDetail> {
      return this.tagDetails.tagsInOrder;
    },
    isThisPlayer(): boolean {
      return this.player.color === this.playerView.thisPlayer?.color;
    },
    conditionalDiscounts() {
      return getConditionalDiscounts(this.player);
    },
    cardsInHandCount(): number {
      return this.player.cardsInHandNbr ?? 0;
    },
    hideVpCount(): boolean {
      return isVictoryPointCountHidden(this.player, this.playerView);
    },
    isEscapeVelocityOn(): boolean {
      return this.playerView.game.gameOptions.escapeVelocity !== undefined;
    },
    escapeVelocityPenalty(): number {
      return this.player.victoryPointsBreakdown.escapeVelocity;
    },
    tooltipCss(): string {
      return 'tooltip tooltip-' + (this.isTopBar ? 'bottom' : 'top');
    },
    tags(): Array<TagDetail> {
      // In tests this one call to vueRoot uses `?.` because for some reason it this doesn't pass tests.
      const concise = vueRoot(this).componentsVisibility?.['tags_concise'] ?? this.conciseTagsViewDefaultValue;
      return this.tagsInOrder.filter((entry) => {
        if (!isTagInGame(entry.name, this.playerView.game)) {
          return false;
        }

        return !(this.hideZeroTags || concise) || entry.count !== 0 || entry.discount > 0 || !!entry.rebate ||
          entry.substitution !== undefined || !!entry.score || !!entry.fleet || this.buffsFor(entry.name).length > 0;
      });
    },
    SpecialTags() {
      return SpecialTags;
    },
  },
  methods: {
    needsTagHint,
    buffsFor(tag: InterfaceTagsType) {
      return this.tagBuffs[tag] ?? [];
    },
    buffsLabel(tag: InterfaceTagsType): string {
      return tag === SpecialTags.FLEET_COUNT ? 'Trade Fleets' : tag;
    },
  },
});

</script>

<style scoped lang="less">
.tag-rebate {
  position: absolute;
  top: 22px;
  right: 6px;
  z-index: 11;
  pointer-events: none;
  padding: 1px 2px;
  border-radius: 5px;
  background: #a7efba;
  box-shadow: 0 1px 3px #000;
  color: #09351f;
  font: bold 13px / 15px Prototype, sans-serif;

  .tag-and-discount:has(.points-per-tag) & {
    top: -10px;
    &:has(+ .player-tag-discount) {right: 26px;}
  }
}
</style>
