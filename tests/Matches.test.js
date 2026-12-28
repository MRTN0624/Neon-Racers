import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { RankingStore } from '../src/Server/RankingStore.js';

test('Ciclo de vida de partidas, resultados únicos, cancelaciones y persistencia', () => {
    const dir = mkdtempSync(join(process.cwd(), 'matches-test-'));
    const file = join(dir, 'rankings.json');
    // Simula los ficheros ya existentes, sin el nuevo campo de partidas.
    writeFileSync(file, JSON.stringify({ nextID: 1, rankings: [], results: {} }));
    const store = new RankingStore(file);
    const [red, blue] = store.login(['Rojo', 'Azul']);
    const outsiders = store.login(['Otro', 'Cuarto']);
    const connectedUsers = new Map([['client-1', 1], ['client-2', 1]]);
    const handlers = {};
    let sweep, clock = 0;
    const app = {};
    for (const verb of ['get', 'post', 'put', 'delete']) {
        app[verb] = (url, handler) => { handlers[verb + ' ' + url] = handler; };
    }

    const server = readFileSync(new URL('../src/Server/app.js', import.meta.url), 'utf8');
    const start = server.indexOf('function publicMatch');
    const end = server.indexOf('/*', start);
    vm.runInNewContext(server.slice(start, end), {
        app, rankingStore: store, connectedUsers, console,
        validID: id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(id),
        Date: { now: () => clock }, setInterval: handler => { sweep = handler; }
    });

    const token = 'a'.repeat(32);
    const ids = ['1', '2', '3', '4', '5', '6'].map(digit => digit.repeat(32));
    function create(id, playerIDs = [red.id, blue.id], clientID = 'client-1') {
        return call('post', '/matches', { id, token, playerIDs, clientID });
    }

    function call(verb, url, body = {}, params = {}, key = token) {
        const response = { statusCode: 200 };
        const res = {
            status(code) { response.statusCode = code; return this; },
            json(data) { response.data = data; return this; },
            location(path) { response.location = path; return this; },
            send() { return this; }
        };
        handlers[verb + ' ' + url]({ body, params, get: name => name === 'x-match-token' ? key : undefined }, res);
        return response;
    }

    try {
        assert.equal(create(ids[0], [red.id, red.id]).statusCode, 400);
        assert.equal(create(ids[0], [red.id, 999]).statusCode, 404);
        assert.equal(create(ids[0], [red.id, blue.id], 'offline').statusCode, 409);
        const first = create(ids[0]);
        assert.equal(first.statusCode, 201);
        assert.equal(first.data.status, 'active');
        assert.equal(first.data.token, undefined);
        assert.ok(['map1', 'map2', 'map3'].includes(first.data.map));
        assert.equal(create(ids[0]).statusCode, 200);
        assert.equal(store.listMatches().length, 1);

        const finish = { status: 'finished', winnerID: red.id };
        assert.equal(call('put', '/matches/:id', finish, { id: ids[0] }, 'wrong').statusCode, 403);
        assert.equal(call('put', '/matches/:id', { status: 'finished', winnerID: outsiders[0].id }, { id: ids[0] }).statusCode, 400);
        assert.equal(call('put', '/matches/:id', finish, { id: ids[0] }).statusCode, 200);
        assert.equal(store.find(red.id).score, 1);
        assert.equal(call('put', '/matches/:id', finish, { id: ids[0] }).statusCode, 200);
        assert.equal(store.find(red.id).score, 1);
        assert.equal(call('put', '/matches/:id', { status: 'finished', winnerID: blue.id }, { id: ids[0] }).statusCode, 409);
        assert.equal(new RankingStore(file).findMatch(ids[0]).winnerID, red.id);

        assert.equal(create(ids[1]).statusCode, 201);
        assert.equal(call('put', '/matches/:id', { status: 'finished', winnerID: null }, { id: ids[1] }).statusCode, 200);
        assert.equal(store.find(blue.id).score, 0);
        assert.equal(store.findMatch(ids[1]).winnerID, null);

        create(ids[2]);
        create(ids[3]);
        assert.equal(store.findMatch(ids[2]).status, 'cancelled');
        assert.equal(store.findMatch(ids[3]).status, 'active');
        assert.equal(call('delete', '/matches/:id', {}, { id: ids[3] }, 'wrong').statusCode, 403);
        assert.equal(call('delete', '/matches/:id', {}, { id: ids[3] }).statusCode, 204);
        assert.equal(store.findMatch(ids[3]).status, 'cancelled');
        assert.equal(call('put', '/matches/:id', finish, { id: ids[3] }).statusCode, 409);

        create(ids[4]);
        create(ids[5], [red.id, blue.id], 'client-2');
        assert.equal(store.findMatch(ids[4]).status, 'active');
        connectedUsers.delete('client-1');
        sweep();
        clock += 100000;
        sweep();
        assert.equal(store.findMatch(ids[4]).status, 'active');
        connectedUsers.set('client-1', clock);
        sweep();
        connectedUsers.delete('client-1');
        sweep();
        clock += 300000;
        sweep();
        assert.equal(store.findMatch(ids[4]).status, 'cancelled');
        assert.equal(store.findMatch(ids[5]).status, 'active');
        assert.equal(call('get', '/matches').data.length, 6);
        assert.ok(call('get', '/matches').data.every(match => match.token === undefined));

        store.resetScores();
        assert.equal(call('put', '/matches/:id', finish, { id: ids[0] }).statusCode, 200);
        assert.equal(new RankingStore(file).find(red.id).score, 0);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
