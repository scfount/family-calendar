"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Keyboard from "react-simple-keyboard";
import { useBoard } from "@/components/BoardProvider";

/**
 * Built-in on-screen keyboard. The Pi's system keyboard (Squeekboard) does
 * not reliably appear for Chromium in kiosk mode, so text fields set
 * inputMode="none" and drive this keyboard instead. Typing always appends at
 * the end of the field -- good enough for short titles on a wall screen.
 */

export type KeyboardTarget = {
  el: HTMLElement;
  getValue: () => string;
  setValue: (v: string) => void;
  onEnter?: () => void;
  multiline?: boolean;
};

type KeyboardCtx = {
  enabled: boolean;
  isOpen: boolean;
  open: (t: KeyboardTarget) => void;
  close: (el?: HTMLElement) => void;
};

const Ctx = createContext<KeyboardCtx | null>(null);

export function useKeyboard() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useKeyboard must be used inside KeyboardProvider");
  return ctx;
}

const LAYOUT = {
  default: [
    "q w e r t y u i o p {bksp}",
    "a s d f g h j k l '",
    "{shift} z x c v b n m , . ?",
    "{numbers} {space} {enter} {hide}",
  ],
  shift: [
    "Q W E R T Y U I O P {bksp}",
    "A S D F G H J K L '",
    "{shift} Z X C V B N M , . ?",
    "{numbers} {space} {enter} {hide}",
  ],
  numbers: [
    "1 2 3 4 5 6 7 8 9 0 {bksp}",
    "- / : ; ( ) $ & @ \"",
    "# % + = * ! ? , .",
    "{abc} {space} {enter} {hide}",
  ],
};

type Mode = keyof typeof LAYOUT;

export function KeyboardProvider({ children }: { children: ReactNode }) {
  const { state } = useBoard();
  const enabled = state?.prefs.onScreenKeyboard ?? true;
  const [target, setTarget] = useState<KeyboardTarget | null>(null);
  const [mode, setMode] = useState<Mode>("shift");
  const sheetRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef(target);
  targetRef.current = target;

  const open = useCallback((t: KeyboardTarget) => {
    setTarget(t);
    setMode(t.getValue() === "" ? "shift" : "default");
  }, []);

  const close = useCallback((el?: HTMLElement) => {
    setTarget((cur) => {
      if (el && cur?.el !== el) return cur;
      cur?.el.blur();
      return null;
    });
  }, []);

  // Tapping anywhere that isn't a text field or the keyboard closes it.
  useEffect(() => {
    if (!target) return;
    const onDown = (e: PointerEvent) => {
      const node = e.target as HTMLElement;
      if (sheetRef.current?.contains(node)) return;
      if (node.closest("input, textarea")) return;
      close();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [target, close]);

  // Keep the focused field visible above the keyboard.
  useEffect(() => {
    target?.el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [target]);

  const onKeyPress = (button: string) => {
    const t = targetRef.current;
    if (!t) return;
    const value = t.getValue();
    switch (button) {
      case "{bksp}": {
        const next = value.slice(0, -1);
        t.setValue(next);
        if (next === "") setMode("shift");
        return;
      }
      case "{space}":
        t.setValue(value + " ");
        return;
      case "{shift}":
        setMode((m) => (m === "shift" ? "default" : "shift"));
        return;
      case "{numbers}":
        setMode("numbers");
        return;
      case "{abc}":
        setMode("default");
        return;
      case "{hide}":
        close();
        return;
      case "{enter}":
        if (t.multiline) {
          t.setValue(value + "\n");
          return;
        }
        close();
        t.onEnter?.();
        return;
      default:
        t.setValue(value + button);
        if (mode === "shift") setMode("default");
    }
  };
  // react-simple-keyboard may hold on to the first handler it was given;
  // route through a ref so it always sees the current mode and target.
  const keyHandler = useRef(onKeyPress);
  keyHandler.current = onKeyPress;

  return (
    <Ctx.Provider value={{ enabled, isOpen: Boolean(target), open, close }}>
      {children}
      {target && (
        <div
          ref={sheetRef}
          className="fixed inset-x-0 bottom-0 z-[70] border-t border-zinc-700 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]"
          // Keep focus in the text field while keys are tapped.
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
        >
          <Keyboard
            theme="hg-theme-default fc-kb"
            layout={LAYOUT}
            layoutName={mode}
            onKeyPress={(b: string) => keyHandler.current(b)}
            preventMouseDownDefault
            preventMouseUpDefault
            disableButtonHold
            display={{
              "{bksp}": "⌫",
              "{space}": " ",
              "{enter}": target.multiline ? "↵" : "Done",
              "{shift}": "⇧",
              "{numbers}": "123",
              "{abc}": "ABC",
              "{hide}": "Hide",
            }}
            buttonTheme={[
              { class: "fc-kb-fn", buttons: "{bksp} {shift} {numbers} {abc} {hide}" },
              { class: "fc-kb-enter", buttons: "{enter}" },
            ]}
          />
        </div>
      )}
    </Ctx.Provider>
  );
}
