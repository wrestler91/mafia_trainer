import { DATA_ROOT } from "../config.js";
import { SPOT_FORMAT_VERSION } from "../spot/format.js";
import { UI } from "../strings.js";

const ANALYSIS_PATH = /^analysis\/[a-z0-9-]+\.[0-9a-f]{12}\.json$/;
const SPOT_SIZE = 10;

export class DataError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = "DataError";
  }
}

function checkFormat(data) {
  if (data.formatVersion > SPOT_FORMAT_VERSION) {
    throw new DataError(UI.reloadPage);
  }
  if (data.formatVersion !== SPOT_FORMAT_VERSION) {
    throw new DataError(UI.generic);
  }
}

function isValidSpot(spot, id) {
  return (
    spot.id === id &&
    Number.isInteger(spot.version) &&
    typeof spot.status === "string" &&
    typeof spot.analysisFile === "string" &&
    Array.isArray(spot.seats) &&
    spot.seats.length === SPOT_SIZE &&
    Array.isArray(spot.options) &&
    spot.options.length > 0
  );
}

export function createRepository(fetchFn = globalThis.fetch.bind(globalThis)) {
  let indexPromise = null;

  async function getJson(path, notOkMessage = UI.network) {
    let response;
    try {
      response = await fetchFn(DATA_ROOT + path);
    } catch (err) {
      throw new DataError(UI.network, err);
    }
    if (!response.ok) {
      throw new DataError(response.status === 404 ? notOkMessage : UI.network);
    }
    try {
      return await response.json();
    } catch (err) {
      throw new DataError(UI.network, err);
    }
  }

  async function fetchIndex() {
    const index = await getJson("index.json");
    checkFormat(index);
    if (!Array.isArray(index.spots)) {
      throw new DataError(UI.generic);
    }
    return index;
  }

  const loadIndex = () => {
    indexPromise ??= fetchIndex().catch((err) => {
      indexPromise = null;
      throw err;
    });
    return indexPromise;
  };

  async function loadTopics() {
    const topics = await getJson("topics.json");
    if (!Array.isArray(topics)) {
      throw new DataError(UI.generic);
    }
    return topics;
  }

  async function loadSpot(id) {
    const index = await loadIndex();
    if (!index.spots.some((s) => s.id === id)) {
      throw new DataError(UI.notFound);
    }
    const spot = await getJson(`spots/${id}.json`, UI.notFound);
    checkFormat(spot);
    if (!isValidSpot(spot, id)) {
      throw new DataError(UI.generic);
    }
    return spot;
  }

  async function loadAnalysis(spot) {
    if (!ANALYSIS_PATH.test(spot.analysisFile)) {
      throw new DataError(UI.generic);
    }
    const analysis = await getJson(spot.analysisFile, UI.staleSpot);
    if (!Array.isArray(analysis.evaluation)) {
      throw new DataError(UI.generic);
    }
    return analysis;
  }

  return { loadIndex, loadTopics, loadSpot, loadAnalysis };
}
