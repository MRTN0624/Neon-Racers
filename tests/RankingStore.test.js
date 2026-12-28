import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RankingStore } from '../src/Server/RankingStore.js';

test('Login, puntuaciones, persistencia y reinicio del ranking', () => {
    const dir = mkdtempSync(join(process.cwd(), 'ranking-test-'));
    const file = join(dir, 'rankings.json');

    try {
        let store = new RankingStore(file);
        assert.equal(store.all().length, 0);
        const [p1, p2] = store.login(['Martín', 'Azul']);
        assert.notEqual(p1.id, p2.id);
        assert.equal(p1.score, 0);
        assert.equal(store.login(['MARTÍN', 'azul'])[0].id, p1.id);
        assert.equal(store.all().length, 2);

        assert.equal(store.addResult(p1.id, 'ronda-1').created, true);
        assert.equal(store.addResult(p1.id, 'ronda-1').created, false);
        assert.equal(store.find(p1.id).score, 1);
        assert.equal(store.addResult(p1.id, 'ronda-2').player.score, 2);
        assert.equal(store.addResult(p2.id, 'ronda-3').player.score, 1);
        store.update(p1.id, 'Martín', 7);
        store.update(p1.id, 'Martín', 7);
        assert.equal(store.find(p1.id).score, 7);

        store = new RankingStore(file);
        assert.equal(store.find(p1.id).score, 7);
        assert.equal(store.addResult(p1.id, 'ronda-1').created, false);
        assert.equal(store.find(p2.id).score, 1);
        assert.equal(JSON.parse(readFileSync(file, 'utf8')).rankings.length, 2);
        store.resetScores();
        store = new RankingStore(file);
        assert.equal(store.all().length, 2);
        assert.equal(store.find(p1.id).score, 0);
        assert.equal(store.find(p2.id).score, 0);
        assert.equal(store.login(['Martín', 'Azul'])[0].id, p1.id);
        assert.equal(store.addResult(p1.id, 'ronda-1').created, false);
        assert.equal(store.find(p1.id).score, 0);
        assert.equal(store.addResult(p1.id, 'ronda-4').player.score, 1);
        assert.ok(store.create('Nuevo', 0).id > p2.id);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
