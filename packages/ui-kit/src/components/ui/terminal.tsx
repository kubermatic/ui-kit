/*
 * Copyright 2026 The Kubermatic Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
'use client';

import { FitAddon } from '@xterm/addon-fit';
import { Terminal as Xterm, type ITheme } from '@xterm/xterm';
import { useEffect, useRef, useState, type ComponentProps } from 'react';

import { useTheme } from '../../hooks/use-theme.js';
import { cn } from '../../lib/utils.js';

const RESIZE_DELAY_MS = 100;

export interface TerminalSize {
  cols: number;
  rows: number;
}

/** What an app can do with an open terminal. */
export interface TerminalHandle {
  /** Shows output. Bytes are read as UTF-8, also if a character arrives in two parts. */
  write: (data: string | Uint8Array) => void;
  focus: () => void;
  size: () => TerminalSize;
}

export interface TerminalProps extends Omit<ComponentProps<'div'>, 'children' | 'onInput'> {
  /** Accessible name. Say what it is connected to. */
  'aria-label': string;
  /**
   * Called once, when the terminal can show output. Connect here. What it returns runs when the
   * terminal is removed, so disconnect there. To connect again, change the `key` of the terminal.
   */
  onReady: (terminal: TerminalHandle) => void | (() => void);
  /** What somebody has typed or pasted, to be sent to the program. */
  onInput: (text: string, size: TerminalSize) => void;
  /** The program has to know the size, or lines break in the wrong place. */
  onResize?: (size: TerminalSize) => void;
}

/**
 * Terminal — the screen and the keyboard for a program that runs somewhere else.
 *
 * It does not connect to anything. The app sends what `onInput` reports and calls `write` with the
 * answer, over any protocol.
 *
 * It fills its box, so give it a height. Colours and font are those of the theme, and follow it.
 * Ctrl+C reaches the program. Ctrl+Shift+C copies the selection.
 */
export function Terminal({
  'aria-label': ariaLabel,
  onReady,
  onInput,
  onResize,
  className,
  ...props
}: TerminalProps) {
  const { resolvedTheme } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const [xterm, setXterm] = useState<Xterm>();
  const handlers = useRef({ onReady, onInput, onResize });

  // Before the effect below, which calls them.
  useEffect(() => {
    handlers.current = { onReady, onInput, onResize };
  });

  useEffect(() => {
    const element = box.current!;
    const terminal = new Xterm({
      cols: 80,
      rows: 25,
      fontSize: 14,
      fontFamily: getComputedStyle(element).fontFamily || 'monospace',
      theme: colorsOf(element),
      // Programs choose colours for a dark background, but the theme can be light.
      minimumContrastRatio: 4.5,
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(element);
    fit.fit();

    const size = () => ({ cols: terminal.cols, rows: terminal.rows });
    terminal.onData((text) => handlers.current.onInput(text, size()));
    terminal.onResize(({ cols, rows }) => handlers.current.onResize?.({ cols, rows }));
    // Pasting works without help.
    terminal.attachCustomKeyEventHandler((event) => {
      const copies =
        event.ctrlKey && event.shiftKey && event.code === 'KeyC' && terminal.hasSelection();
      if (copies && event.type === 'keydown') {
        event.preventDefault();
        void navigator.clipboard.writeText(terminal.getSelection());
      }
      return !copies;
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => fit.fit(), RESIZE_DELAY_MS);
    });
    observer.observe(element);

    setXterm(terminal);
    const disconnect = handlers.current.onReady({
      write: (data) => terminal.write(data),
      focus: () => terminal.focus(),
      size,
    });
    return () => {
      disconnect?.();
      clearTimeout(timer);
      observer.disconnect();
      // Xterm still measures itself right after it was opened, and fails if it is gone by then.
      setTimeout(() => terminal.dispose());
    };
  }, []);

  useEffect(() => {
    // The new colours are there after the theme has changed the page.
    const frame = requestAnimationFrame(() => {
      if (xterm && box.current) {
        xterm.options.theme = colorsOf(box.current);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [xterm, resolvedTheme]);

  return (
    <div
      data-slot="terminal"
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'relative h-96 overflow-hidden rounded-md border border-border bg-background text-foreground',
        className,
      )}
      {...props}
    >
      {/* A box of its own, because the size of the terminal is measured without padding. */}
      <div ref={box} className="absolute inset-2 overflow-hidden bg-inherit font-mono" />
    </div>
  );
}

function colorsOf(element: HTMLElement): ITheme {
  const { color, backgroundColor } = getComputedStyle(element);
  return {
    foreground: color,
    background: backgroundColor,
    cursor: color,
    cursorAccent: backgroundColor,
    selectionBackground: color,
    selectionForeground: backgroundColor,
  };
}
