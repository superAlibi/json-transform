<script setup lang="ts">
import {
  type KeyContext,
  relativeFrom,
  relativeLabel,
  type SourceFieldOption,
  type SourcePointer,
  scopeCanExecute,
  scopeLabel,
  sourcePointerOf,
} from "@jse-transform/core";
import { useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

const props = defineProps<{
  operand: SourcePointer;
  context: KeyContext;
  /** Fields the operand may read under a scope. */
  fields: (scope: string) => SourceFieldOption[];
}>();

const emit = defineEmits<{
  update: [operand: SourcePointer];
}>();

const { t } = useTransformI18n();

const scope = computed(() => props.operand.scope ?? props.context.defaultScope ?? "");
const pointer = computed(() => sourcePointerOf(props.operand, true));

const scopeOptions = computed<JstSelectMenuOption[]>(() =>
  props.context.scopeOptions.map((option) => ({
    value: option.pointer,
    label: scopeLabel(option.pointer, t),
    description: t(option.kind === "object" ? "scope.ancestorObject" : "scope.element"),
  })),
);

const fieldOptions = computed<JstSelectMenuOption[]>(() =>
  props.fields(scope.value).map((option) => ({
    value: option.pointer,
    label: relativeLabel(scope.value, option.pointer, t),
    description: option.typeLabel,
  })),
);

function write(nextScope: string, nextPointer: string) {
  emit("update", { scope: nextScope, from: relativeFrom(nextScope, nextPointer) });
}

function onScope(value: string) {
  if (pointer.value && scopeCanExecute(value, pointer.value)) {
    write(value, pointer.value);
    return;
  }
  const first = props.fields(value)[0];
  if (first) write(value, first.pointer);
}
</script>

<template>
  <span class="jst-filter-operand">
    <JstSelectMenu
      :model-value="scope"
      :options="scopeOptions"
      :placeholder="t('key.scope')"
      data-jst-operand-scope
      @update:model-value="onScope"
    />
    <JstSelectMenu
      :model-value="pointer"
      :options="fieldOptions"
      :placeholder="t('param.sourceField')"
      :empty-text="t('filter.noField')"
      data-jst-operand-from
      @update:model-value="write(scope, $event)"
    />
  </span>
</template>
