import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Salir espera al registro en curso y detiene los latidos sin reconectar', async () => {
    const events = {};
    const methods = [];
    let releaseRegistration;
    const context = vm.createContext({
        window: { addEventListener: (name, fn) => { events[name] = fn; } },
        crypto, AbortController, setTimeout, clearTimeout, setInterval, clearInterval,
        console,
        fetch: async (url, options) => {
            methods.push(options.method);
            if (options.method === 'POST') {
                await new Promise(resolve => { releaseRegistration = resolve; });
                return { ok: true, json: async () => ({ clients: [context.manager.playerID], connected: 1 }) };
            }
            assert.equal(url, '/player/' + context.manager.playerID);
            assert.equal(options.keepalive, true);
            return { ok: true, status: 204 };
        }
    });
    vm.runInContext(source('src/Server/HeartbeatManager.js') + '\nvar manager = new HeartbeatManager({});', context);
    const manager = context.manager;
    manager.start();
    const exit = manager.disconnect();
    assert.deepEqual(methods, ['POST']);
    releaseRegistration();
    await exit;
    assert.deepEqual(methods, ['POST', 'DELETE']);
    assert.equal(manager.running, false);
    assert.equal(manager.connected, false);
    manager.start();
    events.pageshow({ persisted: true });
    events.pagehide();
    await manager.sendHeartbeat();
    assert.deepEqual(methods, ['POST', 'DELETE']);
});

test('La opción SALIR desconecta, detiene el juego y carga una página sin Phaser', async () => {
    const calls = [];
    let releaseDisconnect;
    const context = vm.createContext({
        Phaser: { Scene: class {} },
        AudioManager: { playEffect() {} },
        window: {
            heartbeatManager: { connected: true, disconnect: () => {
                calls.push('disconnect');
                return new Promise(resolve => { releaseDisconnect = resolve; });
            } },
            location: { replace: url => calls.push(url) }
        }
    });
    vm.runInContext(source('src/Game/Scenes/MainMenu.js') + '\nvar menu = new MainMenu();', context);
    const menu = context.menu;
    menu.selectedOption = 6;
    menu.input = { enabled: true, keyboard: { enabled: true } };
    menu.menuOptions = Array.from({ length: 7 }, () => ({ setText() {} }));
    menu.sound = { stopAll: () => calls.push('stopAll') };
    menu.game = { destroy: removeCanvas => { assert.equal(removeCanvas, true); calls.push('destroy'); } };
    menu.executeSelectedOption();
    menu.executeSelectedOption();
    assert.deepEqual(calls, ['stopAll', 'disconnect']);
    assert.equal(menu.input.enabled, false);
    releaseDisconnect();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, ['stopAll', 'disconnect', 'destroy', 'exit.html']);
    const html = source('src/Game/exit.html');
    assert.doesNotMatch(html, /<script\b/i);
    assert.match(html, /href="idx\.html"/);
});
