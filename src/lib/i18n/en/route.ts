import type { route as it } from '../it/route.ts';

const count = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

export const route: typeof it = {
  readingTraffic: "Reading the last hour's traffic…",
  checkingRegions: (n) => `Checking 24-hour kills in ${count(n, 'region')}…`,
  failedRegions: (n) => `zKillboard is not answering for ${count(n, 'region')}: the score there uses only last-hour data`,
  noTours: (hasVisited) => `No trips within these limits: allow more jumps${hasVisited ? ', remove some visited systems' : ''} or lower the minimum safety`,
  planning: 'Planning',
  unreachableAvoid: "System can't be reached with your avoided systems",
  unreachable: "System can't be reached",
  sameStart: (name) => `${name} is already the start: change it to get a route here`,
  checkingRoute: 'Checking kills along the route…',
  offRoute: "You're off route: trip recalculated from here",
  alreadyHome: (name) => `You're already in ${name}`,
  noWayHome: 'No gate leads home from here: you need a wormhole or a filament',
  checkingHome: (name) => `Checking kills on the way to ${name}…`,
  returnHome: (name, jumps, shortest) =>
    `Return to ${name}: ${count(jumps, 'jump')}${shortest < jumps ? `. The shortest path has ${shortest}, but it's riskier` : ''}`,
  belowLimit: (limit, name, score) =>
    `No path stays above ${limit}: this is the most careful one. The worst point is ${name} (${score}/100): if you can, wait and recalculate`,
  dangersAhead: (n, name, score) =>
    `The route crosses ${count(n, 'dangerous system')}. The worst is ${name} (${score}/100)`,
  noHighRoad: (name) => `You cannot reach ${name} while staying in highsec`,
  saferFound: 'There is a safer path: decide in the Route panel',
  saferWay: "Way home changed: there's a safer path now",
  sentPartial: (name, border) => `Route set up to ${name}${border}. The rest is sent when you get there, with the app open`,
  border: (band) => `, the last system before ${band}`,
  sent: 'Route set in game',
  sendingRoute: 'Sending the route',
  inYourSystem: 'in your system',
  jumpsAway: (n) => `${count(n, 'jump')} from you`,
  destroyed: (ship, system, where) => `${ship} destroyed in ${system}, ${where}`,
  campAhead: (system) => `Possible gate camp ahead, in ${system}`,
};
