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
import { describe, expect, it } from 'vitest';

import { Meter } from './meter';

describe('Meter', () => {
  it('is a meter named by its label', () => {
    render(<Meter label="CPU" value={12} max={16} />);
    const meter = screen.getByRole('meter', { name: 'CPU' });
    expect(meter).toHaveAttribute('aria-valuenow', '12');
    expect(meter).toHaveAttribute('aria-valuemax', '16');
  });

  it('announces the value in the product’s own units', () => {
    render(<Meter label="CPU" value={12} max={16} valueText="12 / 16 vCPU" />);
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', '12 / 16 vCPU');
    expect(screen.getByText('12 / 16 vCPU')).toBeInTheDocument();
  });

  it('leaves the announcement alone when the value text is not a string', () => {
    render(<Meter label="CPU" value={50} valueText={<b>half</b>} />);
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toContain('50');
  });

  it('renders a bare bar when it is named by aria-label', () => {
    const { container } = render(<Meter aria-label="Memory" value={1} tone="error" />);
    expect(screen.getByRole('meter', { name: 'Memory' })).toHaveAttribute('data-tone', 'error');
    expect(container).toHaveTextContent(/^x?$/);
  });
});
