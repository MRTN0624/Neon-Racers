class MainMenu extends Phaser.Scene {

    constructor() {
        super('MainMenu');
    }

    // Inicialización de los elementos del menú principal
    create() {

        this.panelRegistro = null;
        this.exiting = false;
        // Eliminamos el panel HTML si abandonamos la escena.
        this.events.once('shutdown', this.cerrarPanelRegistro, this);

        //this.sound.stopAll(); //Si no pones este stop si estas en ayuda y vuelves al menu, se solapan las canciones y suena todo a la vez.

        // Detener la música de las partidas
        this.sound.stopByKey('game_music');
        this.sound.stopByKey('game_music2');
        this.sound.stopByKey('game_music3');

        // Música del menú principal
        // if (!this.sound.get('musicMenu') ||
        //     !this.sound.get('musicMenu').isPlaying) {

        //     this.menuMusic = this.sound.add('musicMenu', {
        //         loop: true,
        //         volume: 0.5
        //     });

        //     this.menuMusic.play();
        // }
        // else { this.menuMusic = existingMusic;
        //     if (!this.menuMusic.isPlaying) {
        //         this.menuMusic.play();
        //     }
        // }

        const menuTracks = this.sound.getAll('musicMenu'); //Coges todas las instancias de sonido las guardas en un array
        const isAlreadyPlaying = menuTracks.some(track => track.isPlaying); //Devuelve true si al menos una de las pistas esta sonando

        if (!isAlreadyPlaying) {
            this.sound.removeByKey('musicMenu');
            this.menuMusic = this.sound.add('musicMenu', { loop: true });
            this.menuMusic.play();
        }

        // 1. Configuración visual de la escena
        const canvas = document.getElementById('gameCanvas');

        const width = canvas.width;
        const height = canvas.height;

        // 2. Fondo del menú
        this.add.image(
            width / 2,
            height / 2,
            'menuBackground'
        ).setDisplaySize(width, height);

        // 3. Opciones del menú
        const options = [
            'JUGAR LOCAL',
            'JUGAR EN LÍNEA (PRÓXIMAMENTE)',
            'RANKING',
            'OPCIONES',
            'AYUDA',
            'CRÉDITOS',
            'SALIR'
        ];

        this.menuOptions = [];

        const startY = height / 2 - 45;
        const spacing = 45;

        options.forEach((option, index) => {

            const text = this.add.text(
                width / 2,
                startY + index * spacing,
                option,
                {
                    fontSize: index === 1 ? '17px' : '24px',
                    color: index === 1 ? '#8b94a8' : '#ffffff',
                    fontFamily: 'PixelFont',
                }
            )
                .setOrigin(0.5)
                .setInteractive({
                    useHandCursor: true
                });

            // El modo en línea estará disponible en la fase 4.
            if (index === 1) {
                text.disableInteractive();
                this.menuOptions.push(text);
                return;
            }

            // Seleccionar al pasar el ratón
            text.on('pointerover', () => {
                if (this.panelRegistro) return;
                if (this.selectedOption !== index) AudioManager.playEffect(this, 'sfx_menu', 0.3);
                this.selectedOption = index;
                this.updateMenuSelection();
            });

            // Ejecutar la opción al hacer clic
            text.on('pointerdown', () => {
                if (this.panelRegistro) return;
                this.selectedOption = index;
                this.executeSelectedOption();
            });

            this.menuOptions.push(text);
        });

        // 4. Flecha de selección
        this.selectedOption = 0;

        this.menuArrow = this.add.image(
            width / 2 - 130,
            this.menuOptions[this.selectedOption].y,
            'menuArrow'
        ).setDisplaySize(40, 40);

        this.updateMenuSelection();

        // 5. Navegación por teclado

        // Subir con flecha arriba o W
        const moveUp = () => {
            if (this.panelRegistro) return;

            AudioManager.playEffect(this, 'sfx_menu', 0.3);
            this.selectedOption--;
            if (this.selectedOption === 1) this.selectedOption--;

            if (this.selectedOption < 0) {
                this.selectedOption =
                    this.menuOptions.length - 1;
            }

            this.updateMenuSelection();
        };

        this.input.keyboard.on('keydown-UP', moveUp);
        this.input.keyboard.on('keydown-W', moveUp);

        // Bajar con flecha abajo o S
        const moveDown = () => {
            if (this.panelRegistro) return;

            AudioManager.playEffect(this, 'sfx_menu', 0.3);
            this.selectedOption++;
            if (this.selectedOption === 1) this.selectedOption++;

            if (this.selectedOption >= this.menuOptions.length) {
                this.selectedOption = 0;
            }

            this.updateMenuSelection();
        };

        this.input.keyboard.on('keydown-DOWN', moveDown);
        this.input.keyboard.on('keydown-S', moveDown);

        // Confirmar con ENTER
        this.input.keyboard.on('keydown-ENTER', (event) => {
            if (event.repeat || this.panelRegistro) return;
            this.executeSelectedOption();
        });

        // Retirar la pantalla de carga
        this.scene.stop('LoadingScreen');

        // Solo una instancia de HeartbeatManager para todas las escenas.
        if (!window.heartbeatManager) {
            window.heartbeatManager = new HeartbeatManager(this.game);
            window.heartbeatManager.start();
        }

        const estado = document.getElementById('estadoConexion');
        estado.parentElement.hidden = false;
        this.events.once('shutdown', () => {
            estado.parentElement.hidden = true;
        });
    }

    // Ejecutar la opción seleccionada
    executeSelectedOption() {
        if (this.panelRegistro || this.exiting || !window.heartbeatManager?.connected) return;


        //Los registery me permiten almacenar un dato global para que pueda ser compartido
        //Entre escenas sin necesidad de estar pasándolos todo el rato en el cambio de escena

        AudioManager.playEffect(this, 'sfx_select');
        switch (this.selectedOption) {

            case 0: // JUGAR LOCAL
                this.abrirPanelRegistro();
                break;

            case 1: // JUGAR EN LÍNEA (próximamente)
                break;

            case 2: // RANKING
                this.scene.start('Ranking');
                break;

            case 3: // OPCIONES
                this.scene.start('Settings');
                break;

            case 4: // AYUDA
                this.scene.start('Help');
                break;

            case 5: // CRÉDITOS
                this.scene.start('Credits');
                break;

            case 6: // SALIR
                this.salirDelJuego();
                break;
        }
    }

    // El navegador no permite cerrar una pestaña abierta manualmente con window.close().
    // Salimos a una página sin Phaser, después de desconectar esta sesión.
    async salirDelJuego() {
        if (this.exiting) return;
        this.exiting = true;
        this.input.enabled = false;
        this.input.keyboard.enabled = false;
        this.menuOptions[6].setText('SALIENDO...');
        this.sound.stopAll();

        try {
            await window.heartbeatManager?.disconnect();
        } finally {
            this.game.destroy(true);
            window.location.replace('exit.html');
        }
    }

    // Panel de registro integrado en MainMenu.
    abrirPanelRegistro() {
        if (this.panelRegistro) return;

        // Capa semitransparente que bloquea el ratón sobre el menú.
        const capa = document.createElement('div');
        this.panelRegistro = capa;
        Object.assign(capa.style, {
            position: 'fixed',
            zIndex: '1000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            backgroundColor: 'rgba(5, 8, 25, 0.85)'
        });

        // Formulario con campos HTML para poder escribir, borrar y usar TAB.
        const formulario = document.createElement('form');
        formulario.noValidate = true;
        formulario.setAttribute('role', 'dialog');
        formulario.setAttribute('aria-modal', 'true');
        formulario.setAttribute('aria-label', 'Registro de jugadores');
        Object.assign(formulario.style, {
            boxSizing: 'border-box',
            width: '420px',
            flexShrink: '0',
            padding: '25px',
            border: '2px solid #00ffff',
            borderRadius: '6px',
            backgroundColor: '#080c20',
            boxShadow: '0 0 20px #00ffff66',
            color: '#ffffff',
            fontFamily: 'PixelFont, Arial, sans-serif',
            transformOrigin: 'center center'
        });

        formulario.innerHTML = `
            <h2 style="margin:0 0 22px;text-align:center;color:#00ffff;font-size:23px">
                REGISTRO DE JUGADORES
            </h2>
            <label for="nicknameP1" style="display:block;color:#ff6666;margin-bottom:8px">
                JUGADOR 1 (ROJO)
            </label>
            <input id="nicknameP1" type="text" maxlength="15" autocomplete="off"
                required placeholder="Nickname"
                style="box-sizing:border-box;width:100%;padding:12px;margin-bottom:18px;background:#14213d;border:1px solid #ff6666;border-radius:4px;color:#ffffff;font:inherit">

            <label for="nicknameP2" style="display:block;color:#66ccff;margin-bottom:8px">
                JUGADOR 2 (AZUL)
            </label>
            <input id="nicknameP2" type="text" maxlength="15" autocomplete="off"
                required placeholder="Nickname"
                style="box-sizing:border-box;width:100%;padding:12px;background:#14213d;border:1px solid #66ccff;border-radius:4px;color:#ffffff;font:inherit">

            <p id="errorRegistro" role="alert" style="min-height:20px;margin:12px 0;color:#ff7777;font-size:13px"></p>

            <button type="submit"
                style="width:100%;padding:12px;background:#00ffff;border:0;border-radius:4px;color:#080c20;font:inherit;cursor:pointer">
                JUGAR
            </button>
            <button type="button" id="cancelarRegistro"
                style="width:100%;margin-top:10px;padding:10px;background:transparent;border:1px solid #00ffff;border-radius:4px;color:#00ffff;font:inherit;cursor:pointer">
                CANCELAR
            </button>
        `;

        capa.appendChild(formulario);
        document.body.appendChild(capa);
        this.formularioRegistro = formulario;
        this.posicionarPanelRegistro();

        const inputP1 = formulario.querySelector('#nicknameP1');
        const inputP2 = formulario.querySelector('#nicknameP2');
        const error = formulario.querySelector('#errorRegistro');

        // El menú sigue visible, pero no recibe las teclas del formulario.
        capa.addEventListener('keydown', (event) => {
            event.stopPropagation();
            if (event.key === 'Escape') {
                event.preventDefault();
                this.cerrarPanelRegistro();
            } else if (event.key === 'Enter' && event.repeat) {
                event.preventDefault();
            } else if (event.key === 'Tab') {
                // Mantenemos el foco dentro del panel.
                const controles = [...formulario.querySelectorAll('input, button')];
                if (event.shiftKey && document.activeElement === controles[0]) {
                    event.preventDefault();
                    controles[controles.length - 1].focus();
                } else if (!event.shiftKey && document.activeElement === controles[controles.length - 1]) {
                    event.preventDefault();
                    controles[0].focus();
                }
            }
        });
        capa.addEventListener('keyup', (event) => event.stopPropagation());

        formulario.querySelector('#cancelarRegistro').addEventListener('click', () => {
            this.cerrarPanelRegistro();
        });

        let registering = false;
        formulario.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (this.panelRegistro !== capa || registering || !window.heartbeatManager?.connected) return;

            const p1 = inputP1.value.trim();
            const p2 = inputP2.value.trim();

            if (!p1 || !p2) {
                error.textContent = 'Introduce el nickname de ambos jugadores.';
                (!p1 ? inputP1 : inputP2).focus();
                return;
            }

            // No permitimos dos nicknames iguales, porque el ranking usa el nombre.
            if (p1.toLowerCase() === p2.toLowerCase()) {
                error.textContent = 'Los nicknames deben ser diferentes.';
                inputP2.focus();
                return;
            }

            registering = true;
            const submit = formulario.querySelector('button[type="submit"]');
            submit.disabled = true;
            error.textContent = 'Registrando jugadores...';

            try {
                const { players } = await RankingClient.login([p1, p2]);

                if (this.panelRegistro !== capa) return;
                if (!window.heartbeatManager.connected) {
                    throw new Error('Se ha perdido la conexión. Inténtalo de nuevo.');
                }

                // Guardamos los IDs que devuelve el servidor, no únicamente los nombres.
                this.registry.set('player1Name', players[0].name);
                this.registry.set('player2Name', players[1].name);
                this.registry.set('player1ID', players[0].id);
                this.registry.set('player2ID', players[1].id);

                // El servidor registra la ronda y selecciona su escenario.
                const match = await RankingClient.startMatch(this.registry);
                if (this.panelRegistro !== capa || !window.heartbeatManager.connected) {
                    RankingClient.cancelMatch(match).catch(console.error);
                    throw new Error('No se pudo iniciar la ronda. Inténtalo de nuevo.');
                }

                this.cerrarPanelRegistro();
                this.scene.start('Core', {
                    score1: 0,
                    score2: 0,
                    isOnline: false,
                    match
                });
            } catch (err) {
                error.textContent = 'No se pudo registrar: ' + err.message;
            } finally {
                registering = false;
                submit.disabled = false;
            }
        });

        inputP1.focus({ preventScroll: true });
    }

    // Ajusta la capa a la posición real del canvas, respetando vuestro CSS.
    posicionarPanelRegistro() {
        if (!this.panelRegistro) return;

        const rect = this.game.canvas.getBoundingClientRect();
        const escala = Math.min(rect.width / this.scale.width,
            rect.height / this.scale.height);

        Object.assign(this.panelRegistro.style, {
            left: rect.left + 'px',
            top: rect.top + 'px',
            width: rect.width + 'px',
            height: rect.height + 'px'
        });
        this.formularioRegistro.style.transform = 'scale(' + escala + ')';
    }

    cerrarPanelRegistro() {
        if (!this.panelRegistro) return;
        this.panelRegistro.remove();
        this.panelRegistro = null;
        this.formularioRegistro = null;
    }

    update() {
        if (this.panelRegistro) this.posicionarPanelRegistro();
    }

    // Actualización visual de la opción seleccionada
    updateMenuSelection() {

        this.menuOptions.forEach((option, index) => {

            if (index === 1) {
                option.setColor('#8b94a8');
                option.setScale(1);
            } else if (index === this.selectedOption) {
                option.setColor('#00ffff');
                option.setScale(1.08);
            }
            else {
                option.setColor('#ffffff');
                option.setScale(1);
            }
        });

        // Mover la flecha a la opción seleccionada
        this.menuArrow.y =
            this.menuOptions[this.selectedOption].y;
    }

}
