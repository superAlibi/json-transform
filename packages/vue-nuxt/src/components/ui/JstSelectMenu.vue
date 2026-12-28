<script setup lang="ts">
import { useTransformI18n } from "@jse-transform/vue";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type { JstSelectMenuOption } from "./types.ts";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    options: JstSelectMenuOption[];
    /** Defaults to the `select.placeholder` message. */
    placeholder?: string;
    disabled?: boolean;
    /** Defaults to the `select.empty` message. */
    emptyText?: string;
  }>(),
  {
    modelValue: undefined,
    placeholder: undefined,
    disabled: false,
    emptyText: undefined,
  },
);

const { t } = useTransformI18n();

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

const selected = computed(() => props.options.find((option) => option.value === props.modelValue));

function onDocumentPointer(event: MouseEvent) {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false;
}

watch(open, (value) => {
  if (typeof document === "undefined") return;
  if (value) document.addEventListener("mousedown", onDocumentPointer);
  else document.removeEventListener("mousedown", onDocumentPointer);
});

onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("mousedown", onDocumentPointer);
  }
});

function toggle() {
  if (props.disabled) return;
  open.value = !open.value;
}

function choose(option: JstSelectMenuOption) {
  if (option.disabled) return;
  open.value = false;
  emit("update:modelValue", option.value);
}
</script>

<template>
  <div
    ref="root"
    class="jst-nuxtui-selectmenu"
    :class="{ 'is-open': open, 'is-disabled': disabled }"
    data-jst-role="nuxtui-select-menu"
    v-bind="$attrs"
    @keydown.esc="open = false"
  >
    <button
      type="button"
      class="jst-nuxtui-selectmenu-trigger"
      :disabled="disabled"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <span :class="selected ? 'jst-selectmenu-value' : 'jst-selectmenu-placeholder'">
        {{ selected ? selected.label : (placeholder ?? t("select.placeholder")) }}
      </span>
      <span class="jst-selectmenu-chevron" aria-hidden="true">▾</span>
    </button>
    <ul v-if="open" class="jst-nuxtui-selectmenu-list" role="listbox">
      <li
        v-for="option in options"
        :key="option.value"
        role="option"
        class="jst-nuxtui-selectmenu-option"
        :class="{ 'is-selected': option.value === modelValue, 'is-disabled': option.disabled }"
        :aria-selected="option.value === modelValue"
        :aria-disabled="option.disabled"
        :data-value="option.value"
        :data-tone="option.tone"
        :title="option.title"
        @click="choose(option)"
      >
        <span class="jst-selectmenu-option-label">{{ option.label }}</span>
        <span v-if="option.description || option.badge" class="jst-selectmenu-option-meta">
          <span v-if="option.description" class="jst-selectmenu-option-desc">
            {{ option.description }}
          </span>
          <span v-if="option.badge" class="jst-selectmenu-option-badge" data-jst-option-badge>
            {{ option.badge }}
          </span>
        </span>
      </li>
      <li v-if="options.length === 0" class="jst-nuxtui-selectmenu-empty">{{ emptyText ?? t("select.empty") }}</li>
    </ul>
  </div>
</template>
