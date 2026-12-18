import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GRADES, LAYERS, ROLES, SPOT_FORMAT_VERSION, STAGES, STATUSES, TARGET_ACTIONS } from "../../web/js/spot/format.js";

const schema = JSON.parse(fs.readFileSync(new URL("../../content/schema/spot.schema.json", import.meta.url), "utf8"));
const props = schema.properties;

test("schema enums match format.js constants", () => {
  assert.deepEqual(props.status.enum, [...STATUSES]);
  assert.deepEqual(props.layer.enum, [...LAYERS]);
  assert.deepEqual(props.hero.properties.role.enum, [...ROLES]);
  assert.deepEqual(props.phase.properties.stage.enum, [...STAGES]);
  assert.deepEqual(props.evaluation.items.properties.grade.enum, [...GRADES]);
  const targetBranch = props.options.items.properties.action.oneOf[0];
  assert.deepEqual(targetBranch.properties.type.enum, [...TARGET_ACTIONS]);
});

test("id pattern contains every role and formatVersion matches", () => {
  for (const role of ROLES) {
    assert.ok(props.id.pattern.includes(role), role);
  }
  assert.equal(props.formatVersion.const, SPOT_FORMAT_VERSION);
});
