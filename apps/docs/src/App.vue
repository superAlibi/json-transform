<script setup lang="ts">
import {
  type JSONSchema,
  type TransformDocument,
  TransformEditor,
  type ValidateSourceHook,
} from "@jse-transform/vue-nuxt";
import { computed, ref } from "vue";

const sourceSchema = ref<JSONSchema>({
  type: "object",
  properties: {
    username: { type: "string", title: "Username" },
    email: { type: "string", title: "Email" },
    age: { type: "integer", title: "Age" },
    address: {
      type: "object",
      title: "Home address",
      properties: {
        city: { type: "string", title: "City" },
        geo: {
          type: "object",
          title: "Coordinates",
          properties: {
            lat: { type: "number", title: "Latitude" },
            lng: { type: "number", title: "Longitude" },
          },
        },
      },
    },
    addresses: {
      type: "array",
      title: "Addresses",
      items: {
        type: "object",
        properties: {
          street: { type: "string", title: "Street" },
          city: { type: "string", title: "City" },
          label: { type: "string", title: "Label", enum: ["home", "work"] },
        },
      },
    },
    orders: {
      type: "array",
      title: "Orders",
      items: {
        type: "object",
        properties: {
          id: { type: "string", title: "Order id" },
          lines: {
            type: "array",
            title: "Lines",
            items: {
              type: "object",
              properties: {
                sku: { type: "string", title: "SKU" },
                kind: { type: "string", title: "Kind", enum: ["book", "toy"] },
                qty: { type: "integer", title: "Quantity" },
              },
            },
          },
        },
      },
    },
  },
});

const shippingLabel: JSONSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", title: "Full name" },
    contactEmail: { type: "string", title: "Contact email" },
    years: { type: "number", title: "Years" },
    shipping: {
      type: "array",
      title: "Shipping",
      items: {
        type: "object",
        properties: {
          line1: { type: "string", title: "Address line" },
          city: { type: "string", title: "City" },
          homeCity: { type: "string", title: "Home city" },
        },
      },
    },
  },
};

const flatLines: JSONSchema = {
  type: "object",
  properties: {
    name: { type: "string", title: "Customer" },
    entries: {
      type: "array",
      title: "Entries",
      items: {
        type: "object",
        properties: {
          code: { type: "string", title: "Code" },
          kind: { type: "string", title: "Kind" },
          qty: { type: "number", title: "Quantity" },
        },
      },
    },
  },
};

const groupedAddresses: JSONSchema = {
  type: "object",
  properties: {
    customer: { type: "string", title: "Customer" },
    byLabel: {
      type: "object",
      title: "Addresses by label",
      additionalProperties: {
        type: "array",
        items: { type: "object", properties: { street: { type: "string", title: "Street" } } },
      },
    },
  },
};

const targetSchemaOptions = [
  { id: "shipping-label", label: "Shipping label", schema: shippingLabel },
  { id: "flat-lines", label: "Flat order lines", schema: flatLines },
  { id: "grouped-addresses", label: "Addresses grouped by label", schema: groupedAddresses },
];

const targetSchema = ref<JSONSchema>(shippingLabel);
const transform = ref<TransformDocument>({ kind: "transform", version: 1 });

const sampleText = ref(
  JSON.stringify(
    {
      username: "Ada Lovelace",
      email: "ada@example.com",
      age: 36,
      address: { city: "London", geo: { lat: 51.5074, lng: -0.1278 } },
      addresses: [
        { street: "12 St James Square", city: "London", label: "home" },
        { street: "1 Main Street", city: "Bath", label: "work" },
        { street: "4 Royal Crescent", city: "Bath", label: "home" },
      ],
      orders: [
        {
          id: "A-1",
          lines: [
            { sku: "BK-1", kind: "book", qty: 1 },
            { sku: "TY-7", kind: "toy", qty: 2 },
          ],
        },
        { id: "A-2", lines: [{ sku: "BK-9", kind: "book", qty: 3 }] },
      ],
    },
    null,
    2,
  ),
);

const sampleSource = computed(() => {
  try {
    return JSON.parse(sampleText.value) as unknown;
  } catch {
    return undefined;
  }
});
const sampleInvalid = computed(() => sampleSource.value === undefined);

const useHook = ref(false);
const validateUsername: ValidateSourceHook = async (source) => {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const username = (source as { username?: unknown } | null)?.username;
  return typeof username === "string"
    ? { ok: true }
    : { ok: false, issues: ["username must be a string (demo host hook)"] };
};
const validateSource = computed(() => (useHook.value ? validateUsername : undefined));

const events = ref<string[]>([]);
function onTargetSchemaChange(change: { optionId: string; cleared: { path: string }[] }) {
  events.value.unshift(
    `target schema → ${change.optionId}; cleared ${change.cleared.length}: ${
      change.cleared.map((issue) => issue.path).join(", ") || "none"
    }`,
  );
}
</script>

<template>
  <div class="demo">
    <TransformEditor
      v-model:source-schema="sourceSchema"
      v-model:target-schema="targetSchema"
      v-model:transform="transform"
      :target-schema-options="targetSchemaOptions"
      :sample-source="sampleSource"
      :validate-source="validateSource"
      @target-schema-change="onTargetSchemaChange"
    />
    <section class="demo-host" aria-label="Host controls">
      <p class="demo-host-note">
        Host controls below sit outside <code>TransformEditor</code>: they feed the sample source and
        options into the three columns above.
      </p>
      <div class="demo-host-col">
        <h2>Sample source (host)</h2>
        <textarea v-model="sampleText" spellcheck="false" data-demo-sample />
        <p v-if="sampleInvalid" class="demo-error">Sample source is not valid JSON.</p>
      </div>
      <div class="demo-host-col">
        <h2>Host options</h2>
        <label class="demo-toggle">
          <input v-model="useHook" type="checkbox" data-demo-hook />
          Pass an async <code>validateSource</code> hook
        </label>
        <h3>targetSchemaChange events</h3>
        <ul class="demo-events" data-demo-events>
          <li v-for="(event, index) in events" :key="index">{{ event }}</li>
          <li v-if="events.length === 0" class="demo-muted">No schema switch yet.</li>
        </ul>
      </div>
    </section>
  </div>
</template>
