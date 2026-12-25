import { STATIONS, type Station } from './index';
import { PLAYERS, type Desk } from './instruments';
import { write, type Step, type Track } from './score';
import { BEAT, JUMP, ROUND, THEME } from './theme';

/** What the band leaves out or plays up while it goes on. */
interface Mood { tricky: boolean; over: boolean }
interface Place { song: number; step: number }

/** The set on the handlebars: which station it is on, and where in its songs. Every station remembers where you left it. */
export class Radio {
  private at = 0;
  /** For each station the song it is on, and the 16th of it. */
  private readonly places = STATIONS.map((): Place => ({ song: 0, step: 0 }));
  /** Where the title's own music is, for as long as that is on. It comes before whatever the dial says. */
  private theme: Place | null = null;
  /** The shark on the title has not jumped yet, and the music has to wait for it. */
  waiting = false;
  private readonly written = new Map<Track, readonly Step[]>();
  /** Counts the songs that have come on, so that the screen can tell that there is a new one. */
  turns = 0;

  get station(): Station { return STATIONS[this.at]!; }
  get off(): boolean { return this.station.songs?.length === 0; }
  /** Null while it is the game's own soundtrack that plays, or nothing at all. */
  get playing(): Track | null { return this.off ? null : this.theme ? THEME : (this.station.songs?.[this.place.song] ?? null); }
  get bpm(): number { return this.playing!.bpm * this.steps()[this.place.step]!.pace; }
  private get place(): Place { return this.theme ?? this.places[this.at]!; }

  /** The title comes up, or it is over. */
  overture(on: boolean): void { this.theme = on ? { song: 0, step: 0 } : null; this.turns++; }

  /** Tunes in to a station by its id. Leaves the dial alone if there is none like that. */
  tune(id: string | null): void {
    const i = STATIONS.findIndex((s) => s.id === id);
    if (i >= 0) this.at = i;
    this.theme = null;
    this.turns++;
  }
  /** The next song, from the top. */
  skip(): void { this.theme = null; this.start(this.place.song + 1); }
  /** A different song first on every station, so that a day at the beach does not always start with the same one. */
  shuffle(random: () => number): void {
    STATIONS.forEach((s, i) => { if (s.songs?.length) this.places[i] = { song: Math.floor(random() * s.songs.length), step: 0 }; });
  }

  /** The 16th that is due, `sixteenth` seconds long. */
  play(d: Desk, t: number, sixteenth: number, m: Mood): void {
    const { place } = this, swing = place.step % 2 ? (this.playing!.swing ?? 0) : 0;
    for (const n of this.steps()[place.step]!.notes) {
      if (m.over && n.role === 'lead') continue;
      const loud = m.tricky && (n.role === 'lead' || n.role === 'comp') ? 1.2 : 1;
      PLAYERS[n.who](d, t + (swing + n.at) * sixteenth, n.hz, n.len * sixteenth, n.vol * loud, n.to);
    }
  }
  pass(steps: number): void {
    const { place } = this;
    place.step += steps;
    if (this.theme) {
      if (this.waiting && place.step % ROUND === JUMP) place.step -= BEAT;
      if (place.step >= this.steps().length) place.step = 0;
      return;
    }
    if (place.step >= this.steps().length) this.start(place.song + 1);
  }

  private start(song: number): void {
    const { songs } = this.station;
    if (!songs?.length) return;
    this.places[this.at] = { song: song % songs.length, step: 0 };
    this.turns++;
  }
  private steps(): readonly Step[] {
    const tr = this.playing!;
    let steps = this.written.get(tr);
    if (!steps) this.written.set(tr, (steps = write(tr)));
    return steps;
  }
}
