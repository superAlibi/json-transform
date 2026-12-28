<script setup lang="ts">
import {
  type AtomicValue,
  allowedEffectNames,
  atomicFieldOptions,
  type EffectItem,
  type EffectName,
  type EffectParam,
  groupKeyChoices,
  isComparison,
  isFilterEffect,
  type KeyPath,
  legacyFilterToBody,
  relativeFrom,
  sourcePointerOf,
  sourceSchemaAt,
  type TargetKind,
} from "@jse-transform/core";
import { useTransformEditor, useTransformI18n } from "@jse-transform/vue";
import { computed, ref } from "vue";
import EffectParamEditor from "./EffectParamEditor.vue";
import FilterBodyEditor from "./FilterBodyEditor.vue";
import JstBadge from "./ui/JstBadge.vue";
import JstButton from "./ui/JstButton.vue";
import JstInput from "./ui/JstInput.vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

const props = defineProps<{
  keyPath: KeyPath;
  kind: TargetKind;
}>();

const EFFECT_MIME = "application/x-jse-transform-effect";

const editor = useTransformEditor();
const { t } = useTransformI18n();
const help = (name: EffectName) => t(`effect.help.${name}`);

const node = computed(() => {
  void editor.document.value;
  return editor.node(props.keyPath);
});
const effects = computed(() => node.value?.effect ?? []);
const interior = computed(() => props.kind === "array" || props.kind === "dynamic");
const context = computed(() => {
  void editor.document.value;
  return editor.context(props.keyPath, interior.value);
});
const paramContext = context;
const addOptions = computed<JstSelectMenuOption[]>(() =>
  allowedEffectNames(props.kind).map((name) => ({
    value: name,
    label: name,
    description: help(name),
  })),
);

function paramLimit(name: EffectName): number {
  if (name === "group") return 1;
  if (isComparison(name)) return 2;
  return 1;
}

function paramsOf(item: EffectItem | undefined): EffectParam[] {
  return item && !isFilterEffect(item) ? item.params : [];
}

function isLegacyFilter(item: EffectItem): boolean {
  return item.name === "filter" && !isFilterEffect(item);
}

function canConvert(item: EffectItem): boolean {
  return legacyFilterToBody(paramsOf(item)) !== undefined;
}

function setParams(index: number, params: EffectParam[]) {
  editor.setEffectParams(props.keyPath, index, params);
}

function addSourceParam(index: number) {
  const ctx = paramContext.value;
  const scope = ctx.iterating ? ctx.defaultScope : undefined;
  const first = atomicFieldOptions(editor.sourceSchema(), scope)[0];
  if (!first) return;
  const param: EffectParam = scope
    ? { scope, from: relativeFrom(scope, first.pointer) }
    : { from: first.pointer };
  setParams(index, [...paramsOf(effects.value[index]), param]);
}

function addConstantParam(index: number) {
  setParams(index, [...paramsOf(effects.value[index]), ""]);
}

function updateParam(index: number, position: number, param: EffectParam) {
  const params = [...paramsOf(effects.value[index])];
  params[position] = param;
  setParams(index, params);
}

function removeParam(index: number, position: number) {
  setParams(
    index,
    paramsOf(effects.value[index]).filter((_, current) => current !== position),
  );
}

function groupChoices(index: number) {
  const param = paramsOf(effects.value[index])[0];
  if (!param || typeof param !== "object") return { mode: "none" as const };
  const pointer = sourcePointerOf(param, paramContext.value.iterating);
  return groupKeyChoices(pointer ? sourceSchemaAt(editor.sourceSchema(), pointer) : undefined);
}

function groupChoiceValues(index: number): AtomicValue[] {
  const choices = groupChoices(index);
  return choices.mode === "choices" ? choices.values : [];
}

const typedGroupKeys = ref<string[]>([]);
const typedGroupKey = ref("");

function addTypedGroupKey() {
  const value = typedGroupKey.value.trim();
  if (value && !typedGroupKeys.value.includes(value)) typedGroupKeys.value.push(value);
  typedGroupKey.value = "";
}

const dragIndex = ref<number | null>(null);
const overIndex = ref<number | null>(null);

function onDragStart(event: DragEvent, index: number) {
  dragIndex.value = index;
  event.dataTransfer?.setData(EFFECT_MIME, String(index));
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
}

function onDragOver(event: DragEvent, index: number) {
  if (!event.dataTransfer?.types.includes(EFFECT_MIME)) return;
  event.preventDefault();
  overIndex.value = index;
}

function onDrop(event: DragEvent, index: number) {
  if (!event.dataTransfer?.types.includes(EFFECT_MIME)) return;
  event.preventDefault();
  const from = dragIndex.value ?? Number(event.dataTransfer.getData(EFFECT_MIME));
  dragIndex.value = null;
  overIndex.value = null;
  if (Number.isInteger(from) && from !== index) editor.moveEffect(props.keyPath, from, index);
}
</script>

<template>
  <div class="jst-effects" :data-jst-effects="keyPath.join('.')">
    <ol v-if="effects.length" class="jst-effect-list">
      <li
        v-for="(item, index) in effects"
        :key="`${index}-${item.name}`"
        class="jst-effect"
        :class="{ 'is-over': overIndex === index }"
        :data-jst-effect="item.name"
        draggable="true"
        @dragstart="onDragStart($event, index)"
        @dragover="onDragOver($event, index)"
        @dragleave="overIndex = null"
        @drop="onDrop($event, index)"
        @dragend="dragIndex = null; overIndex = null"
      >
        <div class="jst-effect-head">
          <span class="jst-drag-handle" :title="t('effect.dragToReorder')">⋮⋮</span>
          <span class="jst-effect-order">{{ index + 1 }}</span>
          <strong>{{ item.name }}</strong>
          <span class="jst-type">{{ help(item.name) }}</span>
          <span class="jst-spacer" />
          <JstButton
            variant="ghost"
            :disabled="index === 0"
            :title="t('effect.moveUp')"
            @click="editor.moveEffect(keyPath, index, index - 1)"
          >
            ↑
          </JstButton>
          <JstButton
            variant="ghost"
            :disabled="index === effects.length - 1"
            :title="t('effect.moveDown')"
            @click="editor.moveEffect(keyPath, index, index + 1)"
          >
            ↓
          </JstButton>
          <JstButton variant="ghost" :title="t('effect.remove')" @click="editor.removeEffect(keyPath, index)">
            ×
          </JstButton>
        </div>
        <FilterBodyEditor
          v-if="isFilterEffect(item)"
          :body="item.body"
          :context="paramContext"
          @update="editor.setFilterBody(keyPath, index, $event)"
        />
        <template v-else>
          <p v-if="paramsOf(item).length === 0 && !isComparison(item.name) && item.name !== 'filter' && item.name !== 'group'" class="jst-hint">
            {{ t("effect.appliesToValue") }}
          </p>
          <div v-if="isLegacyFilter(item)" class="jst-filter-legacy" data-jst-legacy-filter>
            <span class="jst-hint">
              {{ t(canConvert(item) ? "filter.legacy" : "filter.legacyTruthy") }}
            </span>
            <JstButton
              v-if="canConvert(item)"
              variant="ghost"
              data-jst-convert-filter
              @click="editor.convertLegacyFilter(keyPath, index)"
            >
              {{ t("filter.convert") }}
            </JstButton>
          </div>
          <EffectParamEditor
            v-for="(param, position) in paramsOf(item)"
            :key="position"
            :param="param"
            :index="position"
            :context="paramContext"
            @update="updateParam(index, position, $event)"
            @remove="removeParam(index, position)"
          />
          <p v-if="context.blockedMessage" class="jst-hint">
            {{ t("effect.blockedParams", { reason: context.blockedMessage }) }}
          </p>
          <div
            v-else-if="!isLegacyFilter(item) && paramsOf(item).length < paramLimit(item.name)"
            class="jst-effect-actions"
          >
            <JstButton variant="ghost" data-jst-add-source-param @click="addSourceParam(index)">
              {{ t("effect.addSourceParam") }}
            </JstButton>
            <JstButton
              v-if="item.name !== 'group'"
              variant="ghost"
              data-jst-add-constant-param
              @click="addConstantParam(index)"
            >
              {{ t("effect.addConstant") }}
            </JstButton>
          </div>
          <div v-if="item.name === 'group'" class="jst-group-keys" data-jst-group-keys>
            <template v-if="groupChoices(index).mode === 'choices'">
              <span class="jst-param-label">{{ t("effect.keyChoices") }}</span>
              <JstBadge
                v-for="value in groupChoiceValues(index)"
                :key="String(value)"
                data-variant="neutral"
              >
                {{ value }}
              </JstBadge>
            </template>
            <template v-else-if="groupChoices(index).mode === 'typed'">
              <span class="jst-param-label">{{ t("effect.keyValues") }}</span>
              <JstBadge v-for="value in typedGroupKeys" :key="value" data-variant="neutral">
                {{ value }}
              </JstBadge>
              <JstInput
                v-model="typedGroupKey"
                :placeholder="t('effect.typeKeyValue')"
                data-jst-group-key-input
                @keydown.enter.prevent="addTypedGroupKey"
              />
            </template>
            <span class="jst-hint">{{ t("effect.groupKeysNote") }}</span>
          </div>
        </template>
      </li>
    </ol>
    <div class="jst-effect-add">
      <JstSelectMenu
        :model-value="undefined"
        :options="addOptions"
        :placeholder="t('effect.add')"
        data-jst-add-effect
        @update:model-value="editor.addEffect(keyPath, $event as EffectName)"
      />
      <span v-if="kind === 'scalar' && context.iterating" class="jst-hint">
        {{ t("effect.filterOnlyOnArray") }}
      </span>
      <span v-if="kind === 'array'" class="jst-hint">
        {{ t("effect.noComparisonOnArray") }}
      </span>
    </div>
  </div>
</template>
