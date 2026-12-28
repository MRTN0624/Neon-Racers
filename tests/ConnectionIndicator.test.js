import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('El indicador global no depende del menú ni se oculta al cambiar de escena', () => {
    const html = source('src/Game/idx.html');
    const menu = source('src/Game/Scenes/MainMenu.js');
    const css = source('src/Game/decor.css');
    assert.match(html, /<div class="conexion" role="status"[^>]*>\s*<p id="estadoConexion" class="conectando">CONECTANDO\.\.\.<\/p>/);
    assert.equal((html.match(/id="estadoConexion"/g) || []).length, 1);
    assert.ok(html.indexOf('class="conexion"') < html.indexOf('class="arcade-wrapper"'));
    assert.doesNotMatch(menu, /estadoConexion|parentElement\.hidden/);
    assert.match(css, /\.conexion\s*\{[^}]*pointer-events:\s*none/);
    assert.doesNotMatch(source('src/Game/exit.html'), /estadoConexion/);
});

test('El estado y el contador cambian aunque el jugador esté en otra escena', () => {
    const indicator = { textContent: '', className: '' };
    const actions = [];
    const context = vm.createContext({ window: { addEventListener() {} }, crypto, console,
        document: { getElementById: () => indicator } });
    vm.runInContext(source('src/Server/HeartbeatManager.js') + '\nvar manager = new HeartbeatManager({});', context);
    const manager = context.manager;
    manager.pauseGame = () => actions.push('pause');
    manager.resumeGame = () => actions.push('resume');
    manager.updateConnection(true, 2);
    assert.equal(indicator.textContent, 'SERVIDOR: 2 ONLINE');
    assert.equal(indicator.className, 'conectado');
    manager.updateConnection(false);
    assert.equal(indicator.textContent, 'DESCONECTADO');
    assert.equal(indicator.className, 'desconectado');
    manager.updateConnection(true, 1);
    assert.equal(indicator.textContent, 'SERVIDOR: 1 ONLINE');
    assert.deepEqual(actions, ['resume', 'pause', 'resume']);
});
