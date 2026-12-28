// Lee las composiciones JS existentes y captura sus parámetros sin cambiar notas ni ritmos.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../src/Game/Audio');

const ctx = vm.createContext({});
vm.runInContext(`
class Synthesizer {
    constructor(duration) {
        this.sampleRate = 44100;
        this.duration = Math.ceil(duration * this.sampleRate) / this.sampleRate;
        this.events = [];
    }
    frequency(note) { return 440 * Math.pow(2, (note - 69) / 12); }
    tone(frequency, start, duration, volume, type = 'triangle', endFrequency = frequency, attack = 0.012, cutoff = 2400) {
        duration = Math.min(duration, this.duration - start);
        if (duration >= 0.015) this.events.push({kind:'tone', frequency, start, duration, volume, type, endFrequency, attack, cutoff});
    }
    note(note, start, duration, volume, type = 'triangle', cutoff = 2400, attack = 0.012) {
        this.tone(this.frequency(note), start, duration, volume, type, this.frequency(note), attack, cutoff);
    }
    noiseHit(start, duration, volume, type = 'highpass', cutoff = 5000) {
        duration = Math.min(duration, 1, this.duration - start);
        if (duration >= 0.015) this.events.push({kind:'noise', start, duration, volume, type, cutoff});
    }
    kick(start, volume) { this.tone(105, start, 0.23, volume, 'sine', 43, 0.004, 1000); }
    async render(peak = 0.75) { return {duration:this.duration, rate:this.sampleRate, peak, events:this.events}; }
}
`, ctx);
for (const name of ['Soundtrack','SoundEffects']) {
    vm.runInContext(fs.readFileSync(path.join(root, name+'.js'),'utf8'), ctx);
}
vm.runInContext(`(async () => {
    const tracks = {};
    for (const key of Object.keys(Soundtrack.tracks)) tracks[key] = await Soundtrack.generate(key);
    for (const key of SoundEffects.keys) tracks[key] = await SoundEffects.generate(key);
    return tracks;
})()`, ctx).then(result => process.stdout.write(JSON.stringify(result))).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
