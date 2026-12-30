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
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { Autocomplete, type AutocompleteProps } from './autocomplete';
import { Field } from './field';

const NETWORKS = ['default', 'edge-eu', 'edge-us'];

function Controlled(props: Partial<AutocompleteProps>) {
  const [value, setValue] = useState('');
  return (
    <>
      <Autocomplete
        aria-label="Network"
        options={NETWORKS}
        {...props}
        value={value}
        onValueChange={setValue}
      />
      <div data-testid="value">{value}</div>
    </>
  );
}

describe('Autocomplete', () => {
  it('fills in the suggestion that was picked', async () => {
    render(<Controlled />);

    await userEvent.type(screen.getByRole('combobox', { name: 'Network' }), 'us');
    expect(screen.queryByRole('option', { name: 'default' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'edge-us' }));
    expect(screen.getByTestId('value')).toHaveTextContent('edge-us');
  });

  it('keeps text that matches no suggestion', async () => {
    render(<Controlled />);

    await userEvent.type(screen.getByRole('combobox'), 'my-network');
    await userEvent.tab();
    expect(screen.getByRole('combobox')).toHaveValue('my-network');
    expect(screen.getByTestId('value')).toHaveTextContent('my-network');
  });

  it('announces loading and stays usable', async () => {
    render(<Controlled options={[]} loading loadingMessage="Loading networks" />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading networks');
    await userEvent.type(screen.getByRole('combobox'), 'abc');
    expect(screen.getByTestId('value')).toHaveTextContent('abc');
  });

  it('takes its label and error from a Field', () => {
    render(
      <Field label="Network" error="Required.">
        <Autocomplete options={NETWORKS} value="" onValueChange={() => {}} />
      </Field>,
    );
    expect(screen.getByRole('combobox', { name: 'Network' })).toHaveAccessibleDescription(
      'Required.',
    );
  });
});
