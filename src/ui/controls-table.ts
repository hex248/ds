import {
  ACTION_BINDINGS,
  type Binding,
  DS_BINDINGS,
  type DsButton,
  describeKeys,
  describePad,
  TOUCH_HELP,
} from "../input/bindings";

const DPAD: DsButton[] = ["up", "down", "left", "right"];

function row(label: string, keyboard: string, controller: string) {
  const tr = document.createElement("tr");
  for (const text of [label, keyboard, controller]) {
    const td = document.createElement("td");
    td.textContent = text;
    tr.append(td);
  }
  return tr;
}

function header() {
  const tr = document.createElement("tr");
  for (const text of ["", "keyboard", "controller"]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = text;
    tr.append(th);
  }
  return tr;
}

function fill(table: HTMLTableElement, bindings: Binding[], extra: HTMLTableRowElement[] = []) {
  table.replaceChildren(header(), ...bindings.map((b) => row(b.label, describeKeys(b), describePad(b))), ...extra);
}

/** Fills the controls panel from the binding tables. */
export function renderControls(root: HTMLElement) {
  const ds = root.querySelector<HTMLTableElement>('[data-controls="ds"]');
  const actions = root.querySelector<HTMLTableElement>('[data-controls="actions"]');
  if (ds) {
    // the four directions read as one row
    const dpad = row("d-pad", DPAD.map((d) => describeKeys(DS_BINDINGS[d])).join(" "), describePad(DS_BINDINGS.up));
    const buttons = (Object.keys(DS_BINDINGS) as DsButton[])
      .filter((b) => !DPAD.includes(b))
      .map((b) => DS_BINDINGS[b]);
    fill(ds, buttons, [row("touch screen", TOUCH_HELP.keyboard, TOUCH_HELP.controller)]);
    ds.querySelector("tr")?.after(dpad);
  }
  if (actions) {
    fill(actions, Object.values(ACTION_BINDINGS), [
      row("load ROM", "drop a .nds file", "–"),
      row("in menus", "tab, enter, esc", "d-pad, a / cross, b / circle"),
      row("change console", "↓ on the shelf", "d-pad down on the shelf"),
    ]);
  }
}
