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
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { ThemeProvider, useTheme } from '../../hooks/use-theme';
import { Terminal, type TerminalHandle, type TerminalProps } from './terminal';

// The real one needs a layout. The stories show it in a browser.
const xterm = vi.hoisted(() => ({
  written: [] as (string | Uint8Array)[],
  themes: 0,
  disposed: 0,
  selection: '',
  input: (_: string): void => undefined,
  resize: (_: { cols: number; rows: number }): void => undefined,
  key: (_: Partial<KeyboardEvent>): boolean => true,
}));

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80;
    rows = 25;
    options = {
      set theme(_: unknown) {
        xterm.themes += 1;
      },
    };
    loadAddon = vi.fn();
    open = vi.fn();
    focus = vi.fn();
    write = (data: string | Uint8Array) => xterm.written.push(data);
    onData = (handler: typeof xterm.input) => (xterm.input = handler);
    onResize = (handler: typeof xterm.resize) => (xterm.resize = handler);
    attachCustomKeyEventHandler = (handler: typeof xterm.key) => (xterm.key = handler);
    hasSelection = () => xterm.selection !== '';
    getSelection = () => xterm.selection;
    dispose = () => (xterm.disposed += 1);
  },
}));
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit = vi.fn();
  },
}));

beforeEach(() => {
  Object.assign(xterm, { written: [], themes: 0, disposed: 0, selection: '' });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
});

const view = (props: Partial<TerminalProps>) => (
  <ThemeProvider>
    <Terminal aria-label="Shell" onReady={vi.fn()} onInput={vi.fn()} {...props} />
  </ThemeProvider>
);

it('connects once, uses the latest handlers, and disconnects at the end', async () => {
  const disconnect = vi.fn();
  const onReady = vi.fn((terminal: TerminalHandle) => {
    terminal.write('$ ');
    return disconnect;
  });
  const first = vi.fn();
  const latest = vi.fn();
  const onResize = vi.fn();
  const { rerender, unmount } = render(view({ onReady, onInput: first }));
  expect(screen.getByRole('group', { name: 'Shell' })).toBeInTheDocument();
  expect(xterm.written).toEqual(['$ ']);

  rerender(view({ onReady, onInput: latest, onResize }));
  xterm.input('ls\r');
  xterm.resize({ cols: 100, rows: 30 });
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledWith('ls\r', { cols: 80, rows: 25 });
  expect(onResize).toHaveBeenCalledWith({ cols: 100, rows: 30 });
  expect(onReady).toHaveBeenCalledTimes(1);
  expect(disconnect).not.toHaveBeenCalled();

  unmount();
  expect(disconnect).toHaveBeenCalledTimes(1);
  // Xterm fails if it is removed in the same moment.
  expect(xterm.disposed).toBe(0);
  await waitFor(() => expect(xterm.disposed).toBe(1));
});

it('copies with Ctrl+Shift+C, and leaves Ctrl+C to the program', () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(view({}));
  const press = (shiftKey: boolean): boolean =>
    xterm.key({ type: 'keydown', ctrlKey: true, shiftKey, code: 'KeyC', preventDefault: vi.fn() });
  expect(press(true)).toBe(true);
  xterm.selection = 'some text';
  expect(press(false)).toBe(true);
  expect(writeText).not.toHaveBeenCalled();
  expect(press(true)).toBe(false);
  expect(writeText).toHaveBeenCalledWith('some text');
});

it('follows the theme', async () => {
  function Switcher() {
    const { setTheme } = useTheme();
    return <button onClick={() => setTheme('dark')}>Dark</button>;
  }
  render(
    <ThemeProvider defaultTheme="light">
      <Switcher />
      <Terminal aria-label="Shell" onReady={vi.fn()} onInput={vi.fn()} />
    </ThemeProvider>,
  );
  await waitFor(() => expect(xterm.themes).toBeGreaterThan(0));
  const before = xterm.themes;
  act(() => screen.getByRole('button', { name: 'Dark' }).click());
  await waitFor(() => expect(xterm.themes).toBeGreaterThan(before));
});
