// The start screen (Start Screen Brief): mounts the sleeping-cat diorama
// (startScreen/StartScene.ts) and wires its three signs to the game flow.
//
//   host / join   the smugglers tiptoe off, the screen fades to plum, then a
//                 small paper card asks for your name (and the code, to join)
//   settings      Kiwi hops off the tail and the settings card slides up;
//                 closing it makes her hop back
//
// An error (like "Disconnected") shows as a small paper note at the top that
// goes away by itself.

import type { Renderer } from "../../render/Renderer";
import { EXIT } from "../../startScreen/startScreenConfig";
import { StartScene, type ButtonId } from "../../startScreen/StartScene";
import { type Screen, el } from "../dom";
import { NameCard } from "./NameCard";

export interface StartActions {
  host(name: string): Promise<void>;
  join(name: string, code: string): Promise<void>;
  /** Turn a host/join error into words for the card. */
  explain(err: unknown): string;
  /** Open the settings card; it calls onClose when it's done. */
  settings(onClose: () => void): Screen;
  /** Back from the name card to a fresh sleeping-cat screen. */
  back(): void;
}

const wait = (s: number): Promise<void> => new Promise((r) => window.setTimeout(r, s * 1000));

export class StartScreen implements Screen {
  readonly scene = new StartScene();
  private readonly layer: HTMLDivElement;
  private card: NameCard | null = null;
  private settingsCard: Screen | null = null;
  private gone = false;

  constructor(parent: HTMLElement, renderer: Renderer, private readonly actions: StartActions, error = "") {
    this.layer = el("div", "start-layer", parent);
    this.scene.attach(renderer);
    this.scene.interactions.onPick = (id) => void this.pick(id);
    if (error) {
      const note = el("p", "card start-error", this.layer, error);
      note.onclick = () => note.remove();
      window.setTimeout(() => note.remove(), 7000);
    }
  }

  private async pick(id: ButtonId): Promise<void> {
    const s = this.scene;
    if (s.moments.busy) return;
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
    this.settingsCard?.unmount();
    this.card?.unmount();
    this.scene.dispose();
    this.layer.remove();
  }
}
