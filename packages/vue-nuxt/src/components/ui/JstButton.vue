<script setup lang="ts">
withDefaults(
  defineProps<{
    type?: "button" | "submit" | "reset";
    variant?: "primary" | "outline" | "ghost";
    disabled?: boolean;
  }>(),
  {
    type: "button",
    variant: "outline",
    disabled: false,
  },
);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="jst-nuxtui-btn"
    :data-variant="variant"
    data-jst-role="nuxtui-button"
  >
    <slot />
  </button>
</template>
