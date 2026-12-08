module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Les migrations Drizzle sont des fichiers .sql importés comme du texte.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
