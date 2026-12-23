import { defineConfig, mergeConfig, configDefaults } from 'vitest/config';
import viteConfig from './vite.config';

/**
 * Heavy multi-hundred-duel combat balance benchmarks excluded from the default
 * `npm test` suite. Run them explicitly via `npm run sim:matrix`,
 * `npm run sim:support`, or `npm run sim:benchmarks`.
 */
export const COMBAT_BENCHMARK_EXCLUDES = [
  'src/benchmarks/crossClassMatchups.test.ts',
  'src/benchmarks/supportSynergy.test.ts',
  'src/benchmarks/squadBenchmarks.test.ts',
  'src/benchmarks/squadNormalizedBenchmarks.test.ts',
  'src/benchmarks/tierPeerBenchmarks.test.ts',
];

const includeBenchmarks = process.env.RUN_BENCHMARKS === '1';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      exclude: includeBenchmarks
        ? [...configDefaults.exclude]
        : [...configDefaults.exclude, ...COMBAT_BENCHMARK_EXCLUDES],
    },
  })
);
