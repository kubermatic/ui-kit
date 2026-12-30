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
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appendLog, LogViewer } from './log-viewer';

afterEach(() => vi.restoreAllMocks());

describe('appendLog', () => {
  it.each([
    ['', 'a', 2, 'a'],
    ['a\n', 'b', 2, 'a\nb'],
    ['a\nb\n', 'c\n', 2, 'b\nc\n'],
    ['a\nb', 'c\nd', 2, 'bc\nd'],
    ['a\nb\n', '', 2, 'a\nb\n'],
  ])('adds to %j the text %j and keeps %i lines', (log, text, lines, result) => {
    expect(appendLog(log, text, lines)).toBe(result);
  });
});

/** jsdom has no layout: 1000 px of text in a box of 100 px. */
function giveSize(log: HTMLElement): void {
  Object.defineProperty(log, 'scrollHeight', { value: 1000, configurable: true });
  Object.defineProperty(log, 'clientHeight', { value: 100, configurable: true });
}

function scrollTo(log: HTMLElement, top: number): void {
  log.scrollTop = top;
  fireEvent.scroll(log);
}

describe('LogViewer', () => {
  it('follows the end, but not while somebody reads', async () => {
    const { rerender } = render(<LogViewer aria-label="Log of web" text="one" />);
    const log = screen.getByRole('log', { name: 'Log of web' });
    giveSize(log);
    rerender(<LogViewer aria-label="Log of web" text="one two" />);
    expect(log.scrollTop).toBe(1000);
    scrollTo(log, 900);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    scrollTo(log, 300);
    rerender(<LogViewer aria-label="Log of web" text="one two three" />);
    expect(log.scrollTop).toBe(300);

    await userEvent.click(screen.getByRole('button', { name: 'Jump to end' }));
    expect(log.scrollTop).toBe(1000);
    expect(log).toHaveFocus();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('does not announce new lines, only the status', () => {
    render(<LogViewer aria-label="Log of web" text="one" status="End of the log" />);
    expect(screen.getByRole('log')).toHaveAttribute('aria-live', 'off');
    expect(screen.getByRole('log')).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('status')).toHaveTextContent('End of the log');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('saves the log', async () => {
    let saved: Blob | undefined;
    let name = '';
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return 'blob:log';
    });
    const revoke = vi.fn();
    URL.revokeObjectURL = revoke;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      name = this.download;
    });
    const { rerender } = render(<LogViewer aria-label="Log" text="" fileName="web.log" />);
    expect(screen.getByRole('button', { name: 'Download' })).toBeDisabled();
    rerender(<LogViewer aria-label="Log" text="one" fileName="web.log" />);
    await userEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(name).toBe('web.log');
    expect(saved?.size).toBe(3);
    expect(revoke).toHaveBeenCalledWith('blob:log');
  });
});
