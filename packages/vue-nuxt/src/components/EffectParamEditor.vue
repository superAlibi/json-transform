<script setup lang="ts">
import {
  atomicFieldOptions,
  type EffectParam,
  type KeyContext,
  relativeFrom,
  relativeLabel,
  scopeCanExecute,
  scopeLabel,
  sourcePointerOf,
} from "@jse-transform/core";
import { useTransformEditor, useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import JstButton from "./ui/JstButton.vue";
import JstInput from "./ui/JstInput.vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

const props = defineProps<{
  param: EffectParam;
  context: KeyContext;
  index: number;
}>();

const emit = defineEmits<{
  update: [param: EffectParam];
  remove: [];
}>();

const editor = useTransformEditor();
const { t } = useTransformI18n();

const isSource = computed(() => typeof props.param === "object");
const sourceParam = computed(() => (typeof props.param === "object" ? props.param : undefined));
const pointer = computed(() =>
  sourceParam.value ? sourcePointerOf(sourceParam.value, props.context.iterating) : undefined,
);
const scope = computed(() => sourceParam.value?.scope ?? props.context.defaultScope);

const scopeOptions = computed<JstSelectMenuOption[]>(() =>
  props.context.scopeOptions.map((option) => ({
    value: option.pointer,
    label: scopeLabel(option.pointer, t),
    description: t(option.kind === "object" ? "scope.ancestorObject" : "scope.element"),
  })),
);

const fieldOptions = computed<JstSelectMenuOption[]>(() => {
  const fieldScope = props.context.iterating ? scope.value : undefined;
  return atomicFieldOptions(editor.sourceSchema(), fieldScope).map((option) => ({
    value: option.pointer,
    label: relativeLabel(fieldScope, option.pointer, t),
    description: option.typeLabel,
  }));
});

function writeSource(nextScope: string | undefined, nextPointer: string) {
  if (props.context.iterating && nextScope) {
    emit("update", { scope: nextScope, from: relativeFrom(nextScope, nextPointer) });
  } else {
    emit("update", { from: nextPointer });
  }
}

function onScope(value: string) {
  if (pointer.value && scopeCanExecute(value, pointer.value)) {
    writeSource(value, pointer.value);
    return;
  }
  const first = atomicFieldOptions(editor.sourceSchema(), value)[0];
  if (first) writeSource(value, first.pointer);
}

function onField(value: string) {
  writeSource(scope.value, value);
}

const constantType = computed(() => typeof props.param);
const constantTypes: JstSelectMenuOption[] = [
  { value: "string", label: "string" },
  { value: "number", label: "number" },
  { value: "boolean", label: "boolean" },
];

function onConstantType(type: string) {
  if (type === "number") emit("update", 0);
  else if (type === "boolean") emit("update", true);
  else emit("update", "");
}

function onConstantValue(value: string) {
  if (typeof props.param === "number") {
    const parsed = Number(value);
    emit("update", Number.isFinite(parsed) ? parsed : 0);
  } else {
    emit("update", value);
  }
}
</script>

<template>
  <div class="jst-param" :data-jst-param="index" :data-jst-param-kind="isSource ? 'source' : 'constant'">
    <span class="jst-param-label">{{ t(isSource ? "param.source" : "param.constant") }}</span>
    <template v-if="isSource">
      <JstSelectMenu
        v-if="context.iterating"
        :model-value="scope"
        :options="scopeOptions"
        :placeholder="t('key.scope')"
        data-jst-param-scope
        @update:model-value="onScope"
      />
      <JstSelectMenu
        :model-value="pointer"
        :options="fieldOptions"
        :placeholder="t('param.sourceField')"
        data-jst-param-from
        @update:model-value="onField"
      />
    </template>
    <template v-else>
      <JstSelectMenu
        :model-value="constantType"
        :options="constantTypes"
        data-jst-param-type
        @update:model-value="onConstantType"
      />
      <JstSelectMenu
        v-if="typeof param === 'boolean'"
        :model-value="String(param)"
        :options="[
          { value: 'true', label: 'true' },
          { value: 'false', label: 'false' },
        ]"
        @update:model-value="emit('update', $event === 'true')"
      />
      <JstInput
        v-else
        :type="typeof param === 'number' ? 'number' : 'text'"
        :model-value="param as string | number"
        :placeholder="t('param.value')"
        data-jst-param-value
        @update:model-value="onConstantValue"
      />
    </template>
    <JstButton variant="ghost" :title="t('param.remove')" @click="emit('remove')">×</JstButton>
  </div>
</template>
