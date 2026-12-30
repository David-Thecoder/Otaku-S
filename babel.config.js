// Expo/Metro default Babel setup, plus the static-block transform required to parse
// the Three.js build that powers the web-only Studio hero scene.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['@babel/plugin-transform-class-static-block'],
  };
};
