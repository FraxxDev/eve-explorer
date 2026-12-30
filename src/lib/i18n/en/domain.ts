import type { domain as it } from '../it/domain.ts';

const ships = (n: number) => (n === 1 ? 'ship' : 'ships');

export const domain: typeof it = {
  wormholeSpace: 'Wormhole space',
  shipsLastHour: (n) => `${n} ${ships(n)} destroyed in the last hour`,
  killsLast30: (n) => `${n} ${n === 1 ? 'kill' : 'kills'} in the last 30 minutes`,
  shipsNearby: (n, jumps) => `${n} ${ships(n)} destroyed within ${jumps} jumps in the last hour`,
  olderNearby: (jumps) => `Kills in recent hours within ${jumps} jumps`,
  pvpDay: (n) => `${n} PvP ${n === 1 ? 'kill' : 'kills'} in the last 24 hours`,
  fightNow: (fleet, n) => `${fleet ? 'Fleet battle' : 'Fight'} under way: ${n} ships destroyed`,
  fightEnded: (fleet, n, hours) => `${fleet ? 'Fleet battle' : 'Fight'} ended ${hours === 1 ? 'an hour' : `${hours} hours`} ago (${n} ships): weighs like a few kills`,
  explorersLost: (n) => `${n} exploration ${ships(n)} lost in 24 hours`,
  camp: 'Possible camp: several kills at the same gate',
  smartbombCamp: 'Possible camp: smartbombs used at a gate',
  bubblers: (hours) => `Warning: dictor or HIC at a gate in the last ${hours} hours, bubbles likely`,
  traffic: (jumps) => `Traffic: ${jumps} jumps in the last hour`,
  residents: (npcs) => `Active residents: ${npcs} NPCs killed in the last hour`,
  pilotsSeen: (n) => `${n} ${n === 1 ? 'pilot' : 'pilots'} seen on the in-game map`,
  noPilots: 'No pilots seen on the in-game map',
  wormhole: 'Wormhole: unknown traffic and empty local',
  incursionHigh: 'Sansha incursion under way',
  incursion: 'Sansha incursion: NPCs at gates that stop your warp',
  playerSov: 'Player alliance territory',
  deadEnd: 'Dead end: only one gate out',
  ambush: (n, hours) => `Warning: NPC pirates at a gate, ${n} ${n === 1 ? 'loss' : 'losses'} in ${hours} hours`,
  noCloak: 'Warning: electric storm, cloaks do not work',
  killsMissing: '24-hour kills not downloaded yet',
};
