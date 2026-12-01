const path = require('path');
const workboxBuild = require('workbox-build');

const buildSW = () => {
  // The build is expected to fail if the
  // sw install rules couldn't be generated.
  // Add a catch block to handle this scenario.
  return workboxBuild
    .injectManifest({
      swSrc: path.join(process.cwd(), 'src/sw-custom.js'), // custom sw rule
      swDest: path.join(process.cwd(), 'build/sw.js'), // sw output file (auto-generated)
      globDirectory: path.join(process.cwd(), 'build'),
      // Latin Roboto covers the UI languages; other subsets cache at runtime.
      globPatterns: ['**/*.{js,html,css,ico,png,svg}', '**/roboto-latin-wght-*.woff2', 'manifest.json'],
      globIgnores: [
        // Served network-first (see sw-custom.js), so a deploy reaches returning users at once.
        'index.html',
        '**/*service-worker*.js',
        '**/*precache-manifest*.js',
        // Heavy on-demand chunks; runtime-cached instead (see sw-custom.js).
        '**/all-*.js', // epsg-index/all.json, ~7.4 MB
        '**/PickMapLocationButton-*.js', // mapbox-gl, ~1.76 MB
      ],
      maximumFileSizeToCacheInBytes: 3 * 1024 * 1024, // 3 MB
    })
    .then(({ count, size, warnings }) => {
      warnings.forEach(console.warn);
      console.info(`${count} files will be precached,
                  totaling ${size / (1024 * 1024)} MBs.`);
    })
    .catch((error) => {
      console.error('could not build service worker', error);
    });
};

buildSW();
