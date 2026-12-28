const { merge } = require('webpack-merge');

const common = require('./webpack.common');

module.exports = merge(common, {
    mode: 'production',
    entry: {
        ...common.entry,
        // A service worker loads one file and nothing else, so everything it needs has to be in there
        'serviceworker': { import: './serviceworker.js', runtime: false }
    }
});
