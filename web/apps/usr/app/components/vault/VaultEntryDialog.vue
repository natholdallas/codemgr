<script setup lang="ts">
import { Plus, X } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { PROTOTYPE_KEYS } from '~/lib/vault/types'
import type { VaultEntry, VaultField, VaultRecordType } from '~/lib/vault/types'

const props = defineProps<{
  entry: VaultEntry | null
  defaultSpaceId?: string
}>()
const open = defineModel<boolean>('open', { default: false })
const vault = useVaultStore()

const form = reactive({
  spaceId: '',
  group: '',
  fields: [] as VaultField[],
  typeId: '',
  notes: '',
  url: '',
})
const saving = ref(false)

// The format the record follows, if any. Its field keys and secret flags are
// authoritative while selected.
const activeType = computed(() => vault.types.find((t) => t.id === form.typeId) ?? null)
// A record whose format was deleted keeps its values but must be editable as a
// free-form record again.
const formatMissing = computed(() => !!props.entry?.typeId && !form.typeId)

const NO_FORMAT = '__none__'

// Groups already known in the selected space, offered as suggestions so a new
// record joins an existing group instead of creating a near-duplicate.
const groupOptions = computed(() => {
  const seen = new Set<string>()
  const space = vault.spaces.find((s) => s.id === form.spaceId)
  for (const group of space?.groups ?? []) seen.add(group.name)
  for (const entry of vault.entries) {
    if (entry.spaceId !== form.spaceId || !entry.group) continue
    seen.add(entry.group)
  }
  return [...seen].sort((a, b) => a.localeCompare(b))
})

function setSpace(value: unknown) {
  form.spaceId = String(value)
}

function setFormat(value: unknown) {
  form.typeId = value === NO_FORMAT ? '' : String(value)
}

function defaults(): VaultField[] {
  return [
    { key: 'username', value: '', secret: false },
    { key: 'password', value: '', secret: true },
  ]
}

// Rebuild the field list from a format, keeping whatever the user already
// typed under matching keys.
function applyType(type: VaultRecordType) {
  const previous = new Map(form.fields.map((f) => [f.key.toLowerCase(), f]))
  form.fields = type.fields.map((f) => {
    const prev = previous.get(f.key.toLowerCase())
    return {
      key: f.key,
      value: prev?.value ?? '',
      secret: f.secret,
      ...(prev?.alias ? { alias: prev.alias } : {}),
    }
  })
}

watch(open, (isOpen) => {
  if (!isOpen) return
  const spaceId = props.entry?.spaceId ?? props.defaultSpaceId ?? vault.spaces[0]?.id ?? ''
  form.spaceId = vault.spaces.some((s) => s.id === spaceId) ? spaceId : (vault.spaces[0]?.id ?? '')
  form.group = props.entry?.group ?? ''
  form.fields = props.entry ? props.entry.fields.map((f) => ({ ...f })) : defaults()
  form.notes = props.entry?.notes ?? ''
  form.url = props.entry?.url ?? ''
  const typeId = props.entry?.typeId ?? ''
  form.typeId = vault.types.some((t) => t.id === typeId) ? typeId : ''
})

watch(
  () => form.typeId,
  (id) => {
    const type = vault.types.find((t) => t.id === id)
    if (type) applyType(type)
  },
)

// Rejects what the TOML layer and the store cannot round-trip: empty keys,
// duplicate keys, the `_` metadata namespace and prototype-poisoning names.
function invalid(): string | null {
  if (!form.spaceId) return $t('vault.entry.space')
  const keys = form.fields.map((f) => f.key.trim())
  if (keys.some((k) => !k)) return $t('vault.entry.field.key')
  const lower = keys.map((k) => k.toLowerCase())
  if (new Set(lower).size !== lower.length) return $t('vault.field.duplicate')
  if (keys.some((k) => k.startsWith('_') || PROTOTYPE_KEYS.includes(k))) return $t('vault.field.invalid')
  return null
}

async function save() {
  const problem = invalid()
  if (problem) {
    toast.warning(problem)
    return
  }
  saving.value = true
  try {
    const payload = {
      spaceId: form.spaceId,
      group: form.group,
      fields: form.fields
        .filter((f) => f.key.trim())
        .map((f) => ({
          key: f.key.trim(),
          value: f.value,
          secret: f.secret,
          ...(f.alias?.trim() ? { alias: f.alias.trim() } : {}),
        })),
      typeId: form.typeId || undefined,
      notes: form.notes,
      url: form.url,
    }
    if (props.entry) await vault.$updateEntry(props.entry.id, payload)
    else await vault.$addEntry(payload)
    open.value = false
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UixModal
    v-model:open="open"
    :title="entry ? $t('vault.entry.edit') : $t('vault.entry.new')"
    :loading="saving"
    class="sm:max-w-2xl"
    @cancel="open = false"
    @confirm="save"
  >
    <div class="space-y-4">
      <div class="grid gap-3 sm:grid-cols-3">
        <div class="space-y-1.5">
          <UiLabel for="entry-space">{{ $t('vault.entry.space') }}</UiLabel>
          <UiSelect :model-value="form.spaceId" @update:model-value="setSpace">
            <UiSelectTrigger id="entry-space" class="w-full">
              <UiSelectValue :placeholder="$t('vault.entry.space')" />
            </UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem v-for="space in vault.spaces" :key="space.id" :value="space.id">{{ space.name }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
        </div>
        <div class="space-y-1.5">
          <UiLabel for="entry-group">{{ $t('vault.entry.group') }}</UiLabel>
          <VaultGroupSelect id="entry-group" v-model="form.group" :options="groupOptions" :placeholder="$t('vault.group.none')" />
        </div>
        <div class="space-y-1.5">
          <UiLabel for="entry-format">{{ $t('vault.entry.format') }}</UiLabel>
          <UiSelect :model-value="form.typeId || NO_FORMAT" @update:model-value="setFormat">
            <UiSelectTrigger id="entry-format" class="w-full">
              <UiSelectValue :placeholder="$t('vault.entry.format.none')" />
            </UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem :value="NO_FORMAT">{{ $t('vault.entry.format.none') }}</UiSelectItem>
              <UiSelectItem v-for="type in vault.types" :key="type.id" :value="type.id">{{ type.name }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
        </div>
        <div class="space-y-1.5 sm:col-span-3">
          <UiLabel>{{ $t('vault.entry.url') }}</UiLabel>
          <UiInput v-model="form.url" placeholder="https://" />
        </div>
      </div>

      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <UiLabel>{{ $t('vault.entry.fields') }}</UiLabel>
          <UiButton v-if="!activeType" variant="ghost" size="sm" @click="form.fields.push({ key: '', value: '', secret: false })">
            <Plus class="size-3.5" />
            {{ $t('vault.entry.field.add') }}
          </UiButton>
        </div>

        <p v-if="activeType" class="text-xs text-muted-foreground">{{ $t('vault.entry.format.hint') }}</p>
        <p v-else-if="formatMissing" class="text-xs text-muted-foreground">{{ $t('vault.entry.format.missing') }}</p>

        <div v-for="(field, i) in form.fields" :key="i" class="flex items-center gap-2">
          <UiInput v-model="field.key" class="w-24 shrink-0 sm:w-32" :placeholder="$t('vault.entry.field.key')" :disabled="!!activeType" />
          <UiInput v-model="field.alias" class="w-20 shrink-0 sm:w-28" :placeholder="$t('vault.entry.field.alias')" />
          <UiInput
            v-model="field.value"
            class="min-w-0 flex-1"
            :type="field.secret ? 'password' : 'text'"
            :placeholder="$t('vault.entry.field.value')"
          />
          <UiSwitch v-model="field.secret" :title="$t('vault.entry.field.secret')" :disabled="!!activeType" />
          <UiButton v-if="!activeType" variant="ghost" size="icon" class="shrink-0" @click="form.fields.splice(i, 1)">
            <X class="size-4" />
          </UiButton>
        </div>
      </div>

      <div class="space-y-1.5">
        <UiLabel for="entry-notes">{{ $t('vault.entry.notes') }}</UiLabel>
        <UiTextarea id="entry-notes" v-model="form.notes" rows="3" />
      </div>
    </div>
  </UixModal>
</template>
