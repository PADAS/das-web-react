import toolResult from '../../utils/toolResult';

const fitBounds = async (params, context) => {
  const closedText = context.closeTimeSlider();
  await context.moveCamera(() => context.fitBounds(params.bbox));

  return toolResult(`Fitted the map to ${params.bbox.join(', ')}.${closedText}`);
};

export default fitBounds;
