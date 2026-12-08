import { useId, useState } from 'react';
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
  const titleId = useId();

  const [stepIndex, setStepIndex] = useState(0);

  const step = steps[stepIndex];

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
  };

  const renderCard = () => <Card
    doneButtonLabel={doneButtonLabel}
    onBack={() => setStepIndex(stepIndex - 1)}
    onClose={onClose}
    onDone={onDone ?? onClose}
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
