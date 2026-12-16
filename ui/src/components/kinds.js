// How each match kind looks. Colour carries the meaning, the label says it in words.
export const KIND_TONE = { same: 'ok', partial: 'accent', period: 'info', related: 'neutral' };
export const OUTCOME = {
  released: 'Released in full',
  'part-released': 'Released in part',
  refused: 'Refused',
  'not-held': 'Not held',
  'already-published': 'Pointed to published answer',
};
export const OUTCOME_TONE = { released: 'ok', 'part-released': 'ok', refused: 'danger', 'not-held': 'neutral', 'already-published': 'info' };
export const lz = (tone) => (tone === 'neutral' ? 'lozenge' : `lozenge lz-${tone}`);
