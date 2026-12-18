import { GRADES } from "./format.js";
import { GRADE_LABEL, ROLE_LABEL, UI } from "../strings.js";

const EXPLANATION_FIELDS = [
  ["principle", UI.principle],
  ["calculation", UI.calculation],
  ["typicalMistake", UI.typicalMistake],
];

export function toAnalysisModel(view, analysis, chosenKey) {
  if (analysis.id !== view.id || analysis.version !== view.version) {
    throw new Error(`Analysis ${analysis.id}@${analysis.version} does not match spot ${view.id}@${view.version}`);
  }
  const headOf = new Map(view.options.map((o) => [o.key, o.head]));
  const rows = analysis.evaluation
    .map((e) => ({ key: e.key, head: headOf.get(e.key), grade: e.grade, gradeLabel: GRADE_LABEL[e.grade], comment: e.comment ?? null }))
    .sort((a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade) || a.key.localeCompare(b.key));
  const chosen = rows.find((r) => r.key === chosenKey);
  return {
    answerHead: headOf.get(chosenKey),
    grade: chosen.grade,
    gradeLabel: chosen.gradeLabel,
    rows,
    bestKeys: rows.filter((r) => r.grade === "best").map((r) => r.key),
    explanation: EXPLANATION_FIELDS.filter(([field]) => analysis.explanation[field]).map(([field, heading]) => ({ heading, text: analysis.explanation[field] })),
    trueRoles: analysis.trueRoles ? analysis.trueRoles.map((t) => ({ seat: t.seat, roleLabel: ROLE_LABEL[t.role] })) : null,
  };
}
