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

import { ArrowDown, Download } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';

import { cn } from '../../lib/utils.js';
import { Button } from './button.js';

/** Closer to the end than this counts as being there. Browsers round scroll positions. */
const END_TOLERANCE = 20;

export interface LogViewerProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** Accessible name. Say whose log it is. */
  'aria-label': string;
  /** The whole log so far. Use `appendLog` to add to it without growing for ever. */
  text: string;
  /** What is going on, such as "Loading" or an error. It is announced when it changes. */
  status?: ReactNode;
  /** Shows a button that saves the log under this name. */
  fileName?: string;
}

/**
 * Adds text to the end of a log and drops the oldest lines, so that a log that is written all day
 * does not fill the memory. A last line without a line break counts as a line.
 */
export function appendLog(log: string, text: string, maxLines = 5_000): string {
  const all = log + text;
  const lines = all.split('\n');
  const extra = lines.length - maxLines - (all.endsWith('\n') ? 1 : 0);
  return extra > 0 ? lines.slice(extra).join('\n') : all;
}

/**
 * LogViewer — text that grows at the end, such as the output of a process.
 *
 * It follows the end, but not while somebody has scrolled up to read. A button then leads back.
 * Where the text comes from is up to the app: pass a longer `text` whenever something arrives, at
 * most a few times per second.
 *
 * New lines are not announced. `role="log"` is a live region by default, and a busy log would keep
 * a screen reader talking.
 */
export function LogViewer({
  'aria-label': ariaLabel,
  text,
  status,
  fileName,
  className,
  ...props
}: LogViewerProps) {
  const box = useRef<HTMLPreElement>(null);
  const [following, setFollowing] = useState(true);

  useEffect(() => {
    if (following && box.current) {
      box.current.scrollTop = box.current.scrollHeight;
    }
  }, [text, following]);

  return (
    <div data-slot="log-viewer" className={cn('flex h-96 flex-col gap-2', className)} {...props}>
      <div className="relative min-h-0 flex-1">
        <pre
          ref={box}
          // A scrollable region has to be reachable with the keyboard.
          tabIndex={0}
          role="log"
          aria-label={ariaLabel}
          aria-live="off"
          onScroll={({ currentTarget: { scrollTop, scrollHeight, clientHeight } }) =>
            setFollowing(scrollHeight - scrollTop - clientHeight < END_TOLERANCE)
          }
          className={cn(
            'h-full overflow-auto rounded-md border border-border bg-muted p-3',
            'font-mono text-xs break-all whitespace-pre-wrap text-foreground',
            'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
          )}
        >
          {text}
        </pre>
        {!following && (
          <Button
            variant="outline"
            size="sm"
            className="absolute right-4 bottom-4 bg-background"
            onClick={() => {
              setFollowing(true);
              // The button disappears, so the focus needs a new place.
              box.current?.focus();
            }}
          >
            <ArrowDown />
            Jump to end
          </Button>
        )}
      </div>
      {(status !== undefined || fileName) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm text-muted-foreground">
            {status}
          </p>
          {fileName && (
            <Button
              variant="outline"
              size="sm"
              disabled={!text}
              onClick={() => save(text, fileName)}
            >
              <Download />
              Download
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function save(text: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}
