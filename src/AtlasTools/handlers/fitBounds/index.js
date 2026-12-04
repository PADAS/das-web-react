import toolResult from '../../utils/toolResult';

const fitBounds = async (params, context) => {
  await context.moveCamera(context.beginCameraMove(), () => context.fitBounds(params.bbox));

  return toolResult(`Fitted the map to ${params.bbox.join(', ')}.`);
};

export default fitBounds;
