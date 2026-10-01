module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Must be last: compiles worklets for Reanimated 4 and Skia.
  plugins: ['react-native-worklets/plugin'],
};
