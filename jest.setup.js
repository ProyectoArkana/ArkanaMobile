/* eslint-env jest */
jest.mock('react-native-nfc-manager', () => ({
  __esModule: true,
  default: {
    start: jest.fn().mockResolvedValue(undefined),
    isSupported: jest.fn().mockResolvedValue(true),
    requestTechnology: jest.fn().mockResolvedValue(undefined),
    cancelTechnologyRequest: jest.fn().mockResolvedValue(undefined),
    getTag: jest.fn().mockResolvedValue({ id: 'MOCK-TAG-001' }),
  },
  NfcTech: {
    Ndef: 'Ndef',
    Nfca: 'Nfca',
  },
}));

jest.mock('react-native-keychain', () => ({
  setGenericPassword: jest.fn().mockResolvedValue(true),
  getGenericPassword: jest.fn().mockResolvedValue(false),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));
// Audio: sin módulo nativo en Jest. Mismo contrato que react-native-sound, sin reproducir nada.
jest.mock('react-native-sound', () => {
  function Sound() {}
  Sound.prototype.play = jest.fn();
  Sound.prototype.pause = jest.fn();
  Sound.prototype.stop = jest.fn((cb) => cb && cb());
  Sound.prototype.setVolume = jest.fn();
  Sound.prototype.setNumberOfLoops = jest.fn();
  Sound.prototype.release = jest.fn();
  Sound.setCategory = jest.fn();
  return Sound;
});

// Áreas seguras: valores fijos en lugar de las medidas nativas del dispositivo.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
