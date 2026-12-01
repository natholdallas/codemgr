<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { VaultGroup } from '~/lib/vault/types'

const props = defineProps<{
  spaceId: string
  group: VaultGroup | null
}>()
const open = defineModel<boolean>('open', { default: false })
const vault = useVaultStore()

const form = reactive({ name: '', icon: '', color: '' })
const saving = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  form.name = props.group?.name ?? ''
  form.icon = props.group?.icon ?? ''
  form.color = props.group?.color ?? ''
})

async function save() {
  const name = form.name.trim()
  if (!name) {
    toast.warning($t('vault.group.name.required'))
    return
  }
  if (!props.group) return
  saving.value = true
  try {
    await vault.$updateGroup(props.spaceId, props.group.name, { name, icon: form.icon, color: form.color })
    open.value = false
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UixModal v-model:open="open" :title="$t('vault.group.edit')" :loading="saving" @cancel="open = false" @confirm="save">
    <div class="space-y-4">
      <div class="space-y-1.5">
        <UiLabel for="group-name">{{ $t('vault.group.name') }}</UiLabel>
        <UiInput id="group-name" v-model="form.name" :placeholder="$t('vault.group.name.placeholder')" />
      </div>

      <div class="space-y-2">
        <UiLabel>{{ $t('vault.group.icon') }}</UiLabel>
        <VaultIconPicker v-model="form.icon" />
      </div>

      <div class="space-y-2">
        <UiLabel>{{ $t('vault.group.color') }}</UiLabel>
        <VaultColorPicker v-model="form.color" />
      </div>
    </div>
  </UixModal>
</template>
