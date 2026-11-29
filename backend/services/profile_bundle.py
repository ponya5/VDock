"""Carry a profile's uploaded images inside its export file (DL-168).

A profile references uploads by URL (``/api/uploads/avatars/<uuid>.png``,
backgrounds, button images). Those files live on the machine that made the
profile, so an export without them imports with broken images. Export adds
``_assets: {url: data URL}``; import writes each file under a fresh name in the
same upload folder and rewrites the references.
"""
import base64
import binascii
import json
import mimetypes
import re
import uuid
from typing import Any, Dict

from config import Config

ASSETS_KEY = '_assets'
UPLOAD_PREFIX = '/api/uploads/'
# Upload folders an import may write to (see routes/upload.py get_target_dir).
SUBDIRS = {'avatars', 'backgrounds', 'button_backgrounds', 'dashboard_backgrounds'}
EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'mp4', 'webm'}
MAX_ASSET_BYTES = 10 * 1024 * 1024  # same cap as /api/upload
_URL_RE = re.compile(r'/api/uploads/[A-Za-z0-9_]+/[A-Za-z0-9_.-]+')
_DATA_RE = re.compile(r'^data:[\w/+.-]+;base64,(.*)$', re.S)


def _split(url: str):
    """(subdir, ext) for an upload URL we accept, else None."""
    parts = url[len(UPLOAD_PREFIX):].split('/')
    if len(parts) != 2 or parts[0] not in SUBDIRS or '.' not in parts[1]:
        return None
    ext = parts[1].rsplit('.', 1)[1].lower()
    return (parts[0], ext) if ext in EXTENSIONS else None


def collect_assets(profile: Dict[str, Any]) -> Dict[str, str]:
    """Data URLs for every existing upload the profile references."""
    root = Config.UPLOADS_DIR.resolve()
    assets: Dict[str, str] = {}
    for url in set(_URL_RE.findall(json.dumps(profile))):
        if not _split(url):
            continue
        path = (root / url[len(UPLOAD_PREFIX):]).resolve()
        if not path.is_relative_to(root) or not path.is_file():
            continue
        mime = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        assets[url] = f'data:{mime};base64,' + base64.b64encode(path.read_bytes()).decode('ascii')
    return assets


def restore_assets(data: Dict[str, Any]) -> Dict[str, Any]:
    """Write ``data['_assets']`` to disk and return the profile with new URLs.

    Raises ValueError for an asset that is not a valid upload, so a crafted
    file can never write outside the upload folders or store an unknown type.
    """
    assets = data.pop(ASSETS_KEY, None) or {}
    if not isinstance(assets, dict):
        raise ValueError('Invalid assets')
    decoded = []  # validate every asset before writing any
    for url, data_url in assets.items():
        target = _split(url) if isinstance(url, str) and url.startswith(UPLOAD_PREFIX) else None
        match = _DATA_RE.match(data_url) if isinstance(data_url, str) else None
        if not target or not match:
            raise ValueError(f'Invalid asset: {str(url)[:80]}')
        try:
            raw = base64.b64decode(match.group(1), validate=True)
        except (binascii.Error, ValueError):
            raise ValueError(f'Invalid asset data: {url[:80]}')
        if len(raw) > MAX_ASSET_BYTES:
            raise ValueError(f'Asset too large: {url[:80]}')
        decoded.append((url, target, raw))
    renames: Dict[str, str] = {}
    for url, (subdir, ext), raw in decoded:
        folder = Config.UPLOADS_DIR / subdir
        folder.mkdir(parents=True, exist_ok=True)
        name = f'{uuid.uuid4().hex}.{ext}'
        (folder / name).write_bytes(raw)
        renames[url] = f'{UPLOAD_PREFIX}{subdir}/{name}'
    if not renames:
        return data
    text = json.dumps(data)
    for old, new in renames.items():
        text = text.replace(json.dumps(old)[1:-1], json.dumps(new)[1:-1])
    return json.loads(text)
