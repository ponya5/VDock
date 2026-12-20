<template>
  <div class="motion-picker settings-isolate" role="group" aria-label="Button animation">
    <div class="motion-options">
      <button v-for="[id, label, icon] in options" :key="id" type="button"
        :aria-pressed="modelValue === id" class="motion-choice" @click="choose(id)">
        <FontAwesomeIcon :icon="['fas', icon]" />
        <span>{{ label }}</span>
        <span v-if="active === id && enabled" :key="replay" class="key-feedback" :class="{ 'btn-shimmer': id === 'shimmer' }" aria-hidden="true"
          :data-motion="motionForFinish(id, finish)" />
      </button>
    </div>
    <button type="button" class="more-motion" @click="expanded = !expanded" :aria-expanded="expanded">
      <FontAwesomeIcon :icon="['fas', expanded ? 'chevron-up' : 'chevron-down']" />
      {{ expanded ? 'Fewer animations' : 'More animations' }}
    </button>
    <span class="motion-note">{{ enabled ? 'Tap to preview. Plays once per press.' : 'Animations are disabled in Settings.' }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import type { EffectType } from '@/types'
import { keyMotions, familiarMotions, motionForFinish } from '@/utils/keyMotion'
import { useSettingsStore } from '@/stores/settings'

const props = defineProps<{ modelValue: string; finish?: EffectType }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const settings = useSettingsStore()
const enabled = computed(() => settings.animationsEnabled)
const expanded = ref(false)
const active = ref('')
const replay = ref(0)
const options = computed(() => [...keyMotions, ...familiarMotions.filter(([id]) => expanded.value || id === props.modelValue)])
function choose(id: string) {
  active.value = id
  replay.value++
  emit('update:modelValue', id)
}
</script>

<style scoped>
.motion-picker { width: 100%; min-width: 0; }
.motion-options { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 104px), 1fr)); gap: 8px; }
.motion-choice, .more-motion {
  cursor: pointer; color: inherit; background: none; border: 0; font: inherit; min-height: 44px;
}
.motion-choice {
  position: relative; isolation: isolate; overflow: hidden; border-radius: 13px;
  display: grid; justify-items: center; align-content: center; gap: 8px;
  padding: 12px 4px; font-weight: 600; font-size: .9rem;
  background: linear-gradient(145deg, #ffffff0c, transparent), #181e2a;
  color: #d1d9ec; border: 1px solid #ffffff16;
  transition: border-color 140ms ease, background-color 140ms ease;
}
.motion-choice svg { color: #adbde8; font-size: 1.16rem; }
.motion-choice:hover { border-color: #a6c3ff88; }
.motion-choice[aria-pressed=true] { color: #eefff9; background-color: #1b393c; border-color: #76e0ce; }
.motion-choice[aria-pressed=true] svg { color: #85efdb; }
.more-motion { padding: 6px 10px 6px 0; color: #aebfff; font-size: .9rem; }
.motion-note { color: #a6b3c8; font-size: .85rem; }
</style>
