import type { AppDispatch } from '../../app/store';
import { cleanName, type SeatPlayer } from '../../games/core/players';
import { newOfflineSeed } from '../../games/core/seed';
import { offlineMatchStarted } from '../../games/ludo/match/ludoMatchSlice';
import { buildLudoSetup } from '../../games/ludo/match/presets';
import { buildSnakesSetup } from '../../games/snakes/match/presets';
import { snakesMatchStarted } from '../../games/snakes/match/snakesMatchSlice';
import { friendAvatar, type LastSetup } from './lastSetup';

/** Who plays: the phone owner and, in pass-and-play, the friends' names by seat. */
export interface SetupPeople {
  readonly me: Pick<SeatPlayer, 'name' | 'avatar'>;
  readonly friendNames: readonly string[];
}

/**
 * Starts a new offline match from `setup` with a fresh dice seed and returns the screen that plays
 * it. Used by the setup pop-up and by Home's "Play again".
 */
export function launchMatch(
  dispatch: AppDispatch,
  setup: LastSetup,
  people: SetupPeople,
): 'LudoGame' | 'SnakesGame' {
  const me = { name: cleanName(people.me.name), avatar: people.me.avatar };
  const friends = [0, 1, 2].map(i => ({
    name: setup.mode === 'local' ? cleanName(people.friendNames[i] ?? '') : '',
    avatar: friendAvatar(me.avatar, i),
  }));
  if (setup.game === 'ludo') {
    const built = buildLudoSetup({
      variant: setup.variant,
      players: setup.players,
      mode: setup.mode,
      difficulty: setup.difficulty,
      color: setup.color,
      me,
      friends,
    });
    dispatch(offlineMatchStarted({ ...built, seed: newOfflineSeed() }));
    return 'LudoGame';
  }
  const built = buildSnakesSetup({
    board: setup.board,
    players: setup.players,
    mode: setup.mode,
    me,
    friends,
  });
  dispatch(snakesMatchStarted({ ...built, seed: newOfflineSeed() }));
  return 'SnakesGame';
}
