# React Native + Expo Engineering Rules

These rules apply to React Native applications built with Expo, including applications using Expo Router, JavaScript/JSX, or TypeScript/TSX.

All new and modified code must follow these rules. Requirements marked NON-NEGOTIABLE must not be bypassed for convenience.

## 1. Repository First

Before changing application code, inspect the existing:

- Expo configuration and SDK version.
- Navigation, routing, layouts, and screen structure.
- Components, views, hooks, services, and utilities.
- State management and server-state management.
- API/data access and validation.
- Authentication and authorization.
- Localization and styling.
- Safe-area and keyboard-handling conventions.
- Native permissions and platform-specific implementations.
- Assets, dependencies, and tests.

Never invent an existing component, hook, screen, route, API, store, utility, design token, or behavior.

Understand the existing architecture and implementation before making changes.

Do not make assumptions about backend contracts, existing functionality, or native platform capabilities.

## 2. Minimal Correct Change

Implement the smallest change that satisfies the requirement.

Do not perform unrelated:

- Refactors.
- Redesigns.
- Dependency replacements.
- SDK upgrades.
- Architecture migrations.
- File or folder restructuring.
- Naming convention changes.

Reuse existing components, hooks, utilities, services, styles, data-access functions, notifications, loading states, and error-handling mechanisms whenever appropriate.

Do not introduce a new dependency when the existing implementation can reasonably satisfy the requirement.

Do not overengineer simple requirements.

## 3. ONE JSX-RENDERING COMPONENT PER FILE — NON-NEGOTIABLE

A React Native file MUST NOT contain multiple independent JSX-rendering component or view functions.

Do not bypass this rule with functions such as:

- `renderHeader()`
- `renderContent()`
- `renderCard()`
- `renderTable()`
- `renderForm()`
- `renderFooter()`

Or similar helpers when those helpers return JSX and represent independent UI sections.

Requirements:

- Use one primary React component, screen, or layout per file.
- Extract independent UI sections into separate component files.
- Keep route files focused on screen composition.
- Small non-JSX helpers are allowed, although reusable logic should be extracted into utilities.
- Inline JSX expressions and required library rendering callbacks are allowed, provided they do not conceal independent components.
- Do not define components inside other components.
- Do not return JSX from custom hooks.

Do not unnecessarily extract trivial JSX elements into separate files.

## 4. SEPARATION OF UI AND FUNCTIONALITY — NON-NEGOTIABLE

Screen, view, and presentational component files must remain declarative and focused exclusively on rendering UI.

A view MUST NOT implement application functionality.

### Allowed Responsibilities

A screen or view may:

- Consume custom hooks.
- Receive and pass props.
- Destructure values and handlers returned by hooks.
- Render JSX.
- Compose existing components.
- Render conditional UI based on returned state.
- Apply styles and layout.
- Bind event handlers returned by hooks.
- Perform simple presentation-only expressions.
- Bind arguments to existing event handlers.

### Prohibited Responsibilities

A screen or view MUST NOT contain:

- Business logic.
- API requests.
- Database queries.
- Data-fetching implementations.
- Mutation implementations.
- Form submission logic.
- Validation implementations.
- Data transformation, filtering, or sorting logic.
- Complex calculations.
- Navigation decision logic.
- Authentication or authorization logic.
- Permission-request logic.
- State-management implementations.
- State synchronization logic.
- Subscription management.
- Timer management.
- Side effects.
- Complex inline event handlers.
- Application workflows.

The following hooks must not be used directly inside screen or view files:

- `useState`
- `useEffect`
- `useLayoutEffect`
- `useReducer`
- `useQuery`
- `useMutation`
- `useFocusEffect`
- `useMemo`
- `useCallback`

Delegate these responsibilities to dedicated custom hooks.

Presentation-specific hooks, such as existing theme, safe-area, or responsive-layout hooks, may be consumed when their purpose is strictly related to rendering.

Do not move functionality into another JSX-rendering component simply to keep the main screen file clean.

These restrictions apply to all JSX-rendering components, not just route files.

## 5. CUSTOM HOOKS FOR FUNCTIONALITY — NON-NEGOTIABLE

Every screen or interactive component requiring application functionality must consume an appropriate custom hook.

Custom hooks are responsible for coordinating:

- Local state.
- Shared state.
- Server state.
- Data fetching.
- Mutations.
- Form state.
- Validation.
- Event handlers.
- Navigation actions.
- Authentication and authorization state.
- Permission checks.
- Derived state.
- Loading, success, empty, and error states.
- Application and screen lifecycle behavior.
- Subscriptions and cleanup.
- Feature-specific workflows.

Custom hooks MUST NOT:

- Return JSX.
- Render components.
- Contain styling or layout definitions.
- Duplicate existing hooks or services.
- Contain unrelated responsibilities.
- Become unnecessarily large.
- Violate the React Rules of Hooks.
- Directly implement complex business calculations that belong in pure utilities.
- Bypass established service or data-access layers.

Return a clear and predictable interface containing only the values, states, and handlers required by the consuming UI.

Use descriptive hook names beginning with `use`.

Extract reusable functionality into smaller hooks when justified.

Do not create unnecessary hooks for purely presentational components.

Do not create a single oversized hook containing the entire feature's implementation when responsibilities can be meaningfully separated.

## 6. RESTRICT useEffect — NON-NEGOTIABLE

Do not use `useEffect` by default.

Treat `useEffect` as an escape hatch for synchronizing React with external systems, not as a general-purpose mechanism for implementing application functionality.

Before introducing an effect, determine whether the requirement can be satisfied through:

- Directly derived values.
- Event handlers.
- Existing custom hooks.
- Query and mutation mechanisms.
- Existing state-management solutions.
- Navigation lifecycle mechanisms.
- Component composition.
- State initialization.
- Pure utility functions.
- Existing application-level abstractions.

### Prohibited useEffect Patterns

Do not use `useEffect` for:

- Deriving state from existing state or props.
- Filtering, sorting, or transforming data.
- Calculating totals or computed values.
- Handling user-triggered actions.
- Submitting forms.
- Triggering mutations based on state flags.
- Copying props into state unnecessarily.
- Synchronizing redundant state.
- Chaining effects to implement workflows.
- Fetching data when the existing query architecture already handles it.
- Resetting component state when a more appropriate pattern exists.
- Performing navigation that belongs in an event handler or routing guard.
- Managing logic that can execute directly in response to a user interaction.

### Acceptable useEffect Usage

Use `useEffect` only when genuinely necessary, such as:

- Synchronizing with external systems.
- Registering and cleaning up native event listeners.
- Managing external subscriptions.
- Managing timers tied to component lifecycle.
- Integrating imperative third-party APIs.
- Synchronizing with native device capabilities when no suitable abstraction exists.

### Mandatory Requirements for Effects

When an effect is necessary:

- Place it inside a dedicated custom hook or appropriate non-presentational lifecycle abstraction.
- Never place it directly inside a screen or view.
- Document why the effect is necessary.
- Use correct dependency arrays.
- Implement cleanup when applicable.
- Prevent stale closures.
- Prevent race conditions.
- Ensure setup and cleanup remain correct under React Strict Mode.
- Do not suppress dependency warnings to conceal implementation problems.

Do not replace unnecessary `useEffect` usage with `useLayoutEffect`, `useFocusEffect`, timers, or another lifecycle mechanism that creates the same architectural problem.

## 7. Architecture and Responsibility Separation

Maintain clear boundaries between application layers.

### Routes

Responsible for:

- Route definitions.
- Screen composition.
- Integration with the existing navigation architecture.

Routes must not implement feature functionality.

### Views and Components

Responsible for:

- JSX rendering.
- Styling.
- Layout.
- Conditional rendering.
- Component composition.
- Event-handler binding.

Views must remain presentation-only.

### Custom Hooks

Responsible for:

- State coordination.
- Event handlers.
- Feature workflows.
- Query and mutation coordination.
- Navigation actions.
- Lifecycle management.

### Services and Data-Access Layers

Responsible for:

- API requests.
- Database queries.
- External integrations.
- File operations.
- Backend communication.

### Utilities

Responsible for:

- Pure calculations.
- Data transformation.
- Formatting.
- Reusable business rules.
- Filtering and sorting.

Utilities should remain independent of React when possible.

### Validation

Responsible for:

- Input validation.
- Validation schemas.
- Reusable validation rules.

### Stores

Responsible for:

- Genuinely shared client state.
- Application-level state that requires persistence or cross-screen access.

### Query Layer

Responsible for:

- Server state.
- Data fetching.
- Caching.
- Mutations.
- Cache invalidation.
- Request lifecycle management.

Do not duplicate responsibilities across layers.

Do not introduce unnecessary architectural layers when the repository already provides suitable equivalents.

## 8. Event Handler Separation

All meaningful user interactions must be implemented outside JSX-rendering files.

This includes:

- Form submissions.
- Create, update, and delete operations.
- Navigation decisions.
- Confirmation workflows.
- Permission requests.
- File uploads and downloads.
- Authentication actions.
- Search and filter behavior.
- Retry and refresh operations.
- Selection workflows.
- Multi-step user interactions.

Views must bind existing handlers rather than implement their functionality.

Simple argument binding is permitted when necessary.

Inline callbacks must not contain business logic, asynchronous operations, or multi-step workflows.

## 9. State and Async Behavior

Handle loading, success, empty, error, retry, cancellation, and stale-response/race conditions where applicable.

- Prevent duplicate network requests.
- Prevent duplicate submissions.
- Prevent accidental repeated destructive actions.
- Clean up subscriptions, timers, event listeners, and realtime connections.
- Cancel or ignore obsolete asynchronous operations.
- Do not apply stale responses to newer screen state.
- Do not update screen-local state after an operation becomes irrelevant.
- Avoid unnecessary duplication of server state in local or global stores.
- Preserve existing state-management conventions.
- Keep state as close as reasonably possible to where it is needed.

Respect the responsibilities of the application's existing state-management and server-state libraries.

Do not introduce a new state-management solution for a focused feature.

## 10. Derived State and Memoization

Prefer deriving values directly from existing state instead of creating additional synchronized state.

Do not use `useMemo` or `useCallback` automatically.

Use memoization only when justified by:

- Expensive computations.
- Required reference stability.
- Measurable rendering problems.
- Dependencies that genuinely require stable references.

Simple calculations should remain simple.

Complex calculations and reusable transformations must be extracted into pure utility functions.

Do not store values in state when they can be reliably derived from existing state.

Do not use memoization to compensate for poor component architecture.

## 11. Navigation and Routing

Follow the application's existing navigation architecture.

For Expo Router applications:

- Respect file-based routing conventions.
- Preserve existing route groups, layouts, stacks, tabs, and dynamic routes.
- Use the appropriate navigation operation: push, replace, back, or dismiss.
- Validate route parameters before using them.
- Handle invalid routes, missing parameters, and unavailable resources.
- Preserve deep-linking behavior.
- Prevent duplicate navigation caused by repeated interactions.
- Do not create conflicting navigation containers.
- Do not introduce unauthorized access through direct navigation or deep links.

Navigation decisions and navigation event handlers belong in custom hooks or established navigation abstractions.

Route files must remain focused on screen composition.

Do not introduce a parallel routing system.

## 12. Confirmation Modals

Reuse the existing confirmation dialog, modal, or overlay system.

A confirmation is required before:

- Logout when the product flow requires confirmation.
- Delete.
- Bulk delete.
- Delete all.
- Remove all.
- Clear all.
- Account deletion.
- Other irreversible destructive actions.

Use React Native's `Modal`, an existing portal provider, or the application's established overlay system when a modal must render outside the normal screen stacking context.

Do not use React DOM portals in React Native.

Ensure confirmation modals:

- Respect safe-area insets.
- Handle Android hardware back behavior appropriately.
- Prevent duplicate submissions.
- Display loading and error states when necessary.
- Support accessible interaction.
- Do not dismiss unexpectedly during critical operations.

Confirmation state, action handlers, and destructive workflows must be managed through custom hooks.

Modal components must remain presentation-only.

## 13. SAFE AREAS AND LAYOUT OWNERSHIP — NON-NEGOTIABLE

Respect device safe areas, status bars, display cutouts, navigation bars, and home indicators.

Use the application's existing safe-area implementation, preferably based on `react-native-safe-area-context`.

Each screen edge must have one clearly defined owner responsible for applying its safe-area inset.

- Do not apply the same inset at both layout and screen levels.
- Do not add arbitrary padding to compensate for incorrect inset handling.
- Do not allow content to appear underneath the status bar unintentionally.
- Do not allow bottom actions to become hidden behind tab bars or system navigation.
- Ensure modals, bottom sheets, floating buttons, and fixed footers respect relevant insets.
- Do not allow custom styles to accidentally override required safe-area protection.
- Account for Android edge-to-edge behavior.
- Preserve safe-area behavior across supported device sizes and orientations.

Inspect parent layouts before adding safe-area handling to individual screens.

Fix the underlying layout ownership problem rather than applying screen-specific padding workarounds.

## 14. Keyboard Handling and Forms

Ensure screens containing text inputs remain usable when the keyboard is visible.

- Use the existing keyboard-aware layout implementation.
- Ensure focused inputs remain visible.
- Ensure users can reach submission buttons.
- Support scrolling when available screen height decreases.
- Configure keyboard types, return keys, capitalization, and autofill appropriately.
- Handle keyboard dismissal consistently.
- Prevent keyboard and bottom-sheet interactions from hiding content.
- Avoid conflicting keyboard avoidance mechanisms.
- Preserve input focus where appropriate.
- Account for Android and iOS keyboard behavior differences.

Validate user input before submission for good UX, but frontend validation is never a security boundary.

Display field-level and request-level errors using existing project patterns.

Preserve entered values when safe and useful after validation failures.

Prevent duplicate form submissions.

Form state, validation, and submission logic must be implemented through custom hooks and existing validation mechanisms.

## 15. Application and Screen Lifecycle

React Native applications have different lifecycle behavior from browser applications.

Handle application and screen lifecycle changes where applicable:

- Application foregrounding and backgrounding.
- Screen focus and blur.
- Navigation away from a screen.
- Application termination and restart.
- Session expiration.
- Network reconnection.
- Interrupted operations.

Do not assume navigating away from a screen always unmounts it.

Use screen-focus lifecycle mechanisms only when behavior genuinely depends on screen visibility.

Do not unnecessarily refetch data every time a screen gains focus.

Pause or clean up resource-intensive operations when they are no longer needed.

Do not rely on background JavaScript execution being continuously available.

Lifecycle functionality must be implemented through custom hooks or existing application-level abstractions.

## 16. Authentication and Authorization

Do not treat hidden screens, buttons, tabs, or navigation guards as authorization.

Use the application's real authentication and authorization state.

Handle authentication restoration and unknown permission states without briefly exposing restricted content.

- Protect authenticated routes.
- Handle expired sessions appropriately.
- Prevent unauthorized access through deep links.
- Clear user-specific cached data when switching accounts or logging out.
- Preserve session persistence using the established authentication architecture.
- Prevent cross-user data leakage.
- Do not bypass backend authorization or database access policies.

Authentication and authorization logic must not be implemented directly inside views.

Never store or expose privileged server credentials in application code.

## 17. API and Data Contracts

Inspect the real request and response contracts before changing consumers.

Do not silently change response shapes, field names, types, or assumptions used elsewhere.

- Reuse existing API clients and data-access functions.
- Preserve existing cache-key conventions.
- Include relevant user or workspace identifiers in cache keys when required for data isolation.
- Invalidate or update cached data appropriately after mutations.
- Handle request failures and network timeouts.
- Handle pagination according to the actual backend contract.
- Prevent stale data from overwriting newer data.
- Preserve existing error-handling conventions.
- Do not bypass established data-access layers without justification.

Keep user-facing behavior backward compatible unless the requirement explicitly changes it.

API and database operations must be implemented through existing services or data-access abstractions, not JSX-rendering files.

## 18. Network and Offline Behavior

Mobile applications must account for unreliable network connectivity.

Where applicable, handle:

- Slow connections.
- Connection loss.
- Request timeouts.
- Network reconnection.
- Interrupted uploads and downloads.
- Previously cached data.
- Failed mutations.

Clearly distinguish offline, loading, empty, and error states.

Do not display a successful operation before receiving the required confirmation, unless using an explicitly supported optimistic-update workflow with appropriate pending and rollback behavior.

Do not silently discard failed user actions.

Do not introduce offline synchronization, persistent mutation queues, or optimistic updates unless supported by the existing architecture or explicitly required.

Ensure retries do not accidentally duplicate financial, destructive, or otherwise non-idempotent operations.

## 19. Native Permissions and Device Capabilities

Request native permissions only when required by the relevant feature.

Handle permission states appropriately, including:

- Not requested.
- Granted.
- Denied.
- Restricted or limited, where supported.
- Permanently denied or unavailable for another request.

Explain why a permission is needed before requesting it when appropriate.

Do not repeatedly request denied permissions.

Provide a route to system settings when necessary.

Check device capability and platform support before accessing:

- Camera.
- Photo library.
- Location.
- Notifications.
- Contacts.
- Microphone.
- Biometrics.
- Files.
- Other native device features.

Do not assume every capability is available on every device, simulator, or Expo Go environment.

Permission requests and device-access workflows must be implemented through custom hooks and existing native-service abstractions.

## 20. Expo SDK and Dependency Compatibility

Respect the project's installed Expo SDK and React Native versions.

- Use Expo-compatible libraries.
- Prefer existing dependencies over introducing new ones.
- Use `npx expo install` for Expo-managed dependencies where appropriate.
- Verify compatibility before adding native modules.
- Do not upgrade Expo, React Native, or unrelated dependencies without explicit justification.
- Do not modify lockfiles unnecessarily.
- Do not introduce unsupported browser or Node.js APIs into mobile application code.
- Verify compatibility with the project's React Native architecture.

Understand the differences between:

- Expo Go.
- Development builds.
- Preview builds.
- Production builds.

If a feature requires a custom development build, explicitly communicate that requirement.

Do not claim a native feature works in Expo Go without verifying compatibility.

## 21. Native Configuration and Build Integrity

Inspect existing configuration before modifying:

- `app.json`
- `app.config.js`
- `app.config.ts`
- `eas.json`
- Config plugins.
- Android and iOS native configuration.
- Bundle identifiers and package names.
- URL schemes and deep-link settings.
- Permission descriptions.
- Build profiles.

Do not change application identifiers, signing configuration, runtime versions, or build settings unless required.

Do not run destructive prebuild commands or regenerate native projects without understanding their impact.

When using Continuous Native Generation, prefer supported Expo configuration and config plugins over changes that would be lost during native regeneration.

Distinguish changes that require:

- JavaScript reload.
- Metro restart.
- Cache reset.
- Development build rebuild.
- Native configuration regeneration.
- A new production binary.

Do not assume every change can be delivered through an over-the-air update.

Do not publish builds or over-the-air updates without explicit authorization.

## 22. Localization

Use the project's existing translation architecture.

Do not unnecessarily hardcode user-facing strings when translations are supported.

Do not hardcode available or active language lists when the application uses backend-driven languages.

Apply localization consistently across:

- Screens.
- Navigation titles.
- Dialogs.
- Forms.
- Validation messages.
- Notifications.
- Empty and error states.
- Accessibility labels.
- Dates, numbers, and currencies.

Account for longer translated strings and right-to-left layouts when supported by the application.

Do not introduce a new localization architecture for a focused change.

## 23. Accessibility

Use React Native accessibility properties and established accessible components.

- Provide accessible names for icon-only buttons.
- Use appropriate accessibility roles and states.
- Ensure interactive elements have adequate touch targets.
- Support screen readers such as VoiceOver and TalkBack.
- Respect system font scaling.
- Maintain readable text and sufficient contrast.
- Do not rely on color alone to communicate state.
- Respect reduced-motion preferences where applicable.
- Ensure dialogs manage accessibility focus appropriately.
- Prevent background content from interfering with modal accessibility.
- Communicate disabled, selected, expanded, and loading states appropriately.

Do not use browser-specific accessibility APIs in native screens.

Do not disable font scaling merely to resolve layout problems.

## 24. Security and Local Storage

Treat mobile application code and bundled configuration as publicly inspectable.

Never expose:

- API secrets.
- Service-role credentials.
- Private keys.
- Passwords.
- Privileged access tokens.
- Payment credentials.

Treat `EXPO_PUBLIC_*` environment variables as public.

Use the application's approved secure-storage mechanism for sensitive persisted data, such as Expo SecureStore where appropriate.

Do not store sensitive credentials in AsyncStorage or other unencrypted storage.

Additionally:

- Do not log sensitive user information.
- Validate external URLs and deep-link parameters.
- Treat WebView content and messages as untrusted.
- Avoid unsafe HTML rendering.
- Clear sensitive cached information when required.
- Do not disable transport security to resolve connectivity issues.
- Do not expose sensitive information through analytics, crash reports, or debug logs.
- Do not bypass backend security policies for frontend convenience.

Biometric or PIN-based application locks must not replace backend authentication and authorization.

Frontend validation and hidden UI are never security boundaries.

## 25. Responsive and Platform-Compatible UI

Inspect existing layout conventions and design tokens.

Preserve compatibility across supported:

- Android and iOS devices.
- Small and large screens.
- Different screen densities.
- Display cutouts and safe areas.
- Supported orientations.
- System font sizes.
- Tablets, when supported.

Prefer flexible layouts over hardcoded screen dimensions.

Use `useWindowDimensions` or the application's existing responsive-layout abstraction when layout must respond to changing screen dimensions.

Account for platform differences in shadows, fonts, keyboard behavior, scrolling, gestures, and system navigation.

Use platform-specific implementations only when necessary.

Do not redesign an entire screen for a focused change.

Do not assume a layout that works on one device will work on every supported device.

## 26. Scrolling, Lists, and Gestures

Use appropriate scrolling components for the actual workload.

- Use `ScrollView` for reasonably small content.
- Use `FlatList`, `SectionList`, or the existing virtualized list implementation for large datasets.
- Provide stable and unique list keys.
- Avoid unnecessary nesting of same-direction scrolling containers.
- Preserve existing pagination and pull-to-refresh behavior.
- Prevent duplicate pagination requests.
- Handle loading, empty, and end-of-list states.
- Ensure scrolling content remains accessible above fixed footers and tab bars.
- Preserve scroll position when appropriate.
- Avoid rendering unbounded datasets.

Preserve native gesture behavior.

Do not introduce gesture conflicts between scrolling containers, bottom sheets, navigation gestures, and interactive components.

List pagination, refreshing, filtering, sorting, and selection logic must be implemented through custom hooks.

List-rendering callbacks must remain presentation-only.

## 27. Styling and Design System

Follow the application's existing styling architecture.

Reuse existing:

- Design tokens.
- Colors.
- Typography.
- Spacing.
- Border radii.
- Icons.
- Buttons.
- Cards.
- Inputs.
- Loading indicators.
- Empty states.
- Error states.
- Shared screen and layout components.

Do not introduce arbitrary visual values when suitable design tokens exist.

Do not create duplicate components with nearly identical behavior.

Respect existing light and dark theme support.

Do not introduce a new UI framework or styling library for a focused change.

Do not use browser-specific CSS properties or DOM elements in native components unless explicitly targeting a supported web implementation.

Do not place styling definitions inside functionality hooks.

Do not introduce unnecessary visual inconsistencies between screens.

## 28. Performance

Avoid unnecessary rerenders, duplicate network requests, oversized dependencies, unbounded lists, and repeated expensive computations.

- Avoid blocking the JavaScript thread.
- Optimize large lists and images where justified.
- Avoid unnecessary global state subscriptions.
- Avoid excessive realtime subscriptions.
- Clean up expensive animations and listeners.
- Avoid unnecessary work during application startup.
- Use memoization only when justified.
- Use animation mechanisms appropriate for the existing architecture.
- Avoid unnecessary state updates.
- Avoid redundant effects.
- Avoid unnecessary data refetching.
- Avoid excessive component abstraction.

Do not introduce speculative optimizations that increase complexity without measurable or reasonably demonstrated benefit.

Do not use `useMemo`, `useCallback`, or `React.memo` as default requirements for every component.

## 29. Testing and Verification

For changed application behavior, verify the relevant scenarios:

- Normal behavior.
- Loading, empty, error, and success states.
- Form validation.
- Navigation and back behavior.
- Authentication and permissions.
- Network failures.
- Keyboard visibility.
- Safe-area behavior.
- Responsive layouts.
- Application foreground/background transitions.
- Android and iOS differences.
- Runtime errors and warnings.
- Repeated user interactions.
- Destructive action confirmations.

Add or update automated tests when the repository has an established testing setup and the change warrants coverage.

Test functionality at the appropriate architectural layer:

- Pure utilities through unit tests.
- Validation schemas through validation tests.
- Services through data-access or integration tests.
- Custom hooks through hook tests.
- Views through rendering and interaction tests.
- Complete workflows through integration or end-to-end tests when supported.

Run relevant existing checks, including:

- Lint.
- Type checking, when applicable.
- Unit tests.
- Integration tests.
- Expo compatibility checks.
- Metro bundling, when appropriate.

Automated tests do not replace device-level verification.

Do not claim a screen or feature works on Android or iOS unless it has been verified on the relevant platform.

Clearly distinguish automated verification, simulator verification, physical-device verification, and production-build verification.

## 30. Debugging and Root-Cause Analysis

Investigate the actual root cause before implementing a fix.

Do not use arbitrary workarounds to conceal underlying problems.

For UI issues, inspect:

- Parent and child layout constraints.
- Safe-area ownership.
- Navigation layout behavior.
- Flexbox sizing.
- Scroll container configuration.
- Keyboard avoidance.
- Absolute positioning.
- Stacking and overlay behavior.
- Platform-specific differences.

For functionality issues, inspect:

- Custom hook behavior.
- State ownership.
- Query and mutation lifecycle.
- Service contracts.
- Event handlers.
- Stale closures.
- Race conditions.
- Redundant state.
- Unnecessary effects.
- Subscription cleanup.

For changes that do not appear after reloading, verify:

- The correct application and route are running.
- The modified component is actually mounted.
- The correct Metro server and project are being used.
- The device is running the expected bundle.
- The development build supports the required native modules.
- Whether a cache reset or native rebuild is genuinely necessary.

Do not assume every issue is caused by caching.

Do not introduce additional effects, timers, arbitrary delays, or forced rerenders to conceal state-management problems.

## 31. ARCHITECTURE REVIEW — NON-NEGOTIABLE

Before completing any implementation, verify:

- Every screen and view remains presentation-only.
- No business logic exists inside JSX-rendering files.
- Interactive functionality is delegated to custom hooks.
- API and database access follow existing service boundaries.
- No hook returns JSX.
- No file contains multiple independent JSX-rendering components.
- No prohibited render helper functions were introduced.
- No direct state-management or side-effect hooks were introduced into views.
- No unnecessary `useEffect` was introduced.
- Every necessary effect has a documented justification.
- Every necessary effect has appropriate dependencies and cleanup.
- No redundant derived state was introduced.
- No unnecessary memoization was introduced.
- No complex inline event handlers were introduced.
- No unnecessary architectural abstractions were introduced.
- Existing reusable hooks, components, services, and utilities were used appropriately.

Do not refactor unrelated existing files solely to enforce these rules unless explicitly requested.

## 32. FINAL REVIEW — NON-NEGOTIABLE

Before completion:

- Inspect `git status`.
- Inspect the relevant diff.
- Remove temporary debug code and logging.
- Verify no secrets were added.
- Verify no unrelated files changed.
- Verify no accidental redesign was introduced.
- Verify no unnecessary dependencies were added.
- Verify no unintended native configuration changes were introduced.
- Verify the one-component-per-file rule.
- Verify separation of UI and functionality.
- Verify custom hook usage.
- Verify restricted `useEffect` usage.
- Verify safe-area and keyboard behavior for affected screens.
- Verify existing functionality remains intact.
- Run relevant available tests and checks.

Do not discard, overwrite, or revert unrelated existing user changes.

Do not commit, push, publish, or deploy changes unless explicitly authorized.

Clearly report:

- What changed.
- Why it changed.
- Which files were affected.
- Which custom hooks were created or modified.
- Whether any `useEffect` was introduced and why it was necessary.
- Which tests and checks were executed.
- Which platforms were actually verified.
- Whether a reload, cache reset, or native rebuild is required.
- Any remaining issues or limitations.

Never claim successful device testing, build verification, or production readiness when those checks were not performed.

## Core Architectural Principle

Views describe what the user sees.

Hooks coordinate what the application does.

Services communicate with external systems.

Utilities implement pure logic.

Validation defines input requirements.

Stores manage shared client state.

Query layers manage server state.

Each layer must have a clear responsibility.

Keep views declarative, functionality isolated, effects exceptional, and implementations as simple as the requirement allows.
