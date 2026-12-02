// start screen, hooks the three signs up to host / join / settings

import type { Renderer } from "../../render/Renderer";
import { audio } from "../../audio";
import { audioBus } from "../../audio/AudioBus";
import { line } from "../../content/script";
import { EXIT } from "../../startScreen/startScreenConfig";
import { StartScene, type ButtonId } from "../../startScreen/StartScene";
import { type Screen, button, el } from "../dom";
import { NameCard } from "./NameCard";

export interface StartActions {
  host(name: string): Promise<void>;
  join(name: string, code: string): Promise<void>;
  // turn a host/join error into words for the card
  explain(err: unknown): string;
  // open the settings card, it calls onClose when it's done
  settings(onClose: () => void): Screen;
  // back from the name card to a fresh sleeping-cat screen
  back(): void;
}

const wait = (s: number): Promise<void> => new Promise((r) => window.setTimeout(r, s * 1000));

export class StartScreen implements Screen {
  readonly scene = new StartScene();
  private readonly layer: HTMLDivElement;
  private card: NameCard | null = null;
  private settingsCard: Screen | null = null;
  private gone = false;
  private soundNote: HTMLElement | null = null;

  constructor(parent: HTMLElement, renderer: Renderer, private readonly actions: StartActions, error = "") {
    this.layer = el("div", "start-layer", parent);
    // the game's own music hands over to the lullaby (it starts again in the lobby)
    audio().music.stop();
    this.scene.attach(renderer);
    this.scene.interactions.onPick = (id) => void this.pick(id);
    // Tab and Enter: invisible buttons, one per smuggler
    const keys = el("div", "start-keys", this.layer);
    for (const id of ["host", "join", "settings"] as const) {
      const b = button(line(`start_sign_${id}`).text, keys, () => void this.pick(id), "start-key");
      b.setAttribute("aria-label", `${line(`start_sign_${id}`).text}: ${line(`start_hint_${id}`).text}`);
      b.onfocus = () => { this.scene.interactions.keyboardHover = id; };
      b.onblur = () => { if (this.scene.interactions.keyboardHover === id) this.scene.interactions.keyboardHover = null; };
    }
    // "click anywhere to wake up the sound (not the cat)", until it's awake
    const ctx = audioBus().ctx;
    if (ctx.state !== "running") {
      this.soundNote = el("p", "card start-sound-note", this.layer, line("start_sound_note").text);
      ctx.addEventListener("statechange", this.onSound);
    }
    if (error) {
      const note = el("p", "card start-error", this.layer, error);
      note.onclick = () => note.remove();
      window.setTimeout(() => note.remove(), 7000);
    }
  }

  private readonly onSound = (): void => {
    if (audioBus().ctx.state !== "running") return;
    audioBus().ctx.removeEventListener("statechange", this.onSound);
    this.soundNote?.classList.add("gone");
    window.setTimeout(() => this.soundNote?.remove(), 400);
  };

  private async pick(id: ButtonId): Promise<void> {
    const s = this.scene;
    if (s.moments.busy || s.interactions.frozen || !s.interactions.enabled) return;
    s.interactions.enabled = false;

    if (id === "settings") {
      await s.moments.kiwiHop(true);
      if (this.gone) return;
      this.settingsCard = this.actions.settings(() => {
        this.settingsCard?.unmount();
        this.settingsCard = null;
        void s.moments.kiwiHop(false).then(() => { s.interactions.enabled = true; });
      });
      return;
    }

    await s.moments.exit(id);
    if (this.gone) return;
    const fade = el("div", "start-fade", this.layer);
    fade.style.animationDuration = `${EXIT.fade}s`;
    await wait(EXIT.fade);
    if (this.gone) return;
    s.dispose();
    this.card = new NameCard(this.layer, id, {
      go: (name, code) => (id === "host" ? this.actions.host(name) : this.actions.join(name, code)),
      explain: (err) => this.actions.explain(err),
      back: () => this.actions.back(),
    });
  }

  unmount(): void {
    this.gone = true;
    audioBus().ctx.removeEventListener("statechange", this.onSound);
    this.settingsCard?.unmount();
    this.card?.unmount();
    this.scene.dispose();
    this.layer.remove();
  }
}
