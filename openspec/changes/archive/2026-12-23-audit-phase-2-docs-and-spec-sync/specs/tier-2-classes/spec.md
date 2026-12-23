# Spec Delta

## MODIFIED Requirements

### Requirement: Tier 2 Pixel Token Whitelist
The system SHALL register gendered pixel token assets for Knight (`02_human/<gender>`), Infiltrator (`82_human/<gender>`), and Sorcerer (`98_human/<gender>`) across both `male` and `female` variants in the token resolution pipeline.

#### Scenario: Tier 2 pixel token resolution
- **WHEN** a unit with an active class of Knight, Infiltrator, or Sorcerer is placed on the battlefield
- **THEN** the token resolver returns the corresponding gendered pixel token asset path for their current facing direction
