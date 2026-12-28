//AQUI GESTIONAMOS VICTORY y GAME OVER

//3 SITUACIONES

// Jugador 1    Jugador 2    Resultado
// false        false        Empate
// false        true         Gana jugador 2
// true         false        Gana jugador 1


// Determina el resultado de la partida
function showGameOver(scene, player1, player2) {

    // Reproducimos la música de victoria
    scene.gameOverMusic.play();

    let result;

    if (!player1.alive && !player2.alive) {
        result = "¡EMPATE!";
    }
    else if (!player1.alive) {
        result = "¡JUGADOR 2 HA GANADO!";
    }
    else if (!player2.alive) {
        result = "¡JUGADOR 1 HA GANADO!";
    }

    // Mostramos el resultado
    scene.add.text(400, 260, result, {
        fontSize: '32px',
        color: '#ffffff',
        fontFamily: 'PixelFont',
    }).setOrigin(0.5).setDepth(20);

    let transitioning = false;

    // Se registra cada victoria al terminar la ronda, no al abandonar toda la partida.
    const winnerID = !player1.alive && player2.alive
        ? scene.registry.get('player2ID')
        : !player2.alive && player1.alive ? scene.registry.get('player1ID') : null;
    const resultID = RankingClient.createResultID();
    let saved = !winnerID || scene.isOnline;
    let saving = null;
    const saveStatus = scene.add.text(400, 305, '', {
        fontFamily: 'PixelFont', fontSize: '13px', color: '#ffffff'
    }).setOrigin(0.5).setDepth(20);

    function saveRound() {
        if (saved) return Promise.resolve(true);
        if (saving) return saving;
        saveStatus.setText('Guardando puntuación...');
        saving = RankingClient.saveVictory(winnerID, resultID)
            .then(() => {
                saved = true;
                saveStatus.setText('Victoria guardada');
                return true;
            })
            .catch(error => {
                console.error('Error al guardar la victoria:', error);
                saveStatus.setText('No se guardó. Pulsa ENTER o ESC para reintentar.');
                return false;
            })
            .finally(() => { saving = null; });
        return saving;
    }

    saveRound();

    const reiniciarPartida = async () => {
        if (transitioning) return;
        transitioning = true;
        if (!await saveRound()) {
            transitioning = false;
            return;
        }
        fadeOutVictoryMusic(scene, () => {
            scene.scene.restart({
                score1: scene.score1,
                score2: scene.score2,
                isOnline: scene.isOnline
            });
        });
    };

    const volverAlMenu = async () => {
        if (transitioning) return;
        transitioning = true;
        if (!await saveRound()) {
            transitioning = false;
            return;
        }
        fadeOutVictoryMusic(scene, () => scene.scene.start('MainMenu'));
    };
    //Donde verdaderamente se suman los puntos es en core, podriamos
    //haberlo gestionado de aqui siendo más sencillo, pero dejarlo en core
    //permitirá modularidad


    const btnRestart = scene.add.text(400, 600 - 120, 'VOLVER A JUGAR (ENTER)', {
        fontSize: '20px',
        color: '#F5C518',
        fontFamily: 'PixelFont',
    }).setOrigin(0.5).setDepth(20).setInteractive({ useHandCursor: true });

    btnRestart.on('pointerover', () => {
        btnRestart.setColor('#ffffff');
        btnRestart.setScale(1.05);
    });
    btnRestart.on('pointerout', () => {
        btnRestart.setColor('#F5C518');
        btnRestart.setScale(1);
    });
    btnRestart.on('pointerdown', reiniciarPartida);

    // Instrucción para volver al menú
    const btnMenu = scene.add.text(800 / 2, 600 - 60, 'VOLVER AL MENÚ (ESC)', {
        fontSize: '16px',
        color: '#00A3E0',
        fontFamily: 'PixelFont',
    }).setOrigin(0.5).setDepth(20).setInteractive({ useHandCursor: true });

    btnMenu.on('pointerover', () => {
        btnMenu.setColor('#ffffff');
        btnMenu.setScale(1.05);
    });
    btnMenu.on('pointerout', () => {
        btnMenu.setColor('#00A3E0');
        btnMenu.setScale(1);
    });
    btnMenu.on('pointerdown', volverAlMenu);

    // Volver al menú principal al pulsar ESC y reiniciar la partida al pulsar ENTER
    scene.input.keyboard.on('keydown-ENTER', reiniciarPartida);
    scene.input.keyboard.on('keydown-ESC', volverAlMenu);
    scene.events.once('shutdown', () => {
        scene.input.keyboard.off('keydown-ENTER', reiniciarPartida);
        scene.input.keyboard.off('keydown-ESC', volverAlMenu);
    });
}

// Transición suave para detener la música de victoria
function fadeOutVictoryMusic(scene, callback) {

    scene.tweens.add({
        targets: scene.gameOverMusic,
        volume: 0,
        duration: 1500,
        ease: 'Linear',

        // Cuando termina la transición, detenemos la música
        onComplete: () => {
            scene.gameOverMusic.stop();
            scene.sound.stopByKey('musicMenu');
            // Ejecutamos el cambio de escena
            callback();
        }
    });

}

//-----------------------------------------------------------------
//-----------------------------------------------------------------
