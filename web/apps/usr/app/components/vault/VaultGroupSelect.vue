<script setup lang="ts">
// Free-text group field with suggestions. A combobox would only allow picking a
// listed value, but naming a new group is the common case, so the input keeps
// the value and the list below is purely an accelerator.
const props = defineProps<{
  options: string[]
  placeholder?: string
  id?: string
}>()
const model = defineModel<string>({ default: '' })

const open = ref(false)

// An empty value lists everything, so tapping the field is a picker; typing
// narrows it to a case-insensitive substring match.
const filtered = computed(() => {
  const q = model.value.trim().toLowerCase()
  if (!q) return props.options
  return props.options.filter((option) => option.toLowerCase().includes(q))
})

// Hidden once the value names an existing group: there is nothing to create.
const creating = computed(() => {
  const q = model.value.trim().toLowerCase()
  return !!q && !props.options.some((option) => option.toLowerCase() === q)
})

// `mousedown` rather than `click`: a click fires after the input has blurred,
// and closing on blur would unmount the row before the click lands.
function pick(value: string) {
  model.value = value
  open.value = false
}
</script>

<template>
  <div class="relative">
    <UiInput
      :id="id"
      v-model="model"
      autocomplete="off"
      :placeholder="placeholder"
      @focus="open = true"
      @input="open = true"
      @blur="open = false"
      @keydown.esc.prevent="open = false"
    />
    <div
      v-if="open"
      class="absolute inset-x-0 top-full z-50 mt-1 max-h-52 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
    >
      <button
        type="button"
        class="relative flex w-full cursor-default items-center rounded-sm py-1.5 pl-2 text-sm outline-hidden select-none hover:bg-accent hover:text-accent-foreground"
        @mousedown.prevent="pick('')"
      >
        {{ $t('vault.group.none') }}
      </button>
      <button
        v-for="option in filtered"
        :key="option"
        type="button"
        class="relative flex w-full cursor-default items-center rounded-sm py-1.5 pl-2 text-sm outline-hidden select-none hover:bg-accent hover:text-accent-foreground"
        @mousedown.prevent="pick(option)"
      >
        {{ option }}
      </button>
      <p v-if="creating" class="px-2 py-1.5 text-xs text-muted-foreground">
        {{ $t('vault.group.custom', { name: model.trim() }) }}
      </p>
    </div>
  </div>
</template>
