import type { TFunction } from 'i18next';
import { seatAvatar, seatName } from './names';
import type { SeatPlayer } from './players';

const t = ((key: string, params?: Record<string, unknown>) =>
  params ? `${key}:${JSON.stringify(params)}` : key) as unknown as TFunction;

const me: SeatPlayer = { controller: 'human', name: 'Ramesh', avatar: '👨‍🌾' };
const bot: SeatPlayer = { controller: 'bot', name: '', avatar: '🤖' };
const friend: SeatPlayer = { controller: 'human', name: '', avatar: '🧕' };

describe('FR-06 player names on screen', () => {
  it('numbers computers in seat order', () => {
    const players = [me, bot, bot];
    const controllers = players.map(p => p.controller);
    expect(seatName(t, players, controllers, 2, 'computer')).toBe('ludo.computer:{"number":2}');
    expect(seatName(t, players, controllers, 0, 'computer')).toBe('Ramesh');
  });

  it('names unnamed people "You" vs computer and "Player N" in pass-and-play', () => {
    expect(seatName(t, [{ ...me, name: '' }, bot], ['human', 'bot'], 0, 'computer')).toBe(
      'ludo.you',
    );
    expect(seatName(t, [me, friend], ['human', 'human'], 1, 'local')).toBe(
      'ludo.playerN:{"number":2}',
    );
  });

  it('falls back to controllers for matches saved without seat data', () => {
    expect(seatName(t, [], ['human', 'bot'], 1, 'computer')).toBe('ludo.computer:{"number":1}');
    expect(seatName(t, [], ['human', 'bot'], 0, 'computer')).toBe('ludo.you');
    expect(seatAvatar([], ['human', 'bot'], 1)).toBe('🤖');
    expect(seatAvatar([], ['human', 'bot'], 0)).toBe('🙂');
    expect(seatAvatar([me], ['human'], 0)).toBe('👨‍🌾');
  });
});
