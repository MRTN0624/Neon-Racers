// Funciones de comunicación con la API de usuarios, puntuaciones y partidas.
class RankingClient {
    static async request(url, body, method = 'POST', token = null, keepalive = false) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);

        try {
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['X-Match-Token'] = token;

            const response = await fetch(url, {
                method, headers,
                body: body === undefined ? undefined : JSON.stringify(body),
                signal: controller.signal, keepalive
            });

            const data = response.status === 204 ? null : await response.json();
            if (!response.ok) {
                const error = new Error(data?.error || 'HTTP ' + response.status);
                error.status = response.status;
                throw error;
            }
            return data;
        } finally {
            clearTimeout(timer);
        }
    }

    static login(names) {
        return this.request('/users/login', { names });
    }

    static createResultID() {
        return Array.from(crypto.getRandomValues(new Uint8Array(16)),
            byte => byte.toString(16).padStart(2, '0')).join('');
    }

    // Un identificador por ronda y un token privado para finalizarla o cancelarla.
    static async startMatch(registry) {
        const body = {
            id: this.createResultID(),
            token: this.createResultID(),
            clientID: window.heartbeatManager.playerID,
            playerIDs: [registry.get('player1ID'), registry.get('player2ID')]
        };
        let match;
        try {
            match = await this.request('/matches', body);
        } catch (error) {
            // Si no llegó la respuesta, repetimos exactamente la misma creación.
            if (error.status && error.status < 500) throw error;
            match = await this.request('/matches', body);
        }
        if (match.status !== 'active') throw new Error('La ronda no está activa');
        return { ...match, token: body.token };
    }

    static async finishMatch(match, winnerID) {
        const finished = await this.request('/matches/' + match.id,
            { status: 'finished', winnerID }, 'PUT', match.token);
        Object.assign(match, finished);
        return finished;
    }

    static async cancelMatch(match, keepalive = false) {
        if (!match || match.status !== 'active') return;
        await this.request('/matches/' + match.id, undefined, 'DELETE', match.token, keepalive);
        match.status = 'cancelled';
    }

    static getMatch(match) {
        return this.request('/matches/' + match.id, undefined, 'GET');
    }
}
