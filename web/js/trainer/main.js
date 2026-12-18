import { DISPUTED, PUBLISHED } from "../spot/format.js";
import { FEEDBACK_ISSUES_URL } from "../config.js";
import { DataError, createRepository } from "../data/repository.js";
import { createHistory } from "../data/history.js";
import { toAnalysisModel } from "../spot/analysis.js";
import { toViewModel } from "../spot/normalize.js";
import { UI } from "../strings.js";
import { initInteraction } from "./interact.js";
import { applyRole, renderBoard, renderHeader, renderOptions, renderProtocol, renderQuestion, showLoadError } from "./render.js";
import { isLastInSession, nextHref, parseLocation, progress } from "./session.js";

const $ = (id) => document.getElementById(id);

function setStatusNote(status) {
  const note = $("disclaimer");
  note.hidden = status === PUBLISHED;
  note.textContent = status === DISPUTED ? UI.disputedBanner : UI.draftDisclaimer;
}

function setDisputeLink(view) {
  if (!FEEDBACK_ISSUES_URL) { return; }
  const query = new URLSearchParams({
    title: `Спорный спот ${view.id} v${view.version}`,
    body: `Спот: ${view.id}\nВерсия: ${view.version}\n\nЧто не так:`,
  });
  const link = $("dispute");
  link.href = `${FEEDBACK_ISSUES_URL}?${query}`;
  link.hidden = false;
}

function setNextLink(loc) {
  const next = $("next");
  if (isLastInSession(loc)) {
    next.textContent = UI.finish;
    next.href = "./";
    next.hidden = false;
    return;
  }
  const href = nextHref(loc);
  if (href === null) { return; }
  next.href = href;
  next.hidden = false;
}

async function start() {
  const loc = parseLocation(location.search);
  if (loc.mode === "invalid") {
    showLoadError(UI.badLink);
    return;
  }
  const id = loc.mode === "single" ? loc.spotId : loc.ids[loc.index];
  const repo = createRepository();
  const spot = await repo.loadSpot(id);
  const view = toViewModel(spot);

  renderHeader(view, progress(loc));
  applyRole(view);
  renderBoard(view);
  renderQuestion(view);
  renderOptions(view);
  renderProtocol(view);
  setStatusNote(view.status);
  setDisputeLink(view);
  setNextLink(loc);
  $("topic-link").href = `library#topic-${view.heroRole}-${view.topic.slug}`;

  const answerLog = createHistory();
  let analysis = null;
  initInteraction({
    view,
    onAnswer: async (key) => {
      analysis ??= await repo.loadAnalysis(spot);
      const model = toAnalysisModel(view, analysis, key);
      answerLog.record({ spotId: id, version: view.version, choice: key, grade: model.grade });
      return model;
    },
  });
}

try {
  await start();
} catch (err) {
  const loc = parseLocation(location.search);
  if (!(err instanceof DataError)) { console.error(err); }
  showLoadError(err instanceof DataError ? err.message : UI.generic, loc.mode === "session" ? nextHref(loc) : null);
}
