import { fireEvent, render, screen } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { ErrorBoundary } from './ErrorBoundary';

const texts = () => ({ title: 'Oops', body: 'Your games are safe', restart: 'Start again' });

function Bomb({ explode }: { explode: boolean }) {
  if (explode) {
    throw new Error('render failed');
  }
  return <Text>board</Text>;
}

function Harness({ onError, onRestart }: { onError: jest.Mock; onRestart: () => void }) {
  const [explode, setExplode] = useState(true);
  return (
    <ErrorBoundary
      onError={onError}
      onRestart={() => {
        setExplode(false);
        onRestart();
      }}
      texts={texts}
    >
      <Bomb explode={explode} />
    </ErrorBoundary>
  );
}

describe('NFR-Reliability error boundary', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('shows a friendly card instead of a blank screen, reports the error and recovers', async () => {
    const onError = jest.fn();
    const onRestart = jest.fn();
    await render(<Harness onError={onError} onRestart={onRestart} />);

    expect(screen.getByTestId('crash-screen')).toBeTruthy();
    expect(screen.getByText('Your games are safe')).toBeTruthy();
    expect(onError).toHaveBeenCalledWith(expect.any(Error), expect.anything());

    await fireEvent.press(screen.getByTestId('crash-restart'));
    expect(onRestart).toHaveBeenCalled();
    expect(screen.getByText('board')).toBeTruthy();
  });
});
