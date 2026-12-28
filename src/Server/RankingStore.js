import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// El fichero queda fuera de src, por lo que Express no lo sirve como archivo estático.
export class RankingStore {
    constructor(file = fileURLToPath(new URL('../../data/rankings.json', import.meta.url))) {
        this.file = file;
        this.data = existsSync(file)
            ? JSON.parse(readFileSync(file, 'utf8'))
            : { nextID: 1, rankings: [], results: {} };

        // Los archivos de datos de la fase anterior no tenían partidas.
        this.data.matches ??= [];

        if (!Array.isArray(this.data.rankings) || !Number.isSafeInteger(this.data.nextID) ||
            !this.data.results || typeof this.data.results !== 'object' || !Array.isArray(this.data.matches)) {
            throw new Error('El fichero de rankings no tiene el formato esperado');
        }
    }

    // Primero escribimos en un fichero temporal. Si falla, conservamos los datos anteriores.
    save(data) {
        mkdirSync(dirname(this.file), { recursive: true });
        writeFileSync(this.file + '.tmp', JSON.stringify(data, null, 2), 'utf8');
        renameSync(this.file + '.tmp', this.file);
        this.data = data;
    }

    all() {
        return this.data.rankings;
    }

    find(id) {
        return this.data.rankings.find(player => player.id === id);
    }

    findByName(name) {
        return this.data.rankings.find(player => RankingStore.nameKey(player.name) === RankingStore.nameKey(name));
    }

    static nameKey(name) {
        return name.normalize('NFC').trim().toLowerCase();
    }

    addPlayer(data, name, score = 0) {
        const player = { id: data.nextID++, name, score, timestamp: new Date().toISOString() };
        data.rankings.push(player);
        return player;
    }

    login(names) {
        const data = structuredClone(this.data);
        const players = names.map(name => {
            const found = data.rankings.find(player => RankingStore.nameKey(player.name) === RankingStore.nameKey(name));
            return found || this.addPlayer(data, name);
        });
        if (data.nextID !== this.data.nextID) this.save(data);
        return players;
    }

    create(name, score) {
        const data = structuredClone(this.data);
        const player = this.addPlayer(data, name, score);
        this.save(data);
        return player;
    }

    update(id, name, score) {
        const data = structuredClone(this.data);
        const player = data.rankings.find(player => player.id === id);
        // PUT sustituye el estado actual. No acumula puntos.
        player.name = name;
        player.score = score;
        this.save(data);
        return player;
    }

    // POST representa una victoria nueva. El mismo resultID no se contabiliza dos veces.
    addResult(id, resultID) {
        const key = id + ':' + resultID;
        if (Object.hasOwn(this.data.results, key)) {
            return { player: this.find(id), created: false };
        }
        const data = structuredClone(this.data);
        const player = data.rankings.find(player => player.id === id);
        if (!Number.isSafeInteger(player.score + 1)) throw new Error('Puntuación fuera de rango');
        player.score++;
        data.results[key] = true;
        this.save(data);
        return { player, created: true };
    }

    listMatches() {
        return this.data.matches;
    }

    findMatch(id) {
        return this.data.matches.find(match => match.id === id);
    }

    createMatch({ id, token, clientID, playerIDs, map }) {
        const data = structuredClone(this.data);
        const now = new Date().toISOString();

        // Una pestaña solo juega una ronda activa. Reiniciar cancela la anterior.
        for (const match of data.matches) {
            if (match.clientID === clientID && match.status === 'active') {
                match.status = 'cancelled';
                match.endedAt = now;
            }
        }

        const match = {
            id, token, clientID, playerIDs, map, status: 'active',
            winnerID: null, startedAt: now, endedAt: null
        };
        data.matches.push(match);
        this.save(data);
        return match;
    }

    finishMatch(id, winnerID) {
        const data = structuredClone(this.data);
        const match = data.matches.find(match => match.id === id);

        if (!match || match.status !== 'active') throw new Error('Partida no activa');
        if (winnerID !== null && !match.playerIDs.includes(winnerID)) throw new Error('Ganador inválido');

        match.status = 'finished';
        match.winnerID = winnerID;
        match.endedAt = new Date().toISOString();

        if (winnerID !== null) {
            const player = data.rankings.find(player => player.id === winnerID);
            if (!player || !Number.isSafeInteger(player.score + 1)) throw new Error('Puntuación inválida');
            player.score++;
            data.results['match:' + id] = true;
        }

        // Guardamos estado y puntuación juntos: no puede registrarse dos veces la misma victoria.
        this.save(data);
        return match;
    }

    cancelMatch(id) {
        const current = this.findMatch(id);
        if (!current || current.status !== 'active') return current;
        const data = structuredClone(this.data);
        const match = data.matches.find(match => match.id === id);
        match.status = 'cancelled';
        match.endedAt = new Date().toISOString();
        this.save(data);
        return match;
    }

    resetScores() {
        // Reiniciamos puntos sin eliminar los nicknames ni cambiar sus identificadores.
        // Conservamos los resultados ya procesados para que un reintento no recupere puntos antiguos.
        const data = structuredClone(this.data);
        for (const player of data.rankings) player.score = 0;
        this.save(data);
    }
}
