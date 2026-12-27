<script setup lang="ts">
defineProps<{
  open: boolean;
  title: string;
}>();

const emit = defineEmits<{
  close: [];
}>();
</script>

<template>
  <div v-if="open" class="jst-nuxtui-overlay" data-jst-role="nuxtui-modal" @click.self="emit('close')">
    <div
      class="jst-nuxtui-modal"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      @keydown.esc="emit('close')"
    >
      <header class="jst-nuxtui-modal-head">
        <h3>{{ title }}</h3>
      </header>
      <div class="jst-nuxtui-modal-body">
        <slot />
      </div>
      <footer class="jst-nuxtui-modal-foot">
        <slot name="footer" />
      </footer>
    </div>
  </div>
</template>
