# Repository guidance

- Read SPEC.md and the relevant TASKS.md phase before implementation.
- Follow the specified stack. Keep runtime entirely client-side and SVG-based.
- Keep `src/engine/` pure, deterministic and independent of React and browser APIs.
- Put UI in `src/components/`; keep app state at the application boundary.
- Use strict TypeScript, explicit exported types and immutable simulation inputs.
- Validate imported data before committing state. Preserve the simulation disclaimer.
- Add focused Vitest coverage for behavior changes. Run `npm run test` and `npm run build` after each phase.
- Keep TASKS.md checkboxes current. Update SPEC.md when agreed behavior changes.
- Avoid unrelated refactors and dependencies.
