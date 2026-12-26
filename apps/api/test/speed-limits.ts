/**
 * Whether the speed targets of the slow benchmarks are asserted (ADR-0068). Only ci.yml's `api` job
 * turns them off, on pull requests and pushes: hosted runners are too uneven to block a merge on a
 * time. The nightly run and every run by hand assert them. What a benchmark checks of the answers
 * (found, right, no other clinic's rows) never depends on this.
 */
export const SPEED_LIMITS = process.env['SHIFA_SKIP_SPEED_LIMITS'] !== '1';
