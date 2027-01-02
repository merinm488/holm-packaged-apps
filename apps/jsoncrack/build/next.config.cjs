// Separate build directory; the pinned repository's config and source aren't changed.
const path = require('node:path');
const upstream = require('../apps/www/next.config.js');
module.exports = {
  ...upstream,
  trailingSlash: false,
  productionBrowserSourceMaps: false,
  webpack(config, options) {
    config = upstream.webpack(config, options);
    Object.assign(config.resolve.alias, {
      '../features/editor/TextEditor$': path.join(__dirname, 'holm-editor.jsx'),
      '../features/editor/Toolbar$': path.join(__dirname, 'holm-toolbar.jsx'),
      './FileMenu$': path.join(__dirname, 'holm-file-menu.jsx'),
      'nextjs-google-analytics$': path.join(__dirname, 'holm-no-analytics.js'),
    });
    return config;
  },
};
