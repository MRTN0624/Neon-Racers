// Cinco composiciones originales. Las notas son números MIDI y los tiempos se calculan a partir del BPM.
class Soundtrack {
    static tracks = {
        musicMenu: {
            bpm: 94, bars: 16, roots: [45, 50, 41, 43],
            chords: [[57, 60, 64, 71], [57, 62, 65, 69], [57, 60, 65, 67], [55, 59, 62, 69]],
            melody: [[76, 72, -1, 69, -1, 71, 72, -1], [74, -1, 77, 76, 69, -1, 74, -1],
                     [72, 69, -1, 67, 64, -1, 69, 72], [71, -1, 74, 69, -1, 67, 71, -1]],
            wave: 'triangle', bass: 'triangle', drums: 0.45, arpeggio: false
        },
        game_music: {
            bpm: 142, bars: 16, roots: [48, 44, 51, 46],
            chords: [[60, 63, 67], [60, 63, 68], [58, 63, 67], [58, 62, 65]],
            melody: [[72, -1, 75, 79, -1, 74, 72, 70], [75, 72, -1, 68, 72, -1, 77, 75],
                     [79, 75, 74, -1, 70, 67, -1, 74], [77, -1, 74, 70, 72, -1, 65, 70]],
            wave: 'square', bass: 'triangle', drums: 1, arpeggio: true
        },
        game_music2: {
            bpm: 128, bars: 16, roots: [43, 46, 48, 41],
            chords: [[55, 58, 62, 69], [58, 62, 65], [55, 60, 63, 67], [57, 60, 65, 67]],
            melody: [[67, 74, -1, 70, -1, 69, 74, 72], [77, -1, 74, 70, 72, -1, 65, 69],
                     [75, 72, 67, -1, 70, 75, -1, 79], [77, 72, -1, 69, 67, -1, 65, 72]],
            wave: 'sawtooth', bass: 'sawtooth', drums: 0.8, arpeggio: true
        },
        game_music3: {
            bpm: 116, bars: 16, roots: [42, 38, 40, 45],
            chords: [[54, 57, 61], [54, 57, 62], [56, 59, 64], [57, 61, 64]],
            melody: [[73, -1, 69, -1, 66, 68, -1, 69], [74, 69, -1, 66, -1, 69, 64, -1],
                     [71, -1, 76, 68, 71, -1, 66, -1], [73, 76, -1, 69, 68, 64, -1, 73]],
            wave: 'triangle', bass: 'square', drums: 0.72, arpeggio: true
        },
        musicVictory: {
            bpm: 104, bars: 8, roots: [48, 45, 41, 43],
            chords: [[60, 64, 67, 71], [57, 60, 64, 69], [57, 60, 65, 69], [55, 59, 62, 67]],
            melody: [[76, -1, 79, 83, 81, -1, 79, -1], [76, 72, -1, 69, 72, -1, 76, -1],
                     [77, -1, 81, 79, 72, 69, -1, 72], [74, 71, -1, 67, 72, -1, 76, -1]],
            wave: 'triangle', bass: 'triangle', drums: 0.35, arpeggio: false
        }
    };

    static async generate(key) {
        const track = this.tracks[key];
        const beat = 60 / track.bpm;
        const synth = new Synthesizer(track.bars * 4 * beat);

        for (let bar = 0; bar < track.bars; bar++) {
            const index = bar % track.roots.length;
            const start = bar * 4 * beat;
            const root = track.roots[index];
            const chord = track.chords[index];
            const variation = Math.floor(bar / 4);

            // Acordes de fondo.
            chord.forEach(note => {
                synth.note(note, start, beat * 3.92, 0.026, 'triangle', 1300, 0.14);
            });

            // Bajo, arpegio y melodía en corcheas.
            for (let step = 0; step < 8; step++) {
                const time = start + step * beat / 2;
                const bassNote = root - 12 + (step === 3 || step === 7 ? 12 : step === 5 ? 7 : 0);

                if (track.arpeggio || step % 2 === 0) {
                    synth.note(bassNote, time, beat * (track.arpeggio ? 0.39 : 0.78), 0.13, track.bass, 900);
                }

                if (track.arpeggio) {
                    const arp = chord[(step + variation) % chord.length] + 12;
                    synth.note(arp, time + beat * 0.25, beat * 0.20, 0.045, 'triangle', 2800);
                }

                let melody = track.melody[index][step];
                if (melody >= 0 && (variation > 0 || step % 2 === 0 || track.arpeggio)) {
                    // Cambios pequeños entre frases, sin alterar la armonía.
                    if (variation === 2 && step === 0) melody += 12;
                    synth.note(melody, time, beat * 0.42, 0.063, track.wave, 2700);
                    synth.note(melody, time + beat * 0.25, beat * 0.23, 0.016, 'triangle', 1700);
                }

                // Bombo, caja y charles sintetizados.
                if (step === 0 || step === 4 || (track.arpeggio && step === 6 && variation % 2 === 1)) {
                    synth.kick(time, 0.22 * track.drums);
                }
                if (step === 2 || step === 6) {
                    synth.noiseHit(time, 0.14, 0.12 * track.drums, 'bandpass', 1700);
                    synth.tone(155, time, 0.09, 0.06 * track.drums, 'triangle', 85);
                }
                synth.noiseHit(time + beat * 0.25, 0.055, 0.045 * track.drums, 'highpass', 6200);
            }
        }
        return synth.render();
    }
}
