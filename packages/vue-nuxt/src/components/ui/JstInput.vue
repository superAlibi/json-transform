<script setup lang="ts">
defineOptions({ inheritAttrs: false });

defineProps<{
  modelValue?: string | number;
  type?: "text" | "number";
  placeholder?: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

function onInput(event: Event) {
  emit("update:modelValue", (event.target as HTMLInputElement).value);
}
</script>

<template>
  <input
    class="jst-nuxtui-input"
    data-jst-role="nuxtui-input"
    :type="type ?? 'text'"
    :value="modelValue"
    :placeholder="placeholder"
    v-bind="$attrs"
    @input="onInput"
  />
</template>
