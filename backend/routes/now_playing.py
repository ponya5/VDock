"""Now-playing (SMTC) routes, backed by services/now_playing.py.

The socket event pushes changes; these endpoints re-sync a freshly loaded
or reconnected client and serve the cached album art the payload's
``has_art`` flag only points at (contract: collab/contracts/rest-api.md).
"""
import math

from flask import Blueprint, current_app, jsonify, request, send_file

from auth import require_auth
from services import now_playing

now_playing_bp = Blueprint('now_playing', __name__, url_prefix='/api')


@now_playing_bp.route('/now-playing', methods=['GET'])
@require_auth
def get_now_playing():
    """Current SMTC snapshot.

    ``available: false`` means the host can't answer (no winsdk / not
    Windows); ``track: null`` means it can but nothing is playing.
    """
    snapshot = now_playing.snapshot() or {}
    return jsonify({
        'success': True,
        'available': now_playing.available(),
        'track': snapshot if snapshot.get('title') or snapshot.get('artist') else None,
        **({'access_denied': snapshot['access_denied']} if snapshot.get('access_denied') else {}),
    })


@now_playing_bp.post('/now-playing/seek')
@require_auth
def seek_now_playing():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or any(
        type(data.get(k)) not in (int, float) or not 0 <= data[k] < math.inf
        for k in ('position_s', 'ts')
    ):
        return jsonify(success=False, error='Invalid position or track revision'), 400
    try:
        track = now_playing.seek(data['position_s'], data['ts'])
    except Exception:
        current_app.logger.exception('Media seek failed')
        return jsonify(success=False, error='Player unavailable'), 502
    if not track:
        return jsonify(success=False, error='Could not confirm seek on this track'), 409
    return jsonify(success=True, track=track)


@now_playing_bp.route('/now-playing/art', methods=['GET'])
@require_auth
def get_now_playing_art():
    """The current track's cached album art — 404 when there is none."""
    path = now_playing.art_path()
    if not path.is_file():
        return jsonify({'success': False, 'error': 'No album art'}), 404
    return send_file(str(path), mimetype=now_playing.art_mime())
