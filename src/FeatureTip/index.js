import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Overlay from 'react-bootstrap/Overlay';
import Popover from 'react-bootstrap/Popover';

import Card from './Card';

import * as styles from './styles.module.scss';

const POPPER_CONFIG = { modifiers: [{ name: 'offset', options: { offset: [0, 12] } }] };

// A tutorial is a tip with more than one step. With a pointer it points at its
// target; without one it floats centered over the page. It never takes focus, so
// a container right after its target puts it next in the reading and Tab order.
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

  const step = steps[stepIndex];

  // Closing removes the focused button, which would drop focus to the page.
  const closeTip = (event) => {
    if (event?.currentTarget.closest('[role="dialog"]')?.contains(document.activeElement)) {
      const targetElement = typeof target === 'function' ? target() : target?.current ?? target;
      (targetElement ?? previouslyFocusedElementRef.current)?.focus();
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

  const renderCard = () => <Card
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

  if (!hasPointer) {
    return show && !!step && createPortal(<div
      aria-labelledby={titleId}
      className={`${styles.featureTip} ${styles.floating}`}
      data-testid="featureTip-box"
      onKeyDown={onKeyDown}
      role="dialog"
    >
      {renderCard()}
    </div>, container ?? document.body);
  }

  return <Overlay
    container={container}
    placement={placement}
    popperConfig={POPPER_CONFIG}
    show={show && !!step}
    target={target}
  >
    <Popover
      aria-labelledby={titleId}
      className={styles.featureTip}
      data-testid="featureTip-popover"
      onKeyDown={onKeyDown}
      role="dialog"
    >
      {!!step && renderCard()}
    </Popover>
  </Overlay>;
};

export default FeatureTip;
