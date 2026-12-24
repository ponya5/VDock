<template>
  <dialog ref="panel" aria-labelledby="favorites-title" @click.self="panel?.close()">
    <header>
      <div>
        <strong id="favorites-title">Edit favorites</strong>
        <small>{{ name }} · This device</small>
      </div>
      <div class="commit">
        <button type="button" @click="panel?.close()">Cancel</button>
        <button class="save" type="button" :disabled="!draft.length" @click="commit">Save</button>
      </div>
    </header>
    <div class="options">
      <button type="button" @click="draft = [...defaults]">Defaults</button>
      <button type="button" :disabled="!items.some(item => count(item.button.id))" @click="draft = [...mostUsed]">Most used</button>
    </div>
    <div class="lists">
      <section>
        <h3>Favorites <span>{{ draft.length }}</span></h3>
        <p v-if="!draft.length">Add an action below to get started.</p>
        <div v-for="(id, index) in draft" :key="id" class="row">
          <span>{{ labels.get(id) }}</span>
          <button :aria-label="'Move ' + labels.get(id) + ' up'" :disabled="!index" @click="move(index, -1)">
            <FontAwesomeIcon :icon="['fas','chevron-up']" />
          </button>
          <button :aria-label="'Move ' + labels.get(id) + ' down'" :disabled="index === draft.length - 1" @click="move(index, 1)">
            <FontAwesomeIcon :icon="['fas','chevron-down']" />
          </button>
          <button class="remove" :aria-label="'Remove ' + labels.get(id)" @click="draft.splice(index, 1)">
            <FontAwesomeIcon :icon="['fas','minus']" />
          </button>
        </div>
      </section>
      <section>
        <h3>More actions <span>{{ others.length }}</span></h3>
        <p v-if="!others.length">All actions are in Favorites.</p>
        <button v-for="item in others" :key="item.button.id" class="row add" :aria-label="'Add ' + item.label" @click="draft.push(item.button.id)">
          <span>{{ item.label }}</span>
          <FontAwesomeIcon :icon="['fas','plus']" />
        </button>
      </section>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'

const props = defineProps<{
  name: string
  items: Array<{ button: { id: string }; label: string }>
  defaults: string[]
  mostUsed: string[]
  count: (id: string) => number
}>()
const emit = defineEmits<{ save: [ids: string[]] }>()
const panel = ref<HTMLDialogElement>()
const draft = ref<string[]>([])
const labels = computed(() => new Map(props.items.map(item => [item.button.id, item.label])))
const others = computed(() => props.items.filter(item => !draft.value.includes(item.button.id)))
function move(index: number, delta: number) {
  const [item] = draft.value.splice(index, 1)
  draft.value.splice(index + delta, 0, item)
}
function commit() {
  emit('save', draft.value.filter(id => labels.value.has(id)))
  panel.value?.close()
}
defineExpose({
  open(ids: string[]) {
    draft.value = [...ids]
    panel.value?.showModal()
    panel.value?.querySelectorAll('.lists, section').forEach(el => { el.scrollTop = 0 })
  },
  close() { if (panel.value?.open) panel.value.close() },
})
</script>

<style scoped>
dialog {
  width: min(94vw, 760px); max-height: 92dvh; margin: auto; padding: 0;
  border: 1px solid var(--edge); border-radius: 20px; color: inherit;
  background: var(--surface); box-shadow: 0 24px 60px #0005;
}
dialog[open] {
  display: grid; grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: auto minmax(0, 1fr);
}
dialog::backdrop { background: #030917bf; backdrop-filter: blur(5px); }
header { display: contents; }
header div:first-child { grid-column: 1; grid-row: 1; padding: 10px 14px; min-width: 0; }
strong, small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
small { color: var(--muted); margin-top: 3px; font-size: .78rem; }
.options, .commit, .row { display: flex; gap: 4px; align-items: center; }
.commit { grid-column: 2; grid-row: 1; padding: 8px 10px 8px 0; }
.options { grid-column: 1; grid-row: 1; justify-self: end; margin-right: 8px; }
button {
  border: none; min-width: 44px; min-height: 44px; padding: 0 10px;
  border-radius: 11px; background: transparent; color: inherit;
  font: inherit; font-size: .875rem; font-weight: 600; cursor: pointer; touch-action: manipulation;
}
button:disabled { opacity: .32; }
button:active:not(:disabled), .options button { background: var(--edge); }
.save, .save:active:not(:disabled) { background: #a6ceff; color: #101a29; padding-inline: 16px; }
.lists {
  grid-column: 1 / -1; border-top: 1px solid var(--edge); display: grid;
  grid-template-columns: 1.25fr 1fr; min-height: 0;
}
section { min-width: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 12px 8px; }
section + section { border-left: 1px solid var(--edge); }
h3 { color: var(--muted); font-size: .81rem; margin: 12px 0 6px; }
h3 span { margin-left: 5px; font-variant-numeric: tabular-nums; }
p { color: var(--muted); font-size: .875rem; }
.row { width: 100%; min-height: 48px; border-bottom: 1px solid var(--edge); font-size: .9rem; }
.row span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.row button { color: var(--muted); }
.row .remove { color: var(--remove-color, #ff949e); }
.add { text-align: left; padding: 0 12px 0 0; font-weight: 500; }
.add svg { color: var(--add-color, var(--agent-accent)); }
:global(#app.theme-day dialog[aria-labelledby="favorites-title"]) { --remove-color: #ac2236; --add-color: #2257a0; }
@media (min-width: 620px) {
  dialog[open] { grid-template-columns: minmax(0, 1fr) auto auto; }
  .options { grid-column: 2; }
  .commit { grid-column: 3; }
}
@media (max-width: 619px) {
  dialog[open] { grid-template-rows: auto auto minmax(0, 1fr); }
  .options { grid-column: 1 / -1; grid-row: 2; justify-self: stretch; margin: 0 12px 8px; }
  .options button { flex: 1; }
  .lists { display: block; overflow-y: auto; overscroll-behavior: contain; }
  section { overflow: visible; }
  section + section { border: none; }
}
</style>
