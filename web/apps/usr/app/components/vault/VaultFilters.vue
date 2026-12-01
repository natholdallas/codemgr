<script setup lang="ts">
const vault = useVaultStore()
const { activeTypeId, sort } = storeToRefs(vault)

const ALL_FILTER = '__all__'

function setType(value: unknown) {
  activeTypeId.value = value === ALL_FILTER ? '' : String(value)
}

// Manual is the stored order; the updated view cannot be dragged.
function setSort(value: unknown) {
  sort.value = value === 'updated' ? 'updated' : 'manual'
}
</script>

<template>
  <div class="flex flex-col gap-3 md:flex-row md:items-center md:gap-2">
    <UiSelect v-if="vault.types.length" :model-value="activeTypeId || ALL_FILTER" @update:model-value="setType">
      <UiSelectTrigger class="w-full md:w-32">
        <UiSelectValue :placeholder="$t('vault.filter.format')" />
      </UiSelectTrigger>
      <UiSelectContent>
        <UiSelectItem :value="ALL_FILTER">{{ $t('vault.filter.format') }}</UiSelectItem>
        <UiSelectItem v-for="type in vault.types" :key="type.id" :value="type.id">{{ type.name }}</UiSelectItem>
      </UiSelectContent>
    </UiSelect>

    <UiSelect :model-value="sort" @update:model-value="setSort">
      <UiSelectTrigger class="w-full md:w-36">
        <UiSelectValue :placeholder="$t('vault.sort.manual')" />
      </UiSelectTrigger>
      <UiSelectContent>
        <UiSelectItem value="manual">{{ $t('vault.sort.manual') }}</UiSelectItem>
        <UiSelectItem value="updated">{{ $t('vault.sort.updated') }}</UiSelectItem>
      </UiSelectContent>
    </UiSelect>
  </div>
</template>
