<script setup lang="ts">
import { GripVertical, Search, Trash2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { VueDraggable } from 'vue-draggable-plus'
import { ALL_SPACES } from '~/stores/vault'
import { vaultIcon } from '~/lib/vault/icons'
import type { VaultEntry, VaultIcon } from '~/lib/vault/types'

definePageMeta({
  name: 'index',
  middleware: 'vault',
})

const vault = useVaultStore()
const { openEntry } = useVaultDialogs()
const { filteredEntries, query, activeTypeId, sort } = storeToRefs(vault)

interface EntryGroup {
  key: string
  // The stored group label; empty means the ungrouped bucket.
  group: string
  label: string
  spaceId: string
  spaceName: string
  spaceColor: string
  icon?: VaultIcon
  color?: string
  entries: VaultEntry[]
}

// Sidebar position of a space, so "All items" clusters every space's groups in
// the order the sidebar shows them.
const spaceRank = computed(() => new Map(vault.spaces.map((space, i) => [space.id, i])))

// Explicit group order per space. A label the space never listed sorts after
// the ones it did, then alphabetically.
const groupRank = computed(() => {
  const rank = new Map<string, number>()
  for (const space of vault.spaces) space.groups.forEach((group, i) => rank.set(`${space.id}::${group.name}`, i))
  return rank
})

// Heading metadata keyed the same way as the sections, so a group carries its
// icon/tint wherever it is rendered.
const groupMeta = computed(() => {
  const map = new Map<string, { icon?: VaultIcon; color?: string }>()
  for (const space of vault.spaces) {
    for (const group of space.groups) map.set(`${space.id}::${group.name}`, group)
  }
  return map
})

// Groups belong to a space: two spaces may each keep their own `apple` card.
const groups = computed<EntryGroup[]>(() => {
  const byKey = new Map<string, EntryGroup>()
  for (const entry of filteredEntries.value) {
    const key = `${entry.spaceId}::${entry.group}`
    let group = byKey.get(key)
    if (!group) {
      const space = vault.spaces.find((s) => s.id === entry.spaceId)
      const meta = groupMeta.value.get(key)
      group = {
        key,
        group: entry.group,
        label: entry.group || $t('vault.group.none'),
        spaceId: entry.spaceId,
        spaceName: space?.name ?? '',
        spaceColor: space?.color ?? '',
        icon: meta?.icon,
        color: meta?.color,
        entries: [],
      }
      byKey.set(key, group)
    }
    group.entries.push(entry)
  }
  const ranks = groupRank.value
  const spaces = spaceRank.value
  const rankOf = (g: EntryGroup) => ranks.get(g.key) ?? Number.MAX_SAFE_INTEGER
  // Ungrouped last, then space order, then the space's own group order:
  // grouped records are the ones the user organized on purpose.
  return [...byKey.values()].sort(
    (a, b) =>
      Number(!a.group) - Number(!b.group) ||
      (spaces.get(a.spaceId) ?? 0) - (spaces.get(b.spaceId) ?? 0) ||
      rankOf(a) - rankOf(b) ||
      a.label.localeCompare(b.label),
  )
})

// The draggable list owns its own array: mutating the derived `groups` view
// would fight the store on every save.
const orderedGroups = ref<EntryGroup[]>([])
watch(
  groups,
  (list) => {
    orderedGroups.value = list.map((group) => ({ ...group, entries: [...group.entries] }))
  },
  { immediate: true },
)

// A filtered list cannot express a whole order, so dragging is only offered on
// the unfiltered manual view.
const canDragCards = computed(() => sort.value === 'manual' && !query.value.trim() && !activeTypeId.value)
// Group order is stored per space, which "All items" cannot express.
const canDragGroups = computed(() => vault.activeSpaceId !== ALL_SPACES && !query.value.trim() && !activeTypeId.value)

async function commitEntryOrder(group: EntryGroup) {
  try {
    await vault.$reorderEntries(
      group.spaceId,
      group.group,
      group.entries.map((entry) => entry.id),
    )
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err))
  }
}

async function commitGroupOrder() {
  const spaceId = vault.activeSpaceId
  if (spaceId === ALL_SPACES) return
  try {
    await vault.$reorderGroups(
      spaceId,
      orderedGroups.value.filter((group) => group.spaceId === spaceId && group.group).map((group) => group.group),
    )
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err))
  }
}

const detail = ref<VaultEntry | null>(null)
const detailOpen = ref(false)
const removing = ref<VaultEntry | null>(null)

const groupOpen = ref(false)
const groupTarget = ref<{ spaceId: string; name: string; icon?: VaultIcon; color?: string } | null>(null)

function openDetail(entry?: VaultEntry) {
  if (!entry) return
  detail.value = entry
  detailOpen.value = true
}

function openGroupEdit(group: EntryGroup) {
  groupTarget.value = { spaceId: group.spaceId, name: group.group, icon: group.icon, color: group.color }
  groupOpen.value = true
}

async function removeEntry() {
  if (!removing.value) return
  await vault.$removeEntry(removing.value.id)
  removing.value = null
  detailOpen.value = false
}
</script>

<template>
  <ComCtl scroll>
    <div class="p-3 select-none sm:p-4">
      <VaultEmpty v-if="!vault.entries.length" @new="openEntry()" />

      <UiEmpty v-else-if="!filteredEntries.length" class="mx-auto mt-10 max-w-md border-dashed">
        <UiEmptyHeader>
          <UiEmptyMedia variant="icon">
            <Search class="size-6" />
          </UiEmptyMedia>
          <UiEmptyTitle>{{ $t('vault.empty.title') }}</UiEmptyTitle>
          <UiEmptyDescription>{{ $t('vault.search') }}</UiEmptyDescription>
        </UiEmptyHeader>
      </UiEmpty>

      <div v-else>
        <!-- forceFallback: a native HTML5 drag swallows wheel events, so the
             board cannot be scrolled mid-drag; the fallback uses mouse events,
             which leave the wheel alone. fallbackOnBody keeps the clone visible
             when it leaves this list. -->
        <VueDraggable
          v-model="orderedGroups"
          :animation="150"
          handle=".group-grip"
          :delay="250"
          :delay-on-touch-only="true"
          :force-fallback="true"
          fallback-on-body
          ghost-class="opacity-40"
          :disabled="!canDragGroups"
          class="space-y-2"
          @end="commitGroupOrder"
        >
          <section v-for="group in orderedGroups" :key="group.key" class="rounded-xl border bg-muted/20 p-3">
            <header class="mb-3 flex items-center gap-2.5">
              <!-- The handle is the only drag origin: a section swipe on a phone
                   must still scroll the board. -->
              <span
                v-if="group.group && canDragGroups"
                class="group-grip grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:text-foreground active:cursor-grabbing"
                :title="$t('vault.space.reorder')"
                @mousedown.prevent
                @click.stop
              >
                <GripVertical class="size-4" />
              </span>
              <!-- The heading owns the icon now; cards carry fields only. -->
              <span
                v-if="group.icon"
                class="grid size-8 shrink-0 place-items-center rounded-lg"
                :style="{
                  backgroundColor: `color-mix(in srgb, ${group.color || group.spaceColor} 16%, transparent)`,
                  color: group.color || group.spaceColor,
                }"
              >
                <component :is="vaultIcon(group.icon)" class="size-4" />
              </span>
              <!-- The title is the edit entry point for custom groups; the
                   tooltip says so, so no separate pencil button is needed. -->
              <button
                v-if="group.group"
                type="button"
                class="min-w-0 truncate text-left text-base font-semibold transition-colors hover:text-primary"
                :title="$t('vault.group.edit')"
                @click="openGroupEdit(group)"
              >
                {{ group.label }}
              </button>
              <h2 v-else class="min-w-0 truncate text-base font-semibold">{{ group.label }}</h2>
              <UiBadge variant="secondary" class="font-normal">{{ group.entries.length }}</UiBadge>
              <span v-if="vault.activeSpaceId === ALL_SPACES" class="ml-auto flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                <span class="size-2 shrink-0 rounded-full" :style="{ backgroundColor: group.spaceColor }" />
                <span class="truncate">{{ group.spaceName }}</span>
              </span>
            </header>
            <!-- Same wheel/fallback reason as the group list above. -->
            <VueDraggable
              v-model="group.entries"
              :animation="150"
              handle=".entry-grip"
              :delay="250"
              :delay-on-touch-only="true"
              :force-fallback="true"
              fallback-on-body
              ghost-class="opacity-40"
              :disabled="!canDragCards"
              class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
              @end="commitEntryOrder(group)"
            >
              <VaultEntryCard
                v-for="entry in group.entries"
                :key="entry.id"
                :entry="entry"
                :sortable="canDragCards"
                @open="openDetail(entry)"
                @edit="openEntry(entry)"
                @remove="removing = entry"
              />
            </VueDraggable>
          </section>
        </VueDraggable>
        <p class="mt-3 text-center text-xs text-muted-foreground">
          {{ $t('vault.entries', { count: filteredEntries.length }) }}
        </p>
      </div>
    </div>

    <template #modals>
      <VaultEntryDetail v-model:open="detailOpen" :entry="detail" @edit="openEntry(detail)" @remove="removing = detail" />
      <UixModal
        :open="!!removing"
        :title="$t('vault.entry.delete')"
        :description="$t('vault.entry.delete.desc')"
        @cancel="removing = null"
        @confirm="removeEntry"
      >
        <p class="flex items-center gap-2 text-sm text-muted-foreground">
          <Trash2 class="size-4" />
          {{ removing?.group || $t('vault.group.none') }}
        </p>
      </UixModal>
      <VaultGroupDialog v-model:open="groupOpen" :space-id="groupTarget?.spaceId ?? ''" :group="groupTarget" />
    </template>
  </ComCtl>
</template>
