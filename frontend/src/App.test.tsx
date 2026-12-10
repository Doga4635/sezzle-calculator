import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from './App';

function setupApp() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  const user = userEvent.setup();
  render(<App />);
  const keypad = within(screen.getByRole('group', { name: 'Calculator keypad' }));
  return {
    fetchMock,
    user,
    display: screen.getByLabelText('Calculator display'),
    clickKey: (name: string) => user.click(keypad.getByRole('button', { name })),
  };
}

describe('Calculator UI', () => {
  it('calculates from the keypad, displays loading and adds the answer to collapsible history', async () => {
    const { fetchMock, user, display, clickKey } = setupApp();
    let finish!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise((resolve) => { finish = resolve; }));

    for (const key of ['6', 'Multiply', '7', 'Equals']) await clickKey(key);
    expect(screen.getByText('Calculating…')).toBeInTheDocument();
    expect(screen.getByLabelText('Current expression')).toHaveTextContent('6 × 7');
    expect(screen.getByRole('button', { name: 'Equals' })).toBeDisabled();
    finish(Response.json({ operation: 'multiply', result: 42, expression: '6 * 7' }));

    const recent = await screen.findByRole('list', { name: 'Recent calculations' });
    expect(within(recent).getByText('6 * 7')).toBeInTheDocument();
    expect(within(recent).getByText('= 42')).toBeInTheDocument();
    expect(display).toHaveTextContent('42');
    expect(screen.getByLabelText('Current expression')).toHaveTextContent('6 * 7');
    expect(screen.queryByText('Calculating…')).not.toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: 'History' });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(recent).not.toBeVisible();
    await user.click(toggle);
    expect(recent).toBeVisible();
  });

  it('supports keyboard operations, Backspace, Enter and Escape', async () => {
    const { fetchMock, user, display } = setupApp();
    fetchMock.mockResolvedValue(Response.json({ operation: 'percentage', result: 12, expression: '15% of 80' }));

    await user.keyboard('15%81{Backspace}0{Enter}');
    expect(screen.getByLabelText('Current expression')).toHaveTextContent('15% of 80');
    await screen.findByText('= 12');
    expect(display).toHaveTextContent('12');
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBe(JSON.stringify({ operation: 'percentage', a: 15, b: 80 }));

    await user.keyboard('{Escape}');
    expect(display).toHaveTextContent(/^0$/);
    expect(screen.getByLabelText('Current expression')).toBeEmptyDOMElement();
    expect(screen.getByText('= 12')).toBeInTheDocument();
  });

  it('uses Enter as equals after clicking a keypad number', async () => {
    const { fetchMock, user, display, clickKey } = setupApp();
    fetchMock.mockResolvedValue(Response.json({ operation: 'divide', result: 4, expression: '8 / 2' }));

    await clickKey('8');
    await user.keyboard('/2{Enter}');
    await screen.findByText('= 4');
    expect(display).toHaveTextContent(/^4$/);
  });

  it('shows backend errors inline and lets the user correct the input', async () => {
    const { fetchMock, user, display, clickKey } = setupApp();
    fetchMock
      .mockResolvedValueOnce(Response.json({
        error: { code: 'DIVISION_BY_ZERO', message: 'Division by zero is not allowed' },
      }, { status: 422 }))
      .mockResolvedValueOnce(Response.json({ operation: 'divide', result: 4, expression: '8 / 2' }));

    await user.keyboard('8/0{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Division by zero is not allowed');
    expect(screen.getByText('No calculations yet.')).toBeInTheDocument();
    await user.keyboard('{Backspace}2{Enter}');
    await screen.findByText('= 4');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(display).toHaveTextContent('4');

    await clickKey('Clear all');
    expect(display).toHaveTextContent(/^0$/);
  });

  it('shows the square-root domain error from the backend', async () => {
    const { fetchMock, user, clickKey } = setupApp();
    fetchMock.mockResolvedValue(Response.json({
      error: { code: 'NEGATIVE_SQRT', message: 'Square root of a negative number is not allowed' },
    }, { status: 422 }));

    await user.keyboard('-9');
    await clickKey('Square root');
    expect(await screen.findByRole('alert')).toHaveTextContent('Square root of a negative number is not allowed');
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(JSON.stringify({ operation: 'sqrt', a: -9 }));
  });
});
