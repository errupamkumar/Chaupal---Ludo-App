import { renderHook } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useMotion } from './motion';

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: jest.fn(),
}));

const reducedMotion = jest.mocked(useReducedMotion);

describe('useMotion', () => {
  it('passes animations through when the phone allows motion', async () => {
    reducedMotion.mockReturnValue(false);
    const { result } = await renderHook(() => useMotion());
    const animation = { name: 'fade' };
    expect(result.current(animation)).toBe(animation);
  });

  it('drops them under reduced motion, so views appear at once instead of staying hidden', async () => {
    reducedMotion.mockReturnValue(true);
    const { result } = await renderHook(() => useMotion());
    expect(result.current({ name: 'fade' })).toBeUndefined();
  });
});
