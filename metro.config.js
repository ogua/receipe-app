// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite's web build ships a wa-sqlite .wasm file; needed for the web/server
// export that deploys the API routes to EAS Hosting.
config.resolver.assetExts.push('wasm');

module.exports = config;
