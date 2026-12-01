<script setup lang="ts">
import { Copy, ExternalLink, Eye, EyeOff, GripVertical, Pencil, Trash2 } from '@lucide/vue'
import type { VaultEntry, VaultField } from '~/lib/vault/types'

const props = defineProps<{ entry: VaultEntry; sortable?: boolean }>()
const emit = defineEmits<{
  open: []
  edit: []
  remove: []
}>()

const vault = useVaultStore()
const { locale } = useI18n()

// Every non-empty field is shown, with no cap: the card is the entry's summary,
// and a record whose sixth field is the one that matters must not hide it.
// `__` keys are the import metadata namespace leaking into old records, not
// user fields.
const fields = computed(() => props.entry.fields.filter((f) => f.value.trim() !== '' && !f.key.startsWith('__')))

// Secret is whatever the record or the format says it is; a legacy key import
// has that flag set by the migration instead of a kind check here.
const isSecret = (field: VaultField) => field.secret

// Copy-all drops every visible field as one `label: value` line, using the
// field's alias when it has one so the result stays readable outside the app.
const copyAll = computed(() => fields.value.map((f) => `${f.alias?.trim() || f.key}: ${f.value}`).join('\n'))

// Reveal state is per row, so reading one password does not expose the rest.
const revealed = ref<Record<number, boolean>>({})

const formatName = computed(() => (props.entry.typeId ? (vault.types.find((x) => x.id === props.entry.typeId)?.name ?? '') : ''))

// dayjs ships `en` and `zh-cn` (see the infra module defaults), not the i18n
// locale codes, so map before formatting.
const dayjs = useDayjs()
const updated = computed(() => {
  const lang = locale.value.startsWith('zh') ? 'zh-cn' : 'en'
  return dayjs(props.entry.updatedAt).locale(lang).fromNow()
})
</script>

<template>
  <div class="@container cursor-pointer rounded-xl border bg-card p-4" @click="emit('open')">
    <div class="mb-2.5 flex items-center gap-2">
      <!-- Actions lead the top bar; the handle is the only drag origin, so a
           card swipe on a phone must still scroll the board. -->
      <div class="flex shrink-0 items-center gap-0.5">
        <span
          v-if="sortable"
          class="entry-grip grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:text-foreground active:cursor-grabbing"
          :title="$t('vault.space.reorder')"
          @mousedown.prevent
          @click.stop
        >
          <GripVertical class="size-3.5" />
        </span>
        <span v-if="fields.length" @click.stop>
          <UixCopyable :text="copyAll" :title="$t('vault.copyAll')" class="size-7 justify-center">
            <Copy class="size-3.5" />
          </UixCopyable>
        </span>
        <a
          v-if="entry.url"
          :href="entry.url"
          target="_blank"
          rel="noopener noreferrer"
          class="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          @click.stop
        >
          <ExternalLink class="size-3.5" />
        </a>
        <UiButton variant="ghost" size="icon" class="size-7" @click.stop="emit('edit')">
          <Pencil class="size-3.5" />
        </UiButton>
        <UiButton variant="ghost" size="icon" class="size-7" @click.stop="emit('remove')">
          <Trash2 class="size-3.5" />
        </UiButton>
      </div>
      <!-- Same row as the actions; dropped once the card is too narrow to hold
           both, instead of forcing a second line. -->
      <span class="ml-auto hidden truncate text-xs text-muted-foreground @min-[17rem]:inline">{{ updated }}</span>
    </div>

    <p v-if="formatName" class="truncate text-xs font-medium text-muted-foreground">{{ formatName }}</p>

    <dl v-if="fields.length" class="mt-2.5 space-y-1.5 text-sm">
      <div v-for="(field, i) in fields" :key="`${field.key}-${i}`" class="flex items-center gap-1.5">
        <dt class="w-20 shrink-0 truncate text-xs text-muted-foreground">{{ field.key }}</dt>
        <dd
          class="min-w-0 flex-1 truncate"
          :class="isSecret(field) ? 'font-mono text-xs sm:text-sm' : ''"
          :title="isSecret(field) && !revealed[i] ? '' : field.value"
        >
          {{ isSecret(field) && !revealed[i] ? '••••••••' : field.value }}
        </dd>
        <UiButton
          v-if="isSecret(field)"
          variant="ghost"
          size="icon"
          class="size-7"
          :title="revealed[i] ? $t('vault.hide') : $t('vault.reveal')"
          @click.stop="revealed[i] = !revealed[i]"
        >
          <EyeOff v-if="revealed[i]" class="size-3.5" />
          <Eye v-else class="size-3.5" />
        </UiButton>
        <span @click.stop>
          <UixCopyable :text="field.value" :title="$t('vault.copy')" class="size-7 justify-center">
            <Copy class="size-3.5" />
          </UixCopyable>
        </span>
      </div>
    </dl>
  </div>
</template>
