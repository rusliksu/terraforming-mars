<template>
  <div class="victory-point-chart-container">
    <canvas :id="id"></canvas>
  </div>
</template>
<script lang="ts">
import {defineComponent} from 'vue';
import {Chart, registerables} from 'chart.js';
import {Color} from '@/common/Color';
import {translateText} from '@/client/directives/i18n';

Chart.register(...registerables);
Chart.defaults.font.size = 20;
Chart.defaults.font.family = 'Ubuntu, Sans';
Chart.defaults.color = 'rgb(240, 240, 240)';

const COLOR_CODES: Record<Color, string> = {
  ['red']: 'rgb(153, 17, 0)',
  ['yellow']: 'rgb(170, 170, 0)',
  ['green']: 'rgb(0, 153, 0)',
  ['black']: 'rgb(170, 170, 170)',
  ['blue']: 'rgb(0, 102, 255)',
  ['purple']: 'rgb(140, 0, 255)',
  ['orange']: 'rgb(236, 113, 12)',
  ['pink']: 'rgb(245, 116, 187)',
  ['gold']: 'rgb(212, 175, 55)',
  ['emerald']: 'rgb(0, 148, 104)',
  ['ginger']: 'rgb(218, 88, 28)',
  ['hydro']: 'rgb(255, 102, 102)',
  ['pearl']: 'rgb(242, 248, 248)',
  ['antistress']: 'rgb(29, 58, 116)',
  ['gambit']: 'rgb(111, 164, 205)',
  ['turquoise']: 'rgb(224, 54, 105)',
  ['vanger']: 'rgb(0, 255, 0)',
  ['serge']: 'rgb(76, 12, 31)',
  ['credicor']: 'rgb(153, 17, 0)',
  ['saturn']: 'rgb(214, 179, 106)',
  ['saturnrings']: 'rgb(200, 181, 138)',
  ['titan']: 'rgb(185, 143, 74)',
  ['saturnstorm']: 'rgb(190, 31, 72)',
  ['catseye']: 'rgb(143, 175, 47)',
  ['rigatone']: 'rgb(255, 69, 0)',
  ['rigatone2']: 'rgb(255, 0, 60)',

  // Not actual player colors
  ['neutral']: '',
  ['bronze']: 'rgb(205, 127, 50)',
};

interface ChartDataSet {
  label: string,
  data: ReadonlyArray<number>,
  fill: boolean,
  backgroundColor: string,
  borderColor: string,
  tension: number,
  pointRadius: number,
}

export type DataSet = {
  label: string;
  data: ReadonlyArray<number>,
  color: Color,
};

export default defineComponent({
  name: 'VictoryPointChart',
  props: {
    datasets: {
      type: Array as () => ReadonlyArray<DataSet>,
      required: true,
    },
    generation: {
      type: Number,
      required: true,
    },
    animation: {
      type: Boolean,
    },
    id: {
      type: String,
      required: true,
    },
    yAxisLabel: {
      type: String,
      required: false,
      default: 'Victory Points',
    },
  },
  methods: {
    getLabels: function(): Array<number> {
      return Array.from({length: this.generation}, (_, index) => index + 1);
    },
    getAllPlayerDataSet: function(): Array<ChartDataSet> {
      return this.datasets.map((dataset) => {
        return {
          label: dataset.label,
          data: dataset.data,
          fill: false,
          backgroundColor: COLOR_CODES[dataset.color],
          borderColor: COLOR_CODES[dataset.color],
          tension: 0.1,
          pointRadius: 6,
        };
      });
    },
    renderChart: function(): void {
      const ctx = document.getElementById(this.id) as HTMLCanvasElement;
      if (ctx !== null) {
        new Chart(ctx, {
          type: 'line',
          data: {
            labels: this.getLabels(),
            datasets: this.getAllPlayerDataSet(),
          },
          options: {
            animation: {
              duration: this.animation ? 1000 : 0,
              easing: 'linear',
            },
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: {
                title: {text: translateText(this.yAxisLabel), display: true},
                grid: {
                  color: (ctx) => {
                    return ctx.tick.value % 10 === 0 ? 'lightgray' : 'rgb(90, 90, 90)';
                  },
                },
                beginAtZero: true,
                ticks: {
                  autoSkip: false,
                  stepSize: 5,
                  callback: (value: string | number) => {
                    // I don't know what to do when it's of string type yet, so this just ensures it's displayed.
                    if (typeof(value) === 'string') {
                      return value;
                    }
                    return value % 10 === 0 ? value : '';
                  },
                },
              },
              x: {
                title: {text: translateText('Generation'), display: true},
                offset: true,
              },
            },
          },
        });
      }
    },
  },
  mounted() {
    this.renderChart();
  },
});
</script>
