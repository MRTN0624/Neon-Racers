// Efectos cortos generados con osciladores y ruido, sin archivos externos.
class SoundEffects {
    static keys = ['sfx_menu', 'sfx_select', 'sfx_powerup', 'sfx_collision'];

    static async generate(key) {
        let synth;
        switch (key) {
            case 'sfx_menu':
                synth = new Synthesizer(0.13);
                synth.tone(460, 0, 0.11, 0.2, 'triangle', 650);
                break;
            case 'sfx_select':
                synth = new Synthesizer(0.22);
                synth.tone(520, 0, 0.08, 0.2, 'triangle', 710);
                synth.tone(760, 0.08, 0.13, 0.17, 'square', 950);
                break;
            case 'sfx_powerup':
                synth = new Synthesizer(0.40);
                synth.tone(390, 0, 0.15, 0.19, 'triangle', 580);
                synth.tone(620, 0.10, 0.14, 0.19, 'square', 820);
                synth.tone(880, 0.21, 0.18, 0.16, 'triangle', 1250);
                break;
            case 'sfx_collision':
                synth = new Synthesizer(0.66);
                synth.tone(145, 0, 0.48, 0.25, 'sawtooth', 34, 0.005, 1100);
                synth.noiseHit(0, 0.48, 0.32, 'lowpass', 1800);
                synth.noiseHit(0.04, 0.24, 0.14, 'bandpass', 3400);
                break;
        }
        return synth.render(0.7);
    }
}
