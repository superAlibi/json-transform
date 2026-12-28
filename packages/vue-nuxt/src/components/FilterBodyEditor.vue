<script setup lang="ts">
import {
  addFilterCondition,
  addFilterGroup,
  createFilterCondition,
  type FilterBody,
  type FilterCondition,
  type KeyContext,
  LOGIC_OPERATORS,
  type LogicOperator,
  removeFilterCondition,
  removeFilterGroup,
  setBodyLogic,
  setGroupLogic,
  updateFilterCondition,
} from "@jse-transform/core";
import { useTransformEditor, useTransformI18n } from "@jse-transform/vue";
import { computed } from "vue";
import FilterConditionRow from "./FilterConditionRow.vue";
import JstButton from "./ui/JstButton.vue";
import JstSelectMenu from "./ui/JstSelectMenu.vue";
import type { JstSelectMenuOption } from "./ui/types.ts";

const props = defineProps<{
  body: FilterBody;
  context: KeyContext;
}>();

const emit = defineEmits<{
  update: [body: FilterBody | undefined];
}>();

const editor = useTransformEditor();
const { t } = useTransformI18n();

const logicOptions = computed<JstSelectMenuOption[]>(() =>
  LOGIC_OPERATORS.map((name) => ({ value: name, label: t(`filter.logic.${name}`) })),
);

function newCondition(): FilterCondition | undefined {
  return createFilterCondition(editor.sourceSchema(), props.context);
}

function addCondition(group: number) {
  const condition = newCondition();
  if (condition) emit("update", addFilterCondition(props.body, group, condition));
}

function addGroup() {
  const condition = newCondition();
  if (condition) emit("update", addFilterGroup(props.body, { name: "and", params: [condition] }));
}
</script>

<template>
  <div class="jst-filter-body" data-jst-filter-body>
    <div v-if="body.params.length > 1" class="jst-filter-join">
      <span class="jst-param-label">{{ t("filter.groupsJoin") }}</span>
      <JstSelectMenu
        :model-value="body.name"
        :options="logicOptions"
        data-jst-body-logic
        @update:model-value="emit('update', setBodyLogic(body, $event as LogicOperator))"
      />
    </div>
    <template v-for="(group, groupIndex) in body.params" :key="groupIndex">
      <div v-if="groupIndex > 0" class="jst-filter-between" aria-hidden="true">
        {{ t(`filter.logic.${body.name}`) }}
      </div>
      <section class="jst-filter-group" :data-jst-filter-group="groupIndex">
        <div class="jst-filter-group-head">
          <strong>{{ t("filter.group", { index: groupIndex + 1 }) }}</strong>
          <span class="jst-param-label">{{ t("filter.groupJoin") }}</span>
          <JstSelectMenu
            :model-value="group.name"
            :options="logicOptions"
            data-jst-group-logic
            @update:model-value="
              emit('update', setGroupLogic(body, groupIndex, $event as LogicOperator))
            "
          />
          <span class="jst-spacer" />
          <JstButton
            variant="ghost"
            :title="t('filter.removeGroup')"
            data-jst-remove-group
            @click="emit('update', removeFilterGroup(body, groupIndex))"
          >
            ×
          </JstButton>
        </div>
        <FilterConditionRow
          v-for="(condition, conditionIndex) in group.params"
          :key="conditionIndex"
          :condition="condition"
          :context="context"
          @update="
            emit('update', updateFilterCondition(body, groupIndex, conditionIndex, $event))
          "
          @remove="emit('update', removeFilterCondition(body, groupIndex, conditionIndex))"
        />
        <div class="jst-effect-actions">
          <JstButton variant="ghost" data-jst-add-condition @click="addCondition(groupIndex)">
            {{ t("filter.addCondition") }}
          </JstButton>
        </div>
      </section>
    </template>
    <div class="jst-effect-actions">
      <JstButton variant="ghost" data-jst-add-group @click="addGroup">
        {{ t("filter.addGroup") }}
      </JstButton>
    </div>
  </div>
</template>
