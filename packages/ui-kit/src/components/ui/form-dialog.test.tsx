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
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Field } from './field';
import { FormDialog, type FormDialogProps } from './form-dialog';
import { Input } from './input';

const setup = (props: Partial<FormDialogProps> = {}) => {
  const onSubmit = vi.fn<FormDialogProps['onSubmit']>();
  const onOpenChange = vi.fn();
  render(
    <FormDialog
      open
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      title="Add SSH key"
      description="For every cluster."
      {...props}
    >
      <Field label="Name">
        <Input />
      </Field>
    </FormDialog>,
  );
  return { onSubmit, onOpenChange };
};

describe('FormDialog', () => {
  it('is named and described by its title and description', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Add SSH key' })).toHaveAccessibleDescription(
      'For every cluster.',
    );
  });

  it('submits with the button and with Enter, without leaving the page', async () => {
    const { onSubmit } = setup({ submitLabel: 'Add', submitId: 'add-key' });

    const submit = screen.getByRole('button', { name: 'Add' });
    expect(submit).toHaveAttribute('id', 'add-key');
    await userEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0].defaultPrevented).toBe(true);

    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'laptop{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it.each(['Cancel', 'Close'])('closes with %s and does not submit', async (name) => {
    const { onSubmit, onOpenChange } = setup();
    await userEvent.click(screen.getByRole('button', { name }));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('can neither be closed nor submitted again while busy', async () => {
    const { onSubmit, onOpenChange } = setup({ busy: true });

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();

    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'a{Enter}{Escape}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('can be cancelled while there is nothing to submit', async () => {
    const { onSubmit } = setup({ submitDisabled: true });

    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'a{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  /* The dialog is in a portal, but React events still bubble to the form around it. */
  it('does not submit a form around it', async () => {
    const outer = vi.fn();
    render(
      <form onSubmit={outer}>
        <FormDialog open onOpenChange={vi.fn()} onSubmit={vi.fn()} title="New item" />
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(outer).not.toHaveBeenCalled();
  });
});
