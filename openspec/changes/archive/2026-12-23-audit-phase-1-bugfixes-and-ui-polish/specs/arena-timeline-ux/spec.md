# Spec Delta

## ADDED Requirements

### Requirement: UI Typography, Display Name, SVG ID, and Layering Integrity
The UI layer SHALL define concrete `.font-mono`, `.font-ui`, and `.font-display` utility rules backed by `tokens.css`, render full multi-word condition badges and formatted `ClassDefinition.name` titles everywhere, format negative stat modifiers without double signs (`-N`), scope SVG `<defs>` IDs per component instance, and enforce a semantic `--z-*` layering scale where dev controls never obscure drawers or modals.

#### Scenario: Multi-word condition badge renders intact
- **WHEN** a unit holds the `MORTAL_EBB` condition in `UnitStatusCard` or tooltip badges
- **THEN** the rendered badge displays `MORTAL EBB` rather than truncating to `MORTAL`

#### Scenario: Formatted class names displayed across Camp, Pyramid, and Combat
- **WHEN** a unit with active class ID `cat-burglar` or `shield-bearer` renders in Camp Hub, Living Pyramid, Harvest Distribution, or Combat HUD
- **THEN** all views render the canonical display name from `CLASSES_BY_ID` rather than raw kebab-case IDs or inconsistent manual capitalization

#### Scenario: Simultaneous D20 dice avoid SVG gradient ID collisions
- **WHEN** `DiceTumblerTray` renders two D20 dice concurrently for an Advantage or Disadvantage roll
- **THEN** each `SvgD20` instance generates unique `<defs>` gradient IDs via React `useId()` so dismissing or hiding one die does not break the other's fill

#### Scenario: Negative floating modifier renders cleanly without double sign
- **WHEN** floating combat text formats a negative stat modifier such as `-2 Armor`
- **THEN** it displays `-2` rather than `+-2`

#### Scenario: Dev controls stay below open drawers and modals
- **WHEN** `HeroProgressionDrawer`, `RoundResultsModal`, `SaveSlotDrawer`, or `ChangelogModal` is open in localhost dev mode
- **THEN** the overlay's semantic `--z-*` layer renders above `.app-dev-controls`
