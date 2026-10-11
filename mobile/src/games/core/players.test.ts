import { AVATARS, cleanName, isSeatPlayer, MAX_NAME_LENGTH } from './players';

describe('FR-06 seat players', () => {
  it('cleans typed names: trims, collapses spaces and cuts to the maximum length', () => {
    expect(cleanName('  Ramesh   Kumar  ')).toBe('Ramesh Kumar');
    expect(cleanName('x'.repeat(40))).toHaveLength(MAX_NAME_LENGTH);
    expect(cleanName('   ')).toBe('');
  });

  it('recognises valid seats and rejects damaged ones', () => {
    expect(isSeatPlayer({ controller: 'human', name: 'Sunita', avatar: '🧕' })).toBe(true);
    expect(isSeatPlayer({ controller: 'bot', name: '', avatar: '🤖' })).toBe(true);
    expect(isSeatPlayer({ controller: 'alien', name: '', avatar: '🤖' })).toBe(false);
    expect(isSeatPlayer({ controller: 'human', name: 'x'.repeat(40), avatar: '🙂' })).toBe(false);
    expect(isSeatPlayer({ controller: 'human', name: 7, avatar: '🙂' })).toBe(false);
    expect(isSeatPlayer(null)).toBe(false);
  });

  it('offers a choice of distinct avatars', () => {
    expect(new Set(AVATARS).size).toBe(AVATARS.length);
    expect(AVATARS.length).toBeGreaterThanOrEqual(8);
  });
});
