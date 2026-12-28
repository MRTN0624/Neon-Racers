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

        if (!Array.isArray(this.data.rankings) || !Number.isSafeInteger(this.data.nextID) ||
            !this.data.results || typeof this.data.results !== 'object') {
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

    resetScores() {
        // Reiniciamos puntos sin eliminar los nicknames ni cambiar sus identificadores.
        // Conservamos los resultados ya procesados para que un reintento no recupere puntos antiguos.
        const data = structuredClone(this.data);
        for (const player of data.rankings) player.score = 0;
        this.save(data);
    }
}
