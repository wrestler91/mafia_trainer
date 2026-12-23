import { LOG, format } from "../strings.js";

const SPEECH_JOIN = "; ";
const ITEM_JOIN = ", ";
const BALLOT_JOIN = " · ";

function row(label, text, isResult = false) {
  return { label, text, isResult };
}

function speechRows(spot, day) {
  const rows = [];
  for (const tag of spot.speechTags.filter((t) => t.day === day)) {
    const last = rows[rows.length - 1];
    if (last && last.speaker === tag.speaker) {
      last.texts.push(tag.text);
    } else {
      rows.push({ speaker: tag.speaker, texts: [tag.text] });
    }
  }
  return rows.map((r) => row(format(LOG.speech, { seat: r.speaker }), r.texts.join(SPEECH_JOIN)));
}

function nominationRow(events) {
  if (events.length === 0) {
    return [];
  }
  const text = events.map((e) => format(LOG.nominationItem, { target: e.target, by: e.by })).join(ITEM_JOIN);
  return [row(LOG.nominated, text)];
}

function voteRows(event) {
  const text = event.ballots
    .map((b) => format(LOG.ballot, { target: b.target, voters: b.voters.join(ITEM_JOIN) || LOG.noVoters }))
    .join(BALLOT_JOIN);
  const voted = row(LOG.voted, text);
  if (!event.liftVoters) {
    return [voted];
  }
  const voters = event.liftVoters.join(ITEM_JOIN) || LOG.noVoters;
  return [voted, row(LOG.lift, format(LOG.liftVotesTied, { voters }))];
}

// Попил первого дня: стол дважды поделился 5:5, поэтому голоса не показываем. Уход обоих — события eliminated
function splitRows({ seats: [a, b], decidedBy, liftVoters }) {
  const template = decidedBy === 1 ? LOG.splitByFirst : LOG.splitByTenth;
  const split = row(LOG.split, format(template, { a, b }), true);
  if (!liftVoters) {
    return [split];
  }
  return [split, row(LOG.lift, format(LOG.liftVotes, { voters: liftVoters.join(ITEM_JOIN) }))];
}

function eliminationRow(event) {
  const template = event.how === "removed" ? LOG.removed : LOG.left;
  return row(LOG.result, format(template, { seat: event.seat }), true);
}

function dayBlock(spot, day) {
  const events = spot.publicLog.filter((e) => e.day === day);
  const rows = [
    ...speechRows(spot, day),
    ...events.filter((e) => e.type === "split").flatMap(splitRows),
    ...nominationRow(events.filter((e) => e.type === "nomination")),
    ...events.filter((e) => e.type === "vote").flatMap(voteRows),
    ...events.filter((e) => e.type === "eliminated").map(eliminationRow),
  ];
  return { title: `День ${day}`, isDay: true, rows };
}

function nightBlock(spot, night) {
  const events = spot.publicLog.filter((e) => e.night === night);
  const rows = [];
  for (const e of events) {
    if (e.type === "killed") {
      rows.push(row(LOG.shot, format(LOG.killed, { seat: e.seat }), true));
    } else if (e.type === "miss") {
      rows.push(row(LOG.shot, LOG.miss, true));
    }
  }
  for (const e of events.filter((x) => x.type === "bestMove")) {
    rows.push(row(format(LOG.bestMove, { seat: e.by }), e.seats.join(ITEM_JOIN)));
  }
  return { title: `Ночь ${night}`, isDay: false, rows };
}

export function buildProtocol(spot) {
  const { period, number } = spot.phase;
  const lastNight = period === "night" ? number : number - 1;
  const blocks = [{ title: "Ночь 0", isDay: false, rows: [row(LOG.zeroNightLabel, LOG.zeroNightText)] }];
  for (let n = 1; n <= number; n += 1) {
    blocks.push(dayBlock(spot, n));
    if (n <= lastNight) {
      blocks.push(nightBlock(spot, n));
    }
  }
  return blocks;
}
