import { useEffect, useState } from 'react';

import { imgElFromSrc } from '../../../../../utils/img';

// WCAG's minimum contrast for graphics, measured here against white.
const MIN_CONTRAST_AGAINST_WHITE = 3;
const SAMPLE_SIZE = 32;

// https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
const calcChannelLuminance = (channel) => {
  const normalizedChannel = channel / 255;

  return normalizedChannel <= 0.03928
    ? normalizedChannel / 12.92
    : ((normalizedChannel + 0.055) / 1.055) ** 2.4;
};

const calcContrastAgainstWhite = (red, green, blue) => {
  const luminance = 0.2126 * calcChannelLuminance(red)
    + 0.7152 * calcChannelLuminance(green)
    + 0.0722 * calcChannelLuminance(blue);

  return 1.05 / (luminance + 0.05);
};

// Judged by most of its painted area, so a thin outline does not decide it.
const isImageLight = (image) => {
  const canvas = document.createElement('canvas');
  canvas.height = SAMPLE_SIZE;
  canvas.width = SAMPLE_SIZE;

  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  const pixels = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
  let lightAlpha = 0;
  let totalAlpha = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3];

    totalAlpha += alpha;
    if (calcContrastAgainstWhite(pixels[index], pixels[index + 1], pixels[index + 2]) < MIN_CONTRAST_AGAINST_WHITE) {
      lightAlpha += alpha;
    }
  }

  return totalAlpha > 0 && lightAlpha / totalAlpha > 0.5;
};

// Subject icons come from the server with their colors baked in, so only
// their pixels tell whether they are light.
const useIsImageLight = (src) => {
  const [lightImage, setLightImage] = useState(null);

  useEffect(() => {
    let isCurrentSrc = true;

    if (src) {
      imgElFromSrc(src)
        .then((image) => {
          if (isCurrentSrc) {
            setLightImage({ isLight: isImageLight(image), src });
          }
        })
        // An icon that cannot be read, such as one served without CORS, is
        // taken as dark, as most are.
        .catch(() => {});
    }

    return () => {
      isCurrentSrc = false;
    };
  }, [src]);

  return lightImage?.src === src && lightImage.isLight;
};

export default useIsImageLight;
