// Gestor del cliente. El latido sigue activo aunque Phaser pause una escena.
class HeartbeatManager {
    constructor(game) {
        this.game = game;

        // Un ID distinto por pestaña, también en una red local HTTP.
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        this.playerID = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

        this.connected = false;
        this.registered = false;
        this.running = false;
        this.sending = false;
        this.exiting = false;
        this.pendingHeartbeat = null;
        this.clients = new Set();
        this.pausedScenes = [];
        this.pausedSounds = [];
        this.blocked = false;

        window.addEventListener('pagehide', () => this.stop());
        window.addEventListener('pageshow', event => {
            if (event.persisted) this.start();
        });
    }

    start() {
        if (this.running || this.exiting) return;
        this.running = true;
        const tick = () => {
            if (!this.running || this.sending) return;
            this.pendingHeartbeat = this.sendHeartbeat();
        };
        tick();
        this.interval = setInterval(tick, 2000);
    }

    async request(url, options = {}) {
        // Si el servidor no contesta, no dejamos el fetch abierto indefinidamente.
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        this.controller = controller;

        try {
            return await fetch(url, { ...options, signal: controller.signal, cache: 'no-store' });
        } finally {
            clearTimeout(timeout);
            if (this.controller === controller) this.controller = null;
        }
    }

    async register() {
        return this.request('/player', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ID: this.playerID })
        });
    }

    async sendHeartbeat() {
        if (this.sending || !this.running) return;
        this.sending = true;

        try {
            let response;
            if (this.registered) {
                response = await this.request('/player/' + this.playerID, { method: 'PUT' });
                // Si el servidor reinició o caducó nuestro ID, nos registramos otra vez.
                if (response.status === 404 && this.running) response = await this.register();
            } else {
                response = await this.register();
            }

            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (!Array.isArray(data.clients) || !data.clients.includes(this.playerID)) {
                throw new Error('Respuesta de conexión inválida');
            }

            if (!this.running) return;
            this.registered = true;
            this.updateClients(data.clients);
            this.updateConnection(true, data.connected);

        } catch (error) {
            if (!this.running) return;
            this.registered = false;
            if (this.connected) console.warn('Conexión perdida:', error.message);
            this.updateConnection(false);
        } finally {
            this.sending = false;
        }
    }

    updateClients(ids) {
        const updated = new Set(ids);
        for (const ID of updated) {
            if (ID !== this.playerID && !this.clients.has(ID)) console.log('Otro cliente conectado:', ID);
        }
        for (const ID of this.clients) {
            if (ID !== this.playerID && !updated.has(ID)) console.log('Otro cliente desconectado:', ID);
        }
        this.clients = updated;
    }

    updateConnection(status, total = 0) {
        if (status && !this.connected) console.log('Conectado al servidor');
        this.connected = status;
        const estado = document.getElementById('estadoConexion');
        estado.textContent = status ? 'SERVIDOR: ' + total + ' ONLINE' : 'DESCONECTADO';
        estado.className = status ? 'conectado' : 'desconectado';

        if (status) this.resumeGame();
        else this.pauseGame();
    }

    pauseGame() {
        if (this.blocked) return;
        this.blocked = true;

        // Recordamos únicamente las escenas activas y sonidos que estaban sonando.
        this.pausedScenes = this.game.scene.getScenes(true)
            .map(scene => scene.sys.settings.key)
            .filter(key => key !== 'DisconnectedScene');
        for (const key of this.pausedScenes) this.game.scene.pause(key);

        this.pausedSounds = this.game.sound.getAll().filter(sound => sound.isPlaying);
        for (const sound of this.pausedSounds) sound.pause();

        this.game.scene.start('DisconnectedScene');
    }

    resumeGame() {
        if (!this.blocked) return;
        this.blocked = false;
        this.game.scene.stop('DisconnectedScene');

        for (const key of this.pausedScenes) this.game.scene.resume(key);
        for (const sound of this.pausedSounds) {
            if (sound.isPaused) sound.resume();
        }
        this.pausedScenes = [];
        this.pausedSounds = [];
    }

    // Salida voluntaria: esperamos el latido en curso antes de enviar el DELETE.
    // Así no puede registrarse otra vez el cliente después de desconectarlo.
    async disconnect() {
        if (this.exiting) return;
        this.exiting = true;
        this.running = false;
        this.registered = false;
        this.connected = false;
        clearInterval(this.interval);
        await this.pendingHeartbeat;

        try {
            await this.request('/player/' + this.playerID, { method: 'DELETE', keepalive: true });
        } catch (error) {
            // Si el servidor no responde, caducará el cliente por falta de latidos.
            console.warn('No se pudo notificar la salida:', error.message);
        }
    }

    stop() {
        if (!this.running) return;
        this.running = false;
        this.registered = false;
        this.connected = false;
        clearInterval(this.interval);
        if (this.controller) this.controller.abort();

        // Al cerrar la pestaña avisamos al servidor. Si no llega el DELETE, expirará el latido.
        fetch('/player/' + this.playerID, { method: 'DELETE', keepalive: true })
            .catch(() => {});
    }
}
