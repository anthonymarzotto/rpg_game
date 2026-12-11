import { defineConfig, mergeConfig, configDefaults } from 'vitest/config';
import viteConfig from './vite.config';

/**
 * Heavy multi-hundred-duel combat balance benchmarks excluded from the default
 * `npm test` suite. Run them explicitly via `npm run sim:matrix`,
 * `npm run sim:support`, or `npm run sim:benchmarks`.
 */
export const COMBAT_BENCHMARK_EXCLUDES = [
  'src/core/combat/crossClassMatchups.test.ts',
  'src/core/combat/supportSynergy.test.ts',
  'src/core/combat/squadBenchmarks.test.ts',
  'src/core/combat/squadNormalizedBenchmarks.test.ts',
  'src/core/combat/tierPeerBenchmarks.test.ts',
];

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      exclude: [...configDefaults.exclude, ...COMBAT_BENCHMARK_EXCLUDES],
    },
  })
);
