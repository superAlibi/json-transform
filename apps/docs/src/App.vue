<script setup lang="ts">
import { type JSONSchema, type TransformDocument, TransformEditor } from "@jse-transform/vue-nuxt";
import { ref } from "vue";

const sourceSchema = ref<JSONSchema>({
  type: "object",
  properties: {
    username: { type: "string", title: "Username" },
    email: { type: "string", title: "Email" },
    age: { type: "integer", title: "Age" },
    addresses: {
      type: "array",
      title: "Addresses",
      items: {
        type: "object",
        properties: {
          street: { type: "string", title: "Street" },
          city: { type: "string", title: "City" },
        },
      },
    },
  },
});

const targetSchema = ref<JSONSchema>({
  type: "object",
  properties: {
    name: { type: "string", title: "Full name" },
    contactEmail: { type: "string", title: "Contact email" },
    shipping: {
      type: "array",
      title: "Shipping",
      items: {
        type: "object",
        properties: {
          line1: { type: "string", title: "Address line" },
          city: { type: "string", title: "City" },
        },
      },
    },
  },
});

const transform = ref<TransformDocument | undefined>(undefined);

const sampleSource = {
  username: "Ada Lovelace",
  email: "ada@example.com",
  age: 36,
  addresses: [
    { street: "12 St James Square", city: "London" },
    { street: "1 Main Street", city: "Bath" },
  ],
};
</script>

<template>
  <TransformEditor
    :source-schema="sourceSchema"
    :target-schema="targetSchema"
    :transform="transform"
    :sample-source="sampleSource"
    @update:source-schema="sourceSchema = $event"
    @update:target-schema="targetSchema = $event"
    @update:transform="transform = $event"
  />
</template>
