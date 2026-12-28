<script setup lang="ts">
import { liveQuery } from 'dexie'
import { ensurePhotoBlob } from '~/composables/useMedia'
import { canEditForay } from '~/composables/useNewFind'
import { countUpValue } from '~/utils/countUp'
import type { Photo } from '~/utils/db'

const { isForay } = useMode()
const router = useRouter()
const newName = ref('')
const forays = ref<Foray[]>([])
const stats = reactive({ forays: 0, finds: 0, photos: 0 })
const findCounts = ref<Record<string, number>>({})
const covers = ref<Record<string, string>>({})
const loaded = ref(false)
const starting = ref(false)
// The foray whose title dialog is open; the dialog lives outside the card menu so closing the menu doesn't unmount it.
const renaming = ref<Foray | null>(null)
const renameOpen = computed({ get: () => !!renaming.value, set: (v) => { if (!v) renaming.value = null } })
// The foray whose delete dialog is open; kept outside the card menu for the same reason.
const removing = ref<Foray | null>(null)
const removeOpen = computed({ get: () => !!removing.value, set: (v) => { if (!v) removing.value = null } })

const subs: { unsubscribe(): void }[] = []
const coverCache = new Map<string, { photoId: string; url: string }>()

const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 5) return { text: 'Up late?', emoji: '🌙' }
  if (h < 12) return { text: 'Good morning', emoji: '🌤️' }
  if (h < 18) return { text: 'Good afternoon', emoji: '🌿' }
  return { text: 'Good evening', emoji: '🌆' }
})

// Count-up animation for the stat badges.
const shown = reactive({ forays: 0, finds: 0, photos: 0 })
const reduceMotion = () => import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches
// One running animation per badge: a newer total replaces the old animation instead of fighting it.
const frames: Partial<Record<'forays' | 'finds' | 'photos', number>> = {}
function animateTo(key: 'forays' | 'finds' | 'photos', to: number) {
  cancelAnimationFrame(frames[key] ?? 0)
  const from = shown[key]
  if (reduceMotion() || from === to) {
    shown[key] = to
    return
  }
  const t0 = performance.now()
  const dur = 700
  const step = (t: number) => {
    shown[key] = countUpValue(from, to, t - t0, dur)
    if (t - t0 < dur) frames[key] = requestAnimationFrame(step)
  }
  frames[key] = requestAnimationFrame(step)
}
watch(() => stats.forays, (v) => animateTo('forays', v))
watch(() => stats.finds, (v) => animateTo('finds', v))
watch(() => stats.photos, (v) => animateTo('photos', v))

function syncCovers(rows: { forayId: string; photoId: string; blob: Blob }[], ids: Set<string>) {
  const next: Record<string, string> = {}
  for (const r of rows) {
    const hit = coverCache.get(r.forayId)
    if (hit && hit.photoId === r.photoId) {
      next[r.forayId] = hit.url
    } else {
      if (hit) URL.revokeObjectURL(hit.url)
      const url = URL.createObjectURL(r.blob)
      coverCache.set(r.forayId, { photoId: r.photoId, url })
      next[r.forayId] = url
    }
  }
  for (const [id, hit] of [...coverCache]) {
    if (!next[id] || !ids.has(id)) {
      URL.revokeObjectURL(hit.url)
      coverCache.delete(id)
    }
  }
  covers.value = next
}

onMounted(() => {
  const db = useDb()
  subs.push(
    liveQuery(() => db.forays.orderBy('startedAt').reverse().toArray()).subscribe({
      next: (rows) => {
        forays.value = rows
        loaded.value = true
      },
      error: (e) => console.error('forays query failed', e),
    }),
    liveQuery(async () => {
      const [fc, sc, pc, fs] = await Promise.all([db.forays.count(), db.specimens.count(), db.photos.count(), db.forays.toArray()])
      const counts: Record<string, number> = {}
      const cov: { forayId: string; photoId: string; blob: Blob }[] = []
      const fetch: Photo[] = []
      await Promise.all(
        fs.map(async (f) => {
          counts[f.id] = await db.specimens.where('forayId').equals(f.id).count()
          const all = await db.photos.where('forayId').equals(f.id).sortBy('capturedAt')
          // The cover is the foray's first photo; if it came from another device, fetch it and show one we have meanwhile.
          if (all[0] && !all[0].blob) fetch.push(all[0])
          const p = all.find((x) => x.blob instanceof Blob)
          if (p) cov.push({ forayId: f.id, photoId: p.id, blob: p.blob! })
        }),
      )
      return { fc, sc, pc, counts, cov, fetch, ids: fs.map((f) => f.id) }
    }).subscribe({
      next: (r) => {
        stats.forays = r.fc
        stats.finds = r.sc
        stats.photos = r.pc
        findCounts.value = r.counts
        syncCovers(r.cov, new Set(r.ids))
        r.fetch.forEach((p) => void ensurePhotoBlob(p))
      },
      error: (e) => console.error('stats query failed', e),
    }),
  )
})
onBeforeUnmount(() => {
  subs.forEach((s) => s.unsubscribe())
  Object.values(frames).forEach((f) => cancelAnimationFrame(f!))
  coverCache.forEach((h) => URL.revokeObjectURL(h.url))
  coverCache.clear()
})

async function createForay() {
  if (starting.value) return
  starting.value = true
  try {
    const row = await startForay(newName.value)
    newName.value = ''
    router.push(`/forays/${row.id}`)
  } finally {
    starting.value = false
  }
}

async function endForay(f: Foray) {
  const now = nowIso()
  await useDb().forays.update(f.id, { endedAt: now, updatedAt: now })
  await enqueue('forays', f.id)
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

// Cards without a photo get a scene icon and colour picked from their id, so a list of forays looks varied but stays put.
const SCENES = ['mdi-mushroom', 'mdi-pine-tree', 'mdi-leaf', 'mdi-bird', 'mdi-tree']
const TONES = ['green', 'warm', 'sky', 'berry'] as const
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
const sceneIcon = (id: string) => SCENES[hash(id) % SCENES.length]
const coverTone = (i: number) => TONES[i % TONES.length]
</script>

<template>
  <div class="fa-home">
    <section class="fa-hero fa-home__hero fa-pop-enter-active">
      <p class="fa-home__hello">{{ greeting.text }} <span aria-hidden="true">{{ greeting.emoji }}</span></p>
      <h1 class="fa-home__title">{{ isForay ? 'Ready to find some fungi?' : 'Time to sort your finds' }}</h1>

      <div class="fa-home__stats" aria-label="Your totals">
        <span class="fa-badge fa-home__stat"><v-icon icon="mdi-pine-tree" size="16" />{{ plural(shown.forays, 'foray') }}</span>
        <span class="fa-badge fa-home__stat"><v-icon icon="mdi-mushroom" size="16" />{{ plural(shown.finds, 'find') }}</span>
        <span class="fa-badge fa-home__stat"><v-icon icon="mdi-camera-outline" size="16" />{{ plural(shown.photos, 'photo') }}</span>
      </div>

      <div class="fa-home__start">
        <v-btn
          color="white"
          class="fa-fab fa-home__fab"
          :class="{ 'fa-home__fab--big': isForay }"
          icon
          :loading="starting"
          aria-label="Start foray"
          @click="createForay"
        >
          <v-icon icon="mdi-map-marker-path" :size="isForay ? 44 : 32" color="primary" />
        </v-btn>
        <span class="fa-home__fab-label">Start foray</span>
        <v-text-field
          v-model="newName"
          class="fa-home__name"
          placeholder="Title (optional, defaults to place and date)"
          aria-label="New foray title"
          hide-details
          density="comfortable"
          bg-color="surface"
          @keyup.enter="createForay"
        />
      </div>

      <div class="fa-home__join">
        <JoinForayDialog>
          <template #activator="{ props: act }">
            <v-btn v-bind="act" variant="tonal" color="white" rounded="xl" size="small" prepend-icon="mdi-account-multiple-plus">Join a shared foray</v-btn>
          </template>
        </JoinForayDialog>
        <PastForayDialog>
          <template #activator="{ props: act }">
            <v-btn v-bind="act" variant="tonal" color="white" rounded="xl" size="small" prepend-icon="mdi-calendar-clock">Log a past foray</v-btn>
          </template>
        </PastForayDialog>
      </div>

    </section>

    <OnboardingCard />

    <PendingJoinsCard />

    <RenameForayDialog v-if="renaming" v-model="renameOpen" :foray="renaming" />
    <DeleteForayDialog v-if="removing" v-model="removeOpen" :foray="removing" />

    <h2 v-if="forays.length" class="fa-home__section">Your forays</h2>

    <TransitionGroup v-if="forays.length" name="fa-list" tag="div" class="fa-home__list">
      <v-card
        v-for="(f, i) in forays"
        :key="f.id"
        :to="`/forays/${f.id}`"
        class="fa-card fa-tappable fa-home__card"
        :class="{ 'fa-home__card--compact': !isForay }"
        flat
      >
        <div class="fa-home__cover" :class="`fa-home__cover--${coverTone(i)}`">
          <img v-if="covers[f.id]" :src="covers[f.id]" alt="" class="fa-home__img" />
          <v-icon v-else :icon="sceneIcon(f.id)" size="44" class="fa-home__ph" />
          <span v-if="!f.endedAt" class="fa-home__live"><span class="fa-home__dot" />In progress</span>

          <v-menu location="bottom end">
            <template #activator="{ props }">
              <v-btn
                v-if="canEditForay(f)"
                v-bind="props"
                icon="mdi-dots-vertical"
                size="small"
                variant="flat"
                color="surface"
                class="fa-home__more"
                aria-label="Foray actions"
                @click.prevent.stop
              />
            </template>
            <v-list density="comfortable" rounded="lg">
              <v-list-item prepend-icon="mdi-pencil" title="Edit title" @click="renaming = f" />
              <v-list-item prepend-icon="mdi-delete" title="Delete foray" base-color="error" @click="removing = f" />
              <v-list-item v-if="!f.endedAt" prepend-icon="mdi-flag-checkered" title="End foray" @click="endForay(f)" />
            </v-list>
          </v-menu>
        </div>
        <div class="fa-home__body">
          <div class="fa-home__name-row">{{ f.name }}</div>
          <div class="fa-home__meta">
            <span class="fa-badge"><v-icon icon="mdi-mushroom" size="14" />{{ plural(findCounts[f.id] ?? 0, 'find') }}</span>
            <span v-if="f.shared" class="fa-badge"><v-icon icon="mdi-account-group" size="14" />{{ f.shared.role === 'owner' ? 'Shared' : f.shared.ownerName ? `With ${f.shared.ownerName}` : 'Joined' }}</span>
            <span class="fa-home__date">{{ fmtDate(f.startedAt) }}<template v-if="f.endedAt"> · ended</template></span>
          </div>
        </div>
      </v-card>
    </TransitionGroup>

    <div v-else-if="loaded" class="fa-home__empty fa-pop-enter-active">
      <svg viewBox="0 0 200 150" class="fa-home__art" aria-hidden="true">
        <ellipse cx="100" cy="132" rx="82" ry="12" fill="currentColor" opacity="0.12" />
        <path d="M30 128c10-26 18-26 28 0M150 128c8-20 16-20 24 0" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.35" />
        <rect x="88" y="78" width="24" height="50" rx="12" fill="#fff" stroke="currentColor" stroke-width="3" />
        <path d="M44 84c0-34 25-54 56-54s56 20 56 54c0 6-6 9-12 9H56c-6 0-12-3-12-9z" fill="rgb(var(--v-theme-primary))" />
        <circle cx="76" cy="62" r="8" fill="#fff" opacity="0.85" />
        <circle cx="112" cy="50" r="6" fill="#fff" opacity="0.85" />
        <circle cx="132" cy="72" r="5" fill="#fff" opacity="0.85" />
        <circle cx="94" cy="104" r="2.5" fill="currentColor" /><circle cx="106" cy="104" r="2.5" fill="currentColor" />
        <path d="M95 112q5 5 10 0" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" fill="none" />
      </svg>
      <h2 class="fa-home__empty-title">Your trail map is blank</h2>
      <p class="fa-home__empty-text">Tap the big trail button above to start your first foray. 🍄</p>
    </div>
  </div>
</template>

<style scoped>
.fa-home { max-width: 640px; margin: 0 auto; }
.fa-home__hero { border-radius: var(--fa-radius); padding: 20px 18px 22px; text-align: center; box-shadow: var(--fa-shadow); }
.fa-home__hello { margin: 0; font-weight: 600; opacity: 0.92; }
.fa-home__title { margin: 4px 0 14px; font-size: 1.5rem; line-height: 1.2; font-weight: 800; }
.fa-home__stats { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 18px; }
.fa-home__stat { background: rgba(255, 255, 255, 0.22); color: #fff; font-variant-numeric: tabular-nums; }
.fa-home__start { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.fa-home__fab { width: 88px !important; height: 88px !important; animation: fa-home-breathe 2.8s ease-in-out infinite; }
.fa-home__fab--big { width: 112px !important; height: 112px !important; }
.fa-home__fab-label { font-weight: 800; font-size: 1.05rem; }
.fa-home__name { width: 100%; max-width: 340px; text-align: left; }
.fa-home__name :deep(.v-field) { border-radius: 999px; }
.fa-home__join { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 8px; }
@keyframes fa-home-breathe { 50% { transform: scale(1.05); } }

.fa-home__section { margin: 22px 4px 10px; font-size: 1.1rem; font-weight: 800; }
.fa-home__list { display: grid; gap: 14px; grid-template-columns: 1fr; }
@media (min-width: 560px) { .fa-home__list { grid-template-columns: 1fr 1fr; } }
.fa-home__card { overflow: hidden; }
.fa-home__cover {
  position: relative; height: 130px; display: grid; place-items: center; color: rgba(255, 255, 255, 0.85);
  background: var(--fa-hero-gradient);
}
.fa-home__card--compact .fa-home__cover { height: 84px; }
.fa-home__cover--warm { background: var(--fa-hero-gradient-warm); }
.fa-home__cover--sky { background: var(--fa-hero-gradient-sky); }
.fa-home__cover--berry { background: var(--fa-hero-gradient-berry); }
.fa-home__img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.fa-home__ph { filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.2)); }
.fa-home__live {
  position: absolute; left: 10px; top: 10px; display: inline-flex; align-items: center; gap: 6px;
  padding: 3px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700;
  background: rgba(var(--v-theme-surface), 0.92); color: rgb(var(--v-theme-primary));
}
.fa-home__dot { width: 8px; height: 8px; border-radius: 50%; background: rgb(var(--v-theme-primary)); animation: fa-home-blink 1.4s infinite; }
@keyframes fa-home-blink { 50% { opacity: 0.25; } }
.fa-home__more { position: absolute; right: 8px; top: 8px; }
.fa-home__body { padding: 12px 14px 14px; }
.fa-home__name-row { font-weight: 800; font-size: 1.05rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fa-home__meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }
.fa-home__date { font-size: 0.8rem; opacity: 0.7; }

@media (min-width: 960px) {
  .fa-home { max-width: none; }
  .fa-home__hero {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'hello start' 'title start' 'stats start' 'stats join';
    align-content: center; column-gap: 40px; padding: 32px 40px; text-align: left;
  }
  .fa-home__hello { grid-area: hello; align-self: end; }
  .fa-home__title { grid-area: title; font-size: 2.1rem; margin: 6px 0 18px; }
  .fa-home__stats { grid-area: stats; justify-content: flex-start; margin-bottom: 0; align-self: start; }
  .fa-home__start { grid-area: start; flex-direction: row; align-items: center; gap: 16px; }
  .fa-home__join { grid-area: join; justify-self: end; margin-top: 8px; }
  .fa-home__fab-label { order: 1; font-size: 1.15rem; }
  .fa-home__name { order: 2; width: 300px; max-width: 300px; }
  .fa-home__section { margin: 32px 4px 14px; font-size: 1.3rem; }
  .fa-home__list { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }
  .fa-home__cover { height: 160px; }
  .fa-home__card--compact .fa-home__cover { height: 100px; }
}
@media (min-width: 960px) and (max-width: 1279.98px) {
  .fa-home__hero { grid-template-columns: 1fr; grid-template-areas: 'hello' 'title' 'stats' 'start' 'join'; }
  .fa-home__start { margin-top: 20px; flex-wrap: wrap; }
}
@media (prefers-reduced-motion: reduce) { .fa-home__fab, .fa-home__dot { animation: none; } }

.fa-home__empty { text-align: center; padding: 28px 12px; color: rgb(var(--v-theme-primary)); }
.fa-home__art { width: 200px; max-width: 70%; height: auto; }
.fa-home__empty-title { margin: 6px 0 4px; color: rgb(var(--v-theme-on-background)); font-weight: 800; }
.fa-home__empty-text { margin: 0; color: rgb(var(--v-theme-on-background)); opacity: 0.7; }
</style>
