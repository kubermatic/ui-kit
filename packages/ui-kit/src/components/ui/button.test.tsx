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
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FormEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Button, buttonVariants } from './button';
import { TooltipProvider } from './tooltip';

describe('Button', () => {
  it('renders a native button by default', () => {
    render(<Button>Deploy</Button>);

    const button = screen.getByRole('button', { name: 'Deploy' });
    expect(button.tagName).toBe('BUTTON');
  });

  it('calls onClick when pressed', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Deploy</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Deploy' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not fire onClick while disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Deploy
      </Button>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Deploy' }));

    expect(onClick).not.toHaveBeenCalled();
  });

  it('composes with another element through the render prop', () => {
    render(<Button render={<a href="/docs" />}>Docs</Button>);

    const link = screen.getByRole('link', { name: 'Docs' });
    expect(link).toHaveAttribute('href', '/docs');
  });

  /*
   * No UA stylesheet gives a `<button>` the pointer — only links get it — so
   * every consumer was adding `cursor-pointer` by hand and the screens where
   * one was forgotten looked inert.
   */
  it('reads as clickable under the pointer', () => {
    render(<Button>Deploy</Button>);

    const button = screen.getByRole('button', { name: 'Deploy' });
    expect(button.classList.contains('cursor-pointer')).toBe(true);
  });

  it('lets a consumer className override a variant utility', () => {
    render(<Button className="bg-muted">Deploy</Button>);

    const button = screen.getByRole('button', { name: 'Deploy' });
    // tailwind-merge should have dropped the base `bg-primary` in favour of
    // `bg-muted`. The `hover:bg-primary/90` variant is a different property
    // and legitimately survives, so assert on class tokens, not substrings.
    expect(button.classList.contains('bg-muted')).toBe(true);
    expect(button.classList.contains('bg-primary')).toBe(false);
  });
});

describe('Button with a disabledReason', () => {
  const REASON = 'You need the editor role.';

  it('can be focused and explains itself, but does nothing', async () => {
    const onClick = vi.fn();
    render(
      <TooltipProvider delay={0}>
        <Button disabledReason={REASON} onClick={onClick}>
          Deploy
        </Button>
      </TooltipProvider>,
    );

    await userEvent.tab();
    const button = screen.getByRole('button', { name: 'Deploy' });
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(button).toHaveAccessibleDescription(REASON));

    await userEvent.keyboard('{Enter} ');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });

  it('explains itself to the pointer', async () => {
    render(
      <TooltipProvider delay={0}>
        <Button disabledReason={REASON}>Deploy</Button>
      </TooltipProvider>,
    );

    await userEvent.hover(screen.getByRole('button', { name: 'Deploy' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(REASON);
  });

  it('does not submit a form, not even with Enter in a field', async () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Name" />
        <Button type="submit" disabledReason={REASON}>
          Save
        </Button>
      </form>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'a{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps an existing description', () => {
    render(
      <>
        <p id="hint">Takes a minute.</p>
        <Button aria-describedby="hint" disabledReason={REASON}>
          Deploy
        </Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Deploy' })).toHaveAccessibleDescription(
      'Takes a minute.',
    );
  });

  it('stays the same element, with the focus, when the reason goes away', async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button disabledReason={REASON} onClick={onClick}>
        Deploy
      </Button>,
    );
    await userEvent.tab();
    const button = screen.getByRole('button', { name: 'Deploy' });

    rerender(
      <Button disabledReason={undefined} onClick={onClick}>
        Deploy
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Deploy' })).toBe(button);
    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute('aria-disabled');
    expect(button).not.toHaveAttribute('aria-describedby');

    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

describe('buttonVariants as a link', () => {
  /*
   * The recommended spelling for "a link that looks like a button". Asserted
   * because the obvious alternative — `<Button render={<a />}>` — either warns
   * or, with `nativeButton={false}`, announces the anchor as a button and
   * takes away middle-click and open-in-new-tab.
   */
  it('keeps link semantics while looking like a button', () => {
    render(
      <a href="/docs" className={buttonVariants({ variant: 'outline' })}>
        Docs
      </a>,
    );

    const link = screen.getByRole('link', { name: 'Docs' });
    expect(link).toHaveAttribute('href', '/docs');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(link).toHaveClass('inline-flex');
  });

  it('does not warn, because Base UI is not involved', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <a href="/docs" className={buttonVariants()}>
        Docs
      </a>,
    );

    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
