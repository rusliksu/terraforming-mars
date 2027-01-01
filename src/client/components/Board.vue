<template>
  <div :class="gameBoardClassName">
    <EpicTracks v-if="epicOval" :temperature="getValuesForParameter('temperature')" :oxygen="getValuesForParameter('oxygen')"
      :venus="expansions.venus && !expansions.venusPhase2 ? getValuesForParameter('venus') : undefined"
      :parameters="globalParameters" :oceans="oceans_count" :oceanMax="oceanMax">
      <div class="epic-board-tools">
        <slot></slot>
        <button type="button" class="epic-board-toggle" @click="$emit('toggleTileView')" data-test="hide-tiles-button" v-i18n>{{ tileView }} tiles</button>
      </div>
    </EpicTracks>
    <div v-else class="hide-tile-button-container">
      <div class="hide-tile-button" @click="$emit('toggleTileView')" data-test="hide-tiles-button" v-i18n>
        {{ tileView }} tiles
      </div>
    </div>
    <div class="board-outer-spaces" id="colony_spaces">
      <BoardSpace v-if="hasSpace(SpaceName.GANYMEDE_COLONY)" :space="getSpace(SpaceName.GANYMEDE_COLONY)" text="Ganymede Colony" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.PHOBOS_SPACE_HAVEN)" :space="getSpace(SpaceName.PHOBOS_SPACE_HAVEN)" text="Phobos Space Haven" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.STANFORD_TORUS)" :space="getSpace(SpaceName.STANFORD_TORUS)" text="Stanford Torus" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.LUNA_METROPOLIS)" :space="getSpace(SpaceName.LUNA_METROPOLIS)" text="Luna Metropolis" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.DAWN_CITY)" :space="getSpace(SpaceName.DAWN_CITY)" text="Dawn City" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.STRATOPOLIS)" :space="getSpace(SpaceName.STRATOPOLIS)" text="Stratopolis" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.MAXWELL_BASE)" :space="getSpace(SpaceName.MAXWELL_BASE)" text="Maxwell Base" :tileView="tileView" />
      <!-- <board-space :space="getSpace('c74')" text="Martian Transhipment Station" :tileView="tileView"></board-space> -->
      <BoardSpace v-if="hasSpace(SpaceName.CERES_SPACEPORT)" :space="getSpace(SpaceName.CERES_SPACEPORT)" text="Ceres Spaceport" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.DYSON_SCREENS)" :space="getSpace(SpaceName.DYSON_SCREENS)" text="Dyson Screens" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.LUNAR_EMBASSY)" :space="getSpace(SpaceName.LUNAR_EMBASSY)" text="Lunar Embassy" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.VENERA_BASE)" :space="getSpace(SpaceName.VENERA_BASE)" text="Venera Base" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.CLOUD_CITY_RA)" :space="getSpace(SpaceName.CLOUD_CITY_RA)" text="Cloud City" :tileView="tileView" />
      <BoardSpace v-if="hasSpace(SpaceName.TROPOSPHERIC_CITY)" :space="getSpace(SpaceName.TROPOSPHERIC_CITY)" text="Tropospheric City" :tileView="tileView" />
    </div>

    <div class="global-numbers" :class="{'global-numbers--custom': useFlowTracks, 'global-numbers--large': isLargeBoard}">
      <div v-if="!epicOval" class="global-numbers-temperature">
        <div :class="getScaleCSS(lvl)" v-for="(lvl, idx) in getValuesForParameter('temperature')" :key="idx" :title="trackBonusTitle('temperature', lvl.value)">{{ lvl.strValue }}</div>
        <div class="global-numbers-temperature-extra" v-if="extraStepsBeyondOfficial('temperature') > 0">+{{ extraStepsBeyondOfficial('temperature') }}</div>
      </div>

      <div v-if="!epicOval" class="global-numbers-oxygen">
        <div :class="getScaleCSS(lvl)" v-for="(lvl, idx) in getValuesForParameter('oxygen')" :key="idx" :title="trackBonusTitle('oxygen', lvl.value)">{{ lvl.strValue }}</div>
        <div class="global-numbers-oxygen-extra" v-if="extraStepsBeyondOfficial('oxygen') > 0">+{{ extraStepsBeyondOfficial('oxygen') }}</div>
      </div>

      <div v-if="!epicOval && expansions.venus && !expansions.venusPhase2" class="global-numbers-venus">
        <div :class="getScaleCSS(lvl)" v-for="(lvl, idx) in getValuesForParameter('venus')" :key="idx">{{ lvl.strValue }}</div>
      </div>

      <div v-if="!epicOval" class="global-numbers-oceans">
        <span v-if="oceans_count === oceanMax">
          <img width="26" src="assets/misc/circle-checkmark.png" class="board-ocean-checkmark" :alt="$t('Completed!')">
        </span>
        <span v-else>
          {{ oceans_count }}/{{ oceanMax }}
        </span>
      </div>

      <div v-if="expansions.ares && aresData !== undefined">
        <div v-if="aresData.hazardData.erosionOceanCount.available">
          <div class="global-ares-erosions-icon"></div>
          <div class="global-ares-erosions-val">{{ aresData.hazardData.erosionOceanCount.threshold }}</div>
        </div>
        <div v-if="aresData.hazardData.removeDustStormsOceanCount.available">
          <div class="global-ares-remove-dust-storms-icon"></div>
          <div class="global-ares-remove-dust-storms-val">{{ aresData.hazardData.removeDustStormsOceanCount.threshold }}</div>
        </div>
        <div v-if="aresData.hazardData.severeErosionTemperature.available">
          <div class="global-ares-severe-erosions"
            :class="'global-ares-severe-erosions-'+aresData.hazardData.severeErosionTemperature.threshold"></div>
        </div>
        <div v-if="aresData.hazardData.severeDustStormOxygen.available">
          <div class="global-ares-severe-dust-storms"
            :class="'global-ares-severe-dust-storms-'+aresData.hazardData.severeDustStormOxygen.threshold"></div>
        </div>
      </div>

      <div v-if="altVenusBoard && !expansions.venusPhase2" class="global-alt-venus">
        <div class="std-wild-resource p18"></div>
        <div class="std-wild-resource p20"></div>
        <div class="std-wild-resource p22"></div>
        <div class="std-wild-resource p24"></div>
        <div class="std-wild-resource p26"></div>
        <div class="std-wild-resource p28"></div>
        <div class="std-wild-resource p30"></div>
        <div class="wild-resource p30b"></div>
      </div>
    </div>

    <div :class="['board', {'board--custom': useFlowTracks, 'board--custom-fit': useStandardTrackLayout,
                            'board--large': isLargeBoard, 'board--epic-mars': epicMars, 'board--epic-print': showEpicArt}]" :style="boardStyle" id="main_board">
      <img v-if="epicArtUrl" class="epic-mars-print" :src="epicArtUrl" alt="" draggable="false"
        @load="epicArtReady = true" @error="epicArtReady = false">
      <BoardSpace
        v-for="curSpace in allSpacesOnMars"
        :key="curSpace.id"
        :space="curSpace"
        :aresExtension="expansions.ares"
        :tileView="tileView"
        :pixel="isCustomBoard ? pixelFor(curSpace) : undefined"
        data-test="board-space"
      />

      <svg v-if="!isCustomBoard" id="board_legend" height="550" width="630" class="board-legend">
        <g v-for="(key, idx) in LEGENDS[boardName]" :key="idx" :transform="`translate(${key.position[0]}, ${key.position[1]})`">
          <text class="board-caption">
            <tspan y="0">{{ key.text[0] }}</tspan>
            <tspan :x="key.secondRowX || 0" y="1.1em">{{ key.text[1] }}</tspan>
          </text>
          <template v-if="key.line !== undefined">
            <line :x1="key.line.from[0]" :y1="key.line.from[1]" :x2="key.line.to[0]" :y2="key.line.to[1]" class="board-line" />
            <circle :cx="key.line.to[0]" :cy="key.line.to[1]" r="2" class="board-caption board_caption--black" />
          </template>
        </g>

        <template v-if="boardName === BoardName.THARSIS">
          <g id="ascraeus_mons" transform="translate(95, 192)">
            <text class="board-caption">
              <tspan dy="15">Ascraeus</tspan>
              <tspan x="12" dy="12">Mons</tspan>
            </text>
            <line x1="38" y1="20" x2="88" y2="26" class="board-line" />
            <text x="86" y="29" class="board-caption board_caption--black">●</text>
          </g>

          <g id="pavonis_mons" transform="translate(90, 230)">
            <text class="board-caption">
              <tspan dy="15">Pavonis</tspan>
              <tspan x="4" dy="12">Mons</tspan>
            </text>
            <line x1="35" y1="25" x2="72" y2="30" class="board-line" />
            <text x="66" y="33" class="board-caption board_caption--black">●</text>
          </g>

          <g id="arsia_mons" transform="translate(77, 275)">
            <text class="board-caption">
              <tspan dy="15">Arsia</tspan>
              <tspan x="-2" dy="12">Mons</tspan>
            </text>
            <line x1="25" y1="20" x2="49" y2="26" class="board-line" />
            <text x="47" y="29" class="board-caption board_caption--black">●</text>
          </g>

          <g id="tharsis_tholus" transform="translate(85, 175)">
            <text class="board-caption" dx="47">
              <tspan dy="-7">Tharsis</tspan>
              <tspan dy="12" x="48">Tholus</tspan>
            </text>
            <line y1="-3" x2="160" y2="2" class="board-line" x1="90" />
            <text x="158" y="5" class="board-caption board_caption--black">&#x25cf;</text>
          </g>

          <g id="noctis_city" transform="translate(85, 320)">
            <text class="board-caption">
              <tspan dy="15">Noctis</tspan>
              <tspan x="7" dy="12">City</tspan>
            </text>
            <line x1="30" y1="20" x2="140" y2="-20" class="board-line" />
            <text x="136" y="-18" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
        </template>

        <template v-if="boardName === BoardName.ELYSIUM">
          <g id="elysium_mons" transform="translate(110, 190)">
            <text class="board-caption">
              <tspan dy="15">Elysium</tspan>
              <tspan x="8" dy="12">Mons</tspan>
            </text>
          </g>

          <g id="hecates_tholus" transform="translate(130, 150)">
            <text class="board-caption">
              <tspan dy="15">Hecates</tspan>
              <tspan x="3" dy="12">Tholus</tspan>
            </text>
          </g>

          <g id="arsia_mons" transform="translate(545, 272)">
            <text class="board-caption">
              <tspan dy="15">Arsia</tspan>
              <tspan x="0" dy="12">Mons</tspan>
            </text>
          </g>

          <g id="olympus_mons" transform="translate(505, 190)">
            <text class="board-caption">
              <tspan x="-5" dy="15">Olympus</tspan>
              <tspan x="4" dy="12">Mons</tspan>
            </text>
          </g>
        </template>

        <template v-if="boardName === BoardName.VASTITAS_BOREALIS">
          <g id="hecates_tholus_vastitas_borealis" transform="translate(270, 70)">
            <text class="board-caption">
              <tspan dy="15">Hecates</tspan>
              <tspan x="5" dy="12">Tholus</tspan>
            </text>
          </g>

          <g id="elysium_mons_vastitas_borealis" transform="translate(480, 145)">
            <text class="board-caption">
              <tspan x="-5" dy="15">Elysium</tspan>
              <tspan x="4" dy="12">Mons</tspan>
            </text>
          </g>

          <g id="alba_mons_vastitas_borealis" transform="translate(105, 230)">
            <text class="board-caption">
              <tspan x="0" dy="15">Alba</tspan>
              <tspan x="-1" dy="12">Mons</tspan>
            </text>
          </g>

          <g id="viking_2_vastitas_borealis" transform="translate(530, 235)">
            <text class="board-caption">
              <tspan x="-5" dy="15">Viking 2</tspan>
            </text>
          </g>

          <g id="uranius_tholus_vastitas_borealis" transform="translate(115, 370)">
            <text class="board-caption">
              <tspan x="0" dy="0">Uranius</tspan>
              <tspan x="2" dy="12">Tholus</tspan>
            </text>
          </g>

          <g id="viking_1_vastitas_borealis" transform="translate(164, 445)">
            <text class="board-caption">
              <tspan x="-5" dy="15">Viking 1</tspan>
            </text>
          </g>
        </template>

        <template v-if="boardName === BoardName.ARABIA_TERRA">
          <g id="tikhonarov" transform="translate(487, 185)">
            <text class="board-caption">
              <tspan>Tikhonarov</tspan>
            </text>
            <line x1="15" y1="5" x2="3" y2="20" class="board-line" />
            <text x="1" y="22" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
          <g id="ladon" transform="translate(286, 496)">
            <text class="board-caption">
              <tspan>Ladon</tspan>
            </text>
            <line x1="20" y1="-12" x2="17" y2="-70" class="board-line" />
            <text x="14" y="-68" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
          <g id="flaugergues" transform="translate(480, 405)">
            <text class="board-caption">
              <tspan>Flaugergues</tspan>
            </text>
            <line x1="0" y1="2" x2="-15" y2="10" class="board-line" />
            <text x="-17" y="12" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
          <g id="charybdis" transform="translate(455, 450)">
            <text class="board-caption">
              <tspan>Charybdis</tspan>
            </text>
            <line x1="0" y1="2" x2="-15" y2="10" class="board-line" />
            <text x="-17" y="12" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
        </template>

        <template v-if="boardName === BoardName.AMAZONIS_PLANITIA_FAN">
          <g id="albor_tholus" transform="translate(85, 175)">
            <text class="board-caption" dx="47">
              <tspan dy="-7">Albor</tspan>
              <tspan dy="12" x="48">Tholus</tspan>
            </text>
            <line y1="-3" x2="160" y2="2" class="board-line" x1="90" />
            <text x="158" y="5" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
          <g id="anseris_mons" transform="translate(525, 330)">
            <text class="board-caption">
              <tspan>Anseris</tspan>
              <tspan x="5" dy="12">Mons</tspan>
            </text>
            <line x1="6" y1="-4" x2="-90" y2="-27" class="board-line" />
            <text x="-95" y="-25" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
          <g id="pindus_mons" transform="translate(500, 370)">
            <text class="board-caption">
              <tspan>Pindus</tspan>
              <tspan x="5" dy="12">Mons</tspan>
            </text>
            <line x1="6" y1="-4" x2="-90" y2="-27" class="board-line" />
            <text x="-95" y="-25" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
          <g id="ulysses_tholus" transform="translate(325, 496)">
            <text class="board-caption">
              <tspan>Ulysses</tspan>
              <tspan x="10" dy="12">Tholus</tspan>
            </text>
            <line x1="20" y1="-1" x2="4" y2="-109" class="board-line" />
            <text x="1" y="-107" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
        </template>

        <template v-if="boardName === BoardName.VASTITAS_BOREALIS_FAN">
          <g id="elysium_mons_vastitas_borealis_fan" transform="translate(410, 70)">
            <text class="board-caption">
              <tspan dy="15">Elysium</tspan>
              <tspan x="5" dy="12">Mons</tspan>
            </text>
          </g>
          <g id="alba_fossae" transform="translate(350, 70)">
            <line x1="20" y1="30" x2="41" y2="82" class="board-line" />
            <text x="39" y="85" class="board-caption board_caption--black">&#x25cf;</text>
            <text class="board-caption">
              <tspan dy="15">Alba</tspan>
              <tspan x="5" dy="12">Fossae</tspan>
            </text>
          </g>
          <g id="ceranius_fossae" transform="translate(80, 230)">
            <text class="board-caption">
              <tspan dy="15">Ceranius</tspan>
              <tspan x="9" dy="12">Fossae</tspan>
            </text>
            <line x1="35" y1="25" x2="72" y2="30" class="board-line" />
            <text x="66" y="33" class="board-caption board_caption--black">●</text>
          </g>
          <g id="alba_mons" transform="translate(105, 200)">
            <text class="board-caption">
              <tspan dy="15">Alba</tspan>
              <tspan x="9" dy="12">Mons</tspan>
            </text>
            <line x1="35" y1="25" x2="94" y2="31" class="board-line" />
            <text x="92" y="34" class="board-caption board_caption--black">●</text>
          </g>
        </template>

        <template v-if="boardName === BoardName.TERRA_CIMMERIA_FAN">
          <g id="albor_tholus" transform="translate(260, 70)">
            <text class="board-caption">
              <tspan dy="15">Albor</tspan>
              <tspan x="5" dy="12">Tholus</tspan>
            </text>
            <line x1="38" y1="26" x2="63" y2="38" class="board-line" />
            <text x="61" y="41" class="board-caption board_caption--black">●</text>
          </g>
          <g id="apollinaris_mons" transform="translate(500, 210)">
            <text class="board-caption">
              <tspan>Apollinaris</tspan>
              <tspan x="10" dy="12">Mons</tspan>
            </text>
            <line x1="15" y1="5" x2="-35" y2="30" class="board-line" />
            <text x="-40" y="33" class="board-caption board_caption--black">&#x25cf;</text>
          </g>
          <g id="hadriacus_mons" transform="translate(78, 320)">
            <text class="board-caption">
              <tspan dy="15">Hadriacus</tspan>
              <tspan x="24" dy="12">Mons</tspan>
            </text>
          </g>
          <g id="tyrrhenus_mons" transform="translate(80, 230)">
            <text class="board-caption">
              <tspan dy="15">Tyrrhenus</tspan>
              <tspan x="9" dy="12">Mons</tspan>
            </text>
            <line x1="35" y1="25" x2="72" y2="30" class="board-line" />
            <text x="66" y="33" class="board-caption board_caption--black">●</text>
          </g>
        </template>
      </svg>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import * as constants from '@/common/constants';
import {getGlobalParameterMaximums} from '@/common/boards/GlobalParameterMaximums';
import BoardSpace from '@/client/components/BoardSpace.vue';
import EpicTracks from '@/client/components/epic/EpicTracks.vue';
import {AresData} from '@/common/ares/AresData';
import {SpaceModel} from '@/common/models/SpaceModel';
import {SpaceType} from '@/common/boards/SpaceType';
import {SpaceId} from '@/common/Types';
import {spacesById} from '@/client/utils/spacesById';
import {TileView} from '@/client/components/board/TileView';
import {BoardName} from '@/common/boards/BoardName';
import {customBoardPixelSize, customSpacePixel, HEX_WIDTH} from '@/common/boards/CustomBoardDefinition';
import {DEFAULT_GLOBAL_PARAMETERS, GlobalParametersConfig, ParameterTrack} from '@/common/GlobalParameterConfig';
import {LEGENDS} from '@/client/components/Legends';
import {SpaceName} from '@/common/boards/SpaceName';
import {Expansions} from '@/common/cards/GameModule';
import {parameterBonusDescription} from '@/client/utils/parameterBonusDescription';

// The optional local PNG uses the original 206px hex pitch. Keep one uniform scale
// for the print, tile centres and pointer targets, including the half-shifted rows.
declare const __EPIC_MARS_ART__: string;
const printScale = HEX_WIDTH / 206;
const printWidth = 4020 * printScale;
const printHeight = 2100 * printScale;

class GlobalParamLevel {
  constructor(public value: number, public isActive: boolean, public strValue: string) {
  }
}

export default defineComponent({
  name: 'Board',
  emits: ['toggleTileView'],
  props: {
    spaces: {
      type: Array as () => ReadonlyArray<SpaceModel>,
      required: true,
    },
    venusScaleLevel: {
      type: Number,
      required: true,
    },
    altVenusBoard: {
      type: Boolean,
    },
    boardName: {
      type: String as () => BoardName,
      required: true,
    },
    globalParameters: {
      type: Object as () => GlobalParametersConfig | undefined,
      default: undefined,
    },
    epicOval: Boolean,
    customBoardRows: {
      type: Number,
      default: undefined,
    },
    oceans_count: {
      type: Number,
      default: 0,
    },
    oxygen_level: {
      type: Number,
      default: 0,
    },
    temperature: {
      type: Number,
      default: constants.MIN_TEMPERATURE,
    },
    expansions: {
      type: Object as () => Expansions,
      required: true,
    },
    aresData: {
      type: Object as () => AresData | undefined,
      default: undefined,
    },
    tileView: {
      type: String as () => TileView,
      default: 'show',
    },
  },
  components: {
    BoardSpace,
    EpicTracks,
  },
  data() {
    return {epicArtReady: false};
  },
  methods: {
    pixelFor(space: SpaceModel): {left: number, top: number} {
      if (this.showEpicArt) {
        const row = space.y - 9;
        return {
          left: printWidth / 2 + (space.x - 9 - Math.abs(row) / 2) * HEX_WIDTH - 23,
          top: printHeight / 2 + row * HEX_WIDTH * Math.sqrt(3) / 2 - 25.5,
        };
      }
      const pixel = customSpacePixel(space.x, space.y, this.customExtent.maxY);
      if (this.epicOval) {
        pixel.left -= this.customBounds.left;
        pixel.top -= this.customBounds.top;
      }
      return pixel;
    },
    hasSpace(spaceId: SpaceId): boolean {
      return spacesById(this.spaces).has(spaceId);
    },
    getSpace(spaceId: SpaceId): SpaceModel {
      const space = spacesById(this.spaces).get(spaceId);
      if (space === undefined) {
        // For some reason Vue still calls getSpace when hasSpace is false. I thought it didn't.
        // Returning undefined as SpaceModel satisfies the type checker, but the value isn't
        // used.
        return undefined as unknown as SpaceModel;
      }
      return space;
    },
    getValuesForParameter(targetParameter: string): Array<GlobalParamLevel> {
      const values = [];
      let startValue: number;
      let endValue: number;
      let step: number;
      let curValue: number;
      let strValue: string;

      const parameters = this.globalParameters ?? DEFAULT_GLOBAL_PARAMETERS;
      switch (targetParameter) {
      case 'oxygen':
        startValue = parameters.oxygen.min;
        endValue = this.globalParameters?.oxygen.max ?? this.globalParameterMaximums.oxygen;
        step = parameters.oxygen.step;
        curValue = this.oxygen_level;
        // A custom board may stretch the max past the official 14% -- the painted curve has no
        // position for anything beyond that, so cap what gets rendered here (see
        // extraStepsBeyondOfficial() for the "+N" counter that represents the rest).
        if (this.useStandardTrackLayout) {
          endValue = Math.min(endValue, DEFAULT_GLOBAL_PARAMETERS.oxygen.max);
        }
        break;
      case 'temperature':
        startValue = parameters.temperature.min;
        endValue = this.globalParameters?.temperature.max ?? this.globalParameterMaximums.temperature;
        step = parameters.temperature.step;
        curValue = this.temperature;
        if (this.useStandardTrackLayout) {
          endValue = Math.min(endValue, DEFAULT_GLOBAL_PARAMETERS.temperature.max);
        }
        break;
      case 'venus':
        startValue = parameters.venus.min;
        // The printed Mars track ends at 30. Legacy Venus games use the full surface-board
        // track for values beyond it; this marker stays at the printed maximum.
        endValue = Math.min(parameters.venus.max, DEFAULT_GLOBAL_PARAMETERS.venus.max);
        step = parameters.venus.step;
        curValue = this.venusScaleLevel;
        break;
      default:
        throw new Error('Wrong parameter to get values from: ' + targetParameter);
      }

      // Above 30%, the Venus scale moves 1% per step (Amazonis Planitia goes to 33%).
      if (targetParameter === 'venus') {
        for (let value = this.globalParameterMaximums.venus; value > endValue; value--) {
          values.push(new GlobalParamLevel(value, value === curValue, value.toString()));
        }
      }
      // Once the real value has pushed past the (possibly capped) top of the curve, no rendered
      // mark can equal it exactly -- peg the topmost mark active instead of leaving nothing lit.
      const isPegged = curValue > endValue;
      for (let value = endValue; value >= startValue; value -= step) {
        strValue = (targetParameter === 'temperature' && value > 0) ? '+'+value : value.toString();
        values.push(
          new GlobalParamLevel(value, value === curValue || (isPegged && value === endValue), strValue),
        );
      }
      return values;
    },
    // How many steps beyond the official max (8 for temperature, 14 for oxygen) the live value
    // represents, for the "+N" counter next to a capped, pegged curve. 0 (nothing rendered, see
    // template) unless the curve is actually in capped/pegged mode and the value has crossed it.
    extraStepsBeyondOfficial(targetParameter: 'temperature' | 'oxygen'): number {
      if (!this.useStandardTrackLayout) {
        return 0;
      }
      const parameters = this.globalParameters ?? DEFAULT_GLOBAL_PARAMETERS;
      const track = parameters[targetParameter];
      const official = DEFAULT_GLOBAL_PARAMETERS[targetParameter];
      const curValue = targetParameter === 'temperature' ? this.temperature : this.oxygen_level;
      if (track.max <= official.max || curValue <= official.max) {
        return 0;
      }
      return Math.round((curValue - official.max) / track.step);
    },
    trackBonusTitle(target: 'temperature' | 'oxygen', value: number): string | undefined {
      if (this.globalParameters === undefined || !this.useFlowTracks ||
          (!this.isCustomBoard && this.globalParameters[target].step === DEFAULT_GLOBAL_PARAMETERS[target].step)) {
        return undefined;
      }
      return this.globalParameters[target].bonuses.filter((bonus) => bonus.value === value)
        .map(parameterBonusDescription).filter((description) => description !== undefined).join(' · ') || undefined;
    },
    getScaleCSS(paramLevel: GlobalParamLevel): string {
      let css = 'global-numbers-value val-' + paramLevel.value + ' ';
      if (paramLevel.isActive) {
        css += 'val-is-active';
      }
      return css;
    },
    oceansValue() {
      const oceans_count = this.oceans_count || 0;
      const leftover = this.globalParameterMaximums.oceans - oceans_count;
      if (leftover === 0) {
        return '<img width="26" src="assets/misc/circle-checkmark.png" class="board-ocean-checkmark" :alt="$t(\'Completed!\')">';
      } else {
        return `${oceans_count}/${this.globalParameterMaximums.oceans}`;
      }
    },
  },
  computed: {
    epicMars(): boolean {
      // Only the exact TTS layout gets printed numbers from CustomBoard.
      return this.epicOval && this.allSpacesOnMars.length === 167 && this.allSpacesOnMars.every((s, i) => s.a9 === String(i + 1));
    },
    epicArtUrl(): string {
      return this.epicMars && typeof __EPIC_MARS_ART__ !== 'undefined' ? __EPIC_MARS_ART__ : '';
    },
    showEpicArt(): boolean {
      return Boolean(this.epicArtUrl) && this.epicArtReady;
    },
    // The per-map maximum values of the global parameters (the larger maps raise them).
    globalParameterMaximums() {
      return getGlobalParameterMaximums(this.boardName);
    },
    // The larger map needs a bigger board container.
    isLargeBoard(): boolean {
      return this.boardName === BoardName.AMAZONIS_PLANITIA;
    },
    BoardName(): typeof BoardName {
      return BoardName;
    },
    useFlowTracks(): boolean {
      if (this.isCustomBoard) {
        return !this.useStandardTrackLayout;
      }
      const parameters = this.globalParameters ?? DEFAULT_GLOBAL_PARAMETERS;
      return parameters.temperature.step !== DEFAULT_GLOBAL_PARAMETERS.temperature.step || parameters.oxygen.step !== DEFAULT_GLOBAL_PARAMETERS.oxygen.step;
    },
    isCustomBoard(): boolean {
      return this.boardName === BoardName.CUSTOM;
    },
    // A custom board that uses the official parameter tracks keeps the painted Mars image and
    // its curved temperature/oxygen/Venus scales, and the hex grid is scaled to fit inside
    // that curve. Only a board that actually stretches temperature/oxygen/Venus falls back to
    // the plain flow-layout readout -- those are the only tracks with a painted curve at all, so
    // a board that only customizes oceans.max or heatForTemperature (neither of which has any
    // on-board art) has no reason to lose the curve for tracks it never touched.
    //
    // Temperature and oxygen get one further exception: a HIGHER max than official still keeps
    // the curve (capped at the official mark, plus a "+N" counter -- see getValuesForParameter()/
    // extraStepsBeyondOfficial()), since the painted diamond and hex-fit have nothing to do with
    // parameter ranges. Venus, and any min/step deviation, still require an exact match.
    useStandardTrackLayout(): boolean {
      if (!this.isCustomBoard || this.epicOval) {
        return false;
      }
      if (this.globalParameters === undefined) {
        return true;
      }
      const matchesDefault = (track: ParameterTrack, defaultTrack: ParameterTrack): boolean =>
        track.min === defaultTrack.min && track.max === defaultTrack.max && track.step === defaultTrack.step;
      const matchesOrExtendedMax = (track: ParameterTrack, defaultTrack: ParameterTrack): boolean =>
        track.min === defaultTrack.min && track.step === defaultTrack.step && track.max >= defaultTrack.max;
      return matchesOrExtendedMax(this.globalParameters.temperature, DEFAULT_GLOBAL_PARAMETERS.temperature) &&
        matchesOrExtendedMax(this.globalParameters.oxygen, DEFAULT_GLOBAL_PARAMETERS.oxygen) &&
        (this.expansions.venusPhase2 || matchesDefault(this.globalParameters.venus, DEFAULT_GLOBAL_PARAMETERS.venus));
    },
    oceanMax(): number {
      return this.globalParameters?.oceans.max ?? this.globalParameterMaximums.oceans;
    },
    customExtent(): {maxX: number, maxY: number} {
      // The definition's row count is authoritative. Deriving the pivot from the spaces that
      // are left after carving the top/bottom row would shift customSpacePixel's per-row
      // offset and shear the whole grid into an arrow.
      if (this.customBoardRows !== undefined) {
        return {maxX: this.customBoardRows - 1, maxY: this.customBoardRows - 1};
      }
      let maxX = 0;
      let maxY = 0;
      for (const space of this.spaces) {
        if (space.spaceType === SpaceType.COLONY) {
          continue;
        }
        maxX = Math.max(maxX, space.x);
        maxY = Math.max(maxY, space.y);
      }
      return {maxX, maxY};
    },
    boardStyle(): Record<string, string> | undefined {
      if (!this.isCustomBoard) {
        return undefined;
      }
      if (this.epicOval) {
        const {width, height} = this.showEpicArt ? {width: printWidth, height: printHeight} : this.customBounds;
        return {'width': `${width}px`, 'height': `${height}px`, '--oval-width': `${width}px`};
      }
      if (this.useStandardTrackLayout) {
        // Scale + shift the hex cloud so it fills the standard painted diamond, leaving the
        // curved parameter scales (siblings, not children) exactly where the artwork puts them.
        return {transform: this.fitTransform, transformOrigin: '0 0'};
      }
      const {width, height} = customBoardPixelSize(this.customExtent.maxX, this.customExtent.maxY);
      return {width: `${width}px`, height: `${height}px`};
    },
    customBounds() {
      const maxY = this.customExtent.maxY;
      let minL = Infinity;
      let minT = Infinity;
      let maxL = -Infinity;
      let maxT = -Infinity;
      for (const space of this.spaces) {
        if (space.spaceType === SpaceType.COLONY) {
          continue;
        }
        const p = customSpacePixel(space.x, space.y, maxY);
        minL = Math.min(minL, p.left);
        minT = Math.min(minT, p.top);
        maxL = Math.max(maxL, p.left);
        maxT = Math.max(maxT, p.top);
      }
      return {left: minL, top: minT, width: maxL - minL + 46, height: maxT - minT + 51};
    },
    fitTransform(): string {
      const {left: minL, top: minT, width: custW, height: custH} = this.customBounds;
      // The standard 9-row diamond, in #main_board local pixels (from customSpacePixel).
      const std = {left: 6, top: 34, width: 438, height: 379};
      const scale = Math.min(std.width / custW, std.height / custH);
      const tx = (std.left - minL * scale) + (std.width - custW * scale) / 2;
      const ty = (std.top - minT * scale) + (std.height - custH * scale) / 2;
      return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale.toFixed(4)})`;
    },
    LEGENDS(): typeof LEGENDS {
      return LEGENDS;
    },
    SpaceName(): typeof SpaceName {
      return SpaceName;
    },
    constants(): typeof constants {
      return constants;
    },
    allSpacesOnMars(): Array<SpaceModel> {
      return this.spaces
        .filter((s) => s.spaceType !== SpaceType.COLONY)
        .toSorted((space1, space2) => parseInt(space1.id) - parseInt(space2.id));
    },
    gameBoardClassName(): string {
      if (this.epicOval) {
        return 'board-cont board-cont--epic';
      }
      const large = this.isLargeBoard ? ' board-cont--large' : '';
      const relocated = this.expansions.venusPhase2 ? ' board-cont--venus-relocated' : '';
      if (this.useFlowTracks) {
        return 'board-cont board-cont--custom' + large + relocated;
      }
      return (this.expansions.venus ? 'board-cont board-with-venus' : 'board-cont board-without-venus') + large + relocated;
    },
  },
});
</script>

<style>
.global-numbers--custom .global-numbers-value[title] {
  text-decoration: underline dotted;
}
</style>
