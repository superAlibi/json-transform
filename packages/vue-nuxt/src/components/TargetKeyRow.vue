<script setup lang="ts">
import {
  allowedEffectNames,
  type EffectName,
  pointerLabel,
  scopeCanExecute,
  scopeLabel,
  type TargetKeyNode,
} from "@jse-transform/core";
import { DRAG_MIME, useMappingInteraction, useTransformEditor } from "@jse-transform/vue";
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
const blocked = computed(() => context.value.blocked);

const chosenScope = ref<string | undefined>(undefined);
watch(
  () => docNode.value?.scope,
  () => {
    chosenScope.value = undefined;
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
    label: option.label,
    description:
      option.kind === "object"
        ? "opened ancestor object"
        : option.flatten
          ? "inner array (flatten)"
          : "array element",
    disabled: Boolean(mapped.value && !scopeCanExecute(option.pointer, mapped.value)),
  })),
);

const fromOptions = computed<JstSelectMenuOption[]>(() => {
  void editor.document.value;
  return editor.fieldOptions(keyPath.value, activeScope.value).map((option) => {
    const base = { value: option.pointer, label: option.label, description: option.typeLabel };
    const mismatch = option.typeMismatch;
    if (!mismatch) return base;
    return {
      ...base,
      tone: "warning" as const,
      badge: mismatch.conversions.length ? "needs conversion" : "no conversion fits",
      title: mismatch.conversions.length
        ? `${mismatch.reason}. Convert with ${mismatch.conversions.join(" or ")}.`
        : `${mismatch.reason}. No built-in conversion fits.`,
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
  if (kind.value === "array") return "Source array…";
  if (kind.value === "object") return "Copy object from…";
  if (kind.value === "dynamic") {
    return docNode.value?.effect?.some((item) => item.name === "group")
      ? "Source array to group…"
      : "Copy object from…";
  }
  return "Map from…";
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
  chosenScope.value = value;
  if (mapped.value && scopeCanExecute(value, mapped.value)) {
    editor.map(keyPath.value, mapped.value, value);
  }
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
        <span v-if="node.required" class="jst-required" title="Required by the target schema">*</span>
        <span class="jst-type" :data-jst-type="node.type">{{ node.typeLabel }}</span>
        <JstBadge v-if="mapped" class="jst-mapped-from" data-jst-mapped-badge>
          ← {{ pointerLabel(mapped) }}
        </JstBadge>
        <JstBadge v-if="docNode?.scope && mapped" class="jst-scope-badge" data-variant="neutral">
          scope {{ scopeLabel(docNode.scope) }}
        </JstBadge>
        <JstBadge v-if="isContainer" data-variant="neutral">{{ childCount }} mapped keys</JstBadge>
        <JstBadge v-if="arrayMode" data-variant="neutral" data-jst-array-mode>
          {{ arrayMode === "copy" ? "copies array" : "keys only" }}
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
          placeholder="Scope…"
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
          :empty-text="
            context.iterating
              ? 'No compatible source field under this scope'
              : 'No source field reachable from the root'
          "
          @update:model-value="onFrom"
        />
        <JstButton
          v-if="arrayMode && node.children.length"
          variant="ghost"
          data-jst-array-mode-toggle
          @click="editor.setArrayMode(keyPath, arrayMode === 'copy' ? 'keys' : 'copy')"
        >
          {{ arrayMode === "copy" ? "Rebuild by keys" : "Copy whole array" }}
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
          title="Clear this mapping"
          data-jst-clear
          @click="editor.clear(keyPath)"
        >
          ×
        </JstButton>
      </div>
    </div>
    <p v-if="kind === 'array' && !docNode?.from && node.children.length" class="jst-hint">
      Choose the source array to open its item keys.
    </p>
    <p v-if="issue" class="jst-invalid" data-jst-issue>{{ issue.reason }}</p>
    <div v-if="typeMismatch" class="jst-type-hint" data-jst-type-hint role="status">
      <p>
        <strong>Types differ.</strong> {{ typeMismatch.reason }}.
        <template v-if="typeMismatch.conversions.length">
          Add an effect conversion so the result matches the target type:
        </template>
        <template v-else>
          No built-in effect conversion turns this source into the target type; pick another field.
        </template>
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
