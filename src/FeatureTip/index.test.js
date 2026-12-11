import userEvent from '@testing-library/user-event';

import { render, screen } from '../test-utils';

import FeatureTip from './';

describe('FeatureTip', () => {
  let container, onClose, onDone, steps, target;
  beforeEach(() => {
    onClose = jest.fn();
    onDone = jest.fn();
    steps = [
      { body: 'Tap Sync to check for updates.', title: 'Sync Your Device' },
      { body: 'Press and hold on the map.', title: 'Create An Event' },
      { body: 'Tap the pencil icon.', title: 'Edit Event Location' },
    ];

    container = document.createElement('div');
    document.body.appendChild(container);

    target = document.createElement('button');
    document.body.appendChild(target);
  });

  afterEach(() => {
    container.remove();
    target.remove();
  });

  const renderFeatureTip = (props) => render(
    <FeatureTip onClose={onClose} show steps={steps} target={target} {...props} />
  );

  test('points at its target with a dialog named by the first step', async () => {
    renderFeatureTip();

    expect(await screen.findByRole('dialog', { name: 'Sync Your Device' })).toBeVisible();
    expect(screen.getByTestId('featureTip-popover')).toBeInTheDocument();
  });

  test('floats as a box without a pointer when it has none', () => {
    renderFeatureTip({ hasPointer: false, target: undefined });

    expect(screen.getByRole('dialog', { name: 'Sync Your Device' })).toBeVisible();
    expect(screen.getByTestId('featureTip-box')).toBeInTheDocument();
    expect(screen.queryByTestId('featureTip-popover')).not.toBeInTheDocument();
  });

  test('renders inside the container it is given', async () => {
    renderFeatureTip({ container });

    expect(container).toContainElement(await screen.findByRole('dialog', { name: 'Sync Your Device' }));
  });

  test('renders a box without a pointer at the end of the page, outside the container it is given', () => {
    renderFeatureTip({ container, hasPointer: false, target: undefined });

    const dialog = screen.getByRole('dialog', { name: 'Sync Your Device' });

    expect(container).not.toContainElement(dialog);
    expect(document.body.lastElementChild).toBe(dialog);
  });

  test('does not render while it is not shown', () => {
    renderFeatureTip({ show: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('does not render a box without a pointer while it is not shown', () => {
    renderFeatureTip({ hasPointer: false, show: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('walks forward and back through the steps of a tutorial', async () => {
    renderFeatureTip();

    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));

    expect(screen.getByRole('dialog', { name: 'Create An Event' })).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByRole('dialog', { name: 'Sync Your Device' })).toBeVisible();
  });

  test('starts over from the first step when it is shown again', async () => {
    const { rerender } = renderFeatureTip();

    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    rerender(<FeatureTip onClose={onClose} show={false} steps={steps} target={target} />);
    rerender(<FeatureTip onClose={onClose} show steps={steps} target={target} />);

    expect(await screen.findByRole('dialog', { name: 'Sync Your Device' })).toBeVisible();
  });

  test('closes from the last step of a tutorial', async () => {
    renderFeatureTip();

    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('calls onDone instead of onClose from the last step when given one', async () => {
    renderFeatureTip({ doneButtonLabel: 'Try it', onDone, steps: [steps[0]] });

    await userEvent.click(await screen.findByRole('button', { name: 'Try it' }));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('closes on Escape while focus is inside it', async () => {
    renderFeatureTip({ hasPointer: false });

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('moves focus to Next when going back to the first step removes Back', async () => {
    renderFeatureTip();

    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  });

  test('returns focus to its target when closed on Escape', async () => {
    renderFeatureTip();

    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await userEvent.keyboard('{Escape}');

    expect(target).toHaveFocus();
  });

  test('returns focus to its target when dismissed', async () => {
    renderFeatureTip();

    await userEvent.click(await screen.findByRole('button', { name: 'Dismiss tip' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(target).toHaveFocus();
  });

  test('returns focus to its target when done without an onDone', async () => {
    renderFeatureTip({ steps: [steps[0]] });

    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));

    expect(target).toHaveFocus();
  });

  test('returns focus to the element focused before it appeared when it has no pointer', async () => {
    target.focus();
    renderFeatureTip({ hasPointer: false, target: undefined });

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));

    expect(target).toHaveFocus();
  });

  test('returns focus to the element focused before it appeared when its target cannot take focus', async () => {
    const unfocusableTarget = document.createElement('div');
    container.appendChild(unfocusableTarget);
    target.focus();
    renderFeatureTip({ hasPointer: false, target: unfocusableTarget });

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));

    expect(target).toHaveFocus();
  });

  test('does not take focus when it appears', async () => {
    renderFeatureTip();

    await screen.findByRole('dialog');

    expect(document.body).toHaveFocus();
  });
});
