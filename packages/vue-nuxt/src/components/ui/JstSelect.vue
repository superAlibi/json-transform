<script setup lang="ts">
defineOptions({ inheritAttrs: false });

defineProps<{
  modelValue?: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
  change: [value: string];
}>();

function onChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  emit("update:modelValue", value);
  emit("change", value);
}
</script>

<template>
  <select
    class="jst-nuxtui-select"
    data-jst-role="nuxtui-select"
    :value="modelValue"
    v-bind="$attrs"
    @change="onChange"
  >
    <slot />
  </select>
</template>
