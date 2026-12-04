# Verified By Humans: agent skills

Skills for auditing [Canton Network](https://www.canton.network) code with an AI agent. They install as Claude
Code plugins and also work in Codex and other agents that read `SKILL.md`.

| Plugin | What it does |
|---|---|
| [`canton-audit-context`](plugins/canton-audit-context/README.md) | Maps Canton code before you look for bugs in it: Daml, Splice, Canton nodes and the BFT orderer. |

## Why use it

In Canton code, the check that makes a function safe is often somewhere else. A Daml choice can run with more
authority than its caller has, and a Splice trigger can rely on validation that lives in the Canton repository.
Reviewing one file at a time misses this.

`canton-audit-context` reads the important functions one by one, follows their calls across repositories, and
records for each:

- **Authority:** who can call it, and whose authority it runs with.
- **Visibility:** which inputs come from someone else, and what checks them.
- **Time:** which topology snapshot, ledger time and protocol version it depends on.
- **Threshold:** which quorum it relies on, and where the count comes from.
- **Reproduction:** how to test a claim about it, and the nearest existing test.

It then combines these into one dossier, including the assumptions it found nothing in the code to enforce.
It does not report vulnerabilities or rate severity. It gives the person or agent doing that work a cited map
to start from.

## Quickstart

You need Claude Code and Git, plus Python 3 to check the result.

1. Install the plugin inside Claude Code:

   ```
   /plugin marketplace add Verified-By-Humans/agent-skills
   /plugin install canton-audit-context@verifiedbyhumans
   ```

2. In an empty folder, get the Canton and Splice source, then start Claude Code there:

   ```
   git clone --depth 1 --branch v3.7.5 https://github.com/digital-asset/canton
   git clone --depth 1 --branch 0.10.4 https://github.com/canton-network/splice
   claude
   ```

3. Run it on one part of Canton, limited to three functions:

   ```
   /canton-audit-context:canton-audit-context {"path": "canton/community/base/src/main/scala/com/digitalasset/canton/topology/processing", "focus": "authorization of topology transactions", "pin": "Splice 0.10.4 / Canton 3.7.5", "roots": {"canton 3.7.5": "canton/community", "splice 0.10.4": "splice"}, "limit": 3}
   ```

   Claude Code asks you to approve the workflow before it starts.

4. When it finishes, ask Claude to check the run with the skill's `check-run.py`. Then open
   `audit-context/DOSSIER.md`. The analysis of each function is in `audit-context/functions/`.

Each function gets its own agent, so time and token use grow with `limit`. The default is usually 12.

For your own code, change `path`, `pin` and `roots`. The [plugin README](plugins/canton-audit-context/README.md)
covers every argument, more example targets, and how to check a finished run.

## Other agents

Clone this repository and install the skill into the folder your agent reads. For Codex:

```
git clone https://github.com/Verified-By-Humans/agent-skills
agent-skills/plugins/canton-audit-context/skills/canton-audit-context/scripts/install-skill.sh ~/.agents/skills
```

The steps are the same, but functions are analyzed one at a time instead of in parallel.

## Privacy

The Claude Code plugin also connects to the public Canton documentation server at `docs.canton.network`. See
[what it sends and how to turn it off](plugins/canton-audit-context/README.md#documentation-server).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[CC BY-SA 4.0](LICENSE). `canton-audit-context` derives from Trail of Bits' `audit-context-building`; see its
[NOTICE](plugins/canton-audit-context/NOTICE).
