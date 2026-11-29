"""DL-168: device kind, preset avatars served, profile export carries its images."""
import base64
import json

import pytest

from app import app
from config import Config
from services import devices, profile_bundle

PNG = base64.b64decode(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
)
ANDROID_UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'


@pytest.fixture
def client():
    app.config['TESTING'] = True
    with app.test_client() as test_client:
        yield test_client


@pytest.fixture
def dirs(tmp_path, monkeypatch):
    monkeypatch.setattr(Config, 'UPLOADS_DIR', tmp_path / 'uploads')
    monkeypatch.setattr(Config, 'PROFILES_DIR', tmp_path / 'profiles')
    (tmp_path / 'uploads' / 'avatars').mkdir(parents=True)
    (tmp_path / 'profiles').mkdir()
    return tmp_path


def test_device_kind_survives_rename():
    device_id = devices.register(ANDROID_UA, '192.168.35.133', 'phone-aaaaaaaa')
    devices.rename(device_id, 'DS21')
    devices.register(ANDROID_UA, '192.168.68.107', device_id)
    row = next(d for d in devices.list_devices() if d['id'] == device_id)
    assert row['label'] == 'DS21'
    assert row['kind'] == 'Android phone'


def test_preset_avatar_path_reaches_static_serving(client):
    # Before DL-168 every /avatars/* got {'error': 'Not found'} without a file lookup.
    res = client.get('/avatars/no-such-avatar.png')
    assert res.status_code == 404
    assert res.get_json()['error'] == 'File not found'


def _profile(avatar):
    return {'id': 'p1', 'name': 'Mine', 'avatar': avatar, 'scenes': [], 'pages': []}


def test_export_bundles_uploaded_avatar(client, dirs):
    (dirs / 'uploads' / 'avatars' / 'me.png').write_bytes(PNG)
    (dirs / 'profiles' / 'p1.json').write_text(json.dumps(_profile('/api/uploads/avatars/me.png')))
    exported = client.get('/api/profiles/p1/export').get_json()['profile']
    assert exported['_assets']['/api/uploads/avatars/me.png'].startswith('data:image/png;base64,')


def test_export_skips_preset_avatar(client, dirs):
    (dirs / 'profiles' / 'p1.json').write_text(json.dumps(_profile('/avatars/3.png')))
    assert '_assets' not in client.get('/api/profiles/p1/export').get_json()['profile']


def test_import_restores_files_and_rewrites_refs(client, dirs):
    data = _profile('/api/uploads/avatars/me.png')
    data['_assets'] = {'/api/uploads/avatars/me.png': 'data:image/png;base64,' + base64.b64encode(PNG).decode()}
    res = client.post('/api/profiles/import', json=data)
    assert res.status_code == 201, res.get_json()
    avatar = res.get_json()['profile']['avatar']
    assert avatar.startswith('/api/uploads/avatars/') and avatar != '/api/uploads/avatars/me.png'
    assert (dirs / 'uploads' / avatar[len('/api/uploads/'):]).read_bytes() == PNG
    assert client.get(avatar).data == PNG


@pytest.mark.parametrize('url,payload', [
    ('/api/uploads/../../evil.png', 'data:image/png;base64,AAAA'),
    ('/api/uploads/avatars/x.exe', 'data:image/png;base64,AAAA'),
    ('/api/uploads/secrets/x.png', 'data:image/png;base64,AAAA'),
    ('/api/uploads/avatars/x.png', 'not a data url'),
])
def test_import_rejects_bad_assets(client, dirs, url, payload):
    data = _profile(url)
    data['_assets'] = {url: payload}
    res = client.post('/api/profiles/import', json=data)
    assert res.status_code == 400
    assert not any((dirs / 'uploads').rglob('*.*'))


def test_import_without_assets_still_works(client, dirs):
    res = client.post('/api/profiles/import', json=_profile('/avatars/2.png'))
    assert res.status_code == 201
    assert res.get_json()['profile']['avatar'] == '/avatars/2.png'


def test_bundle_round_trip_unit(dirs):
    (dirs / 'uploads' / 'avatars' / 'me.png').write_bytes(PNG)
    profile = _profile('/api/uploads/avatars/me.png')
    profile['_assets'] = profile_bundle.collect_assets(profile)
    restored = profile_bundle.restore_assets(profile)
    assert '_assets' not in restored
    assert (dirs / 'uploads' / restored['avatar'][len('/api/uploads/'):]).read_bytes() == PNG


def test_uploaded_image_loads_without_token_when_auth_on(client, dirs, monkeypatch):
    # <img src> on a phone carries no bearer token (DL-168).
    monkeypatch.setattr(Config, 'REQUIRE_AUTH', True)
    monkeypatch.setattr('auth.auth_manager.is_trusted_local_request', lambda: False)
    name = 'a' * 32 + '.png'
    (dirs / 'uploads' / 'avatars' / name).write_bytes(PNG)
    (dirs / 'uploads' / 'avatars' / 'guessable.png').write_bytes(PNG)
    assert client.get(f'/api/uploads/avatars/{name}').data == PNG
    assert client.get('/api/uploads/avatars/guessable.png').status_code == 401
