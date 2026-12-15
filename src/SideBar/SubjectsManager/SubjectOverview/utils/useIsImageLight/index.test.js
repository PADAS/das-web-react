import { imgElFromSrc } from '../../../../../utils/img';
import { renderHook, waitFor } from '../../../../../test-utils';

import useIsImageLight from './';

jest.mock('../../../../../utils/img', () => ({
  ...jest.requireActual('../../../../../utils/img'),
  imgElFromSrc: jest.fn(),
}));

const SAMPLE_PIXEL_COUNT = 32 * 32;

const BLACK = [0, 0, 0, 255];
const TRANSPARENT = [0, 0, 0, 0];
const WHITE = [255, 255, 255, 255];
const YELLOW = [255, 235, 59, 255];

const paintPixels = (...colorShares) => new Uint8ClampedArray(colorShares.flatMap(([color, share]) => Array
  .from({ length: Math.round(SAMPLE_PIXEL_COUNT * share) }, () => color)
  .flat()));

describe('SideBar - SubjectsManager - SubjectOverview - utils - useIsImageLight', () => {
  let getContextSpy;
  let getImageData;
  let pixels;

  beforeEach(() => {
    pixels = paintPixels([BLACK, 1]);

    getImageData = jest.fn(() => ({ data: pixels }));

    imgElFromSrc.mockResolvedValue({});
    getContextSpy = jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation(() => ({ drawImage: jest.fn(), getImageData }));
  });

  afterEach(() => {
    getContextSpy.mockRestore();
  });

  test('takes a white icon as light', async () => {
    pixels = paintPixels([WHITE, 0.4], [TRANSPARENT, 0.6]);
    const { result } = renderHook(() => useIsImageLight('/static/gas-tank.svg'));

    await waitFor(() => expect(result.current).toBe(true));
  });

  test('takes a pale yellow icon as light', async () => {
    pixels = paintPixels([YELLOW, 1]);
    const { result } = renderHook(() => useIsImageLight('/static/sun.svg'));

    await waitFor(() => expect(result.current).toBe(true));
  });

  test('takes a black icon as dark', async () => {
    const { result } = renderHook(() => useIsImageLight('/static/ranger-black.svg'));

    await waitFor(() => expect(getImageData).toHaveBeenCalled());
    expect(result.current).toBe(false);
  });

  test('takes a white icon with a thin dark outline as light', async () => {
    pixels = paintPixels([WHITE, 0.3], [BLACK, 0.1], [TRANSPARENT, 0.6]);
    const { result } = renderHook(() => useIsImageLight('/static/outlined.svg'));

    await waitFor(() => expect(result.current).toBe(true));
  });

  test('takes an icon with nothing painted as dark', async () => {
    pixels = paintPixels([TRANSPARENT, 1]);
    const { result } = renderHook(() => useIsImageLight('/static/empty.svg'));

    await waitFor(() => expect(getImageData).toHaveBeenCalled());
    expect(result.current).toBe(false);
  });

  test('takes an icon that cannot be read as dark', async () => {
    imgElFromSrc.mockRejectedValue(new Error('CORS'));
    const { result } = renderHook(() => useIsImageLight('/static/gas-tank.svg'));

    await expect(imgElFromSrc.mock.results[0].value).rejects.toThrow('CORS');
    expect(result.current).toBe(false);
  });

  test('does not load anything without an icon', () => {
    const { result } = renderHook(() => useIsImageLight(null));

    expect(result.current).toBe(false);
    expect(imgElFromSrc).not.toHaveBeenCalled();
  });

  test('does not keep the answer of the previous icon when the icon changes', async () => {
    pixels = paintPixels([WHITE, 1]);
    const { rerender, result } = renderHook(({ src }) => useIsImageLight(src), {
      initialProps: { src: '/static/gas-tank.svg' },
    });
    await waitFor(() => expect(result.current).toBe(true));

    imgElFromSrc.mockReturnValue(new Promise(() => {}));
    rerender({ src: '/static/ranger-black.svg' });

    expect(result.current).toBe(false);
  });
});
