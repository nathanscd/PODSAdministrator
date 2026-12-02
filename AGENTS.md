
# Project Guidelines

## Project
PODSAdministrator

## Technology
- React
- TypeScript
- Vite
- Firebase
- Node.js
- REST APIs
- Tailwind CSS
- shadcn/ui

## Development Rules

- Read existing code before modifying it.
- Follow the existing architecture and patterns.
- Prefer reusable components.
- Avoid unnecessary dependencies.
- Keep TypeScript types explicit.
- Do not use `any` without justification.
- Do not duplicate existing functionality.
- Preserve existing features when implementing changes.
- Never expose API keys or credentials.
- Never hardcode secrets.

## UI Guidelines

- Use existing shadcn/ui components.
- Maintain visual consistency.
- Respect responsive layouts.
- Avoid unnecessary redesigns.
- Keep components modular.

## Firebase

- Respect existing authentication and security rules.
- Never assume that frontend validation replaces security rules.
- Preserve existing Firestore data structures unless migration is requested.

## Verification

Before completing a task:

1. Run the relevant lint checks.
2. Run TypeScript type checking.
3. Run relevant tests.
4. Run the production build when appropriate.
5. Report any errors that could not be resolved.

## Workflow

1. Understand the request.
2. Inspect related files.
3. Identify potential impacts.
4. Propose an implementation plan for complex tasks.
5. Implement the changes.
6. Verify the result.
7. Summarize modified files and remaining issues.
