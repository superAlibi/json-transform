<script setup lang="ts">
import { EDITED_OPTION_ID, type TargetSchemaSwitch, useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

const props = defineProps<{
  switcher: TargetSchemaSwitch;
}>();

const { t } = useTransformI18n();

const options = computed<JstSelectMenuOption[]>(() => {
  const list: JstSelectMenuOption[] = props.switcher.options.value.map((option) => ({
    value: option.id,
    label: option.label,
  }));
  if (props.switcher.selectedId.value === EDITED_OPTION_ID) {
    list.push({ value: EDITED_OPTION_ID, label: t("targetSchema.edited"), disabled: true });
  }
  return list;
});
</script>

<template>
  <JstSelectMenu
    class="jst-schema-select"
    data-jst-target-schema-select
    :model-value="switcher.selectedId.value"
    :options="options"
    @update:model-value="switcher.switchTo($event)"
  />
</template>
