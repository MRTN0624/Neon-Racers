class PauseMenu extends Phaser.Scene {
    constructor() {
        super('PauseMenu');
    }

    create() {
        const core = this.scene.get('Core');
        this.transitioning = false;
        this.errorText = this.add.text(400, 490, '', { fontFamily: 'PixelFont', fontSize: '13px', color: '#ff7777' }).setOrigin(0.5).setDepth(10);

        // Pausar la música de la partida
        if (core.gameplayMusic && core.gameplayMusic.isPlaying) {
            core.gameplayMusic.pause();
        }

        // Fondo oscuro semitransparente
        this.add.rectangle(
            400, 300, 800, 600, 0x050819, 0.85
        );

        // Título
        this.add.text(400, 145, 'PARTIDA EN PAUSA', {
            fontFamily: 'PixelFont',
            fontSize: '38px',
            color: '#00ffff',
            stroke: '#003b66',
            strokeThickness: 4
        }).setOrigin(0.5);

        // Opciones del menú
        const options = [
            {
                label: 'CONTINUAR',
                action: () => this.continueGame()
            },
            {
                label: 'REINICIAR',
                action: () => this.restartGame()
            },
            {
                label: 'MENÚ PRINCIPAL',
                action: () => this.goToMenu()
            }
        ];

        // Crear botones interactivos
        options.forEach((option, index) => {
            const text = this.add.text(
                400,
                265 + index * 75,
                option.label,
                {
                    fontFamily: 'PixelFont',
                    fontSize: '26px',
                    color: '#ffffff',
                    backgroundColor: '#14213d',
                    padding: { x: 20, y: 12 }
                }
            )
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

            text.on('pointerover', () => {
                text.setColor('#00ffff');
                text.setScale(1.05);
            });

            text.on('pointerout', () => {
                text.setColor('#ffffff');
                text.setScale(1);
            });

            text.on('pointerdown', option.action);
        });

        // Instrucciones de reanudación asociadas a los nicknames de cada jugador.
        const pauseStyle = {
            fontFamily: 'PixelFont, Arial, sans-serif',
            fontSize: '16px'
        };
        const hint1 = this.add.text(200, 530, core.player1Name + ': Q', {
            ...pauseStyle, color: '#ff9a9a'
        }).setOrigin(0.5);
        const hint2 = this.add.text(600, 530, core.player2Name + ': P', {
            ...pauseStyle, color: '#86c9ff'
        }).setOrigin(0.5);
        fitPlayerText(hint1, 350);
        fitPlayerText(hint2, 350);
        this.add.text(400, 558, 'PULSA Q O P PARA CONTINUAR', {
            ...pauseStyle, color: '#ffffff'
        }).setOrigin(0.5);

        // Jugador 1: Q
        // Jugador 2: P
        // Evitar repeticiones al mantener la tecla
        const resumeWithKeyboard = (event) => {
            if (event.repeat) {
                return;
            }

            this.continueGame();
        };

        this.input.keyboard.on('keydown-Q', resumeWithKeyboard);
        this.input.keyboard.on('keydown-P', resumeWithKeyboard);
    }

    // Reanudar la partida
    continueGame() {
        if (this.transitioning) return;
        const core = this.scene.get('Core');

        if (core.gameplayMusic && core.gameplayMusic.isPaused) {
            core.gameplayMusic.resume();
        }

        this.scene.resume('Core');
        this.scene.stop();
    }

    // Reiniciar la partida
    async restartGame() {
        if (this.transitioning) return;
        this.transitioning = true;
        const core = this.scene.get('Core');

        try {
            // Crear otra ronda cancela automáticamente la anterior en el servidor.
            const match = await RankingClient.startMatch(core.registry);
            if (core.match) core.match.status = 'cancelled';

            this.scene.stop('Core');
            this.scene.start('Core', { score1: 0, score2: 0, isOnline: false, match });
        } catch (error) {
            this.errorText.setText('No se pudo reiniciar. Inténtalo de nuevo.');
            this.transitioning = false;
        }
    }

    // Volver al menú principal
    async goToMenu() {
        if (this.transitioning) return;
        this.transitioning = true;
        const core = this.scene.get('Core');

        try {
            await RankingClient.cancelMatch(core.match);
            this.scene.stop('Core');
            this.scene.start('MainMenu');
        } catch (error) {
            this.errorText.setText('No se pudo cancelar la ronda. Inténtalo de nuevo.');
            this.transitioning = false;
        }
    }
}
