let sessionIsEnding = false;
let sessionEpoch = 0;

export function markSessionAsEnding() {
  sessionIsEnding = true;
  sessionEpoch += 1;
}

export function markSessionAsActive() {
  sessionIsEnding = false;
  sessionEpoch += 1;
}

export function isSessionEnding() {
  return sessionIsEnding;
}

export function getSessionEpoch() {
  return sessionEpoch;
}
