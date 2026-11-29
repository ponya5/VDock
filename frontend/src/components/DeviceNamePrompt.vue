<template>
  <Teleport to="body">
    <div v-if="current" class="modal-overlay confirm-overlay theme-dark">
      <div v-if="matches.length && !typing" class="modal confirm-dialog" role="dialog" aria-modal="true" aria-label="Welcome back" data-testid="device-welcome-back">
        <div class="confirm-icon"><FontAwesomeIcon :icon="['fas', 'mobile-screen-button']" /></div>
        <h2 class="confirm-title">Welcome back</h2>
        <p class="confirm-message">Your computer's network address changed, so this {{ current.kind || current.label }} looks new. Is it one you named before?</p>
        <div class="match-list">
          <button v-for="label in matches" :key="label" type="button" class="btn btn-primary" @click="pick(label)">It's {{ label }}</button>
        </div>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" @click="skip">Not now</button>
          <button type="button" class="btn btn-secondary" @click="typing = true">New device</button>
        </div>
      </div>
      <form v-else class="modal confirm-dialog" role="dialog" aria-modal="true" aria-label="Name this device" data-testid="device-name-prompt" @submit.prevent="save">
        <div class="confirm-icon"><FontAwesomeIcon :icon="['fas', 'mobile-screen-button']" /></div>
        <h2 class="confirm-title">Name this device</h2>
        <p class="confirm-message">{{ current.label }}. So you can recognise it in Connected devices on your computer — and spot one you don't.</p>
        <input v-model="name" class="input" maxlength="40" :placeholder="current.label" autocomplete="off" aria-label="Device name" />
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" @click="skip">Not now</button>
          <button type="submit" class="btn btn-primary" :disabled="!name.trim()">Save</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { authState } from '@/services/auth'
import { fetchDevices, renameDevice, revokeDevice, type PairedDevice } from '@/services/pairing'

// Asked once, on the device itself, right after it signs in. The backend
// marks loopback (this computer) as already named, so only phones see it.
const current = ref<PairedDevice | null>(null)
const name = ref('')
// Earlier names of devices like this one (DL-168): browser storage is per
// origin, so a phone on a hotspot comes back with a new id whenever the
// computer's address changes.
const matches = ref<string[]>([])
const previous = ref<PairedDevice[]>([])
const typing = ref(false)
// Remembered on this browser too: a re-sign-in (new device record) or "Not now"
// must not bring the question back on every refresh.
const LOCAL_KEY = 'vdock.deviceName'
const SKIP_KEY = 'vdock.deviceNameSkipped'
const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const write = (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* ignore */ } }
const LOOPBACK = new Set(['127.0.0.1', '::1'])

async function check() {
  if (authState.required && !authState.unlocked) return
  const devices = await fetchDevices()
  const me = devices?.find(d => d.current && !d.named)
  if (!me) return
  const remembered = read(LOCAL_KEY)
  if (remembered) { await renameDevice(me.id, remembered); return }
  if (read(SKIP_KEY) === '1') return
  // Records named before DL-168 have no kind; offer them too, never this computer.
  previous.value = (devices ?? []).filter(d => !d.current && d.named && !LOOPBACK.has(d.ip)
    && (d.kind ? d.kind === me.kind : true))
  matches.value = [...new Set(previous.value.map(d => d.label))]
  current.value = me
  name.value = me.label
}
watch(() => authState.unlocked, check, { immediate: true })

function done(label: string) {
  write(LOCAL_KEY, label)
  current.value = null
}

async function save() {
  if (current.value && await renameDevice(current.value.id, name.value)) done(name.value.trim())
}

// Same phone, new address: take the old name and drop the stale records.
async function pick(label: string) {
  if (!current.value || !await renameDevice(current.value.id, label)) return
  await Promise.all(previous.value.filter(d => d.label === label).map(d => revokeDevice(d.id)))
  done(label)
}

function skip() {
  write(SKIP_KEY, '1')
  current.value = null
}
</script>

<style scoped>
.match-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-sm);
}
.match-list .btn,
.confirm-actions .btn {
  min-height: 46px;
  font-weight: 600;
}
.confirm-actions {
  display: flex;
  gap: var(--spacing-sm);
}
.confirm-actions .btn {
  flex: 1;
}
</style>
