//CONFIGURACION GENERAL DE JUEGO, AQUI DEFINIREMOS PARAMETROS IMPORTANTES
//-----------------------------------------------------------------------
// Configuración del motor
const config = {
    type: Phaser.CANVAS, // Se trata de un juego con pocos elementos y no utiliza cálculos gráficos.
    width: 800,
    height: 600,
    // Vinculas directamente la etiqueta HTML que ya creaste
    canvas: document.getElementById('gameCanvas'),
    


    // scene: {  //todo lo que vive en esa pantalla va colgado de esa escena
    //     preload: preload,
    //     create: create,
    //     update: update,

        physics:{  //No todas las escenas tienen fisicas, pero physics es global y no se puede asignar a cada escena individual

    default: 'arcade',
    arcade:{
     gravity: { y: 0 },  // Gravedad en píxeles, 0 para que las motos no caigan
            debug: false          // No mostrar contornos físicos
    }

        },
    scene: [
    LoadingScreen,
    MainMenu,
    Core,
    PauseMenu,
    Settings,
    Credits,
    Ranking,
    Help,
    DisconnectedScene
    ] //Unicamente definimos las escenas que tendrá
    //que arrancar el motor de juego y cada escena heredará de Phaser.Scene para tener las propiedades típicas
    //Javascript permite sobreescribir métodos heredados

};
//--------------------------------------------------------------------------------

//--------------------------------------------------------------------------------

// Inicialización del juego
const game = new Phaser.Game(config);

console.log("Juego Phaser creado");