Map the Canton Network code at {{path}} well enough to decide where depth is warranted. Pin: {{pin}}. {{scope_line}}

Skip paths matching:
{{exclude}}

Read broadly and shallowly. Identify the modules and what each is for; the actors and how much each is
trusted; the state that outlives a single call, saying for topology state at which snapshot it is read; and
the entrypoints, each with its kind:
- daml-choice: a Daml choice. reachableBy is its controller; authorityCarried is the template's signatories.
  Note nonconsuming choices.
- daml-create: a template whose creation is reachable from outside through a choice body.
- http-route: a route in an openapi file under src/main/openapi. reachableBy is its tag (external, internal,
  admin) and security scheme.
- trigger: a class extending a *Trigger base. reachableBy is what wakes it; authorityCarried is the party it
  submits as.
- grpc-service: a Canton or Splice gRPC service. reachableBy is the member role the interceptor requires.
- topology-mapping: a TopologyMapping subtype. reachableBy is its required authorizers.
- console-command, p2p-frame, other: as named.
Also list every branch on ProtocolVersion you pass while orienting.

Calls may be followed into these checkouts (verify a root exists before relying on it):
{{roots}}

{{parents}}
{{seeds}}

Then rank the functions that warrant per-function analysis beyond the seeds. Rank by how much of the
system's correctness rests on them: functions that decide authority, that validate a config or a topology
transaction, that derive or apply a threshold, that read topology at a snapshot and act on it later, that
build a submission on behalf of a privileged party, or that sit on a path between an untrusted actor and
persistent state. Skip getters, setters, pass-throughs and generated code. Order most important first.
Return at most 40 candidates.

Before returning, write the object you return as JSON to {{out_dir}}/orientation.json. Return a single JSON
object matching assets/schemas/orientation.schema.json and nothing else.

{{pure_context}}
