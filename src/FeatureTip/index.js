import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Overlay from 'react-bootstrap/Overlay';
import Popover from 'react-bootstrap/Popover';

import Card from './Card';

import * as styles from './styles.module.scss';

const POPPER_CONFIG = { modifiers: [{ name: 'offset', options: { offset: [0, 12] } }] };

// It never takes focus, so its container decides where it falls in Tab order.
const FeatureTip = ({
  container,
  doneButtonLabel,
  hasPointer = true,
  onClose,
  onDone,
  placement = 'right',
  show,
  steps,
  target,
}) => {
  const previouslyFocusedElementRef = useRef(null);

  const titleId = useId();

  const [stepIndex, setStepIndex] = useState(0);
  const [wasShown, setWasShown] = useState(show);

  if (show !== wasShown) {
    setWasShown(show);

    if (show) setStepIndex(0);
  }

  const step = steps[stepIndex];

  // Closing removes the focused button, which would drop focus to the page.
  const closeTip = (event) => {
    if (event?.currentTarget.closest('[role="dialog"]')?.contains(document.activeElement)) {
      const targetElement = typeof target === 'function' ? target() : target?.current ?? target;

      // A hidden target ignores focus(), so the next candidate takes it.
      [targetElement, previouslyFocusedElementRef.current].find((element) => {
        element?.focus();

        return !!element && document.activeElement === element;
      });
    }
    onClose();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeTip(event);
    }
  };

  useEffect(() => {
    if (show) previouslyFocusedElementRef.current = document.activeElement;
  }, [show]);

  if (!show || !step) return null;

  const card = <Card
    doneButtonLabel={doneButtonLabel}
    onBack={() => setStepIndex(stepIndex - 1)}
    onClose={closeTip}
    onDone={onDone ?? closeTip}
    onNext={() => setStepIndex(stepIndex + 1)}
    step={step}
    stepCount={steps.length}
    stepIndex={stepIndex}
    titleId={titleId}
  />;

  // A fixed box inside a filtered or transformed ancestor would center on it.
  if (!hasPointer) {
    return createPortal(<div
      aria-labelledby={titleId}
      className={`popover ${styles.featureTip} ${styles.floating}`}
      data-testid="featureTip-box"
      onKeyDown={onKeyDown}
      role="dialog"
    >
      {card}
    </div>, document.body);
  }

  return <Overlay container={container} placement={placement} popperConfig={POPPER_CONFIG} show target={target}>
    <Popover
      aria-labelledby={titleId}
      className={styles.featureTip}
      data-testid="featureTip-popover"
      onKeyDown={onKeyDown}
      role="dialog"
    >
      {card}
    </Popover>
  </Overlay>;
};

export default FeatureTip;
