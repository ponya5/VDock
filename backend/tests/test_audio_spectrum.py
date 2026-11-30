"""Tests for the screensaver audio spectrum service (DL-117).

Two seams keep this off real audio hardware:

- the DSP is pure list math — tests feed synthetic magnitude spectra (a
  spike at a bin stands in for a sine), no soundcard/numpy needed;
- the emit throttle is a pure function of (bands, level, live, now, state)
  — the clock is injected.

One numpy end-to-end check (sine -> band) is importorskip-guarded.
"""
import math
import os
import sys

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services import audio_spectrum as spec  # noqa: E402


@pytest.fixture
def spectrum(monkeypatch):
    """Fresh module state per test — the service keeps module globals."""
    monkeypatch.setattr(spec, '_emit', None)
    monkeypatch.setattr(spec, '_started', False)
    spec.set_enabled(True)
    yield spec
    spec.set_enabled(True)


def band_of(hz, samplerate=spec.SAMPLE_RATE, numframes=spec.CHUNK_FRAMES):
    edges = spec.band_edges()
    return next(i for i in range(spec.NUM_BANDS)
                if edges[i] <= hz < edges[i + 1])


# --- band geometry ---------------------------------------------------------

def test_band_edges_are_log_spaced_across_the_spec():
    edges = spec.band_edges()
    assert len(edges) == spec.NUM_BANDS + 1
    assert edges[0] == pytest.approx(spec.LOW_HZ)
    assert edges[-1] == pytest.approx(spec.HIGH_HZ)
    ratios = [edges[i + 1] / edges[i] for i in range(spec.NUM_BANDS)]
    assert max(ratios) / min(ratios) == pytest.approx(1.0)


def test_bin_ranges_stay_inside_the_rfft():
    for lo, hi in spec.band_bin_ranges(spec.SAMPLE_RATE, spec.CHUNK_FRAMES):
        assert 0 <= lo < hi <= spec.CHUNK_FRAMES // 2 + 1


def test_a_tone_lands_in_its_own_band_only():
    mags = [0.0] * (spec.CHUNK_FRAMES // 2 + 1)
    hz_per_bin = spec.SAMPLE_RATE / spec.CHUNK_FRAMES
    mags[43] = 1.0  # ~1008 Hz
    bands = spec.bands_from_magnitudes(mags)
    hit = band_of(43 * hz_per_bin)
    assert bands[hit] == pytest.approx(1.0)
    assert max(bands[:hit] + bands[hit + 1:]) == 0.0


def test_bands_tolerate_short_magnitude_lists():
    bands = spec.bands_from_magnitudes([0.5] * 4)
    assert len(bands) == spec.NUM_BANDS
    assert bands[0] == pytest.approx(0.5)


# --- normalization ---------------------------------------------------------

def test_amp_to_value_db_curve():
    # -60 dB floor → 0, full scale → 100, with BAND_CURVE expansion in
    # between: -30 dB lands at 0.5^1.6 ≈ 0.33 → 33 (was 50 linear).
    assert spec.amp_to_value(1.0) == 100
    assert spec.amp_to_value(10 ** (-30 / 20)) == 33
    assert spec.amp_to_value(10 ** (-60 / 20)) == 0
    assert spec.amp_to_value(0.0) == 0
    assert spec.amp_to_value(-1.0) == 0
    assert spec.amp_to_value(2.0) == 100  # clipped, not wrapped


def test_amp_to_value_expands_dynamics():
    # The curve widens the gap between groove and transient: -30 dB vs
    # -6 dB used to sit ~30 points apart; now the spread is ~50.
    groove = spec.amp_to_value(10 ** (-30 / 20))
    hit = spec.amp_to_value(10 ** (-6 / 20))
    assert groove == 33
    assert hit == 84
    assert hit - groove > 45  # linear-in-dB spread would be exactly 30


def test_envelope_rises_instantly_and_decays():
    prev = spec.bands_envelope([80] * spec.NUM_BANDS)
    assert prev == [80] * spec.NUM_BANDS
    fell = spec.bands_envelope([0] * spec.NUM_BANDS, prev, decay=0.5)
    assert fell == [40] * spec.NUM_BANDS
    rose = spec.bands_envelope([90] * spec.NUM_BANDS, fell, decay=0.5)
    assert rose == [90] * spec.NUM_BANDS


def _agc_values(chunks):
    """Run band-amp chunks through the auto-gain → final chunk's 0-100 values."""
    ref = None
    band_refs = None
    values = []
    for amps in chunks:
        ref = spec.agc_reference(max(amps), ref)
        band_refs = spec.agc_band_refs(amps, band_refs)
        values = [spec.amp_to_value(a)
                  for a in spec.agc_apply_bands(amps, ref, band_refs)]
    return values


def test_per_band_reference_lifts_quiet_outer_bands():
    # A typical falling spectrum: band i sits 2 dB below band i-1. Against
    # the shared reference alone the treble end nearly vanishes; the blend
    # keeps it visibly moving while the loud end stays the tallest.
    tilt = [0.05 * 10 ** (-2 * i / 20) for i in range(spec.NUM_BANDS)]
    chunks = [tilt] * 200
    blended = _agc_values(chunks)
    ref = None
    for amps in chunks:
        ref = spec.agc_reference(max(amps), ref)
    shared = [spec.amp_to_value(a) for a in spec.agc_apply(tilt, ref)]
    assert blended[-1] > shared[-1] + 25
    assert blended[0] >= blended[-1]


def test_auto_gain_makes_bars_independent_of_volume():
    # The same "song" (band shape + dynamics) at full volume and at -20 dB
    # (the knob turned down) must draw the same bars.
    song = [[0.30, 0.12, 0.05, 0.02] + [0.01] * (spec.NUM_BANDS - 4),
            [0.10, 0.25, 0.08, 0.04] + [0.01] * (spec.NUM_BANDS - 4)] * 20
    quiet = [[a * 0.1 for a in chunk] for chunk in song]
    loud_bars = _agc_values(song)
    quiet_bars = _agc_values(quiet)
    assert loud_bars == quiet_bars
    assert max(loud_bars) > 60          # the loudest band still reaches high (DL-172)
    assert loud_bars[1] > loud_bars[3]  # and the shape is preserved


def test_auto_gain_reference_is_a_db_envelope():
    ref = spec.agc_reference(0.5, None)
    assert ref == pytest.approx(20 * math.log10(0.5))
    # Rises fast (attack), falls slowly (release), never below the floor.
    up = spec.agc_reference(1.0, ref, dt=spec.AGC_ATTACK_S)
    down = spec.agc_reference(0.05, ref, dt=spec.AGC_ATTACK_S)
    assert up - ref > 0.6 * (0 - ref)
    assert ref - down < 0.2 * (ref - 20 * math.log10(0.05))
    assert spec.agc_reference(0.0, None) == spec.AGC_FLOOR_DB


def test_auto_gain_lifts_the_groove_not_just_the_peaks():
    # A steady groove with an occasional drum hit 12 dB above it: the
    # groove must still fill over half the bar, the hit spikes well above it.
    groove = [0.02] * spec.NUM_BANDS
    hit = [0.08] * spec.NUM_BANDS
    chunks = ([groove] * 10 + [hit]) * 12 + [groove] * 3
    assert min(_agc_values(chunks)) > 50  # DL-172: groove sits ~55-60, not pinned near the top
    assert min(_agc_values(chunks[:-3])) > 80  # hits still spike well above the groove


def test_auto_gain_boost_is_capped_below_the_floor():
    # Content quieter than the floor gets exactly the capped boost — it
    # is not stretched to the target like real music would be.
    quiet = 10 ** ((spec.AGC_FLOOR_DB - 20) / 20)
    ref = None
    for _ in range(50):
        ref = spec.agc_reference(quiet, ref)
    assert ref == pytest.approx(spec.AGC_FLOOR_DB)
    boosted = spec.agc_apply([quiet], ref)[0]
    assert 20 * math.log10(boosted) == pytest.approx(spec.AGC_TARGET_DB - 20)


def test_true_silence_reads_as_not_live():
    # Silence is handled by the raw-level live gate, so the bars go flat.
    assert spec.update_live(spec.amp_to_value(0.0), 100.0, {}) is False


def test_live_flag_holds_through_quiet_gaps():
    state = {}
    assert spec.update_live(50, 10.0, state) is True
    assert spec.update_live(0, 10.4, state) is True   # inside the hold
    assert spec.update_live(0, 11.5, state) is False  # hold expired


# --- emit throttle (socket contract) ---------------------------------------

def test_first_live_frame_emits():
    state = {}
    bands = [10] * spec.NUM_BANDS
    payload = spec.decide_emit(bands, 40, True, 0.0, state)
    assert payload == {'bands': bands, 'level': 40, 'live': True, 'ts': 0.0}


def test_unchanged_bands_do_not_emit():
    state = {}
    bands = [10] * spec.NUM_BANDS
    spec.decide_emit(bands, 40, True, 0.0, state)
    assert spec.decide_emit(bands, 40, True, 1.0, state) is None


def test_sub_threshold_band_drift_does_not_emit():
    state = {}
    spec.decide_emit([10] * spec.NUM_BANDS, 40, True, 0.0, state)
    moved_one = [11] * spec.NUM_BANDS
    assert spec.decide_emit(moved_one, 40, True, 1.0, state) is None


def test_meaningful_band_move_emits_after_the_interval():
    state = {}
    spec.decide_emit([10] * spec.NUM_BANDS, 40, True, 0.0, state)
    moved = [20] + [10] * (spec.NUM_BANDS - 1)
    payload = spec.decide_emit(moved, 42, True, 0.5, state)
    assert payload['bands'] == moved


def test_emit_rate_is_capped_even_when_bands_move():
    state = {}
    spec.decide_emit([10] * spec.NUM_BANDS, 40, True, 0.0, state)
    moved = [20] * spec.NUM_BANDS
    assert spec.decide_emit(moved, 40, True, 0.02, state) is None
    # The dropped frame leaves state untouched, so the next chunk emits.
    assert spec.decide_emit(moved, 40, True, 0.08, state) is not None


def test_live_flip_to_silence_emits_a_zero_heartbeat_at_once():
    state = {}
    spec.decide_emit([50] * spec.NUM_BANDS, 60, True, 0.0, state)
    payload = spec.decide_emit([3] * spec.NUM_BANDS, 0, False, 0.01, state)
    assert payload == {'bands': [0] * spec.NUM_BANDS, 'level': 0,
                       'live': False, 'ts': 0.01}


def test_silence_heartbeats_every_two_seconds_not_every_chunk():
    state = {}
    spec.decide_emit([0] * spec.NUM_BANDS, 0, False, 0.0, state)
    assert spec.decide_emit([0] * spec.NUM_BANDS, 0, False, 0.5, state) is None
    assert spec.decide_emit([0] * spec.NUM_BANDS, 0, False, 1.9, state) is None
    payload = spec.decide_emit([0] * spec.NUM_BANDS, 0, False, 2.1, state)
    assert payload['live'] is False and payload['bands'] == [0] * spec.NUM_BANDS


def test_startup_silence_announces_itself_once():
    state = {}
    payload = spec.decide_emit([0] * spec.NUM_BANDS, 0, False, 5.0, state)
    assert payload['live'] is False
    assert spec.decide_emit([0] * spec.NUM_BANDS, 0, False, 5.5, state) is None


def test_live_recovery_emits_again():
    state = {}
    spec.decide_emit([40] * spec.NUM_BANDS, 50, True, 0.0, state)
    spec.decide_emit([0] * spec.NUM_BANDS, 0, False, 0.1, state)
    payload = spec.decide_emit([40] * spec.NUM_BANDS, 50, True, 5.0, state)
    assert payload['live'] is True


# --- lifecycle -------------------------------------------------------------

def test_start_spawns_the_worker_once(spectrum):
    spawned = []
    monkey_spawn = lambda target, *a: spawned.append(target)  # noqa: E731
    spectrum.set_spawner(monkey_spawn)
    assert spectrum.start() is True
    assert spectrum.start() is False
    assert spawned == [spectrum._capture_loop]


def test_capture_loop_idles_when_optional_deps_missing(monkeypatch, spectrum):
    monkeypatch.setitem(sys.modules, 'numpy', None)
    monkeypatch.setitem(sys.modules, 'soundcard', None)
    assert spectrum._import_deps() == (None, None)
    spectrum._capture_loop()  # logs once and returns — must not raise or block


def test_propvariant_patch_is_applied_and_idempotent():
    """soundcard<=0.4.6 allocates PROPVARIANT 8 bytes short on x64 — our
    patch over-allocates; it must mark itself and not re-wrap twice."""
    sc = pytest.importorskip('soundcard')
    spec._patch_soundcard_propvariant(sc)
    mf = getattr(sc, 'mediafoundation', None)
    if mf is None:
        pytest.skip('non-Windows soundcard backend')
    assert getattr(mf._PropVariant, '_vdock_patched', False)
    first = mf._PropVariant
    spec._patch_soundcard_propvariant(sc)
    assert mf._PropVariant is first


# --- numpy end-to-end (skipped when the optional dep is absent) ------------

def test_synthetic_sine_lights_the_right_band():
    np = pytest.importorskip('numpy')
    t = np.arange(spec.CHUNK_FRAMES) / spec.SAMPLE_RATE
    for hz in (100.0, 1000.0, 8000.0):
        mono = (0.5 * np.sin(2 * np.pi * hz * t)).astype(np.float32)
        frames = np.stack([mono, mono], axis=1)
        band_amps, peak = spec.chunk_band_amps(np, frames)
        assert band_amps.index(max(band_amps)) == band_of(hz)
        # 8 kHz at 48 kHz samples on exact 60° phase steps, so the observed
        # peak can sit well under the sine's true amplitude.
        assert peak > 0.4


def test_silence_produces_zero_bands_and_level():
    np = pytest.importorskip('numpy')
    frames = np.zeros((spec.CHUNK_FRAMES, 2), dtype=np.float32)
    band_amps, peak = spec.chunk_band_amps(np, frames)
    assert max(band_amps) < 1e-3
    assert spec.amp_to_value(peak) == 0


# --- DL-133: endpoint-following capture ------------------------------------

class _FakeRecorder:
    """Context manager standing in for soundcard's recorder()."""

    def __init__(self, frames):
        self._frames = frames

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def record(self, numframes=None):
        return self._frames


class _FakeMic:
    def __init__(self, name, peak, np):
        self.name = name
        self.isloopback = True
        self._frames = np.full((spec.CHUNK_FRAMES, spec.CHANNELS),
                               peak, dtype=np.float32)

    def recorder(self, samplerate=None, channels=None):
        return _FakeRecorder(self._frames)


def _fake_sc(np, mics, default_name=None):
    """Minimal soundcard stand-in: speaker + mic enumeration."""
    class FakeSpeaker:
        name = default_name or (mics[0].name if mics else 'none')

    class FakeSC:
        @staticmethod
        def default_speaker():
            return FakeSpeaker()

        @staticmethod
        def get_microphone(id=None, include_loopback=False):
            for m in mics:
                if m.name == id:
                    return m
            raise RuntimeError('no such mic')

        @staticmethod
        def all_microphones(include_loopback=False):
            return list(mics)

    return FakeSC


def test_loudest_loopback_picks_the_sounding_endpoint(spectrum):
    np = pytest.importorskip('numpy')
    mics = [_FakeMic('quiet-a', 0.005, np), _FakeMic('loud-b', 0.6, np),
            _FakeMic('quiet-c', 0.008, np)]
    sc = _fake_sc(np, mics)
    best, peak = spec._loudest_loopback(sc, np)
    assert best.name == 'loud-b'
    assert peak == pytest.approx(0.6)


def test_loudest_loopback_skips_the_current_tap(spectrum):
    np = pytest.importorskip('numpy')
    mics = [_FakeMic('current', 0.9, np), _FakeMic('other', 0.3, np)]
    sc = _fake_sc(np, mics)
    best, peak = spec._loudest_loopback(sc, np, exclude_name='current')
    # 'current' is louder but excluded — a switch must compare the rest.
    assert best.name == 'other'
    assert peak == pytest.approx(0.3)


def test_next_capture_mic_moves_to_a_sounding_endpoint(spectrum):
    np = pytest.importorskip('numpy')
    current = _FakeMic('tap', 0.001, np)
    sounding = _FakeMic('sounding', 0.5, np)
    sc = _fake_sc(np, [current, sounding], default_name='tap')
    assert spec._next_capture_mic(sc, np, current).name == 'sounding'


def test_next_capture_mic_stays_when_nothing_sounds(spectrum):
    np = pytest.importorskip('numpy')
    current = _FakeMic('tap', 0.001, np)
    other = _FakeMic('also-quiet', 0.01, np)
    sc = _fake_sc(np, [current, other], default_name='tap')
    # Everything below the switch threshold + already on the default →
    # stay put, keep the heartbeat cadence.
    assert spec._next_capture_mic(sc, np, current) is None


def test_next_capture_mic_returns_to_a_changed_default(spectrum):
    np = pytest.importorskip('numpy')
    # We're parked on 'old', everything silent, but the default moved —
    # the tap should follow the default rather than sit on a dead device.
    old = _FakeMic('old', 0.0, np)
    new_default = _FakeMic('new-default', 0.0, np)
    sc = _fake_sc(np, [old, new_default], default_name='new-default')
    assert spec._next_capture_mic(sc, np, old).name == 'new-default'


def test_next_capture_mic_stays_when_default_unchanged(spectrum):
    np = pytest.importorskip('numpy')
    current = _FakeMic('tap', 0.0, np)
    sc = _fake_sc(np, [current], default_name='tap')
    assert spec._next_capture_mic(sc, np, current) is None


def test_probe_peak_survives_a_failing_endpoint(spectrum):
    np = pytest.importorskip('numpy')

    class DeadMic(_FakeMic):
        def recorder(self, samplerate=None, channels=None):
            raise RuntimeError('endpoint gone')

    assert spec._probe_peak(np, DeadMic('dead', 0.9, np)) == 0.0
