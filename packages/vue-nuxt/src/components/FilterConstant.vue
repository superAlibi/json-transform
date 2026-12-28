<script setup lang="ts">
import { type AtomicValue, constantChoices, type JSONSchema } from "@jse-transform/core";
import { useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import JstInput from "./ui/JstInput.vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  value: AtomicValue;
  /** Schema of the field the constant is compared with. */
  schema?: JSONSchema;
  /** Type of that field, for a typed constant. */
  type?: string;
}>();

const emit = defineEmits<{
  update: [value: AtomicValue];
}>();

const { t } = useTransformI18n();

const choices = computed(() => (props.schema ? constantChoices(props.schema) : undefined));
const encoded = computed(() => JSON.stringify(props.value));
const outsideChoices = computed(
  () =>
    choices.value !== undefined &&
    !choices.value.some((choice) => JSON.stringify(choice.value) === encoded.value),
);

const options = computed<JstSelectMenuOption[]>(() => {
  const list: JstSelectMenuOption[] = (choices.value ?? []).map((choice) => ({
    value: JSON.stringify(choice.value),
    label: choice.label ?? String(choice.value),
    description: choice.label ? String(choice.value) : undefined,
  }));
  if (outsideChoices.value) {
    list.unshift({
      value: encoded.value,
      label: String(props.value),
      tone: "warning",
      badge: "!",
      title: t("filter.notInChoices", { value: String(props.value) }),
    });
  }
  return list;
});

const numeric = computed(() => props.type === "number" || props.type === "integer");

function onTyped(text: string) {
  if (!numeric.value) {
    emit("update", text);
    return;
  }
  const parsed = Number(text);
  if (text.trim() !== "" && Number.isFinite(parsed)) emit("update", parsed);
}
</script>

<template>
  <span
    class="jst-filter-constant"
    :class="{ 'is-outside': outsideChoices }"
    :title="outsideChoices ? t('filter.notInChoices', { value: String(value) }) : undefined"
    v-bind="$attrs"
  >
    <JstSelectMenu
      v-if="choices"
      :model-value="encoded"
      :options="options"
      :placeholder="t('filter.pickValue')"
      @update:model-value="emit('update', JSON.parse($event) as AtomicValue)"
    />
    <JstInput
      v-else
      :type="numeric ? 'number' : 'text'"
      :model-value="value as string | number"
      :placeholder="t('param.value')"
      @update:model-value="onTyped"
    />
  </span>
</template>
