//ESTE ES NUESTRO SERVIDOR CON NODE.JS
import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { RankingStore } from './RankingStore.js';

const app = express();
const server = createServer(app);

// ==========================================
// 1. SECCIÓN API REST (EXPRESS)
// ==========================================

const rankingStore = new RankingStore();

app.use(express.json());
app.use(express.static('src'));

function cleanName(value) {
    if (typeof value !== 'string') return null;
    const name = value.trim().normalize('NFC');
    return name.length >= 1 && name.length <= 15 && !/[\x00-\x1f\x7f]/.test(name) ? name : null;
}

function validScore(score) {
    return Number.isSafeInteger(score) && score >= 0;
}

function playerID(value) {
    return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0
        ? Number(value) : null;
}

// Las operaciones administrativas solo pueden ejecutarse en el equipo servidor.
// No confiamos en X-Forwarded-For: comprobamos la dirección real de la conexión TCP.
function requireLocalAdmin(req, res) {
    const address = req.socket?.remoteAddress;
    const local = address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
    const origin = req.get('origin');
    const sameOrigin = !origin || origin === req.protocol + '://' + req.get('host');

    if (!local || !sameOrigin) {
        res.status(403).json({ error: 'Esta operación solo está permitida desde el equipo servidor (localhost)' });
        return false;
    }
    return true;
}

// Login por nickname de los dos jugadores locales. No requiere contraseña.
app.post('/users/login', (req, res) => {
    const { names } = req.body || {};
    if (!Array.isArray(names) || names.length !== 2) {
        return res.status(400).json({ error: 'Se requieren dos nicknames' });
    }
    const clean = names.map(cleanName);
    if (clean.some(name => !name) || RankingStore.nameKey(clean[0]) === RankingStore.nameKey(clean[1])) {
        return res.status(400).json({ error: 'Los nicknames deben ser válidos y diferentes' });
    }

    const players = rankingStore.login(clean);
    console.log('Nicknames registrados:', players.map(player => player.name).join(', '));
    res.status(200).json({ players });
});

// Crear un jugador con una puntuación inicial.
app.post('/rankings', (req, res) => {
    if (!requireLocalAdmin(req, res)) return;
    const { name, score } = req.body || {};
    const clean = cleanName(name);
    if (!clean || !validScore(score)) {
        return res.status(400).json({ error: 'Nickname y puntuación entera no negativa requeridos' });
    }
    if (rankingStore.findByName(clean)) {
        return res.status(409).json({ error: 'El nickname ya existe' });
    }

    const player = rankingStore.create(clean, score);
    res.status(201).location('/rankings/' + player.id).json(player);
});

app.get('/rankings', (req, res) => {
    res.status(200).json(rankingStore.all());
});

app.get('/rankings/:id', (req, res) => {
    const id = playerID(req.params.id);
    if (id === null) return res.status(400).json({ error: 'ID inválido' });
    const player = rankingStore.find(id);
    if (!player) return res.status(404).json({ error: 'Jugador no encontrado' });
    res.status(200).json(player);
});

// PUT sustituye el nombre y la puntuación: repetirlo no suma más puntos.
app.put('/rankings/:id', (req, res) => {
    if (!requireLocalAdmin(req, res)) return;
    const id = playerID(req.params.id);
    const { name, score } = req.body || {};
    const clean = cleanName(name);

    if (id === null || !clean || !validScore(score)) {
        return res.status(400).json({ error: 'ID, nickname o puntuación inválidos' });
    }
    if (!rankingStore.find(id)) return res.status(404).json({ error: 'Jugador no encontrado' });
    const existing = rankingStore.findByName(clean);
    if (existing && existing.id !== id) return res.status(409).json({ error: 'El nickname ya existe' });

    const player = rankingStore.update(id, clean, score);
    console.log('Ranking actualizado:', id);
    res.status(200).json(player);
});

// Una victoria es un recurso nuevo, identificado para poder reintentar sin duplicar puntos.
app.post('/rankings/:id/results', (req, res) => {
    // Ruta de mantenimiento anterior. El juego registra los resultados mediante /matches.
    if (!requireLocalAdmin(req, res)) return;
    const id = playerID(req.params.id);
    const { resultID } = req.body || {};
    if (id === null || typeof resultID !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(resultID)) {
        return res.status(400).json({ error: 'ID del jugador o del resultado inválido' });
    }
    if (!rankingStore.find(id)) return res.status(404).json({ error: 'Jugador no encontrado' });

    const result = rankingStore.addResult(id, resultID);
    if (result.created) console.log('Victoria registrada:', id, '| Puntos:', result.player.score);
    res.status(result.created ? 201 : 200).json(result.player);
});

app.delete('/rankings', (req, res) => {
    if (!requireLocalAdmin(req, res)) return;
    rankingStore.resetScores();
    console.log('Ranking reiniciado');
    res.status(204).send();
});

////////////////////////////
// 2. Gestión de conexión y desconexión
////////////////////////////

// Cada cliente tiene su propio ID y su propio instante de último latido.
const connectedUsers = new Map();
const HEARTBEAT_TIMEOUT = 10000;

function validID(ID) {
    return typeof ID === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(ID);
}

function connectionStatus(ID) {
    return { ID, connected: connectedUsers.size, clients: [...connectedUsers.keys()] };
}

// Registrar un cliente. Repetir el POST con el mismo ID no crea otra conexión.
app.post('/player', (req, res) => {
    const { ID } = req.body || {};

    if (!validID(ID)) {
        return res.status(400).json({ error: 'ID del cliente inválido' });
    }

    const exists = connectedUsers.has(ID);
    connectedUsers.set(ID, Date.now());
    if (!exists) console.log('Cliente conectado:', ID, '| Total:', connectedUsers.size);

    res.status(exists ? 200 : 201).location('/player/' + ID).json(connectionStatus(ID));
});

// Actualizar el latido de un cliente concreto.
app.put('/player/:id', (req, res) => {
    const ID = req.params.id;
    if (!validID(ID)) return res.status(400).json({ error: 'ID inválido' });

    if (!connectedUsers.has(ID)) {
        return res.status(404).json({ error: 'Cliente no registrado' });
    }

    connectedUsers.set(ID, Date.now());
    res.status(200).json(connectionStatus(ID));
});

// Consultar el estado de una conexión y el número total de clientes.
app.get('/player/:id', (req, res) => {
    const ID = req.params.id;
    if (!connectedUsers.has(ID)) return res.status(404).json({ error: 'Cliente no registrado' });
    res.json({ ...connectionStatus(ID), lastHeartbeat: connectedUsers.get(ID) });
});

app.get('/connected', (req, res) => {
    res.json({ connected: connectedUsers.size });
});

// Desconectar únicamente el cliente que cierra su sesión.
app.delete('/player/:id', (req, res) => {
    const ID = req.params.id;
    if (connectedUsers.delete(ID)) {
        console.log('Cliente desconectado:', ID, '| Total:', connectedUsers.size);
    }
    res.status(204).send();
});

// Si un cliente desaparece sin enviar DELETE, lo eliminamos desde el servidor.
setInterval(() => {
    const now = Date.now();

    for (const [ID, lastHeartbeat] of connectedUsers) {
        if (now - lastHeartbeat >= HEARTBEAT_TIMEOUT) {
            connectedUsers.delete(ID);
            console.log('Cliente desconectado por timeout:', ID, '| Total:', connectedUsers.size);
        }
    }
}, 2000);

// ==========================================
// 3. ESTADO DE LAS PARTIDAS LOCALES
// ==========================================

function publicMatch(match) {
    // No devolvemos el token privado de gestión de la ronda.
    const { token, ...info } = match;
    return info;
}

function validMatchToken(value) {
    return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

function ownsMatch(req, match) {
    return req.get('x-match-token') === match.token;
}

app.post('/matches', (req, res) => {
    const { id, token, clientID, playerIDs } = req.body || {};

    if (!validMatchToken(id) || !validMatchToken(token) || !validID(clientID) ||
        !Array.isArray(playerIDs) || playerIDs.length !== 2 ||
        !playerIDs.every(player => Number.isSafeInteger(player) && player > 0) ||
        playerIDs[0] === playerIDs[1]) {
        return res.status(400).json({ error: 'Datos de partida inválidos' });
    }
    if (!connectedUsers.has(clientID)) {
        return res.status(409).json({ error: 'Cliente no conectado' });
    }
    if (!playerIDs.every(player => rankingStore.find(player))) {
        return res.status(404).json({ error: 'Jugador no registrado' });
    }

    // Repetir la creación con el mismo identificador devuelve la misma ronda.
    const existing = rankingStore.findMatch(id);
    if (existing) {
        if (existing.token !== token || existing.clientID !== clientID ||
            existing.playerIDs.some((player, index) => player !== playerIDs[index])) {
            return res.status(409).json({ error: 'Conflicto de identificador de partida' });
        }
        return res.status(200).json(publicMatch(existing));
    }

    const map = ['map1', 'map2', 'map3'][Math.floor(Math.random() * 3)];
    const match = rankingStore.createMatch({ id, token, clientID, playerIDs, map });
    console.log('Partida creada:', id, '| Jugadores:', playerIDs.join(', '), '| Mapa:', map);
    res.status(201).location('/matches/' + id).json(publicMatch(match));
});

app.get('/matches', (req, res) => {
    res.json(rankingStore.listMatches().map(publicMatch));
});

app.get('/matches/:id', (req, res) => {
    const match = rankingStore.findMatch(req.params.id);
    if (!match) return res.status(404).json({ error: 'Partida no encontrada' });
    res.json(publicMatch(match));
});

app.put('/matches/:id', (req, res) => {
    const match = rankingStore.findMatch(req.params.id);
    if (!match) return res.status(404).json({ error: 'Partida no encontrada' });
    if (!ownsMatch(req, match)) return res.status(403).json({ error: 'Token de partida inválido' });

    const { status, winnerID } = req.body || {};
    if (status !== 'finished' || (winnerID !== null && !match.playerIDs.includes(winnerID))) {
        return res.status(400).json({ error: 'Resultado inválido: el ganador debe participar en la partida, o ser null si hay empate' });
    }

    // Si la petición anterior llegó pero se perdió su respuesta, no sumamos otra victoria.
    if (match.status === 'finished' && match.winnerID === winnerID) {
        return res.status(200).json(publicMatch(match));
    }
    if (match.status !== 'active') {
        return res.status(409).json({ error: 'La partida ya no está activa' });
    }
    if (!connectedUsers.has(match.clientID)) {
        return res.status(409).json({ error: 'Cliente no conectado' });
    }

    const finished = rankingStore.finishMatch(match.id, winnerID);
    console.log('Partida finalizada:', match.id, '| Ganador:', winnerID ?? 'EMPATE');
    res.status(200).json(publicMatch(finished));
});

// DELETE cancela una partida en curso sin adjudicar una victoria.
// Conservamos su estado como información histórica.
app.delete('/matches/:id', (req, res) => {
    const match = rankingStore.findMatch(req.params.id);
    if (!match) return res.status(404).json({ error: 'Partida no encontrada' });
    if (!ownsMatch(req, match)) return res.status(403).json({ error: 'Token de partida inválido' });

    if (match.status === 'active') {
        rankingStore.cancelMatch(match.id);
        console.log('Partida cancelada:', match.id);
    }
    res.status(204).send();
});

// Una desconexión breve no cancela la partida local: el heartbeat permite recuperarla.
// Si el cliente desaparece más de cinco minutos, cerramos la ronda huérfana.
const abandonedMatches = new Map();
setInterval(() => {
    try {
        const now = Date.now();
        const active = new Set();

        for (const match of rankingStore.listMatches()) {
            if (match.status !== 'active') continue;
            active.add(match.id);
            if (connectedUsers.has(match.clientID)) {
                abandonedMatches.delete(match.id);
                continue;
            }
            if (!abandonedMatches.has(match.id)) abandonedMatches.set(match.id, now);
            if (now - abandonedMatches.get(match.id) >= 300000) {
                rankingStore.cancelMatch(match.id);
                abandonedMatches.delete(match.id);
                console.log('Partida cancelada por desconexión:', match.id);
            }
        }

        for (const id of abandonedMatches.keys()) {
            if (!active.has(id)) abandonedMatches.delete(id);
        }
    } catch (error) {
        console.error('Error al revisar partidas abandonadas:', error.message);
    }
}, 2000);

/*
// ==========================================
// 2. SECCIÓN WEBSOCKETS (TIEMPO REAL)
// ==========================================

// Creamos el servidor WebSocket enganchado al mismo servidor HTTP y en la ruta /playersData
const wss = new WebSocketServer({ server });

// Guardamos las conexiones de los jugadores activos (máximo 2)
let players = [null, null];

wss.on('connection', (ws) => {
    // Buscamos el primer hueco libre (0 para Player 1, 1 para Player 2)
    let playerIndex = players.indexOf(null);

    if (playerIndex === -1) {
        console.log('Sala llena, rechazando conexión');
        ws.close();
        return;
    }

    players[playerIndex] = ws;
    const role = playerIndex + 1; // 1 o 2
    console.log(`Jugador ${role} conectado al WebSocket`);

    // Le avisamos al cliente de qué jugador es (1 o 2)
    ws.send(JSON.stringify({
        type: 'ASSIGN_ROLE',
        role: role
    }));

    // Cuando recibimos movimiento de este jugador, se lo reenviamos al rival
    ws.on('message', (data) => {
        const opponentIndex = playerIndex === 0 ? 1 : 0;
        const opponentSocket = players[opponentIndex];

        if (opponentSocket && opponentSocket.readyState === 1) { // 1 = WebSocket.OPEN
            opponentSocket.send(data.toString());
        }
    });

    // Si se desconecta, liberamos su hueco
    ws.on('close', () => {
        console.log(`Jugador ${role} desconectado`);
        players[playerIndex] = null;
    });
});

*/
// Devolvemos también los errores inesperados en formato JSON.
app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status === 400 ? 400 : 500;
    console.error('Error en API REST:', error.message);
    res.status(status).json({ error: status === 400 ? 'JSON inválido' : 'Error interno del servidor' });
});

// ==========================================
// 3. ARRANQUE DEL SERVIDOR COMPARTIDO
// ==========================================

server.listen(8080, () => {
    console.log('Servidor escuchando en http://localhost:8080/Game/idx.html');
    console.log('A la espera de conexiones con cliente');
});
