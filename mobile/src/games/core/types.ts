/**
 * Contract every game engine implements (ADR-0007). Engines are pure: same inputs, same outputs,
 * no clocks, I/O or global randomness.
 */
export interface GameRules<Config, State, Move, Event, Result> {
  readonly id: string;
  initialState(config: Config, seed: string): State;
  legalMoves(state: State, player: number): Move[];
  apply(state: State, move: Move): Applied<State, Event>;
  isTerminal(state: State): boolean;
  result(state: State): Result;
}

export interface Applied<State, Event> {
  readonly state: State;
  readonly events: Event[];
}

/** Thrown when a move is not in legalMoves for the current player; the state is unchanged. */
export class IllegalMoveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IllegalMoveError';
  }
}
