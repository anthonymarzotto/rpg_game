# Spec Delta

## ADDED Requirements

### Requirement: Authored Tier 5+ Candidate Deduplication
When assembling Living Pyramid retinues, the unauthored high-tier candidate pool SHALL exclude any class that already has an authored `ClassPackage`, and the combined candidate list SHALL be deduplicated by class ID so newly authored Tier 5+ classes never receive duplicate selection weight.

#### Scenario: Newly authored Tier 5 class appears once in retinue candidates
- **WHEN** a Tier 5 class (such as `pugilist`) is registered in `packageProvider` and a Living Pyramid encounter drafts retinue candidates for an eligible discipline branch
- **THEN** `getStrictEligibleHighTierClasses` excludes `pugilist` because it has an authored package
- **THEN** `pugilist` appears at most once in the combined `candidateDefs` pool with normal selection weight
