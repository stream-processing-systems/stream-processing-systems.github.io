// Locale-independent identifiers let EN and RU resume the same attempt.
export function quizRevision(quiz) {
  return JSON.stringify([quiz.version, quiz.questions.map((question) => [
    question.id, question.answer, question.choices.map((choice) => choice.id),
  ])]);
}

export function newQuizState(quiz) {
  return { revision: quizRevision(quiz), started: false, answers: [], step: 0, selected: null, complete: false };
}

export function restoreQuizState(quiz, stored) {
  const fresh = () => newQuizState(quiz);
  let state;
  try { state = JSON.parse(stored); } catch { return fresh(); }
  if (!state || state.revision !== quizRevision(quiz) || typeof state.started !== 'boolean'
    || typeof state.complete !== 'boolean' || !Array.isArray(state.answers)
    || !Number.isInteger(state.step) || state.step < 0 || state.step >= quiz.questions.length
    || state.answers.length < state.step || state.answers.length > state.step + 1) return fresh();
  const validChoice = (index, value) => quiz.questions[index]?.choices.some((choice) => choice.id === value);
  if (!state.answers.every((answer, index) => validChoice(index, answer))
    || (state.selected !== null && !validChoice(state.step, state.selected))
    || (state.answers.length > state.step && state.selected !== state.answers[state.step])
    || (!state.started && (state.step || state.answers.length || state.selected !== null || state.complete))
    || (state.complete && (state.answers.length !== quiz.questions.length || state.step !== quiz.questions.length - 1))) return fresh();
  return { revision: state.revision, started: state.started, answers: [...state.answers], step: state.step, selected: state.selected, complete: state.complete };
}

export function quizScore(quiz, state) {
  return state.answers.filter((answer, index) => answer === quiz.questions[index].answer).length;
}

export function quizResultLevel(quiz, state) {
  const score = quizScore(quiz, state);
  if (score === quiz.questions.length) return 'success';
  return score * 2 >= quiz.questions.length ? 'gaps' : 'reread';
}

// Shuffle a copy: grading and saved selections continue to use stable choice IDs.
export function shuffleQuizChoices(choices, random = Math.random) {
  const shuffled = [...choices];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export function quizReviewTopics(quiz, state) {
  const topics = new Map();
  quiz.questions.forEach((question, index) => {
    if (index < state.answers.length && state.answers[index] !== question.answer && !topics.has(question.review.href)) {
      topics.set(question.review.href, question.review);
    }
  });
  return [...topics.values()];
}

export function updateQuizState(quiz, state, action, value) {
  if (action === 'restart') return { ...newQuizState(quiz), started: true };
  if (state.complete) return state;
  const submitted = state.answers.length > state.step;
  if (action === 'choose' && !submitted && quiz.questions[state.step].choices.some((choice) => choice.id === value)) {
    return { ...state, started: true, selected: value };
  }
  if (action === 'submit' && !submitted && state.selected !== null) {
    return { ...state, answers: [...state.answers, state.selected] };
  }
  if (action === 'next' && submitted) {
    return state.step === quiz.questions.length - 1
      ? { ...state, complete: true }
      : { ...state, step: state.step + 1, selected: null };
  }
  return state;
}
