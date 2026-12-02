# Canton Domain Notes

The generic domain notes map four questions across contracts, C, firmware and services: ways in, who is on
the other side, data that sticks around, calls you cannot see inside. This file adds the Canton row and
explains it. A Canton engagement usually spans three languages at once: Daml for the ledger model, Scala for
the Splice apps and for Canton itself, and a little Python and TypeScript around them.

| | ways in | who's on the other side | data that sticks around | calls you can't see inside |
| --- | --- | --- | --- | --- |
| Daml | a `choice` with its `controller`; a template `create` (needs every signatory) | a party; the participants hosting it; the DSO threshold when `dso` signs | the active contract set, keyed by signatories and stakeholders; `ensure` clauses; no contract keys in Daml 3 | the Daml engine; a `fetch` of a disclosed contract; an interface choice implemented by a package not in scope |
| Splice Scala | an HTTP route with its openapi tag and security scheme; a `*Trigger` that acts as a party; a console command | an anonymous caller; a JWT subject mapped to a party; a validator operator; an SV app acting as its SV; Scan as a context source | the Scala stores fed by ACS ingestion; the participant's topology state read through the admin connection | the participant admin API and ledger API (Canton source, another repo); the interactive submission service; the sequencer |
| Canton node | a gRPC service: ledger API, admin API, sequencer submission and subscription, mediator; a topology transaction arriving sequenced | a member (participant, mediator, sequencer) authenticated by its topology key; a peer sequencer; a synchronizer owner | topology state at an effective time; the sequencer event log; the request journal and ACS commitments; the traffic store | the crypto provider and KMS; the other node across the wire; the database isolation level |
| BFT orderer | an ordering request from the local sequencer; a P2P frame from an authenticated peer; an epoch boundary | up to f faulty peers of 3f+1; the local sequencer | the ordered log; availability certificates and proofs; epoch and topology snapshot | the topology client at a timestamp it may not be able to serve yet; peers during state transfer |

## Daml

**Authority is the `msg.sender`.** Creating a contract needs every signatory's authority; exercising a choice
needs the controllers'; the body then runs with controllers plus signatories. A `nonconsuming` choice on a
contract signed by a powerful party is a capability: whoever controls it can make that party create things,
bounded only by the body's checks. Record for every choice: controller, signatories of the template, and
every `create` or `exercise` in the body that therefore carries the signatory's authority.

**Visibility is separate.** A party sees contracts it is a stakeholder of, plus whatever a submitter
discloses by attaching the contract's creation blob. A `fetch` of a disclosed contract is a read of
attacker-supplied data up to what the engine checks (the contract exists, is active, the signatories signed
it). Whether it is the *right* contract (right DSO, right owner, right round) is the caller's job; in Splice
the `HasCheckedFetch` discipline does it, and a bare `fetch` outside it is an unenforced assumption.

**Confirmation is not visible in Daml.** A party hosted on several participants with a threshold needs that
many participants to confirm. Daml Script checks authority and visibility, not confirmation. A record that
says "with `dso` authority" must say in `authority.carriesAuthorityOf` where that authority comes from: the
choice's own controller, a passed vote, or a body that already runs as `dso`.

**Other Daml facts that fill slots.** `ensure` clauses are invariants on creation only. `getTime` is ledger
time, bounded to record time by a synchronizer parameter. There are no contract keys: every "the" contract
(the AmuletRules, the DsoRules) is a uniqueness assumption, usually `nothing found`. Package upgrades make
record fields optional and `Patchable`; a validator that names only some fields is the first bug class in the
audit kit's chapter 02.

## Splice Scala

**Triggers act as a party.** A class extending a `*Trigger` base polls stores or topology and submits
commands as the app's party (an SV, the validator operator, a wallet user). Record which party, which
contract it exercises, and what stops it acting twice (archive-then-require on the ledger, or a Scala-side
lock). About thirty SV triggers exist; the audit kit's chapter 03 item 5 is the checklist.

**HTTP routes carry their trust in the openapi file.** Each route under `apps/*/src/main/openapi/` has
`tags` (`external`, `internal`, `admin`, ...) and a `security` entry naming a bearer scheme or none. The
handler body rarely re-checks. Record the tag and scheme as the route's `reachableBy`, then confirm in the
Scala that the extractor binding a token to a party is the one the tag implies.

**Scan supplies context, not authorization.** Wallets and validators ask Scan for disclosed contracts, choice
contexts and the sequencer list. A bad Scan answer can make a submission fail, overspend, or connect to the
wrong endpoint; it cannot make the ledger accept what Daml rejects. Record Scan-sourced inputs under
`visibility`, and say what bounds a wrong answer.

**The participant admin connection is Canton.** `ensure*` and `propose*` calls build topology transactions;
`getSequencerSynchronizerState` and friends read topology at a snapshot. These are
`cross-repo-source-available` calls: the Canton checkout at the pinned version has the code. Follow them.

## Canton node

**Topology state is time-indexed.** Every read is at an effective time; a transaction becomes effective
`topologyChangeDelay` after sequencing; the orderer applies sequencer-set changes only at epoch boundaries.
Record in `time.effectiveTime` which snapshot a function reads and what happens if the state changes between
that snapshot and the function's effect.

**Authorization is a graph, with force flags.** `TopologyTransactionAuthorizationValidator` and
`AuthorizationGraph` decide whether a signed topology transaction is authorized; the mapping checks decide
whether it is sane; `ForceFlags` skip named checks. A function that accepts a force flag is an entrypoint of
its own.

**Thresholds come from a count.** `SequencerSynchronizerState`, `MediatorSynchronizerState`,
`PartyToParticipant` and `DecentralizedNamespaceDefinition` each carry a threshold. In Splice they are all
derived from the SV count by `Thresholds.scala`. Record under `threshold` which n a function uses and where
it reads n from.

**Protocol version gates are paths.** A branch on `ProtocolVersion` is two functions. Record which one the
pinned network runs (MainNet protocol version is a question for the engagement, not the code) and analyze
that one first.

## BFT orderer

**Every sequencer is an ordering node.** The design conflates them; one organisation is one trust domain for
writes, reads and ordering alike. f is floor((n-1)/3) of the active sequencer set.

**Peers are authenticated, endpoints are not pinned.** Mutual member authentication yields a `SequencerId`
per connection; the endpoint to node mapping is a routing association. Frames whose `sentBy` disagrees with
the authenticated id are dropped; payload signatures are checked downstream.

**The design notes are source.** `synchronizer/.../bftordering/docs/` holds the P2P note, the mempool and
availability, timestamps, pruning and governance designs. When code and note disagree, cite both; that is a
fact about the system.

## Black boxes, properly

Three kinds, and the record must say which:

- `internal`: same module.
- `cross-repo-source-available`: another checkout named in `roots` holds it. Read it. The common cases are
  Splice to Canton, the SV app to the admin API, and anything to the Daml engine's documented semantics.
- `external-black-box`: nothing in `roots` has it. The database, the KMS, the other end of a gRPC stream, a
  Daml package only present as a DAR. Record what is sent, what is assumed, and the outcomes not excluded.

Never downgrade a cross-repo call to a black box because the other checkout is large. Follow the one path
the caller depends on and stop.
