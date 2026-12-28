<script setup lang="ts">
import {
  type AtomicValue,
  atomicFieldOptions,
  type ComparisonOperator,
  comparableFieldOptions,
  conditionFieldSchema,
  conditionWithLeft,
  conditionWithOperator,
  defaultConstant,
  type FilterCondition,
  isListOperator,
  type KeyContext,
  operandType,
  operatorsForType,
  relativeFrom,
  type SourcePointer,
  sourcePointerOf,
} from "@jse-transform/core";
import { useTransformEditor, useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import FilterConstant from "./FilterConstant.vue";
import FilterOperand from "./FilterOperand.vue";
import JstButton from "./ui/JstButton.vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

const props = defineProps<{
  condition: FilterCondition;
  context: KeyContext;
}>();

const emit = defineEmits<{
  update: [condition: FilterCondition];
  remove: [];
}>();

const editor = useTransformEditor();
const { t } = useTransformI18n();

const left = computed(() => props.condition.params[0] as SourcePointer);
const right = computed(() => props.condition.params.slice(1));
const fieldSchema = computed(() => conditionFieldSchema(editor.sourceSchema(), props.condition));
const leftType = computed(() => operandType(editor.sourceSchema(), left.value));
const listOperator = computed(() => isListOperator(props.condition.name));
const rightSource = computed(() => {
  const first = right.value[0];
  return !listOperator.value && first !== undefined && typeof first === "object"
    ? first
    : undefined;
});

const operatorOptions = computed<JstSelectMenuOption[]>(() =>
  operatorsForType(leftType.value).map((name) => ({
    value: name,
    label: t(`filter.operator.${name}`),
  })),
);

const rightKindOptions = computed<JstSelectMenuOption[]>(() => [
  { value: "constant", label: t("filter.right.constant") },
  {
    value: "field",
    label: t("filter.right.field"),
    disabled: firstComparableField() === undefined,
  },
]);

function leftFields(scope: string) {
  return atomicFieldOptions(editor.sourceSchema(), scope);
}

function rightFields(scope: string) {
  return comparableFieldOptions(editor.sourceSchema(), props.condition, scope);
}

function firstComparableField(): SourcePointer | undefined {
  const leftPointer = sourcePointerOf(left.value, true);
  const scopes = [left.value.scope, ...props.context.scopeOptions.map((option) => option.pointer)];
  for (const scope of scopes) {
    if (!scope) continue;
    const field = rightFields(scope).find((option) => option.pointer !== leftPointer);
    if (field) return { scope, from: relativeFrom(scope, field.pointer) };
  }
  return undefined;
}

function setLeft(operand: SourcePointer) {
  emit("update", conditionWithLeft(editor.sourceSchema(), props.condition, operand));
}

function setOperator(name: string) {
  emit(
    "update",
    conditionWithOperator(editor.sourceSchema(), props.condition, name as ComparisonOperator),
  );
}

function setRightKind(kind: string) {
  if (kind === "field") {
    const field = firstComparableField();
    if (field) emit("update", { ...props.condition, params: [left.value, field] });
    return;
  }
  emit("update", {
    ...props.condition,
    params: [left.value, defaultConstant(fieldSchema.value)],
  });
}

function setRight(position: number, value: AtomicValue | SourcePointer) {
  const params = [...props.condition.params];
  params[position + 1] = value;
  emit("update", { ...props.condition, params });
}

function addValue() {
  emit("update", {
    ...props.condition,
    params: [...props.condition.params, defaultConstant(fieldSchema.value)],
  });
}

function removeValue(position: number) {
  emit("update", {
    ...props.condition,
    params: props.condition.params.filter((_, index) => index !== position + 1),
  });
}
</script>

<template>
  <div class="jst-filter-condition" data-jst-condition>
    <FilterOperand
      :operand="left"
      :context="context"
      :fields="leftFields"
      data-jst-condition-left
      @update="setLeft"
    />
    <JstSelectMenu
      :model-value="condition.name"
      :options="operatorOptions"
      :placeholder="t('filter.operator')"
      data-jst-condition-operator
      @update:model-value="setOperator"
    />
    <JstSelectMenu
      v-if="!listOperator"
      :model-value="rightSource ? 'field' : 'constant'"
      :options="rightKindOptions"
      data-jst-condition-right-kind
      @update:model-value="setRightKind"
    />
    <FilterOperand
      v-if="rightSource"
      :operand="rightSource"
      :context="context"
      :fields="rightFields"
      data-jst-condition-right
      @update="setRight(0, $event)"
    />
    <template v-else>
      <span
        v-for="(value, position) in right"
        :key="position"
        class="jst-filter-value"
      >
        <FilterConstant
          :value="value as AtomicValue"
          :schema="fieldSchema"
          :type="leftType"
          data-jst-condition-value
          @update="setRight(position, $event)"
        />
        <JstButton
          v-if="listOperator && right.length > 1"
          variant="ghost"
          :title="t('filter.removeValue')"
          @click="removeValue(position)"
        >
          ×
        </JstButton>
      </span>
      <JstButton v-if="listOperator" variant="ghost" data-jst-add-value @click="addValue">
        {{ t("filter.addValue") }}
      </JstButton>
    </template>
    <JstButton
      variant="ghost"
      :title="t('filter.removeCondition')"
      data-jst-remove-condition
      @click="emit('remove')"
    >
      ×
    </JstButton>
  </div>
</template>
