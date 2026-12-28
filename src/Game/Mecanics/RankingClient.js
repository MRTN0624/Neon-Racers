// Funciones de comunicación con la API de usuarios y puntuaciones.
class RankingClient {
    static async request(url, body) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                signal: controller.signal
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'HTTP ' + response.status);
            return data;
        } finally {
            clearTimeout(timer);
        }
    }

    static login(names) {
        return this.request('/users/login', { names });
    }

    static saveVictory(playerID, resultID) {
        return this.request('/rankings/' + playerID + '/results', { resultID });
    }

    static createResultID() {
        return Array.from(crypto.getRandomValues(new Uint8Array(16)),
            byte => byte.toString(16).padStart(2, '0')).join('');
    }
}
