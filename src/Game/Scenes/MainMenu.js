class MainMenu extends Phaser.Scene {

    constructor() {
        super('MainMenu');
    }

    // Inicialización de los elementos del menú principal
    create() {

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
            'JUGAR EN LÍNEA',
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
                    fontSize: '24px',
                    color: '#ffffff',
                    fontFamily: 'PixelFont',
                }
            )
                .setOrigin(0.5)
                .setInteractive({
                    useHandCursor: true
                });

            // Seleccionar al pasar el ratón
            text.on('pointerover', () => {
                this.selectedOption = index;
                this.updateMenuSelection();
            });

            // Ejecutar la opción al hacer clic
            text.on('pointerdown', () => {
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

            this.selectedOption--;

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

            this.selectedOption++;

            if (this.selectedOption >= this.menuOptions.length) {
                this.selectedOption = 0;
            }

            this.updateMenuSelection();
        };

        this.input.keyboard.on('keydown-DOWN', moveDown);
        this.input.keyboard.on('keydown-S', moveDown);

        // Confirmar con ENTER
        this.input.keyboard.on('keydown-ENTER', () => {
            this.executeSelectedOption();
        });

        // Retirar la pantalla de carga
        this.scene.stop('LoadingScreen');
    }

    // Ejecutar la opción seleccionada
    executeSelectedOption() {


        //Los registery me permiten almacenar un dato global para que pueda ser compartido
        //Entre escenas sin necesidad de estar pasándolos todo el rato en el cambio de escena
        
        let p1;
        let p2;
        switch (this.selectedOption) {
            
            case 0: // JUGAR LOCAL
            /*
             p1 = (prompt('Nombre del Jugador 1 (Rojo):') || '').trim() || 'Jugador 1';
             p2 = (prompt('Nombre del Jugador 2 (Azul):') || '').trim() || 'Jugador 2';

            this.registry.set('player1Name', p1);
            this.registry.set('player2Name', p2);
*/

                 this.scene.start('Core', {
                     score1: 0,
                     score2: 0,
                     isOnline: false
                 });
                break;

            case 1: // JUGAR EN LÍNEA
            //  p1 = (prompt('Nombre del Jugador 1 (Rojo):') || '').trim() || 'Jugador 1';
            //  p2 = (prompt('Nombre del Jugador 2 (Azul):') || '').trim() || 'Jugador 2';

            // this.registry.set('player1Name', p1);
            // this.registry.set('player2Name', p2);
                 this.scene.start('Core', {
                     score1: 0,
                     score2: 0,
                      isOnline: true
                 });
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
                window.close();
                break;
        }
    }

    // Actualización visual de la opción seleccionada
    updateMenuSelection() {

        this.menuOptions.forEach((option, index) => {

            if (index === this.selectedOption) {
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
