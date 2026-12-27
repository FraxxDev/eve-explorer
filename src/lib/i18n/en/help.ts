import type { help as it } from '../it/help.ts';

export const help: typeof it = {
  // Tutte le pagine
  panels: 'Drag a panel by its title: the blue bars are the slots you can drop it into; anywhere else it stays floating and snaps to nearby edges. To resize, drag the gap between two panels, or the edges of a floating one; double-click between two panels to go back to automatic size. The dash at the top right hides it, and you bring it back from here. Each page remembers its layout.',
  // Esplora
  start: 'Type the name of a system. Clicking in the field shows the places you have saved: this works in every search in the app.',
  places: 'Name the systems you often return to, for example "Home". You see them in gold on the map and can quickly pick them as start, destination or position in Sell.',
  maxJumps: 'Jumps from the start to the first stop in nullsec. Those between one stop and the next are extra.',
  stops: 'How many nullsec systems to scan on the trip. There are at most 3 jumps between one stop and the next.',
  minScore: 'Drops stops below this score. The systems you cross to get there can be riskier: you see them in the route.',
  wormholes: 'Thera and Turnur are linked to the whole map by temporary connections, reported by EVE-Scout volunteers. They shorten the journey a lot, but you have to find them with probes and they can close while you are away.',
  returnTrip: 'Adds the safest way back to the start and counts it when comparing trips. It only uses gates, because a wormhole can close while you explore.',
  visits: 'This stops you getting the same trip every time. "App marks them" means a stop is remembered when you arrive there, or when you press the tick in the route; you can also mark any nullsec system from its panel. Marked systems can still be crossed, but they are not stops. How long it lasts is your choice: an emptied site usually reappears elsewhere, and nobody can say when another one will spawn in that system.',
  home: 'Works out the safest way home, using gates only. With "Keep it ready" the app follows your position: if you end up off route, for example with a filament, it prepares the way back at once; if you are still near the trip, it picks it up again. It changes route by itself if it finds a much safer one. To send it to the game every time, also turn on "Send automatically on change", under the route.',
  tours: 'The number is the average safety of the stops. The faction decides what loot you find. The red triangle warns that on the way you cross at least one system below 50.',
  score: 'You start at 100 and points come off for each danger sign listed below, including kills up to 3 jumps away: hunters move around. Among NPCs only Sansha incursions count. If NPC pirates have just killed someone at a gate you get a warning, but it takes no points off: usually the ones who die are careless pilots, in shuttles or pods. 75 and up is quiet, 50 to 74 needs care, below 50 is dangerous. It is an estimate: in nullsec always watch local.',
  relic: 'Average value of a relic site of this faction in nullsec, in millions of ISK. A single site can be worth far more, or almost nothing.',
  camp: 'Gate camp: players waiting at a gate to destroy whoever arrives. We suspect one when at least two ships die at the same gate within two hours.',
  activity: 'CCP data, updated once an hour. Jumps: ships that passed through. Pods: pilots killed even after losing their ship. Many NPCs killed means someone lives there.',
  pilots: 'CCP does not publish this figure, but you can see it in game: open the star map, choose the colouring "Average Pilots in Space (last 30min)", hover over the system and copy the number here. The score updates.',
  perch: 'You need them on the way back, when your cargo hold is full: the last gate is often too far from everything to check it. CCP does not show your bookmarks to apps: so you add the tick yourself, and it stays saved for later trips.',
  bubbles: 'Before going to a gate in nullsec, check with the directional scanner that there are no ships or bubbles. The scanner reaches 14.3 AU: beyond that, seeing nothing does not mean it is clear. The app knows the distances, not whether a bubble is there right now.',
  autoSend: 'Every time you choose a trip, add a stop or recalculate, the new route goes straight to the game and erases the one set there, even if you had set it by hand. You are only asked to confirm when you turn this option on. You always do the jumps yourself.',
  autopilot: 'Decides where the game gets a single destination, so the autopilot does not stop at every jump. "Highsec only" ends at the last highsec system, "up to nullsec" at the last lowsec one: from there every system is a waypoint and you fly. The same applies on the way back, in reverse. You have to turn the autopilot back on by hand for each leg. EVE chooses the path: keep "Prefer Safer" in its settings. If it goes through other systems, the app adapts. Systems you chose to avoid can add a stop. With valuable cargo, fly by hand: the autopilot drops you far from gates. If you change this choice, it applies from the next send.',
  interior: 'The system seen from above, with the star in the centre: diamonds for gates, squares for stations, circles for planets. Distances in the drawing are compressed, the ones in AU are real. Red marks where ships died in the last 24 hours. What the directional scanner sees from the chosen point (14.3 AU) is highlighted. If you are logged in, the map follows you when you jump; CCP does not share your exact position, though. In nullsec the dashed line is the suggested way to the gate.',
  route: 'The orange numbers are the stops to explore. In highsec it takes almost the shortest way, because deaths are rare there; from lowsec on it prefers a longer way to get around dangerous systems. The game does not accept the same system twice: a round trip is sent in legs, and the next one starts when you reach the end of the first. Next to each you find the box for pilots seen in game, the "explored" tick and the safety score. Without logging in, hover over a system and press the flag to say "I am here".',
  owner: 'Player alliance that controls the system. Those who are not members are usually attacked on sight, and the residents warn each other. Without this label, nullsec is controlled by NPCs: anyone can enter.',
  kills: 'Player ships destroyed by other players, taken from zKillboard. Only kills reported to the site appear, so there may be others. Click one to see who was there and in which ships.',
  traffic: 'Jumps and lost ships come from CCP once an hour. Live kills instead come from zKillboard, as soon as they are recorded. "Live feed off" means zKillboard is not responding or has asked us to pause: the app retries by itself, and meanwhile the scores use the kills from the last 24 hours, updated every hour.',
  // Fit
  presets: 'Presets are copies saved on this PC: they change only if you edit them and press Save, or if you read the ones in the game again. "From game" takes the fits saved in your character\'s Fitting window, even very old ones: they are not the ship you are flying now, and you might not have it any more. The date says when they were saved or read here, not when you created them in game.',
  pasteFit: 'From the game: in the Fitting window (Alt+F) open the browser with the wrench icon, then press the up arrow at the bottom left and choose "Copy to Clipboard". Text from a website also works, if it offers a copy in EFT format: it starts with [Ship, Name]. Then press "Paste a fit", paste with Ctrl+V and open.',
  copyFit: 'Copies the fit as text. To bring it into the game: in the Fitting window (Alt+F) open the browser with the wrench icon, then press the up arrow at the bottom left. "Import from Clipboard" saves it among your fits, "Simulate from Clipboard" opens it in simulation. The position of the buttons may change with game updates.',
  sendFit: 'Saves the fit straight to your character, without copy and paste. In game you find it in the Fitting window (Alt+F): wrench icon, then "Browse", next to the arrow at the bottom left. It does not buy or fit anything.',
  slots: 'The four numbers are the ship\'s slots: high, medium, low and rig. For exploring the medium ones matter: that is where the analyzers and the microwarpdrive go.',
  skills: 'The stats depend on the pilot\'s skills. "Max Alpha" is all those of a free account, "All at 5" the highest possible. "My skills" appears after you log in.',
  resources: 'Modules use CPU and Power Grid, rigs use calibration. On the left of the bar how much you use, on the right how much you have. If a number is red, the ship cannot take this fit.',
  speed: 'With modules on, microwarpdrive included.',
  warp: 'How fast you travel inside a system. It does not change the number of jumps, but you feel it in large systems. 1 AU is the distance between the Earth and the Sun.',
  align: 'Time to turn and enter warp. The lower it is, the less time they have to stop you.',
  ehp: 'Damage the ship takes before exploding, counting shield, armour, hull and resistances.',
  signature: 'How big the ship is to sensors. The lower it is, the longer it takes to lock you. A running microwarpdrive raises it a lot.',
  capacitor: 'Energy for the modules. The time assumes everything is on at once: the microwarpdrive is usually used in bursts, so a low value is not a problem.',
  probes: 'The higher it is, the easier it is to find sites with probes.',
  hacking: 'Your virus in the minigame. Coherence: its health. Strength: the damage of each hit. The higher they are, the easier it is to open containers.',
  active: 'Decides whether the module counts as on in the stats. In game you switch it on yourself.',
  hold: 'Items you carry with you. The probes here are spares: those in the launcher are already counted separately.',
  cost: 'Sum of the lowest sell prices at each hub, read now from the market. The asterisk means something is missing there. "Multibuy" copies the list: in game paste it into Multibuy, in the market.',

  // Vendi
  cargo: 'For the cargo hold: open it in game, click inside, Ctrl+A and Ctrl+C. A hangar or a container works too, even with hundreds of items: it takes about half a minute. Use the list or details view: with icons the copy may not work. "Read from ship" uses CCP data instead, which can be up to an hour old: if you have just picked something up, paste.',
  accounting: 'Skill that reduces sales tax by 11% per level: from 7.5% without the skill to about 3.4% at level 5. When logged in it is read automatically. This tax is always paid, whether you sell instantly or with your own order.',
  lowsec: 'Adds more buyers, but you can be attacked on the way and outside the station.',
  selling: '"Sell now" goes to those already buying, one price at a time starting from the highest. The game sells everything at the price you type: if you lower it to sell more units in one go, even those who offered more pay the low price. So in game, first sell the units in the first row at their price, then move to the next. "Your order" means putting them on sale and waiting for a buyer. What nobody buys, or only at less than half the normal price, is worth keeping. "Recommended" balances earnings, jumps (500,000 ISK each) and risk; in highsec risk does not count.',
  saleWait: 'At zero only those buying now count: certain money. The longer you wait, the more units you can put on sale with your own order, usually at a higher price. It is an estimate: it uses the trades of the last 14 days across the region and assumes you manage to get 20% of them. If someone lists a lower price than yours you will wait longer, and changing price costs another fee. Orders are only estimated at hubs and for the 12 most valuable items.',
  saleStops: 'With a large cargo the best demand of one market can run out: it pays to sell the rest elsewhere rather than drop the price. The split trip appears at the top, with stops in order, only if the extra earnings are worth the extra jumps, counted at 500,000 ISK each: about 30 million per hour of travel.',
  broker: 'Fee you pay to place your own order: 3% without the skill, 0.3 points less per level, minimum 100 ISK. It applies in NPC stations and drops further if you have good standings with their owners, which are not counted here. If you cancel the order you do not get it back. When logged in the skill is read automatically.',
  precious: 'In highsec the police (CONCORD) destroy whoever attacks you, but afterwards: if the cargo is worth more than the ships lost, it still pays off for someone. The 100 million threshold is a rough guide: how tough the ship is also matters. Do not use the autopilot, which leaves you sitting far from gates.',

  // Mercato
  catalogue: 'Everything sold in the game, in the same categories as the EVE market. You can search several words together, even in a different order. The price next to the name is the average across all New Eden worked out by CCP: it gives you an idea, and you see the real price at each hub by opening the item. A dash means CCP has no average. The tier filter leaves out anything without one, such as many SKINs and blueprints. The star marks the items you are watching.',
  hubs: '"Buy at" is the lowest offer from sellers in the main station. "Sell at" is what the best buyer offers, but only for the units they want: the others offer less. "Wanted" adds up the units of all buyers, even at much lower prices. There is always a gap between "Buy at" and "Sell at": if it is large, it can pay to place an order instead of selling at once.',
  watch: 'Press the star on an item to keep it here. You see the lowest price at the chosen hub and how much the average of the last week has changed compared with the one before. It updates every 5 minutes.',
  history: 'Line: average price of each day across the region. Light band: from the lowest to the highest paid that day. CCP publishes the data once a day.',
  book: 'Open orders in the hub station, grouped by price. Buy orders include buyers from further away who accept delivery there. Some buyers ask for a minimum quantity, which is not shown here. CCP data can be up to 5 minutes old.',

  volume: 'Space one unit takes. Multiply it by the quantity and compare it with the ship\'s cargo hold. Ships here have their assembled volume: packaged they take much less.',

  // Profilo
  character: 'Position every 10 seconds, ship, ISK and skills every 5 minutes; CCP may keep some data older. "Disconnect" removes the login from this PC. To also remove the permission given to the app, revoke it from your account on the EVE website.',
  gameData: 'Map, ships and modules come from CCP\'s public files and only change with game patches. They have nothing to do with prices, kills and traffic, which update by themselves. If after a patch a ship is missing or a stat looks wrong, update here.',

  // Siti
  siteKinds: 'Relic sites are opened with the Relic Analyzer, Data sites with the Data Analyzer. The full name only shows once the scan gets high enough.',
};
