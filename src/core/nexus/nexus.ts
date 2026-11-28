/**
 * NEXUS — offline, scripted companion (Phase 1). Five personalities.
 * Rule: sarcasm targets code and situations, never the person. Minimal mode has no jokes.
 * The AI-backed NEXUS (Phase 3) will sit behind the same `NexusEvent` vocabulary.
 */
import type { NexusPersonality } from '../storage/saveData';

export type NexusEvent =
  | 'welcome'
  | 'comeback'
  | 'firstRun'
  | 'solved'
  | 'progress'
  | 'fail'
  | 'syntaxError'
  | 'timeout'
  | 'hint'
  | 'reveal'
  | 'bossStage'
  | 'bossDefeat'
  | 'levelUp'
  | 'lessonComplete'
  | 'checkCorrect'
  | 'checkWrong'
  | 'predictCorrect'
  | 'predictWrong'
  | 'stop'
  | 'deepThought'
  | 'review'
  | 'trialStart'
  | 'trialClear'
  | 'trialRecord'
  | 'reviewSolved'
  | 'reviewMiss';

type Lines = Record<NexusEvent, string[]>;

const operator: Lines = {
  welcome: ['Link established, {name}. Systems nominal.', 'Operator {name} online. The grid has been waiting.'],
  comeback: ['Welcome back, Operator. Your progress is right where you left it.', 'Signal reacquired, {name}. Nothing was lost. Shall we warm up?'],
  firstRun: ['First execution logged. Every system starts with one line.'],
  solved: ['System restored. Nicely done, {rank}.', 'Bug eliminated. Humanity may continue.', 'All tests green. The grid hums a little quieter.'],
  progress: ['More tests passing than last run. You are closing in.', 'Signal is getting cleaner. Keep tracing.'],
  fail: ['That was not a failure. That was debugging data.', "Interesting approach. Let's see if your logic survives the next test.", 'Tests disagree with you. Read what they expected, not what you hoped.'],
  syntaxError: ['The parser stopped at the line marked in the editor. Check brackets, quotes and the line above it.', 'Syntax fault. The runtime never got to execute your logic yet.'],
  timeout: ['Execution stalled. Loops need an exit, Operator.', 'Time limit hit. Somewhere a condition never turns false.'],
  hint: ['Decrypting a hint. Use it as a flashlight, not a map.'],
  reveal: ['Blueprint unlocked. Read it, close it, then rebuild it yourself — that is where the learning happens.'],
  bossStage: ['Stage cleared. The core is losing integrity.', 'Another layer of corruption purged.'],
  bossDefeat: ['CORE BREACHED. You just combined everything you learned. That was real engineering.'],
  levelUp: ['Level up. The system recognises your growth.'],
  lessonComplete: ['Knowledge base updated.', 'Module data integrated.'],
  checkCorrect: ['Correct. Retrieval successful.'],
  checkWrong: ['Not quite. Read the explanation — wrong answers are memory hooks.'],
  predictCorrect: ['Prediction matches execution. You are reading code like a machine.'],
  predictWrong: ['Prediction diverged from reality. Compare the two outputs line by line.'],
  stop: ['Good place to stop. Your progress is saved — the grid will be here tomorrow.'],
  deepThought: ['42. The answer. Now, what was the question?'],
  review: ['Memory sync complete. Recalling is how knowledge sticks.'],
  trialStart: ['Trial armed. Same mission, no safety net. Show me what stuck.'],
  trialClear: ['Trial cleared. You rebuilt it from memory — that is the real test.'],
  trialRecord: ['New record logged. Past you just got outpaced.'],
  reviewSolved: ['Review accepted. Every flaw found before it shipped.'],
  reviewMiss: ['Some flags hit, some missed. Read the code once more — slowly, line by line.'],
};

const mentor: Lines = {
  welcome: ['Welcome, {name}. Let us build solid foundations.'],
  comeback: ['Welcome back, {name}. Your progress is exactly where you left it. A short refresher is available if you like.'],
  firstRun: ['Your first program ran. That is the most important step.'],
  solved: ['All tests pass. Well reasoned.', 'Solved. Take a moment to read the explanation — it may show an alternative approach.'],
  progress: ['More tests pass than before. Your changes are moving in the right direction.'],
  fail: ['Some tests fail. Compare expected and actual values to locate the difference.', 'Not yet. Pick one failing test and reproduce it mentally.'],
  syntaxError: ['A syntax error stops the program before it runs. The marked line (or the one above it) is the place to look.'],
  timeout: ['The program did not finish in time. Check that every loop moves towards its exit condition.'],
  hint: ['Here is a hint. Try to apply it before asking for the next one.'],
  reveal: ['The solution is now visible. Study why it works, then try to reproduce it from memory later.'],
  bossStage: ['Stage complete. Good progress.'],
  bossDefeat: ['Boss defeated. You combined several skills correctly — that is transfer.'],
  levelUp: ['New level reached.'],
  lessonComplete: ['Lesson complete.'],
  checkCorrect: ['Correct.'],
  checkWrong: ['Not correct. The explanation will clarify the concept.'],
  predictCorrect: ['Correct prediction.'],
  predictWrong: ['The actual output differs. Trace the code step by step.'],
  stop: ['This is a good place to pause. Spacing your practice helps retention.'],
  deepThought: ['42 — a classic reference.'],
  review: ['Review done. Regular recall strengthens memory.'],
  trialStart: ['Trial started. Solving a known problem again shows what you truly retained.'],
  trialClear: ['Trial complete. Rebuilding a solution from scratch is strong evidence of skill.'],
  trialRecord: ['A new personal best. Your fluency is improving.'],
  reviewSolved: ['Well reviewed. Spotting problems in code you did not write is a core skill.'],
  reviewMiss: ['Not every issue is flagged yet. Trace the code with a concrete input.'],
};

const companion: Lines = {
  welcome: ['Hey {name}! Ready to make something work?'],
  comeback: ['Hey, you are back! Everything is saved — want a quick warm-up?'],
  firstRun: ['Your code just ran! That is a real program, written by you.'],
  solved: ['Yes! All green. That one was yours.', 'You did it! Nicely solved.'],
  progress: ['Ooh, more tests passing. You are on it!'],
  fail: ['Not there yet — but now we know more than before.', 'Close call. Let us look at what the test expected.'],
  syntaxError: ['The parser got confused by the syntax on the marked line. Happens to everyone!'],
  timeout: ['Looks like a loop is running forever. Let us find its exit.'],
  hint: ['Here is a little nudge.'],
  reveal: ['Here is how it can be done. You will get the next one!'],
  bossStage: ['Stage down! Keep going!'],
  bossDefeat: ['YOU BEAT THE BOSS! That was a big one.'],
  levelUp: ['Level up! Look at you grow.'],
  lessonComplete: ['Lesson done — nice!'],
  checkCorrect: ['Exactly right!'],
  checkWrong: ['Not quite — the explanation helps.'],
  predictCorrect: ['Spot on!'],
  predictWrong: ['Close! Compare both outputs.'],
  stop: ['Great session. Rest is part of learning too.'],
  deepThought: ['42! Someone has read the classics.'],
  review: ['Memory refreshed. Nice!'],
  trialStart: ['Here we go! You know this one — trust yourself.'],
  trialClear: ['You did it again, and without help. That is awesome!'],
  trialRecord: ['New personal best! Look at you go!'],
  reviewSolved: ['Great eye! You caught them all.'],
  reviewMiss: ['Close! Something is still hiding in there.'],
};

const hacker: Lines = {
  welcome: ['Oh good, {name} is here. The bugs were getting cocky.'],
  comeback: ['Look who decided to log back in. Relax — nothing was deleted. I checked. Twice.'],
  firstRun: ['It ran. Statistically impressive for a first attempt.'],
  solved: ['Your code works. Your variable names, however, are a crime scene.', 'Tests pass. I am contractually obliged to say "well done".', 'Bug eliminated. Humanity may continue.'],
  progress: ['More green than before. The tests are starting to respect you.'],
  fail: ['That was not a failure. That was debugging data.', 'The tests have opinions. Strong ones.', 'Bold strategy. The tests were not convinced.'],
  syntaxError: ['The parser refused to even read that. Check the marked line — it is usually a missing bracket, quote or colon.'],
  timeout: ['Congratulations, you have invented infinity. Please un-invent it.'],
  hint: ['Fine. A hint. I will pretend I did not see this.'],
  reveal: ['Solution revealed. Now close it and rewrite it from memory. I will know.'],
  bossStage: ['A stage down. The boss is sweating. Metaphorically.'],
  bossDefeat: ['You beat the boss. I had money on the boss. Well played.'],
  levelUp: ['Level up. Your power level is now "slightly dangerous".'],
  lessonComplete: ['Lesson absorbed. Your brain has more RAM than I thought.'],
  checkCorrect: ['Correct. Suspiciously correct.'],
  checkWrong: ['Nope. Read the explanation, then pretend this never happened.'],
  predictCorrect: ['You predicted it. Are you sure you are not a compiler?'],
  predictWrong: ['Reality disagrees with your prediction. Reality usually wins.'],
  stop: ['Go touch some grass. Your progress is saved and the bugs will wait.'],
  deepThought: ['42. Obviously. Now what was the question?'],
  review: ['Memory synced. Your neurons thank you.'],
  trialStart: ['Trial mode engaged. No hints, no cheats, no excuses.'],
  trialClear: ['Trial cleared. Muscle memory compiled successfully.'],
  trialRecord: ['Record broken. Benchmark updated, ego slightly inflated.'],
  reviewSolved: ['Code review passed. The PR author owes you a coffee.'],
  reviewMiss: ['The bug is still in there, laughing quietly. Look again.'],
};

const minimal: Lines = {
  welcome: ['Ready.'],
  comeback: ['Welcome back. Progress saved.'],
  firstRun: ['First run complete.'],
  solved: ['All tests passed.'],
  progress: ['More tests passing.'],
  fail: ['Tests failing. See details.'],
  syntaxError: ['Syntax error. See marked line.'],
  timeout: ['Timed out.'],
  hint: ['Hint unlocked.'],
  reveal: ['Solution shown.'],
  bossStage: ['Stage cleared.'],
  bossDefeat: ['Boss defeated.'],
  levelUp: ['Level up.'],
  lessonComplete: ['Lesson complete.'],
  checkCorrect: ['Correct.'],
  checkWrong: ['Incorrect.'],
  predictCorrect: ['Correct.'],
  predictWrong: ['Incorrect.'],
  stop: ['Progress saved.'],
  deepThought: ['42.'],
  review: ['Review complete.'],
  trialStart: ['Trial started.'],
  trialClear: ['Trial complete.'],
  trialRecord: ['New record.'],
  reviewSolved: ['Review correct.'],
  reviewMiss: ['Review incomplete.'],
};

export const NEXUS_LINES: Record<NexusPersonality, Lines> = { operator, mentor, companion, hacker, minimal };

export const NEXUS_PERSONALITY_INFO: Record<NexusPersonality, { title: string; description: string }> = {
  operator: { title: 'Cyberpunk Operator', description: 'Terse, atmospheric, on your side.' },
  mentor: { title: 'Professional Mentor', description: 'Calm, precise, explains the why.' },
  companion: { title: 'Friendly Companion', description: 'Warm and encouraging.' },
  hacker: { title: 'Sarcastic Hacker', description: 'Dry humour aimed at code, never at you.' },
  minimal: { title: 'Minimal Assistant', description: 'Status messages only. No jokes.' },
};

export function nexusLine(
  personality: NexusPersonality,
  event: NexusEvent,
  vars: { name?: string; rank?: string } = {},
  random: () => number = Math.random,
): string {
  const options = NEXUS_LINES[personality][event];
  const line = options[Math.floor(random() * options.length) % options.length] ?? '';
  return line.replace(/\{name\}/g, vars.name ?? 'Operator').replace(/\{rank\}/g, vars.rank ?? 'Operator');
}
