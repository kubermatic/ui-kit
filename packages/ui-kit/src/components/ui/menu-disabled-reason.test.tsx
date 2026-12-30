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
import { expect, it, vi } from 'vitest';

import { Button } from './button';
import { Menu, MenuContent, MenuItem, MenuTrigger } from './menu';
import { TooltipProvider } from './tooltip';

const setup = async () => {
  const onClick = vi.fn();
  render(
    <TooltipProvider delay={0}>
      <Menu>
        <MenuTrigger render={<Button>Actions</Button>} />
        <MenuContent>
          <MenuItem>Edit</MenuItem>
          <MenuItem disabledReason="You need the owner role." onClick={onClick}>
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
    </TooltipProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
  return { onClick, item: await screen.findByRole('menuitem', { name: 'Delete' }) };
};

it('explains a disabled item to the pointer, and does nothing on a click', async () => {
  const { onClick, item } = await setup();

  await userEvent.hover(item);
  await waitFor(() => expect(item).toHaveAccessibleDescription('You need the owner role.'));

  await userEvent.click(item);
  expect(onClick).not.toHaveBeenCalled();
  expect(screen.getByRole('menu')).toBeInTheDocument();
});

it('can be reached with the arrow keys', async () => {
  const { onClick, item } = await setup();

  await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  await waitFor(() => expect(item).toHaveFocus());
  expect(item).toHaveAttribute('aria-disabled', 'true');

  await userEvent.keyboard('{Enter}');
  expect(onClick).not.toHaveBeenCalled();
});
