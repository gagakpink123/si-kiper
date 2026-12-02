import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToNextTurn,
  createInitialMatchState,
  getDifficultyLabel,
  getEffectiveAiLevel,
  REGULAR_ROUNDS,
  resolveKickOutcome,
} from './rules';

test('striker mode wins after 10 rounds with >= 6 goals and scales AI difficulty', () => {
  assert.equal(REGULAR_ROUNDS, 10);
  let state = createInitialMatchState('striker', true);
  assert.equal(state.round, 1);
  assert.equal(state.maxRegularRounds, 10);
  assert.equal(state.aiDifficulty, 1);

  for (let r = 1; r <= 10; r++) {
    assert.equal(state.aiDifficulty, Math.min(6, Math.ceil(r / 2)));
    const outcome = r <= 6 ? 'goal' : 'saved';
    state = resolveKickOutcome(state, outcome);
    state = advanceToNextTurn(state);
  }

  assert.equal(state.screen, 'gameover');
  assert.equal(state.winner, 'player');
  assert.equal(state.playerScore, 6);
  assert.equal(state.stats.aiSaves, 4);
});

test('keeper mode counts saves and ends after 10 rounds', () => {
  let state = createInitialMatchState('keeper', true);
  assert.equal(state.turnRole, 'ai_kick');

  for (let r = 1; r <= 10; r++) {
    const out = r <= 6 ? (r % 2 === 0 ? 'saved' : 'caught') : 'goal';
    state = resolveKickOutcome(state, out);
    state = advanceToNextTurn(state);
  }

  assert.equal(state.screen, 'gameover');
  assert.equal(state.winner, 'player');
  assert.equal(state.stats.playerSaves, 6);
  assert.equal(state.aiScore, 4);
});

test('duel mode triggers early clinch when mathematically impossible to catch up', () => {
  let state = createInitialMatchState('duel', true);

  // 5 rounds: player 5, AI 0 -> 5 AI kicks left can still tie (5 == 5)
  for (let r = 1; r <= 5; r++) {
    state = resolveKickOutcome(state, 'goal');
    state = advanceToNextTurn(state);
    assert.equal(state.turnRole, 'ai_kick');
    state = resolveKickOutcome(state, 'caught');
    state = advanceToNextTurn(state);
    assert.equal(state.screen, 'playing');
  }

  // Round 6 player goal makes score 6 - 0 with only 5 AI kicks left -> mathematical clinch!
  state = resolveKickOutcome(state, 'goal');
  state = advanceToNextTurn(state);
  assert.equal(state.screen, 'gameover');
  assert.equal(state.winner, 'player');
});

test('duel mode enters sudden death when tied after 10 rounds and resolves after equal kicks', () => {
  let state = createInitialMatchState('duel', true);

  for (let r = 1; r <= 10; r++) {
    state = resolveKickOutcome(state, 'goal');
    state = advanceToNextTurn(state);
    state = resolveKickOutcome(state, 'goal');
    state = advanceToNextTurn(state);
  }

  assert.equal(state.screen, 'playing');
  assert.equal(state.suddenDeath, true);
  assert.equal(state.round, 11);
  assert.equal(state.playerMarks.length, 11);

  state = resolveKickOutcome(state, 'goal');
  state = advanceToNextTurn(state);
  assert.equal(state.screen, 'playing');
  assert.equal(state.turnRole, 'ai_kick');

  state = resolveKickOutcome(state, 'saved');
  state = advanceToNextTurn(state);
  assert.equal(state.screen, 'gameover');
  assert.equal(state.winner, 'player');
  assert.equal(state.playerScore, 11);
  assert.equal(state.aiScore, 10);
});

test('3 difficulty levels scale effective AI level monotonically', () => {
  assert.equal(getDifficultyLabel('easy'), 'Mudah');
  assert.equal(getDifficultyLabel('medium'), 'Sedang');
  assert.equal(getDifficultyLabel('hard'), 'Sulit');

  const easy = getEffectiveAiLevel('easy', 3);
  const medium = getEffectiveAiLevel('medium', 3);
  const hard = getEffectiveAiLevel('hard', 3);
  assert.ok(easy < medium && medium < hard);
});
