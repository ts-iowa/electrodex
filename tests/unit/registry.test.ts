import { describe, expect, it } from 'vitest';
import registry from '../../src/engine/registry.json';
import { GENERATORS } from '../../src/engine/generators';
import { MONTAGES } from '../../src/engine/montage';
import { SCENARIOS } from '../../src/engine/scenarios';
import { CASE_SCENARIOS } from '../../src/engine/case-scenarios';
import { ENGINE_VERSION } from '../../src/engine/synth';

describe('registry.json (read by the content validator) matches the engine', () => {
  it('lists the same scenarios, montages and generators', () => {
    expect([...registry.scenarios].sort()).toEqual(SCENARIOS.map((s) => s.id).sort());
    expect([...registry.caseScenarios].sort()).toEqual(CASE_SCENARIOS.map((s) => s.id).sort());
    expect([...registry.montages].sort()).toEqual(MONTAGES.map((m) => m.id).sort());
    expect([...registry.generators].sort()).toEqual(Object.keys(GENERATORS).sort());
    expect(registry.engineVersion).toBe(ENGINE_VERSION);
  });
});
