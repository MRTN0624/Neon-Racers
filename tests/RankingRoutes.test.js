import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { RankingStore } from '../src/Server/RankingStore.js';

test('Validación y estados HTTP de los handlers del ranking (simulación de Express)', () => {
    const dir = mkdtempSync(join(process.cwd(), 'routes-test-'));
    const file = join(dir, 'rankings.json');
    let handlers = {};
    let app = { use() {} };
    for (const verb of ['get', 'post', 'put', 'delete']) {
        app[verb] = (route, handler) => { handlers[verb + ' ' + route] = handler; };
    }

    class TestStore extends RankingStore {
        constructor() { super(file); }
    }

    const server = readFileSync(new URL('../src/Server/app.js', import.meta.url), 'utf8');
    const start = server.indexOf('const rankingStore');
    const end = server.indexOf('////////////////////////////', start);
    vm.runInNewContext(server.slice(start, end), {
        app, RankingStore: TestStore, express: { json() {}, static() {} }, console
    });

    function call(verb, url, body = {}, params = {}) {
        const response = { statusCode: 200 };
        const res = {
            status(code) { response.statusCode = code; return this; },
            json(data) { response.data = data; return this; },
            location(path) { response.location = path; return this; },
            send() { return this; }
        };
        handlers[verb + ' ' + url]({ body, params }, res);
        return response;
    }

    try {
        assert.equal(call('post', '/users/login', { names: ['Ana', 'ANA'] }).statusCode, 400);
        const login = call('post', '/users/login', { names: ['Ana', 'Luis'] });
        assert.equal(login.statusCode, 200);
        const id = String(login.data.players[0].id);
        assert.equal(call('post', '/rankings', { name: 'ana', score: 0 }).statusCode, 409);
        assert.equal(call('post', '/rankings', { name: 'Eva', score: -3 }).statusCode, 400);
        assert.equal(call('post', '/rankings', { name: 'Eva', score: '3' }).statusCode, 400);
        assert.equal(call('get', '/rankings/:id', {}, { id: '1abc' }).statusCode, 400);
        assert.equal(call('get', '/rankings/:id', {}, { id: '999' }).statusCode, 404);
        assert.equal(call('post', '/rankings/:id/results', { resultID: 'ronda-1' }, { id }).statusCode, 201);
        const retry = call('post', '/rankings/:id/results', { resultID: 'ronda-1' }, { id });
        assert.equal(retry.statusCode, 200);
        assert.equal(retry.data.score, 1);
        assert.equal(call('put', '/rankings/:id', { name: 'Ana', score: 5 }, { id }).data.score, 5);
        assert.equal(call('put', '/rankings/:id', { name: 'Ana', score: 5 }, { id }).data.score, 5);
        assert.equal(call('get', '/rankings').data.length, 2);
        assert.equal(new RankingStore(file).find(Number(id)).score, 5);
        assert.equal(call('delete', '/rankings').statusCode, 204);
        assert.equal(new RankingStore(file).all().length, 0);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
