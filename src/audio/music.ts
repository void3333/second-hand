/**
 * Music scenes: every situation of the game has its own recorded playlist (tracks.ts), so the
 * soundtrack follows what you are doing. Nothing is generated: a scene without tracks is silent.
 */
export type MusicMode =
  | 'off'
  | 'title' // main menu
  | 'intro' // the opening story
  | 'calm' // the shop during the day (fallback)
  | 'morning' // 08:00-11:30: coffee and the radio
  | 'rush' // lunch and after-work rushes: busy, fun, a little frantic
  | 'afternoon' // 14:00-17:00: lazy sun on the counter
  | 'dusk' // the after-work light, warm and urgent
  | 'rain' // rainy day
  | 'night' // after 19:00
  | 'tense' // police on your tail
  | 'novel' // dialogue scenes (keeps what is playing)
  | 'summary' // end of day report
  | 'shop' // buying upgrades
  | 'scavenge' // the night (madrugada)
  | 'win'
  | 'lose'
