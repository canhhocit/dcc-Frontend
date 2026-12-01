import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

describe('ConfirmDialog', () => {
  it('renders title, description, and invokes onConfirm when confirmed', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Stop container web-api?"
        description="This sends SIGTERM to the running container."
        confirmLabel="Stop Container"
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText('Stop container web-api?')).toBeInTheDocument();
    expect(screen.getByText('This sends SIGTERM to the running container.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Stop Container' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onOpenChange(false) when cancelled and disables buttons while loading', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Remove image?"
        description="Permanent operation."
        confirmLabel="Remove Image"
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();

    rerender(
      <ConfirmDialog
        open
        loading
        onOpenChange={onOpenChange}
        title="Remove image?"
        description="Permanent operation."
        confirmLabel="Remove Image"
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('button', { name: 'Remove Image' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });
});
