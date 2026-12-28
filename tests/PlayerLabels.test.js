import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('Nicknames en marcador y victoria, con ajuste de etiquetas largas', async () => {
    const labels = [];
    function label(value, style = {}) {
        const item = {
            text: value, scale: 1, style,
            get width() { return this.text.length * 22; },
            setText(value) { this.text = value; return this; },
            setScale(scale) { this.scale = scale; return this; },
            setOrigin() { return this; }, setDepth() { return this; },
            setStrokeStyle() { return this; }, setInteractive() { return this; },
            setColor() { return this; }, on() { return this; }
        };
        labels.push(item);
        return item;
    }
    const names = { player1Name: 'WWWWWWWWWWWWWWW', player2Name: 'Ázul', player1ID: 1, player2ID: 2 };
    class Scene {
        constructor() {
            this.registry = { get: key => names[key] };
            this.scale = { width: 800, height: 600 };
        }
    }

    const context = vm.createContext({
        Phaser: { Scene },
        RankingClient: { finishMatch: async () => ({ status: 'finished' }) },
        console
    });
    for (const file of ['Scenes/Core.js', 'Mecanics/Game_Over.js']) {
        vm.runInContext(readFileSync(new URL('../src/Game/' + file, import.meta.url), 'utf8'), context);
    }
    vm.runInContext(`var core = new Core(); core.init({ score1: 9999, score2: 2, match: { id: 'ronda-1', status: 'active' } });`, context);
    const core = context.core;
    core.scoreText1 = label('');
    core.scoreText2 = label('');
    core.updateScoreboard();
    assert.equal(core.scoreText1.text, names.player1Name + ': 9999');
    assert.equal(core.scoreText2.text, 'Ázul: 2');
    assert.ok(core.scoreText1.width * core.scoreText1.scale <= 369);
    assert.equal(core.scoreText2.scale, 1);
    context.scene = core;
    vm.runInContext('updateScore(scene, true)', context);
    assert.equal(core.scoreText1.text, names.player1Name + ': 10000');
    assert.ok(core.scoreText1.width * core.scoreText1.scale <= 369);

    core.add = { text: (x, y, value, style) => label(value, style), rectangle: () => label('') };
    core.gameOverMusic = { play() {} };
    core.input = { keyboard: { on() {}, off() {} } };
    core.events = { once() {} };
    vm.runInContext('showGameOver(scene, { alive: true }, { alive: false })', context);
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(labels.some(item => item.text === names.player1Name && item.style.color === '#ff9a9a'));
    assert.ok(labels.some(item => item.text === '¡HA GANADO!'));
    assert.ok(labels.some(item => item.text === 'Victoria guardada'));
    assert.ok(!labels.some(item => /JUGADOR [12] HA GANADO/.test(item.text)));
});
