import userEvent from '@testing-library/user-event';

import { render, screen } from '../../test-utils';

import Card from './';

describe('FeatureTip - Card', () => {
  let onBack, onClose, onDone, onNext, step;
  beforeEach(() => {
    onBack = jest.fn();
    onClose = jest.fn();
    onDone = jest.fn();
    onNext = jest.fn();
    step = { body: 'Tap Sync to check for updates.', title: 'Sync Your Device' };
  });

  const renderCard = (props) => render(<Card
    onBack={onBack}
    onClose={onClose}
    onDone={onDone}
    onNext={onNext}
    step={step}
    stepCount={1}
    stepIndex={0}
    titleId="title"
    {...props}
  />);

  test('shows the title and body of its step', () => {
    renderCard();

    expect(screen.getByRole('heading', { name: 'Sync Your Device' })).toHaveAttribute('id', 'title');
    expect(screen.getByText('Tap Sync to check for updates.')).toBeVisible();
  });

  test('shows the image of a step that has one', () => {
    step.image = { alt: 'The Sync button', src: 'sync.png' };
    renderCard();

    expect(screen.getByRole('img', { name: 'The Sync button' })).toHaveAttribute('src', 'sync.png');
  });

  test('does not show an image for a step without one', () => {
    renderCard();

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  test('shows the badge of a step that has one', () => {
    step.badge = 'New in beta';
    renderCard();

    expect(screen.getByText('New in beta')).toBeVisible();
  });

  test('shows an element such as an animation in place of an image', () => {
    step.media = <p>Hey Atlas!</p>;
    renderCard();

    expect(screen.getByText('Hey Atlas!')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Open Atlas' })).not.toBeInTheDocument();
  });

  test('opens the feature when the user clicks media with onMediaClick', async () => {
    step.media = <p>Hey Atlas!</p>;
    step.onMediaClick = jest.fn();
    renderCard();

    await userEvent.click(screen.getByText('Hey Atlas!'));

    expect(step.onMediaClick).toHaveBeenCalledTimes(1);
  });

  test('opens the feature when the user clicks an image with onMediaClick', async () => {
    step.image = { alt: 'The Sync button', src: 'sync.png' };
    step.onMediaClick = jest.fn();
    renderCard();

    await userEvent.click(screen.getByRole('img', { name: 'The Sync button' }));

    expect(step.onMediaClick).toHaveBeenCalledTimes(1);
  });

  test('keeps clickable media out of the Tab order, leaving the primary button as its only action', async () => {
    step.media = <p>Hey Atlas!</p>;
    step.onMediaClick = jest.fn();
    renderCard();

    await userEvent.tab();

    expect(screen.getByRole('button', { name: 'Dismiss tip' })).toHaveFocus();
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  test('shows the badge above the title by default', () => {
    step.badge = 'New in beta';
    renderCard();

    expect(screen.getByRole('heading', { name: 'Sync Your Device' }).compareDocumentPosition(screen.getByText('New in beta')))
      .toBe(Node.DOCUMENT_POSITION_PRECEDING);
  });

  test('shows the badge beside the title when its placement is inline', () => {
    step.badge = 'New in beta';
    step.badgePlacement = 'inline';
    renderCard();

    expect(screen.getByRole('heading', { name: 'Sync Your Device' }).compareDocumentPosition(screen.getByText('New in beta')))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  test('shows only a Close button, with no count, as a single tip', async () => {
    renderCard();

    expect(screen.queryByText('1 of 1')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test('shows the count and a Next button on the first step of a tutorial', async () => {
    renderCard({ stepCount: 3 });

    expect(screen.getByText('1 of 3')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });

  test('shows Back and Next on a middle step of a tutorial', async () => {
    renderCard({ stepCount: 3, stepIndex: 1 });

    expect(screen.getByText('2 of 3')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Next' })).toBeVisible();
  });

  test('shows Back and the done button on the last step of a tutorial', async () => {
    renderCard({ doneButtonLabel: 'Try it', stepCount: 3, stepIndex: 2 });

    expect(screen.getByRole('button', { name: 'Back' })).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Try it' }));

    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test('closes from its dismiss button', async () => {
    renderCard();

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
