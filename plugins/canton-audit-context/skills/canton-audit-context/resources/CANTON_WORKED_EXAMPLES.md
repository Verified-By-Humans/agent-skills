# Canton Worked Examples

Two abbreviated records from the pinned code, Splice 0.10.4 with Canton 3.7.5. They show the five Canton
slots in place and the cross-repo rule in use. Line numbers were read from the checkouts named; re-read them
if the pin moves. Neither record names a vulnerability, rates anything, or proposes a fix.

---

## `DsoRules_SetSynchronizerNodeConfig` in daml/splice-dso-governance/daml/Splice/DsoRules.daml (L737-L759)

Pin: Splice 0.10.4 / Canton 3.7.5

**Purpose:** Lets one SV record the configuration of its own synchronizer nodes (sequencer, mediator, legacy
CometBFT fields) in its `SvNodeState`. Scan serves that record to every validator as the sequencer list, and
the SV app's reconcilers diff it against topology. Without it no new SV sequencer is ever dialled.

**Inputs & Assumptions:**
- `sv` (Party): the controller (L743). Trust: semi-trusted, one SV.
- `synchronizerId` (Text): must be a key of `config.decentralizedSynchronizer.synchronizers` (L746).
- `newNodeConfig` (SynchronizerNodeConfig): untrusted content from one SV, bounded by
  `validSynchronizerNodeConfig config.synchronizerNodeConfigLimits` (L748). Which fields that function
  bounds is a callee question; see below.
- `nodeStateCid`: fetched with `fetchAndArchive (ForSvNode with dso; sv; svName)` (L754), so it must be
  an `SvNodeState` for this DSO, this SV and this SV's name.
- Implicit: `isDevNet` (L749), the DsoRules `config`, the SV's `info.name` from `getSvInfo` (L752).

**Outputs & Effects:**
- Archives the old `SvNodeState` and creates one with `synchronizerNodes` updated at `synchronizerId`
  (L756-L758). No other contract is touched; the choice is `nonconsuming` on `DsoRules`.

**Block-by-Block (L746-L758):**
- **What:** three `require`s, a name lookup, a checked fetch-and-archive, a create.
- **Why here:** the requires run before any ledger effect; the CometBFT voting-power check (L750) is kept
  outside DevNet although the orderer no longer uses CometBFT on MainNet.
- **Assumes:** `validSynchronizerNodeConfig` bounds every field a consumer later trusts (sequencer URL,
  sequencer id, mediator id). Established by that function for the fields it names; `nothing found` for any
  it does not, which is a callee reading, not a claim made here.
- **Establishes:** the new node config is attributed to `sv` under `dso`'s signature.

**Cross-Function Dependencies:**
- Callee `validSynchronizerNodeConfig` (internal, `Splice/DSO/DecentralizedSynchronizer.daml`): read it
  field by field and record which fields of `SynchronizerNodeConfig` it leaves unbounded. Same shape as the
  audit kit's chapter 02 item 1.
- Callee `fetchAndArchive` with `ForSvNode` (internal, `Splice/Util.daml`): the checked-fetch discipline;
  scopes the archive to this DSO, SV and name.
- Callers: the SV app's `SvApp` node-config publication; consumers are Scan's `listDsoSequencers`
  (`apps/scan/.../HttpScanHandler.scala`) and the SV app's `SequencerBftPeerReconciler` and
  `SequencerOnboarding` (next example). Those consumers are where one SV's data meets collective trust.

**Canton slots:**
- Authority: actingParties `[sv]`; carriesAuthorityOf `[dso]` (the DsoRules signatory, so the create at
  L756 is dso-signed); evidence L743 and the template header.
- Visibility: `nodeStateCid` arrives by contract id and is checked by `ForSvNode` (L754); none else.
- Time: `getTime` none; topology none; protocol-version gates none; `isDevNet` is a network flag, not a PV.
- Threshold: none in this choice; the consumers derive f+1 from how many of these records carry a sequencer.
- Reproduction: `daml-script`, because every claim here is about authority and the fetch discipline.

**Open Questions:**
- unclear; need to inspect `validSynchronizerNodeConfig` for which of `SequencerConfig`'s fields are bounded
  beyond length.
- unclear; need to inspect whether anything on MainNet still reads `newNodeConfig.cometBft` beyond L750.

---

## `SequencerOnboarding.diffDsoRulesWithTopology` in apps/sv/src/main/scala/org/lfdecentralizedtrust/splice/sv/automation/singlesv/onboarding/SvOnboardingSequencerTriggers.scala (L35-L81)

Pin: Splice 0.10.4 / Canton 3.7.5

**Purpose:** Decides which sequencers the SV app should propose adding to `SequencerSynchronizerState`, by
diffing the sequencer ids found in every SV's node config against the active set in topology. It is the
Scala half of the previous example: the data one SV wrote becomes a topology proposal here.

**Inputs & Assumptions:**
- `dsoRulesAndState`: DsoRules plus every `SvNodeState`, from the SV's store (ingested, so possibly stale).
- Implicit: topology read through `participantAdminConnection.getSequencerSynchronizerState(dsoRules.domain,
  TopologySnapshot.Sequenced, AuthorizedState)` (L40). This is a cross-repo call: the snapshot semantics
  live in Canton 3.7.5, `base/.../topology/client/`.
- `configuredSequencers` (L43): every node config with a parseable `sequencerIdentity`; unparseable ids
  are logged and dropped, not failed.

**Outputs & Effects:**
- A list of `SequencerToOnboard`, each later passed to `ensureSequencerSynchronizerStateAddition` in
  `reconcileTask` (L85, L93), which builds a topology proposal under the DSO namespace (cross-repo:
  `TopologyAdminConnection`, then Canton's topology manager).
- When nothing is missing but the threshold differs, one already-active sequencer is re-proposed to force a
  threshold rewrite (L79).

**Block-by-Block (L62-L79):**
- **What:** filter configured minus active; compute the threshold from the configured count; pick the diff
  or a one-element nudge.
- **Why here:** the threshold is computed from `configuredSequencers.size` (L65), the count of SV node
  configs that carry a sequencer id, not from the active set in topology and not from `DsoRules.svs`.
- **Assumes:** the configured count equals the count the other SVs compute when they co-sign; otherwise
  proposals disagree on `threshold`. Established by every SV reading the same `DsoRules` state; `nothing
  found` guarantees the reads are at the same ledger offset.
- **Establishes:** nothing on its own; the effect is a proposal that needs the namespace threshold of
  signatures to become effective.

**Cross-Function Dependencies:**
- Callee `Thresholds.sequencerConnectionsSizeThreshold` (internal, `apps/common/.../config/Thresholds.scala`
  L43): `floorDiv(n - 1, 3) + 1` (L20), i.e. f+1.
- Callee `getSequencerSynchronizerState` (cross-repo-source-available, root canton 3.7.5): what
  `TopologySnapshot.Sequenced` with `AuthorizedState` returns when a proposal is pending but not yet
  effective is the path to read.
- Callee `ensureSequencerSynchronizerStateAddition` (internal, `TopologyAdminConnection`): builds the
  mapping with the computed threshold; the mapping's own checks are in Canton
  (`base/.../topology/transaction/checks/`).

**Canton slots:**
- Authority: actingParties `[the SV's participant, signing under the DSO decentralized namespace]`;
  carriesAuthorityOf `[dso namespace, once the namespace threshold of SVs co-sign]`; evidence L93 and
  `TopologyAdminConnection`.
- Visibility: the sequencer ids come from every SV's self-reported node config (previous example), via the
  store.
- Time: topology read at `Sequenced`/`AuthorizedState` (L40) and acted on in a later poll; a change
  between read and proposal is reconciled by the next poll, not detected in this one.
- Threshold: dependsOn `f+1 of configured sequencers`; source L65, with n = node configs carrying a
  sequencer id (L43). Compare with `DsoRules.svs.size` used by the governance quorum and with the
  active set in topology; three sources for n.
- Reproduction: `integration-test` (`SvOnboarding*IntegrationTest` in `apps/app/src/test`), because the
  claim is about topology proposals and co-signing, which Daml Script cannot exercise.

**Open Questions:**
- unclear; need to inspect how `TopologyAdminConnection.ensureSequencerSynchronizerStateAddition` sets the
  threshold when the current mapping's threshold is higher than f+1 of the new count.
- unclear; need to inspect what the other SVs' triggers do when they compute a different
  `configuredSequencers.size` at the moment they are asked to co-sign.

---

## What these examples show

The first record is a single-controller choice whose body runs with `dso`'s signature: that is the authority
slot doing its job. The second shows the same data crossing into topology, where the threshold slot exposes
that n is counted from node configs rather than from the SV list or the active set. Neither observation is
visible from one function, and neither is a finding yet. The cross-repo call into Canton's topology client is
recorded as readable, with the root named, instead of being treated as a black box.
