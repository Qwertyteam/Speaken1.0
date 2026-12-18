// Speaking pace of a recording in words per minute (US-10).
const SLOW_BELOW = 100;
const FAST_ABOVE = 160;
const MIN_SECONDS = 5; // a shorter recording gives a meaningless number

function countWords(text) {
  return (String(text || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
}

function speakingPace(transcript, seconds) {
  const duration = Number(seconds);
  const words = countWords(transcript);
  if (!Number.isFinite(duration) || duration < MIN_SECONDS || words === 0) return null;
  const wpm = Math.round(words / (duration / 60));
  return { words_per_minute: wpm, pace: wpm < SLOW_BELOW ? 'slow' : wpm > FAST_ABOVE ? 'fast' : 'normal' };
}

module.exports = { speakingPace, countWords };
