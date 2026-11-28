/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test('renders correctly', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<App />);
  });
  // Desmontar detiene las animaciones en bucle y los temporizadores para que Jest termine.
  await ReactTestRenderer.act(() => {
    tree?.unmount();
  });
});
