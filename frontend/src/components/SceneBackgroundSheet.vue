<template>
  <dialog ref="sheet" aria-labelledby="scene-bg-title" @close="emit('close')" @click.self="sheet?.close()">
    <form method="dialog">
      <strong id="scene-bg-title">Background · {{ sceneName }}</strong>
      <p>Only on this device. Page backgrounds take priority.</p>
      <select v-model="draft" aria-label="Scene background">
        <option value="">As saved</option>
        <optgroup v-for="(title, group) in groups" :key="group" :label="title">
          <option v-for="option in backgroundsByGroup[group]" :key="option.id" :value="option.id">
            {{ option.label }}
          </option>
        </optgroup>
      </select>
      <div>
        <button>Cancel</button>
        <button class="save" @click="apply(draft)">Apply</button>
      </div>
    </form>
  </dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useSceneBackground } from '@/composables/useSceneBackground'
import { useBackgroundPreview } from '@/composables/useBackgroundPreview'

defineProps<{ sceneName: string }>()
const emit = defineEmits<{ close: [] }>()
const sheet = ref<HTMLDialogElement>()
const { backgroundsByGroup } = useBackgroundPreview()
const groups = { default: 'Default', gradient: 'Gradients', animated: 'Animated' }
const { key, saved, preview, apply } = useSceneBackground()
const draft = ref(saved.value)
onMounted(() => sheet.value?.showModal())
watch(draft, preset => { preview.value = { key: key.value, preset } })
watch(key, () => emit('close'))
onBeforeUnmount(() => { preview.value = undefined })
</script>

<style scoped>
dialog {
  position: fixed; margin: auto auto max(8px, env(safe-area-inset-bottom));
  width: min(420px, 96vw); padding: 0; border-radius: 20px;
  color: #f3f6ff; background: #111c30; border: 1px solid #394762;
}
dialog::backdrop { background: #060e191c; }
form { padding: 16px; }
strong { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
p { font-size: 0.8125rem; color: #bac9e2; margin: 6px 0 12px; }
select, button {
  font: inherit; background: #23334c; color: inherit; border-radius: 12px;
  border: 1px solid #364763; padding: 10px; min-height: 46px; width: 100%;
}
div { display: flex; gap: 8px; margin-top: 12px; }
.save { background: #74ead0; color: #071520; font-weight: 700; }
</style>
