import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('La interfaz solicita confirmación, reinicia y actualiza la clasificación', async () => {
    const make = text => ({
        text, setOrigin() { return this; }, setInteractive() { return this; },
        setColor() { return this; }, setDepth() { return this; }, setStrokeStyle() { return this; },
        setText(value) { this.text = value; return this; }, destroy() { this.destroyed = true; },
        on() { return this; }
    });
    class Scene {
        constructor() {
            this.scale = { width: 800, height: 600 };
            this.add = { text: (x, y, text) => make(text), rectangle: () => make('') };
            this.input = { keyboard: { on() {}, off() {} } };
            this.events = { once() {} };
            this.scene = { start() {} };
        }
    }

    let ranking = [{ name: 'Rojo', score: 2 }, { name: 'Azul', score: 0 }];
    let deletes = 0;
    let deny = false;
    const context = vm.createContext({
        Phaser: { Scene }, window: { heartbeatManager: { connected: true } },
        AbortController, setTimeout, clearTimeout,
        fetch: async (url, options) => {
            if (options.method === 'DELETE') {
                deletes++;
                if (deny) return { ok: false, status: 403, json: async () => ({ error: 'Solo localhost' }) };
                ranking = ranking.map(player => ({ ...player, score: 0 }));
                return { ok: true, status: 204 };
            }
            return { ok: true, status: 200, json: async () => ranking };
        }
    });
    vm.runInContext(readFileSync(new URL('../src/Game/Scenes/Ranking.js', import.meta.url), 'utf8') +
        '\nvar scene = new Ranking();', context);
    const scene = context.scene;
    scene.create();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(scene.rows.length, 1);
    assert.match(scene.rows[0].text, /Rojo/);
    scene.openConfirmation();
    assert.equal(scene.confirmPanel.length, 6);
    scene.closeConfirmation();
    assert.equal(deletes, 0);

    scene.openConfirmation();
    await scene.resetRanking();
    assert.equal(deletes, 1);
    assert.match(scene.status.text, /correctamente/);
    assert.match(scene.rows[0].text, /no hay puntuaciones/);

    deny = true;
    scene.openConfirmation();
    await scene.resetRanking();
    assert.equal(deletes, 2);
    assert.match(scene.status.text, /Solo localhost/);
    assert.equal(scene.resetting, false);
});
