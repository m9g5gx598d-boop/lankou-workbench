const aisleY = .472;
const loungeDoor = [.795, .811];
const mainAisle = [.709, aisleY];
const seats = [[.594,.789],[.676,.789],[.705,.936],[.705,.888],[.635,.789],[.550,.839]];
export const brainChair = [.272,.20];
export const desks = [[.612,.209],[.724,.209],[.835,.209],[.612,.347],[.724,.347],[.835,.347]];
export const costumes = {
  brain:'Cast0', codex:'Cast1', antigravity:'Antigravity0', workbuddy:'Cast2', gemini:'Cast3'
};
export const reserveCostumes = ['Reserve0','Reserve1','Reserve2','Reserve3'];

export function employeeRoute(index, destination, dispatched = false) {
  const seat = seats[index];
  const desk = desks[index];
  const loungeExit = [
    [[seat[0],loungeDoor[1]]],
    [[seat[0],loungeDoor[1]]],
    [[seat[0],.981],[.795,.981]],
    [[.751,seat[1]],[.795,seat[1]]],
    [[seat[0],loungeDoor[1]]],
    [[.575,seat[1]],[.575,loungeDoor[1]]]
  ][index];
  const lane = index % 3 === 2 ? .778 : .668;
  const chairRow = index < 3 ? .252 : .395;
  const approach = [desk[0],chairRow];
  const path = [seat, ...loungeExit, loungeDoor, [.795,aisleY], mainAisle,
    [lane,aisleY], [lane,chairRow], approach, desk];
  if (destination === 'lounge') return path.reverse();
  if (dispatched) {
    const entrance = [.381,aisleY];
    const door = [.381,.350];
    path.splice(path.indexOf(mainAisle) + 1, 0, entrance, door, [.338,.334,'collect'], door, entrance, mainAisle);
  }
  return path;
}

const leisure = {
  coffee: { frame:16, period:850, spots:[[.868,.877],[.928,.877]] },
  water: { frame:26, period:850, spots:[[.902,.877]] },
  game: { frame:18, period:310 },
  exercise: { frame:20, period:630, spots:[[.856,.943],[.922,.951]] },
  read: { frame:3, period:0 },
  stroll: { frame:5, period:0, spots:[[.895,.482],[.681,.49],[.541,.482],[.417,.498],[.253,.479],[.126,.489]] },
  wave: { frame:22, period:310, spots:[[.754,.524],[.651,.509],[.553,.511]] },
  stretch: { frame:24, period:310, spots:[[.842,.907],[.914,.910]] }
};
const pick = items => items[Math.floor(Math.random() * items.length)];

export function leisureRoute(index, previous) {
  let plan;
  let activity;
  if (index < 0) {
    const side = [.381,.328];
    const doorway = [.381,.466];
    const hall = [.795,.473];
    const brainRoutes = {
      stretch:[side,[.310,.343]], stroll:[side,doorway,[.478,.468]],
      coffee:[side,doorway,hall,[.795,.878],[.921,.878]],
      exercise:[side,doorway,hall,[.795,.948],[.881,.948]]
    };
    activity = pick(Object.keys(brainRoutes).filter(name => name !== previous));
    plan = [brainChair,[.354,.189],...brainRoutes[activity]];
  } else {
    const seat = seats[index];
    activity = pick(Object.keys(leisure).filter(name => name !== previous));
    const spot = leisure[activity].spots ? pick(leisure[activity].spots) : seat;
    const exit = employeeRoute(index, 'desk');
    plan = spot === seat ? [seat] : [...exit.slice(0, exit.indexOf(loungeDoor) + 1),[loungeDoor[0],spot[1]],spot];
  }
  const { frame, period } = leisure[activity];
  const pause = activity === 'stroll' ? 900 + Math.random()*1000 : 3000 + Math.random()*3500;
  const spot = [...plan.at(-1), { activity, frame, period, pause }];
  return { activity, path:[...plan.slice(0,-1), spot, ...plan.slice(0,-1).reverse()] };
}

// Reuse the same furniture approaches when an employee is already seated at a desk.
export function collectFromDesk(index) {
  const path = employeeRoute(index, 'desk', true);
  const returnFromBoss = path.findLastIndex(point => point === mainAisle);
  const deskApproach = path.slice(returnFromBoss);
  const visit = path.slice(path.indexOf(mainAisle) + 1, returnFromBoss + 1);
  return [...deskApproach.slice().reverse(), ...visit, ...deskApproach.slice(1)];
}

export function atSeat(index) {
  return seats[index];
}

export function walkFrame(from, to, elapsed) {
  const dx = to[0] - from[0];
  const dy = (to[1] - from[1]) * 941 / 1672;
  const direction = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 1 : 2) : 0;
  return { frame: 4 + direction * 4 + Math.floor(elapsed / 145) % 4, flip: direction === 0 && dx < 0 };
}

export function routeSteps(path) {
  const points = path.length === 1 ? [path[0],path[0]] : path;
  return points.slice(1).map((to, index) => {
    const from = points[index];
    const sit = index === points.length - 2;
    const duration = sit || index === 0 ? 1 :
      Math.max(1, Math.hypot(to[0] - from[0], (to[1] - from[1]) * 941 / 1672) / .085 * 1000);
    return { from, to, duration, hold: to[2] === 'collect' ? 700 : to[2]?.pause || 0 };
  });
}
