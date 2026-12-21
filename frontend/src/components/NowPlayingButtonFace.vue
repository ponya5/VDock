<script setup lang="ts">
/**
 * DL-129: face for `action.type === 'now_playing'` — a two-cell track card
 * fed by the SMTC monitor (useNowPlaying). Art left, title/artist right,
 * a state line, and a progress bar when the app reports a duration.
 * The press itself is intercepted upstream (media_play_pause toggle) —
 * this component is display only.
 */
import NowPlayingProgress from '@/components/NowPlayingProgress.vue'
import { computed, ref, watch } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  nowPlayingIcon,
  nowPlayingSourceLabel,
  useNowPlaying,
} from '@/services/nowPlaying'

const props = defineProps<{ compact?: boolean; layoutEdit?: boolean }>()

const { track, playing, available, artUrl, accessDenied } = useNowPlaying()

const artFailed = ref(false)
watch(artUrl, () => { artFailed.value = false })

// Site-aware label/icon: "YouTube" + its logo beats "chrome.exe" + a note
// when the backend has attributed the session to a site.
const sourceLabel = computed(() => nowPlayingSourceLabel(track.value))
const brandIcon = computed(() => nowPlayingIcon(track.value))
const brandClass = computed(() =>
  track.value?.site ? `is-${track.value.site.toLowerCase()}` : '')

const stateText = computed(() => {
  if (available.value === false) return 'No media session'
  if (!track.value && accessDenied.value.length) {
    return `Allow VDock access to ${accessDenied.value.join(' and ')} in Mac Automation settings`
  }
  if (!track.value) return 'Nothing playing'
  return playing.value ? 'Playing' : 'Paused'
})
</script>

<template>
  <div class="np-face" :class="{ compact: props.compact }">
   <div class="np-inner">
    <template v-if="track">
      <div class="np-art" :class="{ 'is-paused': !playing }">
        <img v-if="artUrl && !artFailed" :src="artUrl" alt="" class="np-art-img" @error="artFailed = true" />
        <FontAwesomeIcon v-else :icon="brandIcon || ['fas', 'music']" class="np-art-fallback np-brand" :class="brandClass" />
      </div>
      <div class="np-meta">
        <span class="np-title">{{ track.title }}</span>
        <span class="np-artist">{{ [track.artist, sourceLabel].filter(Boolean).join(' · ') }}</span>
        <span class="np-state">
          <FontAwesomeIcon :icon="['fas', playing ? 'pause' : 'play']" />
          {{ stateText }}
        </span>
        <NowPlayingProgress :track="track" :disabled="layoutEdit" />
      </div>
    </template>
    <template v-else>
      <div class="np-empty">
        <span class="np-record" aria-hidden="true"></span>
        <span>{{ stateText }}</span>
      </div>
    </template>
   </div>
  </div>
</template>

<style scoped>
.np-face {
  width: 100%;
  height: 100%;
  /* DL-165: the card measures itself, so the art and text grow with the button. */
  container-type: size;
}

.np-inner {
  display: flex;
  align-items: center;
  gap: clamp(10px, 3cqh, 28px);
  width: 100%;
  height: 100%;
  padding: 6px 8px;
  box-sizing: border-box;
  overflow: hidden;
  text-align: left;
}

.np-art {
  position: relative;
  flex: none;
  width: clamp(40px, min(40cqw, 84cqh), 560px);
  aspect-ratio: 1;
  border-radius: clamp(8px, 3cqh, 20px);
  overflow: hidden;
  background: rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
}

.np-art.is-paused { opacity: 0.65; }

.np-art-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.np-art-fallback {
  font-size: clamp(1.4em, 12cqh, 5em);
  opacity: 0.5;
}

.np-brand { opacity: 0.9; }
.np-brand.is-youtube { color: #ff4a45; }
.np-brand.is-spotify { color: #1db954; }
.np-brand.is-twitch { color: #9146ff; }

.np-meta {
  display: flex;
  flex-direction: column;
  gap: clamp(2px, 1cqh, 8px);
  min-width: 0;
  flex: 1;
}

.np-title {
  font-weight: 700;
  font-size: clamp(0.92em, 8cqh, 3.6em);
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.np-artist {
  font-size: clamp(0.78em, 5.6cqh, 2.4em);
  opacity: 0.78;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.np-state {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: clamp(0.66em, 4cqh, 1.5em);
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  opacity: 0.7;
}

.np-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  flex-direction: column;
  font-size: clamp(12px, min(7cqh, 5cqw), 24px);
  opacity: 0.85;
  line-height: 1.2;
}

/* Grooves behind the source glyph when the player supplies no cover. */
.np-record, .np-art:has(.np-art-fallback) {
  border-radius: 50%;
  background:
    radial-gradient(circle, #141e27 3%, #bbd3ba 4% 26%, transparent 27%),
    repeating-radial-gradient(circle, #e0eef016 0 1px, transparent 1px 3px),
    conic-gradient(from 35deg, #10171c, #405057 15%, #10171c 30% 50%, #405057 65%, #10171c 80%);
  box-shadow: inset 0 0 0 1px #e4f9ff36, 0 4px 12px #0b141b66;
}
.np-record { width: min(50cqh, 54cqw, 164px); aspect-ratio: 1; }
.np-art:has(.np-art-fallback) .np-brand {
  padding: 4%;
  background: #121e24;
  border-radius: 50%;
}
@container (max-height: 84px) {
  .np-empty { flex-direction: row; }
  .np-record { width: min(38cqh, 20cqw); }
}

@container (min-height: 144px) {
  .np-title { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
}

/* Tall / square cards: the art takes the top, big and centred, with the text below it. */
@container (max-aspect-ratio: 1/1) and (min-height: 180px) {
  .np-inner { flex-direction: column; justify-content: center; text-align: center; }
  .np-art { width: min(82cqw, 49cqh, 100cqh - 122px); }
  .np-meta { flex: none; align-items: center; width: 100%; }
  .np-title, .np-artist { max-width: 100%; }
  .np-state { justify-content: center; }
  .np-progress { max-width: 80%; }
}

/* A wide merged key has room for more than a scaled-down caption. */
@container (min-width: 300px) and (min-height: 140px) {
  .np-inner { gap: clamp(14px, 3cqw, 36px); padding-inline: clamp(10px, 3cqw, 28px); }
  .np-title { font-size: clamp(18px, min(6cqw, 11cqh), 48px); }
  .np-artist { font-size: clamp(14px, min(4cqw, 7cqh), 28px); }
  .np-state { font-size: clamp(12px, 5cqh, 18px); }
  .np-progress { margin-top: 7px; max-width: min(88%, 560px); }
}

@container (max-height: 114px) {
  .np-inner { gap: 6px; padding: 2px 5px; }
  .np-state { display: none; }
  .np-title { font-size: clamp(12px, 4cqw, 14px); }
  .np-artist { font-size: clamp(10px, 4cqw, 12px); }
  .np-art { width: min(30cqw, 70cqh); }
}
@container (max-height: 78px) {
  .np-meta { gap: 0; }
  .np-artist { display: none; }
}
@container (max-width: 145px) {
  .np-art { display: none; }
  .np-title { font-size: clamp(12px, 4cqw, 14px); }
}
@container (min-width: 260px) and (max-width: 460px) and (min-height: 210px) and (aspect-ratio > 1/1) {
  .np-inner { display: grid; grid-template-columns: 33% 1fr; grid-template-rows: auto 48px; align-content: center; gap: 12px; }
  .np-meta { display: contents; }
  .np-art { width: 100%; grid-area: 1 / 1; }
  .np-title, .np-artist, .np-state { grid-area: 1 / 2; }
  .np-title { font-size: clamp(16px, 5cqw, 18px); align-self: start; }
  .np-artist { margin-top: 20px; }
  .np-state { align-self: end; }
  .np-progress { grid-column: 1 / -1; max-width: none; }
}
.compact .np-artist { display: none; }
</style>
