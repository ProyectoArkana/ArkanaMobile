module.exports = {
  preset: '@react-native/jest-preset',
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-native-.*|@react-native-.*)/)',
  ],
  // Audio y fuentes no son JavaScript: en las pruebas se sustituyen por un número de recurso
  moduleNameMapper: {
    '\\.(mp3|ogg|wav|ttf|otf)$': '<rootDir>/__mocks__/fileMock.js',
  },
  setupFiles: ['./jest.setup.js'],
};
