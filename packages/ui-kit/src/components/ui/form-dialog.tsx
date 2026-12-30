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

import { Loader2 } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { Button } from './button.js';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type DialogContentProps,
} from './dialog.js';

type SubmitHandler = NonNullable<ComponentProps<'form'>['onSubmit']>;

export interface FormDialogProps {
  open: boolean;
  /** Not called while `busy`, so a request cannot lose its form. */
  onOpenChange: (open: boolean) => void;
  /** The browser's own submit is already prevented. */
  onSubmit: SubmitHandler;
  title: ReactNode;
  description?: ReactNode;
  submitLabel?: string;
  /** Icon on the submit button. Replaced by a spinner while `busy`. */
  submitIcon?: ReactNode;
  /** The `id` of the submit button. */
  submitId?: string;
  cancelLabel?: string;
  /** `destructive` colours the submit button. */
  tone?: 'default' | 'destructive';
  /** Disables both buttons, spins the submit one, and keeps the dialog open. */
  busy?: boolean;
  /** Disables submit only, for example while nothing has changed. */
  submitDisabled?: boolean;
  size?: DialogContentProps['size'];
  /** The fields. */
  children?: ReactNode;
}

/**
 * FormDialog — a dialog with one form: title, fields, Cancel and Submit.
 *
 * The buttons are inside the `<form>`, so Enter in a field submits. The fields
 * scroll while the title and the buttons stay in place.
 *
 * **It knows nothing about the values**, for the reason `Field` does not:
 * react-hook-form belongs to the app. Its `handleSubmit(save)` fits `onSubmit`
 * as it is. The form is `noValidate`, because the messages come from there
 * and the browser's own bubbles would show up in front of them.
 *
 * Closing unmounts the fields, but not a `useForm` in the component that
 * renders this one. Put both in a component that is rendered only while the
 * dialog is open, and every opening starts with a fresh form.
 *
 * To ask "are you sure", use `ConfirmDialog`: it does not close on an outside
 * click.
 */
export function FormDialog({
  open,
  onOpenChange,
  onSubmit,
  title,
  description,
  submitLabel = 'Save',
  submitIcon,
  submitId,
  cancelLabel = 'Cancel',
  tone = 'default',
  busy = false,
  submitDisabled = false,
  size,
  children,
}: FormDialogProps) {
  const handleSubmit: SubmitHandler = (event) => {
    event.preventDefault();
    // React events bubble through portals. A form around this dialog would be submitted too.
    event.stopPropagation();
    if (!busy && !submitDisabled) {
      onSubmit(event);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next || !busy) && onOpenChange(next)}>
      <DialogContent size={size} showClose={!busy} data-slot="form-dialog">
        <form noValidate onSubmit={handleSubmit} className="contents">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {/* The vertical padding keeps the focus ring of the first and last field from being cut. */}
          <DialogBody className="flex flex-col gap-4 py-1">{children}</DialogBody>
          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline" disabled={busy}>
                  {cancelLabel}
                </Button>
              }
            />
            <Button
              type="submit"
              id={submitId}
              variant={tone === 'destructive' ? 'destructive' : 'default'}
              disabled={busy || submitDisabled}
              data-testid="form-dialog-submit"
            >
              {busy ? <Loader2 className="animate-spin" /> : submitIcon}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
