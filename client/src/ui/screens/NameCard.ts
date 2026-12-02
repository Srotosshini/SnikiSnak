// The small paper card after the tiptoe exit (Start Screen Brief, step 4):
// Host asks for your smuggler name; Join asks for your name and the 4-letter
// secret code. "Back to the cat" goes back to the sleeping-cat screen.

import { line } from "../../content/script";
import { type Screen, button, el, saveName, savedName } from "../dom";
import { nightSky } from "../NightSky";

export interface NameCardActions {
  /** Host or join with this name (and code); throws if it fails. */
  go(name: string, code: string): Promise<void>;
  /** Turn an error from go() into words for the card. */
  explain(err: unknown): string;
  back(): void;
}

export class NameCard implements Screen {
  private readonly root: HTMLDivElement;
  private readonly input: HTMLInputElement;
  private readonly boxes: HTMLInputElement[] = [];
  private readonly errorBox: HTMLParagraphElement;
  private readonly goButton: HTMLButtonElement;
  private busy = false;

  constructor(parent: HTMLElement, private readonly kind: "host" | "join", private readonly actions: NameCardActions) {
    this.root = el("div", "screen smuggler-card-screen", parent);
    nightSky(this.root);
    const card = el("div", "card smuggler-card", this.root);
    el("h2", "", card, line(kind === "host" ? "start_card_host_title" : "start_card_join_title").text);

    const tag = el("label", "luggage-tag", card);
    el("span", "tag-label", tag, line("start_card_name").text);
    this.input = el("input", "tag-input", tag);
    this.input.maxLength = 16;
    this.input.value = new URLSearchParams(location.search).get("name") ?? savedName();
    this.input.placeholder = line("start_card_name_placeholder").text;
    this.input.onkeydown = (e) => {
      if (e.key !== "Enter") return;
      if (kind === "join" && this.code().length < 4) this.firstEmptyBox().focus();
      else void this.submit();
    };

    if (kind === "join") {
      el("span", "code-label", card, line("start_card_code").text);
      const row = el("div", "code-boxes", card);
      for (let i = 0; i < 4; i++) {
        const box = el("input", "code-box", row);
        box.maxLength = 1;
        box.autocomplete = "off";
        box.oninput = () => {
          box.value = box.value.toUpperCase().replace(/[^A-Z]/g, "");
          if (box.value && i < 3) this.boxes[i + 1].focus();
          if (this.code().length === 4) void this.submit();
        };
        box.onkeydown = (e) => {
          if (e.key === "Backspace" && !box.value && i > 0) this.boxes[i - 1].focus();
          if (e.key === "Enter") void this.submit();
        };
        box.onpaste = (e) => {
          const text = (e.clipboardData?.getData("text") ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
          if (!text) return;
          e.preventDefault();
          text.split("").forEach((ch, j) => { this.boxes[j].value = ch; });
          if (text.length === 4) void this.submit();
        };
        this.boxes.push(box);
      }
    }

    this.errorBox = el("p", "error-card", card);
    this.errorBox.hidden = true;
    const tabs = el("div", "tabs", card);
    button(line("start_card_back").text, tabs, () => actions.back());
    this.goButton = button(line(kind === "host" ? "start_card_go_host" : "start_card_go_join").text, tabs, () => void this.submit(), "paper-button primary");
    // Straight to the code if the name is already filled in.
    if (kind === "join" && this.input.value) this.boxes[0].focus();
    else this.input.focus();
  }

  private code(): string {
    return this.boxes.map((b) => b.value).join("");
  }

  private firstEmptyBox(): HTMLInputElement {
    return this.boxes.find((b) => !b.value) ?? this.boxes[0];
  }

  private async submit(): Promise<void> {
    if (this.busy) return;
    if (this.kind === "join" && this.code().length !== 4) { this.firstEmptyBox().focus(); return; }
    const name = this.input.value.trim();
    saveName(name);
    this.busy = true;
    this.errorBox.hidden = true;
    const label = this.goButton.textContent;
    this.goButton.disabled = true;
    this.goButton.textContent = line("start_card_busy").text;
    try {
      await this.actions.go(name, this.code());
    } catch (err) {
      this.errorBox.textContent = this.actions.explain(err);
      this.errorBox.hidden = false;
      this.goButton.disabled = false;
      this.goButton.textContent = label;
      for (const b of this.boxes) b.value = "";
      (this.kind === "join" ? this.boxes[0] : this.input).focus();
      this.busy = false;
    }
  }

  unmount(): void {
    this.root.remove();
  }
}
