const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Resolver el problema de event-target-shim
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Interceptar imports de event-target-shim/index
  if (moduleName === 'event-target-shim/index') {
    return {
      filePath: path.join(__dirname, 'node_modules/event-target-shim/dist/event-target-shim.js'),
      type: 'sourceFile',
    };
  }
  
  // Usar resolver por defecto para todo lo demás
  return context.resolveRequest(context, moduleName, platform);
};

config.resolver.sourceExts = [...config.resolver.sourceExts, 'cjs', 'mjs'];

module.exports = config;