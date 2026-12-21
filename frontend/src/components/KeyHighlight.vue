<template>
  <span class="key-highlight" :class="{ animated }" :data-highlight="highlight.mode"
    :style="{ '--highlight-color': highlight.color }" aria-hidden="true" />
</template>

<script setup lang="ts">
import type { ButtonHighlight } from '@/types'
defineProps<{ highlight: ButtonHighlight; animated: boolean }>()
</script>

<style scoped>
/* An independent inner rim leaves every button's art and hit box in place. */
.key-highlight {
  --soft: color-mix(in srgb, var(--highlight-color) 32%, transparent);
  position: absolute; inset: 0; border-radius: inherit;
  overflow: hidden; pointer-events: none; z-index: 2;
  box-shadow: inset 0 0 0 2px var(--highlight-color), inset 0 0 18px var(--soft);
}
@media (prefers-reduced-motion: no-preference) {
  .animated[data-highlight="breathe"] {
    animation: key-breathe 3.2s ease-in-out infinite;
  }
  .animated[data-highlight="sweep"]::after {
    content: ''; position: absolute; inset: 0;
    background: linear-gradient(112deg, transparent 30%, var(--soft) 49%, transparent 66%);
    animation: key-sweep 4.6s cubic-bezier(.3,.1,.35,1) infinite;
  }
  .animated[data-highlight="aurora"]::after {
    content: ''; position: absolute; inset: 0;
    background: radial-gradient(ellipse at 20% 100%, var(--soft), transparent 56%),
                radial-gradient(ellipse at 80% 0, var(--soft), transparent 55%);
    background-size: 175% 100%;
    animation: key-aurora 5s ease-in-out infinite alternate;
  }
  @supports (mask-composite: exclude) {
    .animated[data-highlight="comet"] {
      box-shadow: inset 0 0 0 2px var(--soft);
      padding: 3px;
      mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
      mask-composite: exclude;
    }
    .animated[data-highlight="comet"]::before {
      content: ''; position: absolute; inset: 0;
      background: conic-gradient(from var(--comet-phase), transparent 50%, var(--highlight-color) 91%, #fff 99%, transparent);
      animation: key-comet 4s linear infinite;
    }
  }
}
@property --comet-phase {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}
@keyframes key-comet { to { --comet-phase: 360deg; } }
@keyframes key-breathe { 0%,100% { opacity: .45; } 50% { opacity: 1; } }
@keyframes key-sweep { 0% { transform: translateX(-100%); } 48%,100% { transform: translateX(100%); } }
@keyframes key-aurora { to { background-position: 100% 0; } }
</style>
