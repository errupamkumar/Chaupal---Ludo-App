import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState, type ReactNode } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { IconButton } from '../../../core/design/IconButton';
import { Toast } from '../../../core/design/Toast';
import { colors, fonts, radii, sizes, spacing } from '../../../core/design/tokens';
import { settingToggled } from '../../../features/settings/settingsSlice';
import { DiceDock, DOCK_FONT_LIMIT, RollHint } from '../../core/DiceDock';
import { isWideWindow, sidePanelWidth } from '../../core/tableLayout';
import { TableSky } from '../../core/TableSky';
import { cornerOf } from '../board/boardView';
import { Dice, type DiceProps } from '../board/Dice';
import type { SeatColor } from '../board/geometry';
import { LudoBoard, type LudoBoardProps } from '../board/LudoBoard';
import { HOME } from '../engine/types';

export { cornerOf } from '../board/boardView';

export interface TablePlayer {
  readonly name: string;
  /** Emoji face: you, a computer player, a friend. */
  readonly avatar: string;
  readonly color: SeatColor;
  /** Board seat (0..3), which decides the corner the player sits at. */
  readonly seat: number;
  readonly tokens: readonly number[];
  /** Small extra line in the dock, e.g. the partner in Team Up. */
  readonly tag?: string;
}

export interface LudoTableProps {
  readonly players: readonly TablePlayer[];
  readonly current: number | null;
  readonly turnLabel: string;
  /** The top bar's title: game and mode ("Ludo · vs Computer"). */
  readonly title?: string;
  readonly board: Omit<LudoBoardProps, 'size'>;
  /** The dice of the player whose turn it is; the docks keep everyone's last roll. */
  readonly dice: DiceProps;
  /** Big moment just now ("Token cut!"), shown over the board whenever `noticeKey` changes. */
  readonly notice: string | null;
  readonly noticeKey: unknown;
  readonly instruction: string;
  readonly warning?: string | null;
  readonly leaveLabel: string;
  readonly soundLabel: string;
  readonly onLeave: () => void;
  /** First turns only: "Tap here to roll" under the dice that may be rolled. */
  readonly rollHint?: string | null;
  /** Extra button next to the sound toggle (online reactions). */
  readonly extraAction?: ReactNode;
  /** Drawn over the board (reaction bubbles). */
  readonly overlay?: ReactNode;
}

interface DockRoll {
  readonly value: number;
  readonly key: unknown;
}

/**
 * Each player's last roll, so every dock keeps showing its own dice. Updated while rendering when
 * a new roll comes in (no effect, so the dice and the board change in the same frame).
 */
function useDockRolls(dice: DiceProps, current: number | null) {
  const by = dice.rolledBy ?? current;
  const [seen, setSeen] = useState(dice.rollKey);
  const [rolls, setRolls] = useState<Readonly<Record<number, DockRoll>>>(() =>
    by !== null && dice.value !== null && dice.rollKey !== null && dice.rollKey !== undefined
      ? { [by]: { value: dice.value, key: dice.rollKey } }
      : {},
  );
  if (dice.rollKey !== seen) {
    setSeen(dice.rollKey);
    const value = dice.value;
    if (by !== null && value !== null) {
      setRolls(old => ({ ...old, [by]: { value, key: dice.rollKey } }));
    }
  }
  return rolls;
}

/** The redesign's reference phone (411 × 731 dp): docks and dice are drawn full size there. */
const REFERENCE = { width: 411, height: 731 };

/**
 * The shared game table for offline and online Ludo (redesign round 2), laid out like a real
 * table on an evening sky: a top bar (🏠 leave, the game's name, 🔊), then each player's dice dock
 * at the corner of their home, the board across the full width, and the turn line at the bottom.
 * Your own dice is the big one, where the thumb rests. The dock whose turn it is glows. Big moments
 * ("Token cut!") pop up over the board. In a window wider than tall (split screen, a tablet held
 * sideways) the board stays a full square on the left and the rest moves to a panel on the right.
 */
export function LudoTable(props: LudoTableProps) {
  const dispatch = useAppDispatch();
  const sound = useAppSelector(state => state.settings.sound);
  const win = useWindowDimensions();
  const wide = isWideWindow(win.width, win.height);
  const panel = sidePanelWidth(win.width);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const boardSize = Math.floor(Math.min(area.width, area.height));
  const onArea = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea({ width, height });
  };
  // Light status-bar icons over the dark sky.
  useFocusEffect(
    useCallback(() => {
      StatusBar.setBarStyle('light-content', true);
      return () => StatusBar.setBarStyle('dark-content', true);
    }, []),
  );

  // "Token cut!" and the like: a toast over the board for each new notice.
  const [seenNotice, setSeenNotice] = useState(props.noticeKey);
  const [toast, setToast] = useState<{ text: string; key: string } | null>(null);
  if (props.noticeKey !== seenNotice) {
    setSeenNotice(props.noticeKey);
    if (props.notice) {
      setToast({ text: props.notice, key: String(props.noticeKey) });
    }
  }
  const clearToast = useCallback(() => setToast(null), []);

  const rolls = useDockRolls(props.dice, props.current);
  const viewerSeat = props.board.viewerSeat;
  const me = Math.max(
    0,
    props.players.findIndex(p => p.seat === viewerSeat),
  );
  // Docks shrink a little on small screens so the board keeps its room.
  const k = wide
    ? Math.max(0.7, Math.min(1, (panel / REFERENCE.width) * 1.1))
    : Math.max(0.78, Math.min(1, win.width / REFERENCE.width, win.height / REFERENCE.height));
  const hintAt = props.rollHint && props.dice.enabled ? props.current : null;

  const seated = props.players.map((player, index) => ({
    player,
    index,
    corner: cornerOf(player.seat, viewerSeat),
  }));
  const dock = (corner: number) => {
    const entry = seated.find(s => s.corner === corner);
    if (!entry) {
      return <View style={styles.emptyDock} />;
    }
    const { player, index } = entry;
    const active = index === props.current;
    const home = player.tokens.filter(p => p === HOME).length;
    const roll = rolls[index];
    const size = Math.round((index === me ? sizes.diceMine : sizes.diceOther) * k);
    return (
      <DiceDock
        player={{
          name: player.name,
          avatar: player.avatar,
          color: player.color,
          detail: `🏠 ${home}/${player.tokens.length}`,
          tag: player.tag,
        }}
        active={active}
        mirrored={corner === 1 || corner === 2}
        label={`${player.name}, ${home}/${player.tokens.length}${
          active ? `, ${props.turnLabel}` : ''
        }`}
        dice={
          <Dice
            value={roll?.value ?? null}
            rollKey={roll?.key ?? null}
            enabled={active && props.dice.enabled}
            label={props.dice.label}
            onRoll={props.dice.onRoll}
            size={size}
            interactive={active}
          />
        }
        hint={hintAt === index && props.rollHint ? <RollHint label={props.rollHint} /> : undefined}
      />
    );
  };
  const hintBelowBoard =
    hintAt !== null && [2, 3].includes(seated.find(s => s.index === hintAt)?.corner ?? -1);

  const bar = (
    <View style={styles.bar}>
      <IconButton icon="🏠" label={props.leaveLabel} onPress={props.onLeave} testID="leave-game" />
      {props.title ? (
        <View style={styles.title}>
          <View style={styles.chip}>
            <Text
              style={styles.titleText}
              numberOfLines={2}
              maxFontSizeMultiplier={DOCK_FONT_LIMIT}
            >
              {props.title}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.spacer} />
      )}
      {props.extraAction}
      <IconButton
        icon={sound ? '🔊' : '🔇'}
        label={props.soundLabel}
        onPress={() => dispatch(settingToggled('sound'))}
        testID="toggle-sound"
      />
    </View>
  );
  const board = (
    <View style={styles.stage} onLayout={onArea}>
      {boardSize > 0 ? (
        <View style={{ width: boardSize, height: boardSize }}>
          <LudoBoard {...props.board} size={boardSize} />
          {props.overlay}
          {toast ? (
            <Toast key={toast.key} message={toast.text} onDone={clearToast} top="44%" />
          ) : null}
        </View>
      ) : null}
    </View>
  );
  const line = (
    <View style={styles.lineArea}>
      {props.warning ? (
        <Text style={styles.warning} numberOfLines={2}>
          {props.warning}
        </Text>
      ) : null}
      <Text
        style={[styles.line, hintBelowBoard && !wide && styles.hidden]}
        numberOfLines={2}
        maxFontSizeMultiplier={DOCK_FONT_LIMIT}
      >
        {props.instruction}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <TableSky />
      {wide ? (
        <View style={styles.wide}>
          {board}
          <View style={[styles.side, { width: panel }]}>
            {bar}
            <View style={[styles.docks, styles.front]}>
              {dock(0)}
              {dock(1)}
            </View>
            <View style={[styles.docks, styles.front]}>
              {dock(3)}
              {dock(2)}
            </View>
            {line}
          </View>
        </View>
      ) : (
        <View style={styles.tall}>
          {bar}
          {/* In front of the board, so a hint under a top dock shows over it. */}
          <View style={[styles.docks, styles.front]}>
            {dock(0)}
            {dock(1)}
          </View>
          {board}
          <View style={[styles.docks, styles.front]}>
            {dock(3)}
            {dock(2)}
          </View>
          {line}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.sky.top },
  tall: { flex: 1, paddingHorizontal: spacing.s + 4, paddingVertical: spacing.s, gap: spacing.s },
  wide: { flex: 1, flexDirection: 'row', gap: spacing.m, padding: spacing.s },
  side: { justifyContent: 'center', gap: spacing.m },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  spacer: { flex: 1 },
  title: {
    flex: 1,
    alignItems: 'center',
  },
  // Glass-lite chip: see-through white with a light edge (no blur).
  chip: {
    maxWidth: '100%',
    paddingHorizontal: spacing.m,
    paddingVertical: 4,
    borderRadius: radii.round,
    borderWidth: 1.5,
    borderColor: colors.glass.edge,
    backgroundImage: `linear-gradient(180deg, ${colors.glass.fillTop}, ${colors.glass.fillBottom})`,
  },
  titleText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.inkOnDark,
    textAlign: 'center',
  },
  docks: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  front: { zIndex: 2 },
  emptyDock: { width: 1 },
  stage: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  lineArea: { minHeight: 42, justifyContent: 'center', gap: 4 },
  line: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.inkOnDark,
    textAlign: 'center',
  },
  hidden: { opacity: 0 },
  warning: {
    alignSelf: 'center',
    paddingHorizontal: spacing.s,
    paddingVertical: 2,
    borderRadius: radii.s,
    backgroundColor: colors.danger,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkOnDark,
    textAlign: 'center',
  },
});
