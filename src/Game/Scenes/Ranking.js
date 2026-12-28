class Ranking extends Phaser.Scene {
    constructor() {
        super('Ranking');
    }

    create() {
        const { width, height } = this.scale;
        this.activeView = true;
        this.loading = false;
        this.resetting = false;
        this.confirmPanel = [];
        this.rows = [];

        this.add.text(width / 2, 50, 'TOP 10 RANKINGS', {
            fontSize: '36px',
            fontFamily: 'Arial',
            color: '#ffd700',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        this.status = this.add.text(width / 2, 93, '', {
            fontSize: '14px',
            fontFamily: 'PixelFont',
            color: '#cccccc',
            wordWrap: { width: width - 40 },
            align: 'center'
        }).setOrigin(0.5);

        // Botón para reiniciar las puntuaciones. El servidor comprueba los permisos.
        this.resetButton = this.add.text(width / 2, height - 79, 'BORRAR RANKING [R]', {
            fontSize: '17px',
            fontFamily: 'PixelFont',
            color: '#ff7777'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        this.resetButton.on('pointerdown', () => this.openConfirmation());

        const back = this.add.text(width / 2, height - 40, 'PULSA ESC PARA VOLVER', {
            fontSize: '16px',
            color: '#00ffff',
            fontFamily: 'PixelFont'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        back.on('pointerdown', () => this.goBack());
        back.on('pointerover', () => back.setColor('#ffffff'));
        back.on('pointerout', () => back.setColor('#00ffff'));

        const backKey = event => {
            if (!event.repeat) this.goBack();
        };
        const resetKey = event => {
            if (!event.repeat) this.openConfirmation();
        };
        const acceptKey = event => {
            if (!event.repeat && this.confirmPanel.length) this.resetRanking();
        };
        this.input.keyboard.on('keydown-ESC', backKey);
        this.input.keyboard.on('keydown-R', resetKey);
        this.input.keyboard.on('keydown-ENTER', acceptKey);

        this.events.once('shutdown', () => {
            this.activeView = false;
            if (this.requestController) this.requestController.abort();
            this.input.keyboard.off('keydown-ESC', backKey);
            this.input.keyboard.off('keydown-R', resetKey);
            this.input.keyboard.off('keydown-ENTER', acceptKey);
        });

        this.loadRanking();
    }

    async request(options = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        this.requestController = controller;
        try {
            const response = await fetch('/rankings', {
                ...options, signal: controller.signal, cache: 'no-store'
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || 'HTTP ' + response.status);
            }
            return response.status === 204 ? null : await response.json();
        } finally {
            clearTimeout(timer);
            if (this.requestController === controller) this.requestController = null;
        }
    }

    showStatus(message, color = '#cccccc') {
        if (this.activeView) this.status.setText(message).setColor(color);
    }

    async loadRanking(successMessage = '') {
        this.loading = true;
        this.showStatus('Cargando puntuaciones...');
        try {
            const rankings = await this.request();
            if (!this.activeView) return;
            for (const row of this.rows) row.destroy();
            this.rows = [];

            // Los jugadores con cero victorias no ocupan puestos en la clasificación.
            const top10 = rankings.filter(player => player.score > 0)
                .sort((a, b) => b.score - a.score).slice(0, 10);

            if (top10.length === 0) {
                this.rows.push(this.add.text(this.scale.width / 2, 280, 'Aún no hay puntuaciones registradas', {
                    fontSize: '22px', color: '#cccccc'
                }).setOrigin(0.5));
            } else {
                top10.forEach((entry, index) => {
                    const pos = index + 1;
                    const color = pos === 1 ? '#ffd700' : pos === 2 ? '#c0c0c0' : pos === 3 ? '#cd7f32' : '#ffffff';
                    const fila = pos + '. ' + entry.name.padEnd(15, ' ') + ' - ' + entry.score + ' pts';
                    this.rows.push(this.add.text(this.scale.width / 2, 130 + index * 36, fila, {
                        fontSize: '22px', fontFamily: 'monospace', color
                    }).setOrigin(0.5));
                });
            }
            this.showStatus(successMessage, '#00ff88');
        } catch (error) {
            this.showStatus('No se pudo cargar el ranking: ' + error.message, '#ff7777');
        } finally {
            if (this.activeView) this.loading = false;
        }
    }

    openConfirmation() {
        if (this.loading || this.resetting || this.confirmPanel.length || !window.heartbeatManager?.connected) return;
        const { width, height } = this.scale;
        const cx = width / 2, cy = height / 2;
        const overlay = this.add.rectangle(cx, cy, width, height, 0x050819, 0.9)
            .setDepth(20).setInteractive();
        const panel = this.add.rectangle(cx, cy, 570, 220, 0x080c20)
            .setStrokeStyle(2, 0xff7777).setDepth(21);
        const title = this.add.text(cx, cy - 74, '¿BORRAR EL RANKING?', {
            fontFamily: 'PixelFont', fontSize: '22px', color: '#ff7777'
        }).setOrigin(0.5).setDepth(22);
        const explanation = this.add.text(cx, cy - 16, 'Todas las puntuaciones volverán a cero.\nLos nicknames se conservarán.\nSolo desde el equipo servidor.', {
            fontFamily: 'PixelFont', fontSize: '15px', align: 'center', color: '#ffffff',
            lineSpacing: 7
        }).setOrigin(0.5).setDepth(22);
        const accept = this.add.text(cx - 125, cy + 74, 'CONFIRMAR [ENTER]', {
            fontFamily: 'PixelFont', fontSize: '15px', color: '#ff7777'
        }).setOrigin(0.5).setDepth(22).setInteractive({ useHandCursor: true });
        const cancel = this.add.text(cx + 125, cy + 74, 'CANCELAR [ESC]', {
            fontFamily: 'PixelFont', fontSize: '15px', color: '#00ffff'
        }).setOrigin(0.5).setDepth(22).setInteractive({ useHandCursor: true });
        accept.on('pointerdown', () => this.resetRanking());
        cancel.on('pointerdown', () => this.closeConfirmation());
        this.confirmPanel = [overlay, panel, title, explanation, accept, cancel];
    }

    closeConfirmation() {
        for (const element of this.confirmPanel) element.destroy();
        this.confirmPanel = [];
    }

    async resetRanking() {
        if (this.resetting || !this.confirmPanel.length || !window.heartbeatManager?.connected) return;
        this.closeConfirmation();
        this.resetting = true;
        this.showStatus('Borrando puntuaciones...');
        try {
            await this.request({ method: 'DELETE' });
            if (this.activeView) await this.loadRanking('Ranking reiniciado correctamente');
        } catch (error) {
            this.showStatus('No se pudo borrar: ' + error.message, '#ff7777');
        } finally {
            if (this.activeView) this.resetting = false;
        }
    }

    goBack() {
        if (this.confirmPanel.length) {
            this.closeConfirmation();
            return;
        }
        if (!this.resetting) this.scene.start('MainMenu');
    }
}
