import toolResult from '../../utils/toolResult';

const DEFAULT_ZOOM = 15;

const jumpTo = async (params, context) => {
  const zoom = params.zoom ?? DEFAULT_ZOOM;

  await context.moveCamera(context.beginCameraMove(), () => context.flyTo(params.coordinates, zoom));

  return toolResult(`Moved the map to ${params.coordinates[0]}, ${params.coordinates[1]} at zoom ${zoom}.`);
};

export default jumpTo;
