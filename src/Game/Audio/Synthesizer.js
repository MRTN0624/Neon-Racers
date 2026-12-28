// Síntesis de audio en memoria. Cada pista se genera una sola vez durante la carga.
class Synthesizer {
    constructor(duration) {
        this.sampleRate = 44100;
        this.context = new OfflineAudioContext(1, Math.ceil(duration * this.sampleRate), this.sampleRate);
        this.duration = this.context.length / this.sampleRate;

        this.master = this.context.createGain();
        this.master.gain.value = 0.85;
        this.master.connect(this.context.destination);

        // Buffer de ruido para los efectos de percusión y colisión.
        this.noise = this.context.createBuffer(1, this.sampleRate, this.sampleRate);
        const samples = this.noise.getChannelData(0);
        let seed = 1349;
        for (let i = 0; i < samples.length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            samples[i] = seed / 2147483648 - 1;
        }
    }

    // Convierte el número de nota MIDI a su frecuencia en Hz.
    frequency(note) {
        return 440 * Math.pow(2, (note - 69) / 12);
    }

    tone(frequency, start, duration, volume, type = 'triangle', endFrequency = frequency, attack = 0.012, cutoff = 2400) {
        duration = Math.min(duration, this.duration - start);
        if (duration < 0.015) return;

        const oscillator = this.context.createOscillator();
        const filter = this.context.createBiquadFilter();
        const gain = this.context.createGain();
        const end = start + duration;

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, end);
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;

        // Envolvente: entrada suave y caída de volumen para evitar clics.
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume, start + Math.min(attack, duration * 0.25));
        gain.gain.exponentialRampToValueAtTime(Math.max(volume * 0.25, 0.0001), end - duration * 0.12);
        gain.gain.linearRampToValueAtTime(0, end);

        oscillator.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        oscillator.start(start);
        oscillator.stop(end);
    }

    note(note, start, duration, volume, type = 'triangle', cutoff = 2400, attack = 0.012) {
        this.tone(this.frequency(note), start, duration, volume, type, this.frequency(note), attack, cutoff);
    }

    noiseHit(start, duration, volume, type = 'highpass', cutoff = 5000) {
        duration = Math.min(duration, 1, this.duration - start);
        if (duration < 0.015) return;

        const source = this.context.createBufferSource();
        const filter = this.context.createBiquadFilter();
        const gain = this.context.createGain();

        source.buffer = this.noise;
        filter.type = type;
        filter.frequency.value = cutoff;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        source.start(start);
        source.stop(start + duration);
    }

    kick(start, volume) {
        this.tone(105, start, 0.23, volume, 'sine', 43, 0.004, 1000);
    }

    async render(peak = 0.75) {
        const buffer = await this.context.startRendering();
        const samples = buffer.getChannelData(0);
        const fade = Math.min(256, Math.floor(samples.length / 2));
        let max = 0;

        for (let i = 0; i < samples.length; i++) {
            // Evita saltos de amplitud al repetir la pista.
            samples[i] *= Math.min(1, i / fade, (samples.length - 1 - i) / fade);
            max = Math.max(max, Math.abs(samples[i]));
        }

        if (max > 0) {
            for (let i = 0; i < samples.length; i++) {
                samples[i] *= peak / max;
            }
        }
        return buffer;
    }
}
