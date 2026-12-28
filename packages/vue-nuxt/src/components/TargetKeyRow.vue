<script setup lang="ts">
import {
  allowedEffectNames,
  type EffectName,
  pointerLabel,
  relativeLabel,
  scopeLabel,
  type TargetKeyNode,
} from "@jse-transform/core";
import {
  DRAG_MIME,
  useMappingInteraction,
  useTransformEditor,
  useTransformI18n,
} from "@jse-transform/vue";
import { computed, ref, watch } from "vue";
import EffectList from "./EffectList.vue";
import TargetKeyRow from "./TargetKeyRow.vue";
import JstBadge from "./ui/JstBadge.vue";
import JstButton from "./ui/JstButton.vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

const props = defineProps<{
  node: TargetKeyNode;
}>();

const editor = useTransformEditor();
const interaction = useMappingInteraction();
const { t } = useTransformI18n();

const keyPath = computed(() => props.node.keyPath);
const context = computed(() => {
  void editor.document.value;
  return editor.context(keyPath.value);
});
const docNode = computed(() => {
  void editor.document.value;
  return editor.node(keyPath.value);
});
const mapped = computed(() => {
  void editor.document.value;
  return editor.mappedPointer(keyPath.value);
});
const issue = computed(() => editor.issues.value.get(props.node.label));
const typeMismatch = computed(() => {
  void editor.document.value;
  return editor.typeMismatch(keyPath.value);
});
const blocked = computed(() =>
  context.value.blockedMessage ? t(context.value.blockedMessage) : context.value.blocked,
);

const chosenScope = ref<string | undefined>(undefined);
// A switch that removes the node must keep the chosen scope for the next pick.
watch(
  () => docNode.value?.scope,
  (scope) => {
    if (scope !== undefined) chosenScope.value = undefined;
  },
);

const activeScope = computed(() => {
  const options = context.value.scopeOptions;
  const candidate = chosenScope.value ?? docNode.value?.scope ?? context.value.defaultScope;
  return options.some((option) => option.pointer === candidate)
    ? candidate
    : context.value.defaultScope;
});

const scopeOptions = computed<JstSelectMenuOption[]>(() =>
  context.value.scopeOptions.map((option) => ({
    value: option.pointer,
    label: scopeLabel(option.pointer, t),
    description: t(
      option.kind === "object"
        ? "scope.ancestorObject"
        : option.flatten
          ? "scope.flatten"
          : "scope.element",
    ),
  })),
);

const fromOptions = computed<JstSelectMenuOption[]>(() => {
  void editor.document.value;
  const scope = context.value.iterating ? activeScope.value : undefined;
  return editor.fieldOptions(keyPath.value, activeScope.value).map((option) => {
    const base = {
      value: option.pointer,
      label: relativeLabel(scope, option.pointer, t),
      description: option.typeLabel,
    };
    const mismatch = option.typeMismatch;
    if (!mismatch) return base;
    return {
      ...base,
      tone: "warning" as const,
      badge: t(mismatch.conversions.length ? "mismatch.needsConversion" : "mismatch.noConversion"),
      title: mismatch.conversions.length
        ? t("mismatch.titleConvert", {
            reason: mismatch.message,
            conversions: mismatch.conversions.join(t("mismatch.conversionSeparator")),
          })
        : t("mismatch.titleNone", { reason: mismatch.message }),
    };
  });
});

const fromValue = computed(() =>
  fromOptions.value.some((option) => option.value === mapped.value) ? mapped.value : undefined,
);

const kind = computed(() => props.node.kind);
const isContainer = computed(() => kind.value === "object" && Boolean(docNode.value?.keys));
const showPicker = computed(() => !isContainer.value);
const effectNames = computed(() => allowedEffectNames(kind.value));
const effectCount = computed(() => docNode.value?.effect?.length ?? 0);
const effectsOpen = ref(false);
const childCount = computed(() => Object.keys(docNode.value?.keys ?? {}).length);

const arrayMode = computed(() => {
  if (kind.value !== "array" || !docNode.value || docNode.value.from === undefined) return null;
  return docNode.value.keys ? "keys" : "copy";
});

const fromPlaceholder = computed(() => {
  if (kind.value === "array") return t("key.from.array");
  if (kind.value === "object") return t("key.from.object");
  if (kind.value === "dynamic") {
    return docNode.value?.effect?.some((item) => item.name === "group")
      ? t("key.from.group")
      : t("key.from.object");
  }
  return t("key.from.scalar");
});

const dropState = ref<"none" | "ok" | "reject">("none");

function isSourceDrag(event: DragEvent): boolean {
  return Boolean(event.dataTransfer?.types.includes(DRAG_MIME));
}

function onDragOver(event: DragEvent) {
  if (!isSourceDrag(event)) return;
  event.preventDefault();
  dropState.value = interaction.canDrop(keyPath.value) ? "ok" : "reject";
  interaction.hover(keyPath.value);
  // Keep the drop enabled for rejected sources so the drop reports why it was refused.
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
}

function onDragLeave() {
  dropState.value = "none";
}

function onDrop(event: DragEvent) {
  if (!isSourceDrag(event)) return;
  event.preventDefault();
  dropState.value = "none";
  interaction.dropOnTarget(keyPath.value, event.dataTransfer?.getData(DRAG_MIME) || null);
}

function onScope(value: string) {
  if (value === activeScope.value) return;
  chosenScope.value = value;
  editor.switchScope(keyPath.value, value);
}

function onFrom(pointer: string) {
  editor.map(keyPath.value, pointer, activeScope.value);
}

function addConversion(name: EffectName) {
  editor.addEffect(keyPath.value, name);
  effectsOpen.value = true;
}
</script>

<template>
  <li class="jst-key" :data-jst-key-item="node.label">
    <div
      class="jst-row jst-key-row is-target"
      :class="{
        'is-mapped': Boolean(mapped) || isContainer,
        'is-blocked': Boolean(blocked),
        'is-drop-ok': dropState === 'ok',
        'is-drop-reject': dropState === 'reject',
        'has-issue': Boolean(issue),
        'has-type-mismatch': Boolean(typeMismatch),
      }"
      data-jst-side="target"
      :data-jst-key="node.label"
      :data-jst-kind="kind"
      :data-jst-mapped-from="mapped ? pointerLabel(mapped) : undefined"
      :data-jst-scope="docNode?.scope"
      :title="blocked"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <div class="jst-key-main">
        <span class="jst-name">{{ node.key }}</span>
        <span v-if="node.required" class="jst-required" :title="t('key.required')">*</span>
        <span class="jst-type" :data-jst-type="node.type">{{ node.typeLabel }}</span>
        <JstBadge v-if="mapped" class="jst-mapped-from" data-jst-mapped-badge>
          ← {{ pointerLabel(mapped, t) }}
        </JstBadge>
        <JstBadge v-if="docNode?.scope && mapped" class="jst-scope-badge" data-variant="neutral">
          {{ t("key.scopeBadge", { scope: scopeLabel(docNode.scope, t) }) }}
        </JstBadge>
        <JstBadge v-if="isContainer" data-variant="neutral">
          {{ t("key.mappedKeys", { count: childCount }) }}
        </JstBadge>
        <JstBadge v-if="arrayMode" data-variant="neutral" data-jst-array-mode>
          {{ arrayMode === "copy" ? t("key.copiesArray") : t("key.keysOnly") }}
        </JstBadge>
      </div>
      <div class="jst-key-controls">
        <JstSelectMenu
          v-if="showPicker && context.iterating"
          class="jst-scope-select"
          data-jst-scope-select
          :model-value="activeScope"
          :options="scopeOptions"
          :disabled="Boolean(blocked)"
          :placeholder="t('key.scope')"
          @update:model-value="onScope"
        />
        <JstSelectMenu
          v-if="showPicker"
          class="jst-from-select"
          data-jst-from-select
          :model-value="fromValue"
          :options="fromOptions"
          :disabled="Boolean(blocked)"
          :placeholder="fromPlaceholder"
          :empty-text="t(context.iterating ? 'key.emptyUnderScope' : 'key.emptyFromRoot')"
          @update:model-value="onFrom"
        />
        <JstButton
          v-if="arrayMode && node.children.length"
          variant="ghost"
          data-jst-array-mode-toggle
          @click="editor.setArrayMode(keyPath, arrayMode === 'copy' ? 'keys' : 'copy')"
        >
          {{ arrayMode === "copy" ? t("key.rebuildByKeys") : t("key.copyWholeArray") }}
        </JstButton>
        <JstButton
          v-if="effectNames.length"
          variant="ghost"
          :data-active="effectsOpen || undefined"
          data-jst-effects-toggle
          :disabled="Boolean(blocked)"
          @click="effectsOpen = !effectsOpen"
        >
          fx<span v-if="effectCount" class="jst-count">{{ effectCount }}</span>
        </JstButton>
        <JstButton
          v-if="docNode"
          variant="ghost"
          :title="t('key.clear')"
          data-jst-clear
          @click="editor.clear(keyPath)"
        >
          ×
        </JstButton>
      </div>
    </div>
    <p v-if="kind === 'array' && !docNode?.from && node.children.length" class="jst-hint">
      {{ t("key.chooseSourceArray") }}
    </p>
    <p v-if="issue" class="jst-invalid" data-jst-issue>{{ t(issue.message) }}</p>
    <div v-if="typeMismatch" class="jst-type-hint" data-jst-type-hint role="status">
      <p>
        <strong>{{ t("mismatch.heading") }}</strong>
        {{ t("mismatch.reason", { reason: typeMismatch.message }) }}
        {{ t(typeMismatch.conversions.length ? "mismatch.convertHint" : "mismatch.noConvertHint") }}
      </p>
      <div v-if="typeMismatch.conversions.length" class="jst-type-hint-actions">
        <JstButton
          v-for="name in typeMismatch.conversions"
          :key="name"
          variant="ghost"
          :data-jst-add-conversion="name"
          @click="addConversion(name)"
        >
          + {{ name }}
        </JstButton>
      </div>
    </div>
    <EffectList v-if="effectsOpen" :key-path="keyPath" :kind="kind" />
    <ul v-if="node.children.length" class="jst-tree">
      <TargetKeyRow v-for="child in node.children" :key="child.id" :node="child" />
    </ul>
  </li>
</template>
