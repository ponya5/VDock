from types import SimpleNamespace

import pytest

from utils import app_monitor


@pytest.mark.parametrize(('title', 'document', 'expected'), [
    ('Codex', '', 'codex'),
    ('Codex — ChatGPT', '', 'codex'),
    ('A conversation - ChatGPT', '', 'chatgpt'),
    ('ChatGPT', 'https://chatgpt.com/codex/tasks/123', 'codex'),
    ('ChatGPT', 'https://chatgpt.com/c/123', 'chatgpt'),
    ('How to use Codex', '', None),
    ('ChatGPT', '', None),
])
def test_shared_host_view(title, document, expected):
    assert app_monitor._openai_view(title, document) == expected


def test_macos_shared_host_does_not_forward_window_contents(monkeypatch):
    workspace = SimpleNamespace(activeApplication=lambda: {
        'NSApplicationName': 'ChatGPT', 'NSApplicationPath': '/Applications/ChatGPT.app',
        'NSApplicationBundleIdentifier': 'com.openai.codex', 'NSApplicationProcessIdentifier': 55})
    monkeypatch.setattr(app_monitor, 'MACOS_AVAILABLE', True, raising=False)
    monkeypatch.setattr(app_monitor, 'NSWorkspace', SimpleNamespace(sharedWorkspace=lambda: workspace), raising=False)
    monkeypatch.setattr(app_monitor, '_macos_openai_view', lambda pid: 'codex' if pid == 55 else None)
    info = app_monitor.AppMonitor().get_active_window_app_macos()
    assert info['view_id'] == 'codex' and info['window_title'] == 'ChatGPT'


def test_monitor_observes_view_change_in_same_app(monkeypatch):
    monitor = app_monitor.AppMonitor()
    monitor.running = True
    monitor.current_app = {'exe': 'ChatGPT.app', 'view_id': 'codex'}
    updated = dict(monitor.current_app, view_id='chatgpt')
    monkeypatch.setattr(monitor, 'get_active_window_app', lambda: updated)
    monkeypatch.setattr(app_monitor.time, 'sleep', lambda _: setattr(monitor, 'running', False))
    monitor._monitor_loop()
    assert monitor.current_app == updated


@pytest.mark.parametrize(('label', 'expected'), [
    ('Switch mode, current mode: Codex', 'codex'),
    ('Switch mode. Current mode: ChatGPT', 'chatgpt'),
    ('Switch mode: Current mode: Codex', 'codex'),
    ('Switch to Codex', None),
    ('ChatGPT', None),
    ('Codex', None),
])
def test_mode_in_shared_app_sidebar(label, expected):
    switch = dict(AXRole='AXPopUpButton', AXDescription=label)
    sidebar = dict(AXRole='AXGroup', AXDOMIdentifier='app-shell-sidebar', AXChildren=[switch])
    body = dict(AXRole='AXTextArea', AXChildren=[switch])
    window = dict(AXRole='AXWindow', AXChildren=[body, sidebar])

    def attr(node, key):
        assert key != 'AXValue'
        assert node is not body or key == 'AXRole'
        return node.get(key)

    assert app_monitor._openai_mode_switch(window, attr) == expected
    window['AXChildren'] = [body, switch]
    assert app_monitor._openai_mode_switch(window, attr) is None


def test_active_app_survives_stopped_worker_after_restart(monkeypatch):
    from flask import Flask
    from routes import app_monitor as routes
    monitor = SimpleNamespace(running=False, get_current_app=lambda: {'view_id': 'chatgpt'})
    monkeypatch.setattr(routes, 'get_app_monitor', lambda: monitor)
    monkeypatch.setattr(routes, 'get_current_active_app', lambda: {'view_id': 'codex'})
    app = Flask(__name__)
    app.register_blueprint(routes.app_monitor_bp)
    with app.test_client() as client:
        result = client.get('/api/app-monitor/active-app')
        assert result.get_json()['view_id'] == 'codex'
