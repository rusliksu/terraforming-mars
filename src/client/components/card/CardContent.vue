<template>
  <div class="card-content" :class="corporationClass">
    <CardRequirementsComponent v-if="requirements !== undefined && requirements.length > 0" :requirements="requirements" />
    <CardRenderData v-if="firstRow !== undefined" :renderData="firstRow" />
    <CardDescription v-if="isCorporation && hasDescription" :item="metadata.description" />
    <CardRenderData v-if="remainingRows !== undefined" :renderData="remainingRows" />
    <CardDescription v-if="!isCorporation && hasDescription" :item="metadata.description" />
    <div :class="'bottom-padding-' + bottomPadding" v-if="bottomPadding"></div>
  </div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';
import {CardMetadata} from '@/common/cards/CardMetadata';
import CardRequirementsComponent from './CardRequirementsComponent.vue';
import CardDescription from './CardDescription.vue';
import CardRenderData from './CardRenderData.vue';
import {CardRequirementDescriptor} from '@/common/cards/CardRequirementDescriptor';
import {ICardRenderRoot, isICardRenderRoot} from '@/common/cards/render/Types';

export default defineComponent({
  name: 'CardContent',
  props: {
    metadata: {
      type: Object as () => CardMetadata,
      required: true,
    },
    requirements: {
      type: Array as () => ReadonlyArray<CardRequirementDescriptor>,
      required: false,
    },
    isCorporation: {
      type: Boolean,
      required: true,
    },
    bottomPadding: {
      type: String, // '', 'short', 'long'
    },
  },
  components: {
    CardRequirementsComponent,
    CardDescription,
    CardRenderData,
  },
  mounted() {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const root: HTMLElement = this.$el;
    this.$watch(() => this.metadata.renderData, (_, __, onCleanup) => {
      const rows = root.querySelectorAll<HTMLElement>('.card-row--multiple-items, .card-effect-box-row');
      if (rows.length === 0) {
        return;
      }
      // Measure unscaled widths so repeated resizes never compound the scale.
      const observer = new ResizeObserver(() => {
        for (const row of rows) {
          const available = row.parentElement?.clientWidth ?? 0;
          const width = row.offsetWidth;
          row.style.transform = available > 0 && width > available ? `scale(${available / width})` : '';
        }
      });
      for (const row of rows) {
        observer.observe(row);
        if (row.parentElement !== null) {
          observer.observe(row.parentElement);
        }
      }
      onCleanup(() => {
        observer.disconnect();
        for (const row of rows) {
          row.style.transform = '';
        }
      });
    }, {immediate: true, flush: 'post'});
  },
  computed: {
    corporationClass(): string {
      return this.isCorporation ? 'card-content-corporation' : '';
    },
    hasDescription(): boolean {
      const description = this.metadata.description;
      return description !== undefined && (typeof(description) !== 'string' || description.length > 0);
    },
    firstRow(): ICardRenderRoot | undefined {
      if (isICardRenderRoot(this.metadata.renderData) && this.metadata.renderData.rows.length > 0) {
        return {
          is: 'root',
          rows: [this.metadata.renderData.rows[0]],
        };
      }
      return undefined;
    },
    remainingRows(): ICardRenderRoot | undefined {
      if (isICardRenderRoot(this.metadata.renderData) && this.metadata.renderData.rows.length > 1) {
        return {
          is: 'root',
          rows: this.metadata.renderData.rows.slice(1),
        };
      }
      return undefined;
    },
  },
});

</script>

