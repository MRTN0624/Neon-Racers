// Carga de las pistas originales ya exportadas. No se sintetiza audio al iniciar el juego.
class AudioManager {
    static preload(scene) {
        const keys = ['musicMenu', 'game_music', 'game_music2', 'game_music3', 'musicVictory',
            'sfx_menu', 'sfx_select', 'sfx_powerup', 'sfx_collision'];

        for (const key of keys) {
            scene.load.audio(key, '../Sounds/' + key + '.mp3');
        }
    }

    static playEffect(scene, key, volume = 0.4) {
        if (scene.cache.audio.exists(key)) {
            scene.sound.play(key, { volume });
        }
    }
}
