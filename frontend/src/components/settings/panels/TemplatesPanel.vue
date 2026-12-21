<template>
  <div class="content">
    <div class="col template-collection">
      <section
        v-for="category in templateCategories"
        :key="category.id"
        class="panel template-category"
      >
        <button class="panel-head category-header" type="button" @click="toggleCategory(category.id)" :aria-expanded="expandedCategories.includes(category.id)">
          <h2><FontAwesomeIcon :icon="category.icon" class="category-icon" /> {{ category.name }}</h2>
          <span class="hint">{{ category.templates.length }} template{{ category.templates.length === 1 ? '' : 's' }}</span>
          <span class="spacer"></span>
          <FontAwesomeIcon :icon="['fas', 'chevron-down']" class="category-chevron" :class="{ 'chevron-open': expandedCategories.includes(category.id) }" />
        </button>
        <Collapse :open="expandedCategories.includes(category.id)">
          <div class="panel-body pad">
            <div class="template-grid">
              <div v-for="template in category.templates" :key="template.id" class="template-card">
                <div class="template-card-header" :style="{ borderLeftColor: accent(template) }">
                  <div class="template-icon-wrap" :style="{ background: accent(template) + '22' }">
                    <img v-if="template.logo" :src="template.logo" :alt="template.name" class="template-logo-img" />
                    <FontAwesomeIcon v-else :icon="template.icon" :style="{ color: accent(template) }" />
                  </div>
                  <div class="template-info">
                    <span class="template-name">{{ template.name }}</span>
                    <span class="template-desc">{{ template.description }}</span>
                  </div>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm template-path-btn"
                    :aria-label="`Set ${template.name} executable path`"
                    :class="{ 'path-set': appPaths[templateAppKey(template)] }"
                    :title="appPaths[templateAppKey(template)] ? `Executable: ${appPaths[templateAppKey(template)]}` : 'Set the app executable path'"
                    aria-haspopup="dialog"
                    @click="openPathEditor = template.id"
                  >
                    <FontAwesomeIcon :icon="['fas', 'cog']" />
                  </button>
                </div>
                <div class="template-buttons-preview">
                  <span v-for="btn in template.buttons.slice(0, 8)" :key="btn.label" class="template-btn-chip"
                    :style="{ background: btn.style?.backgroundColor ? btn.style.backgroundColor + '33' : accent(template) + '22', borderColor: btn.style?.backgroundColor ?? accent(template) }">
                    <FontAwesomeIcon :icon="btn.icon" :style="{ color: btn.style?.backgroundColor ?? accent(template) }" />
                    {{ btn.label }}
                  </span>
                  <span v-if="template.buttons.length > 8" class="template-btn-chip template-btn-more">+{{ template.buttons.length - 8 }} more</span>
                </div>
                <div class="template-actions">
                  <span>{{ template.buttons.length }} shortcuts</span>
                  <button type="button" :aria-label="`Add ${template.name} scene`" class="btn primary sm template-add-btn" :disabled="addingTemplate === template.id" @click="addTemplateAsScene(template)">
                    <FontAwesomeIcon :icon="addingTemplate === template.id ? ['fas', 'spinner'] : ['fas', 'plus']" :spin="addingTemplate === template.id" />
                    {{ addingTemplate === template.id ? 'Adding…' : 'Add Scene' }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Collapse>
      </section>
    </div>

    <div v-if="pathEditorTemplate" class="modal-overlay" @click.self="openPathEditor = ''">
      <div class="modal app-path-modal" role="dialog" aria-modal="true" :aria-label="`${pathEditorTemplate.name} executable path`">
        <div class="modal-header">
          <h2>{{ pathEditorTemplate.name }} executable</h2>
          <button type="button" class="close-btn" aria-label="Close" @click="openPathEditor = ''">
            <FontAwesomeIcon :icon="['fas', 'times']" />
          </button>
        </div>
        <AppPathEditor
          class="settings-isolate"
          :app-key="templateAppKey(pathEditorTemplate)"
          :label="pathEditorTemplate.name"
          @close="openPathEditor = ''"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNotificationsStore } from '@/stores/notifications'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import Collapse from '@/components/Collapse.vue'
import { templateCategories, type AppTemplate } from '@/data/appTemplates'
import { addTemplateScene } from '@/composables/useTemplateScenes'
import AppPathEditor from '@/components/AppPathEditor.vue'
import { appPaths, templateAppKey } from '@/api/appPaths'

const notificationsStore = useNotificationsStore()

// The editor's black tile color needs a lighter accent against the dark gallery.
const accent = (template: AppTemplate) => template.id === 'cursor' ? '#c3d0e5' : template.color

const expandedCategories = ref<string[]>([])
const addingTemplate = ref<string | null>(null)

// DL-084 app-path editors — which card / launch-paths row is open.
const openPathEditor = ref('')
const pathEditorTemplate = computed(() => {
  if (!openPathEditor.value) return null
  for (const cat of templateCategories) {
    const found = cat.templates.find((t) => t.id === openPathEditor.value)
    if (found) return found
  }
  return null
})

function toggleCategory(id: string) {
  const index = expandedCategories.value.indexOf(id)
  if (index === -1) {
    expandedCategories.value.push(id)
  } else {
    expandedCategories.value.splice(index, 1)
  }
}

async function addTemplateAsScene(template: AppTemplate) {
  addingTemplate.value = template.id
  try {
    if (!addTemplateScene(template)) { notificationsStore.error('No profile', 'Load a profile first.'); return }
    notificationsStore.success('Scene added', `"${template.name}" added. Auto-switching is on.`)
  } finally { addingTemplate.value = null }
}
</script>

<style scoped>
.content:not(.has-rail) .col.template-collection { max-width: none; }
.template-actions .btn.primary.template-add-btn { min-height: 44px; font-size: clamp(13px, 0.25vw + 11px, 15px); padding-inline: 18px; }
.template-category {
  margin-bottom: var(--spacing-md); }
.category-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  background: transparent;
  border: none;
  color: var(--color-text);
  cursor: pointer;
  font-size: clamp(13px, 0.8vw + 10px, 16px);
  font-weight: 600;
  min-height: 44px;
  transition: background-color 0.12s ease;
}
@media (hover: hover) and (pointer: fine) {
  .category-header:hover { background-color: rgba(255, 255, 255, 0.02); }
  .template-card:hover { box-shadow: var(--glass-glow, 0 0 20px rgba(52,152,219,0.2)); }
}
.category-header:active { background-color: rgba(255, 255, 255, 0.035); }
.category-header:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
.category-icon { color: var(--color-primary, #3498db); }
.category-chevron {
  color: var(--color-text-secondary);
  transition: transform 200ms var(--ease-out);
}
.category-chevron.chevron-open { transform: rotate(180deg); }
.template-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
  gap: var(--spacing-md);
}
.template-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--glass-border, var(--color-border));
  border-radius: 14px;
  overflow: hidden;
  background: rgba(0,0,0,0.15);
  transition: box-shadow var(--transition-fast);
}
.template-card-header {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: 14px 16px 10px 13px;
  border-left: 3px solid transparent;
}
.template-icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.template-logo-img {
  width: 30px;
  height: 30px;
  object-fit: contain;
}
.template-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.template-logo-img[src$="/grok-build.png"] {
  width: 100%; height: 100%; border-radius: inherit; object-view-box: inset(12%);
}
.template-name, .template-desc {
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.35;
}
.template-name { font-size: clamp(15px, 0.25vw + 13px, 17px); font-weight: 650; }
.template-desc { margin-top: 3px; font-size: clamp(12px, 0.25vw + 10px, 14px); color: var(--color-text-secondary); }
.template-actions {
  margin: auto 16px 0;
  padding: 10px 0 12px;
  border-top: 1px solid var(--glass-border, var(--color-border));
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: clamp(12px, 0.25vw + 10px, 14px);
}
.template-card-header .template-path-btn {
  flex: none;
  min-height: 44px;
  width: 44px;
  padding: 0;
}
.template-path-btn.path-set {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.5);
}
.app-path-modal {
  width: 520px;
  padding: var(--spacing-lg) var(--spacing-xl);
}
.app-path-modal .modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  margin-bottom: var(--spacing-md);
}
.app-path-modal .modal-header h2 {
  margin: 0;
  font-size: clamp(16px, 1.2vw + 12px, 20px);
}
.app-path-modal .close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
}
.app-path-modal .close-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--color-text);
}
.template-buttons-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px 16px 16px;
}
.template-btn-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: var(--radius-full);
  border: 1px solid;
  font-size: clamp(11px, 0.25vw + 9px, 13px);
  overflow-wrap: anywhere;
  max-width: 100%;
}
.template-btn-more {
  background: transparent !important;
  border-color: var(--color-border) !important;
  color: var(--color-text-secondary);
}
.category-header {
  touch-action: manipulation; }
@media (prefers-reduced-motion: reduce) {
  .category-header {
    transition: none; }
}
</style>
