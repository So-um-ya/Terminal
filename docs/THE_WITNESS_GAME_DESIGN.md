# THE WITNESS: The CODENEX Conspiracy — Game Design & Technical Specification
## Full Visual-First Detective Mystery Engine | Phase 2C Design Specification
> **Case Name:** THE WITNESS: The CODENEX Conspiracy (Operation Phantom Core)
> **Status:** STRICTLY DESIGN & INSPECTION ONLY — Awaiting Review & Implementation Authorization
> **Canonical Culprit:** Elena Rostova (`SUSPECT-04`), Principal Cloud Systems Architect
> **Architecture Pattern:** Server-Authoritative Live Team Simulation, Shared Interactive Canvas, Zero Command-Line Syntax

---

## 1. Executive Summary & Fixed Requirements

### 1.1 Mission & Vision
**THE WITNESS: The CODENEX Conspiracy** is an immersive, visual-first, team-based detective murder mystery embedded within the TERMINAL competitive simulation platform. Players assume the role of an elite incident response squad investigating a multi-stage insider breach and cryptographic key exfiltration at the Citadel high-security computing facility.

Unlike legacy text-query or command-line challenges, Phase 2C establishes a **100% visual and tactile interaction model** across five continuous, interconnected rounds:
- Dragging, ordering, and linking evidence cards.
- Interactive truth-matrix reconciliation.
- Empirical black-box experimentation on security gateways.
- Assembling causal attack graphs.
- Constructing a four-pillar evidentiary indictment.

### 1.2 Fixed & Approved Design Constraints
1. **Preserved Canonical Mystery:** The narrative, timeline, seven-suspect roster, and canonical culprit—**Elena Rostova (`SUSPECT-04`)**—established in the Phase 2B audit are strictly preserved. No conflicting timeline, alternate culprits, or narrative retcons are introduced.
2. **Visual-First Interactions:** No command-line syntax, raw SQL, or regex queries are required for players. Every puzzle is solved via intuitive UI manipulation: card positioning, toggle matrices, interactive sliders, directed connectors, and card-slot assignment.
3. **Continuous Five-Round Arc:** Five distinct puzzle mechanics that reveal successive layers of the same case. Every round presents fresh forensic telemetry that links directly into the subsequent phase.
4. **Team-Based Shared State:** Played in squads (e.g. 2–4 players per team) sharing real-time puzzle canvas updates, a unified inquiry/clue budget, and a shared team score.
5. **No Elimination & Guaranteed Case Closure:** Teams are never eliminated. Incorrect deductions consume attempts or score penalties but never lock players out of the story. Even if a team fails to solve earlier rounds or accuses the wrong suspect, Round 5 concludes with an unappealable **CASE CLOSED** debrief revealing the full canonical truth.
6. **Server-Authoritative Anti-Cheat:** The server validates all puzzle constraints, calculates score deltas, enforces timers, and gates clue reveals. Hidden answer keys, future-round secrets, and culprit identities are strictly stripped before payloads reach the client.

## 2. The Canonical Mystery Bible: Operation Phantom Core

### 2.1 Narrative Briefing
On October 28, 2026, during the night breach window (01:45 UTC to 03:15 UTC), an emergency alert triggered in the Citadel Security Operations Center (SOC) at **02:44 UTC**: physical terminal `DC-V-01` inside the high-security Data Center Vault recorded console session logon and initiated an unauthorized kernel memory dump of the Core Hypervisor.

**The 12-Minute Delay:** Exactly twelve minutes after vault console access and hypervisor memory dumping began (02:44 UTC), poisoned commit `#4091` was signed and pushed to the production CI/CD pipeline at **02:56 UTC**. This commit injected an obfuscated container hook into protected branch `hotfix-critical`, establishing a covert lateral reverse proxy (`GRPC_TLS`) terminating directly into the isolated Hardware Security Module (HSM).

The attacker—operating under the moniker **THE SPECTER**—sought to exfiltrate the master platform signing keys (`ED25519-MASTER`) to an offshore escrow wallet in Switzerland (`ESCROW-CH-994`).

Seven senior technical personnel were present on-site during the breach window. One of them orchestrated the entire multi-stage intrusion: **Elena Rostova (`SUSPECT-04`)**.

### 2.2 Suspect Dossiers (The Citadel Seven)

| Suspect ID | Name | Role | Clearance | Primary Auth | Physical Location (02:44 UTC) | Subnet | Initial Defense / Alibi |
|---|---|---|---|---|---|---|---|
| `SUSPECT-01` | **Dr. Aris Vance** | Chief Technology Officer | Level 4 | Biometric | SOC Control Room | `ALPHA` | In Executive Lounge until 02:18, then continuously in SOC reviewing Q4 infrastructure budgets with Kaelen Cross. |
| `SUSPECT-02` | **Kaelen Cross** | Lead SecOps Analyst | Level 3 | Smartcard | SOC Control Room | `BETA` | Monitoring live alert console in SOC from 02:20 onwards; witnessed unexpected proxy alert at 02:45. |
| `SUSPECT-03` | **Marcus Thorne** | Senior Infrastructure Architect | Level 3 | Hardware Token | Corridor outside Vault (en route to Server Room B) | `DELTA` | Performing scheduled coolant array maintenance in Server Room B starting at 02:50; denies ever entering Vault. |
| `SUSPECT-04` | **Elena Rostova** *(The Specter)* | Principal Cloud Systems Architect | Level 4 | Biometric | Data Center Vault | `ALPHA` | Claims she left laptop locked on 3rd floor at 02:30 and went to staff cafeteria for coffee until 03:00. |
| `SUSPECT-05` | **Nadia Chen** | Senior DevOps Engineer | Level 2 | Password / SSH | East Wing Office | `GAMMA` | Monitoring nightly CI/CD runner agents at her developer desk; noted commit #4091 land at 02:56. |
| `SUSPECT-06` | **Silas Vane** | Database Administrator | Level 3 | Smartcard | Testing Lab C | `DELTA` | Executing scheduled automated DB vacuum maintenance on candidate store from 03:10 onwards. |
| `SUSPECT-07` | **Zara Sterling** | Hardware & Firmware Engineer | Level 2 | Hardware Token | IDF Closet 4 | `BETA` | Swapping optical network TAP in wiring closet IDF-4; tripped breaker at 02:44 causing transient corridor flicker. |

### 2.3 Detailed Suspect Profiles & Motive Matrix

#### `SUSPECT-01`: Dr. Aris Vance (CTO)
- **Clearance & Access:** Master Level 4 architectural access. Co-signer on root GPG repository keys.
- **Motive:** Academic purity; opposes commercialization of the platform, but has zero offshore financial links.
- **Forensic Status:** Exonerated by continuous SOC surveillance (`FACT-A`), badge records, and unbroken co-presence with Kaelen Cross.

#### `SUSPECT-02`: Kaelen Cross (Lead SecOps Analyst)
- **Clearance & Access:** Level 3 security monitoring. Can inspect packets and view telemetry, but cannot push to production Git branches or flash hardware bootloaders.
- **Motive:** Frustrated by ignored vulnerability reports.
- **Forensic Status:** Exonerated by unbroken co-presence with CTO (`FACT-A`) and lack of Level 4 deploy key.

#### `SUSPECT-03`: Marcus Thorne (Senior Infrastructure Architect)
- **Clearance & Access:** Level 3 physical infrastructure access.
- **Motive:** Deep personal gambling debts; brother operates shell entities in Cyprus (`ESCROW-CY-488`).
- **The Frame-Up:** Elena deliberately spoofed Marcus's employee ID on the raw vault terminal banner (`EVT-04`). However, physical airlock sensors prove Marcus was outside the airlock until 02:50 UTC, and Marcus only holds Level 3 token credentials, making vault biometric passage impossible.

#### `SUSPECT-04`: Elena Rostova (Canonical Culprit — "THE SPECTER")
- **Clearance & Access:** Former SecOps Chief turned Principal Cloud Architect. Holds active Level 4 Biometric clearance and possesses private commit key `ED25519-MASTER`.
- **Motive:** Corporate espionage. Recruited by an offshore Swiss syndicate (`ESCROW-CH-994`) for an eight-figure payout to deliver the master evaluation keys prior to global platform launch.
- **Modus Operandi:**
  1. Physically entered Data Center Vault at 02:44 UTC using her own Level 4 biometric bypass, masking terminal logs with Thorne's name (`EVT-04`).
  2. Dumped hypervisor kernel memory at terminal `DC-V-01` to extract internal hardware bus timings (`EVT-04b`).
  3. Attached a JTAG hardware debugger directly to the crypto accelerator board in Rack DC-04 (`EVT-05b`).
  4. Flashed custom firmware `v3.4` at 1200 MHz bus clock, altering hardware memory encryption rules (`EVT-05c`, `EVT-07`).
  5. Exactly 12 minutes after vault console access, pushed poisoned commit `#4091` from terminal session at 02:56 UTC using `ED25519-MASTER` (`EVT-08`).
  6. Backdoor container build opened a 3-hop `GRPC_TLS` reverse tunnel from container into altered HSM bus buffer (`EVT-09`).
  7. Extracted unencrypted master keys from bus buffer (`EVT-10`) and exfiltrated to Swiss escrow endpoint `ESCROW-CH-994` via ChaCha20-Poly1305 micro-bursts (`EVT-12`).

#### `SUSPECT-05`: Nadia Chen (Senior DevOps Engineer)
- **Clearance & Access:** Level 2. Manages container build runners, but lacks write access to protected branch `hotfix-critical`.
- **Motive:** Underpaid, seeking career promotion.
- **Forensic Status:** Terminal logs prove she was actively reviewing read-only runner errors in East Wing (`EVT-01`, `FACT-C`).

#### `SUSPECT-06`: Silas Vane (Database Administrator)
- **Clearance & Access:** Level 3 database administrator.
- **Motive:** Disgruntled over scheduled night shifts.
- **Forensic Status:** DB vacuum at 03:10 UTC was routine cron maintenance (`EVT-11`); had zero interaction with Git or HSM buses.

#### `SUSPECT-07`: Zara Sterling (Hardware & Firmware Engineer)
- **Clearance & Access:** Level 2 hardware maintenance.
- **Motive:** Technologist with anti-establishment sympathies.
- **The Red Herring:** At 02:44 UTC, she accidentally grounded a 48V DC bus while seating an optical TAP in IDF-4, causing a power surge (`EVT-05`). This coincided with Elena's vault entry, creating an accidental timing correlation, but on a separate isolated electrical circuit.

### 2.4 Canonical Master Event Ledger

The following authoritative ledger reconciles all forensic telemetry, suspect movements, system timestamps, and attack stages across all five rounds.

| Event ID | Exact Timestamp / Window | Event Description | Evidence Source | Entity Involved | Classification | Dependencies | Round Utilization |
|---|---|---|---|---|---|---|---|
| `EVT-01` | 01:45 UTC | Nadia Chen initiates developer terminal session on `DEV-DESK-09` in East Wing Office | East Wing workstation audit log | Nadia Chen (`SUSPECT-05`) | VERIFIED | None | Round 1 (`CARD-R1-01`), Round 2 (`ST-05`) |
| `EVT-02` | 02:15 – 02:18 UTC | Dr. Vance badges through Executive Corridor (02:15); enters SOC Control Room at 02:18 | Corridor CCTV & SOC door access log | Dr. Aris Vance (`SUSPECT-01`) | VERIFIED | None | Round 1 (`CARD-R1-02`), Round 2 (`ST-01`, `FACT-A`) |
| `EVT-03` | 02:20 UTC | SOC alert dashboard session initiated by Kaelen Cross with Dr. Vance co-present | SOC workstation session logs | Kaelen Cross (`SUSPECT-02`), Dr. Vance (`SUSPECT-01`) | VERIFIED | `EVT-02` | Round 1 (`CARD-R1-03`), Round 2 (`ST-01`, `ST-02`, `FACT-A`) |
| `EVT-04` | 02:44 UTC | Physical logon at Data Center Vault terminal `DC-V-01`; terminal banner logs spoofed operator "Marcus Thorne" | Physical terminal `DC-V-01` logon record & biometric gateway | Elena Rostova (`SUSPECT-04`) | CLAIMED (Spoofed log banner) / VERIFIED (Biometric sensor) | None | Round 1 (`CARD-R1-04`), Round 2 (`ST-03`, `ST-04`), Round 4 (`NODE-01`), Round 5 (`PILLAR-OPPORTUNITY`) |
| `EVT-04b`| 02:44 – 02:45 UTC | Unauthorized kernel memory dump of Core Hypervisor initiated at `DC-V-01` | Hypervisor panic log & SOC alert console | Terminal `DC-V-01` / Hypervisor | VERIFIED | `EVT-04` | Round 1 (`CARD-R1-04`), Round 2 (`ST-02`), Round 4 (`NODE-01`) |
| `EVT-05` | 02:44 UTC | 48V DC bus drop & breaker trip in Wiring Closet IDF-4 during optical TAP seating | IDF-4 power distribution unit telemetry | Zara Sterling (`SUSPECT-07`) | VERIFIED | None | Round 1 (`CARD-R1-05`), Round 2 (`ST-07`), Round 4 (`NODE-D1`), Round 5 (`PILLAR-DIS-03`) |
| `EVT-05b`| 02:46 UTC | Physical JTAG connector attached to crypto accelerator in Rack DC-04 | Board header continuity log & JTAG clock trace | Elena Rostova (`SUSPECT-04`) | INFERRED (Forensic hardware trace) | `EVT-04` | Round 4 (`NODE-02`), Round 5 (`PILLAR-MECHANISM`) |
| `EVT-05c`| 02:48 UTC | Unauthorized firmware flash overwriting HSM bootloader with custom `v3.4` at 1200 MHz bus clock | HSM flash EEPROM checksum & clock oscilloscope trace | Elena Rostova (`SUSPECT-04`) / HSM Board | VERIFIED | `EVT-05b` | Round 4 (`NODE-03`), Round 5 (`PILLAR-MECHANISM`) |
| `EVT-06` | 02:50 UTC | Marcus Thorne badges at Server Room B airlock door sensor via Level 3 Hardware Token | Server Room B airlock door sensor log & environmental monitor | Marcus Thorne (`SUSPECT-03`) | VERIFIED | None | Round 1 (`CARD-R1-06`), Round 2 (`ST-03`, `FACT-B`) |
| `EVT-07` | 02:51 UTC | Hardware memory encryption bypass triggered on crypto accelerator bus | Logic analyzer bus capture in Rack DC-04 | Crypto Accelerator / HSM | INFERRED (Hardware state change) | `EVT-05c` | Round 4 (`NODE-04`), Round 5 (`PILLAR-MECHANISM`) |
| `EVT-08` | 02:56 UTC (Exactly 12m after 02:44) | Commit `#4091` received on branch `hotfix-critical`, signed with `ED25519-MASTER` | Production Git daemon audit log & commit object `#4091` | Elena Rostova (`SUSPECT-04`) | VERIFIED | `EVT-04` | Round 1 (`CARD-R1-07`), Round 2 (`ST-02`, `ST-04`, `ST-05`, `FACT-E`), Round 4 (`NODE-05`), Round 5 (`PILLAR-MEANS`) |
| `EVT-09` | 02:58 UTC | Poisoned container build `#4091` establishes 3-hop `GRPC_TLS` reverse tunnel to altered HSM bus buffer | Mesh ingress gateway flow log | CI/CD Runner / Service Mesh Gateway | VERIFIED | `EVT-07`, `EVT-08` | Round 3 (Rule evaluation), Round 4 (`NODE-06`), Round 5 (`PILLAR-MECHANISM`) |
| `EVT-10` | 03:01 UTC | Platform master signing key `ED25519-MASTER` copied from unencrypted HSM bus buffer into container memory | Host memory audit & ring buffer capture | Reverse proxy container | INFERRED (Telemetry trace) | `EVT-09` | Round 4 (`NODE-07`), Round 5 (`PILLAR-MEANS`) |
| `EVT-11` | 03:10 UTC | Automated database vacuum cron executes on candidate question database in Testing Lab C | PostgreSQL server engine query log | Silas Vane (`SUSPECT-06`) | VERIFIED | None | Round 1 (`CARD-R1-08`), Round 2 (`ST-06`), Round 4 (`NODE-D2`), Round 5 (`PILLAR-DIS-01`) |
| `EVT-12` | 03:15 UTC | Outbound exfiltration burst encrypted with ChaCha20-Poly1305 transmitted to `ESCROW-CH-994` | Perimeter firewall egress flow log | Container backdoor / Swiss escrow | VERIFIED | `EVT-10` | Round 5 (`PILLAR-MOTIVE`) |

---

## 3. Five Puzzle Round Specifications

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       THE WITNESS: GAMEPLAY FLOW                            │
└─────────────────────────────────────────────────────────────────────────────┘
  ROUND 1: TIME FRACTURE       ──► Timeline arrangement & contradiction detection
  ROUND 2: THE LIAR PROTOCOL   ──► Cross-referencing statements vs forensic facts
  ROUND 3: BLACK BOX           ──► Interactive access-control rule experimentation
  ROUND 4: CHAIN REACTION      ──► Assembling the directed causal attack graph
  ROUND 5: THE PERFECT ACCUSATION ──► Culprit selection & 4-pillar evidence warrant
  CASE CLOSED SCREEN           ──► Final outcome, score debrief, canonical reveal
```

---

### Round 1: TIME FRACTURE
- **Theme:** Physical Entry & Hypervisor Telemetry.
- **Core Mechanic:** Players are presented with eight unsorted forensic event cards. They must drag and place them into valid chronological sequence on a timeline track, then click the single event card that contains an internal physical or logical contradiction in the official account.

#### Event Card Dataset
1. `CARD-R1-01` [01:45 UTC]: *DevOps Login* — "Nadia Chen initiates terminal session on host `DEV-DESK-09` in East Wing Office to observe scheduled container builds."
2. `CARD-R1-02` [02:15 UTC]: *Executive Movement* — "Dr. Aris Vance badges through 3rd-floor executive corridor, enters SOC Control Room at 02:18 UTC."
3. `CARD-R1-03` [02:30 UTC]: *SOC Telemetry Baseline* — "Kaelen Cross runs baseline health check on SOC central monitor. All security gateways report normal."
4. `CARD-R1-04` [02:44 UTC]: *Official Vault Incident Log* — "Terminal `DC-V-01` inside Data Center Vault records console session logon. Terminal banner records operator as: **Marcus Thorne (Clearance: Level 3, Auth: Hardware Token)**."
5. `CARD-R1-05` [02:44 UTC]: *IDF Power Telemetry* — "Wiring closet IDF-4 experiences 48V DC bus drop as Zara Sterling connects optical fiber TAP."
6. `CARD-R1-06` [02:50 UTC]: *Server Room Airlock Entry* — "Marcus Thorne presents physical hardware token at Server Room B airlock door sensor. Door unlocks at 02:50:14 UTC."
7. `CARD-R1-07` [02:56 UTC]: *Automated Git Daemon Event* — "Commit `#4091` received on branch `hotfix-critical` via internal deploy socket."
8. `CARD-R1-08` [03:10 UTC]: *Database Cron Execution* — "Automated vacuum process triggered on candidate question database in Testing Lab C by Silas Vane."

#### Constraints & Ordering Rules
- **Concurrent Events Permitted:** `CARD-R1-04` and `CARD-R1-05` both carry timestamp `02:44 UTC`. The validation engine accepts either relative order between these two cards, provided they appear after `02:30 UTC` and before `02:50 UTC`.
- **Absolute Sequence:** `01` < `02` < `03` < (`04` & `05`) < `06` < `07` < `08`.

#### Contradiction in the Official Account
- **Contradictory Card:** `CARD-R1-04`.
- **The Contradiction:** Terminal `DC-V-01` requires a **Level 4 Biometric scan** to authenticate. The official log claimed Marcus Thorne logged in with a Level 3 Hardware Token. Marcus Thorne does not possess Level 4 clearance, his hardware token cannot bypass the biometric reader, and physical airlock telemetry proves he was outside Server Room B until 02:50 UTC.
- **Player Interaction:** Once cards are placed on the track, the player clicks on `CARD-R1-04` and selects the contradiction reason from three structured radio options:
  1. *[CORRECT]* "Clearance & Physical Impossibility: Terminal DC-V-01 requires Level 4 Biometric clearance; Marcus Thorne only possesses Level 3 Hardware Token and was logged outside Server Room B."
  2. *[Distractor]* "Timestamp Anomaly: The commit at 02:56 occurred before the database vacuum."
  3. *[Distractor]* "Network Origin Mismatch: The developer desk in East Wing is on subnet ALPHA instead of GAMMA."

#### Hints & Penalties
- **Hint 1 (Unlocked at 90s, -10 pts):** "Cross-reference the clearance level required by terminal `DC-V-01` in the Data Center Vault against the clearances in the suspect dossiers."
- **Hint 2 (Optional, -20 pts):** "Look closely at Marcus Thorne's location at 02:44 UTC versus 02:50 UTC. Can an operative with a Level 3 token unlock a Level 4 biometric console?"
- **Final Nudge (Optional, -30 pts):** "Card `CARD-R1-04` is fraudulent. The terminal required Level 4 biometric authentication. Only Dr. Vance and Elena Rostova hold Level 4 clearance."

#### Validation & Scoring
- Timeline sequence correct: **50 base points**.
- Contradictory card identified and reason selected: **50 base points**.
- Deductions: 0 pts for 1st submission; -15 pts for 2nd submission (if incorrect); -30 pts for 3rd and each subsequent incorrect submission; clue penalties deducted from earned total; floor bounded at 0.

---

### Round 2: THE LIAR PROTOCOL
- **Theme:** CI/CD Pipeline Poisoning & Testimony Reconciliation.
- **Core Mechanic:** Players inspect a 7x3 interactive matrix matching suspect statements against five independently verified forensic facts. Players tag each statement as **VERIFIED TRUE**, **FALSE (LIE)**, or **UNVERIFIED (PLAUSIBLE)**, and flag the single critical perjured alibi.

#### Authoritative Suspect Statements (Citadel Seven Testimonies)

| Statement ID | Speaker | Exact Player-Facing Text | Relevant Time Interval | Classification | Forensic Basis & Evidence | Deception / Mistake Analysis |
|---|---|---|---|---|---|---|
| `ST-01` | Dr. Aris Vance (`SUSPECT-01`) | *"I was with Kaelen Cross in the SOC Control Room from 02:18 until 03:15 without interruption."* | 02:18 – 03:15 UTC | **VERIFIED TRUE** | Corroborated by `FACT-A` (SOC badge logs and uninterrupted interior CCTV recording). | Truthful; alibi independently confirmed by forensic surveillance. |
| `ST-02` | Kaelen Cross (`SUSPECT-02`) | *"Dr. Vance remained beside me in the SOC. At 02:56, my console alerted to a signed Git push to hotfix-critical."* | 02:20 – 03:15 UTC (Alert at 02:56 UTC) | **VERIFIED TRUE** | Corroborated by `FACT-A` (co-presence with CTO) and `FACT-E` (Git commit `#4091` logged at 02:56 UTC). | Truthful; matches both physical surveillance and automated alert timestamps. |
| `ST-03` | Marcus Thorne (`SUSPECT-03`) | *"I never entered the Data Center Vault. I was in Server Room B from 02:50 onwards servicing cooling blowers."* | 02:44 – 03:22 UTC | **VERIFIED TRUE** | Corroborated by `FACT-B` (Airlock sensor logged entrance at 02:50 UTC, environmental sensors confirm continuous presence through 03:22 UTC; holds only Level 3 token incapable of Vault biometric entry). | Truthful; exonerates Marcus Thorne from the fraudulent banner logged on terminal `DC-V-01`. |
| `ST-04` | Elena Rostova (`SUSPECT-04`) | *"I locked my laptop at 02:30 on the 3rd floor and went down to the cafeteria for coffee until 03:00. I executed no commits and opened no terminals."* | 02:30 – 03:00 UTC | **FALSE (LIE)** | Directly contradicted by `FACT-D` (turnstiles/CCTV confirm zero cafeteria entries between 02:15–03:15 UTC; active session telemetry confirms terminal `DC-V-01` open under Rostova's biometric token through 02:58 UTC) and `FACT-E` (commit `#4091` pushed at 02:56 UTC signed with `ED25519-MASTER`). | Intentionally deceptive; constructed fraudulent alibi to conceal physical vault presence and malicious commit push. |
| `ST-05` | Nadia Chen (`SUSPECT-05`) | *"I saw commit #4091 land on the build runner from my desk, but my SSH keys lack push rights to hotfix-critical."* | 01:45 – 03:00 UTC (Event at 02:56 UTC) | **VERIFIED TRUE** | Corroborated by `FACT-C` (CI/CD RBAC schema restricts branch `hotfix-critical` strictly to Level 4 administrators Vance and Rostova; Chen holds Level 2). | Truthful; technical permissions confirm inability to push commit `#4091`. |
| `ST-06` | Silas Vane (`SUSPECT-06`) | *"I spent the night preparing database maintenance scripts in Testing Lab C; I ran the vacuum at 03:10."* | 02:30 – 03:15 UTC (Cron at 03:10 UTC) | **UNVERIFIED (PLAUSIBLE)** | Consistent with `EVT-11` (automated DB vacuum cron at 03:10 UTC), but Testing Lab C lacks continuous interior CCTV monitoring during the preparation window. No facts contradict this account. | Plausible / Unverified; not proven false by any forensic evidence, but lacks positive third-party corroboration. Must not be tagged as False without contradicting facts. |
| `ST-07` | Zara Sterling (`SUSPECT-07`) | *"The power glitch in IDF-4 at 02:44 was an accidental ground fault on my optical TAP. I stayed in the closet until 03:05."* | 02:44 – 03:05 UTC | **UNVERIFIED (PLAUSIBLE)** | Consistent with `EVT-05` (PDU electrical telemetry logs 48V DC bus drop at 02:44 UTC), but wiring closet IDF-4 has no interior camera. No telemetry contradicts her continued presence in IDF-4. | Plausible / Unverified; technical red herring caused by real accidental grounding; not a lie. |

#### Five Verified Independent Forensic Facts

| Fact ID | Exact Factual Claim | Timestamp / Window | Evidence Source & Provenance | Corroborated Statements | Contradicted Statements |
|---|---|---|---|---|---|
| `FACT-A` | Dr. Vance and Kaelen Cross were continuously present inside the SOC Control Room without exit or interruption. | 02:18 – 03:15 UTC | SOC electronic door badge reader logs & interior tamper-evident CCTV recording archive `CAM-SOC-02`. | Corroborates `ST-01`, `ST-02` | Contradicts any claim that Vance or Cross accessed external terminals or entered the Vault. |
| `FACT-B` | Marcus Thorne logged into Server Room B via Hardware Token at 02:50 UTC and remained inside continuously until 03:22 UTC. | 02:50 – 03:22 UTC | Server Room B airlock optical badge sensor logs & interior differential air pressure / temperature environmental telemetry. | Corroborates `ST-03` | Contradicts terminal `DC-V-01` banner claim that Thorne operated the Vault terminal at 02:44 UTC. |
| `FACT-C` | CI/CD Git branch protection schema for `hotfix-critical` requires Level 4 deployment credentials; Level 2 keys (Nadia Chen, Zara Sterling) and Level 3 tokens (Marcus Thorne, Silas Vane, Kaelen Cross) are rejected at the git-receive hook. | Static System Rule / Current State | Production GitLab / CI/CD server RBAC configuration table & pre-receive hook audit log. | Corroborates `ST-05` | Exonerates all Level 2 and Level 3 personnel from committing `#4091`. |
| `FACT-D` | Automated biometric turnstiles and thermal imaging cameras at the staff cafeteria recorded zero entries or exits (turnstile counter = 0). Physical terminal `DC-V-01` inside Data Center Vault maintained an active interactive session under Elena Rostova's Level 4 biometric token from 02:44 UTC through 02:58 UTC. | 02:15 – 03:15 UTC (Cafeteria); 02:44 – 02:58 UTC (`DC-V-01`) | Cafeteria optical turnstile audit counter, thermal camera `CAM-CAF-01`, and Data Center Vault PAM audit log on host `DC-V-01`. | Exposes perjury | Directly contradicts `ST-04` (Elena Rostova's claimed cafeteria presence and inactive terminal status). |
| `FACT-E` | Commit `#4091` was received on protected branch `hotfix-critical` at 02:56:12 UTC, signed with master private key `ED25519-MASTER` belonging to Elena Rostova. | 02:56 UTC | Production Git commit object `#4091`, cryptographic signature envelope verification, and deploy socket audit trace. | Corroborates `ST-02` | Directly contradicts `ST-04` ("I executed no commits"). |

#### Statement Classification Truth Table (7x3 Reconciliation Matrix)
Exactly **seven suspect statements** are evaluated against the five forensic facts. The authoritative classification breakdown is:
- **VERIFIED TRUE:** Exactly **4 statements** (`ST-01`, `ST-02`, `ST-03`, `ST-05`).
- **FALSE (LIE):** Exactly **1 statement** (`ST-04` - Elena Rostova).
- **UNVERIFIED (PLAUSIBLE):** Exactly **2 statements** (`ST-06` - Silas Vane, `ST-07` - Zara Sterling).
- **Total:** $4 + 1 + 2 = \mathbf{7\text{ statements}}$.

Detailed per-statement breakdown:
- `ST-01` (Dr. Vance): **VERIFIED TRUE** (Corroborated by `FACT-A`).
- `ST-02` (Kaelen Cross): **VERIFIED TRUE** (Corroborated by `FACT-A` & `FACT-E`).
- `ST-03` (Marcus Thorne): **VERIFIED TRUE** (Corroborated by `FACT-B` and `FACT-C`).
- `ST-04` (Elena Rostova): **FALSE (LIE)** (Directly contradicted by `FACT-D` and `FACT-E`).
- `ST-05` (Nadia Chen): **VERIFIED TRUE** (Corroborated by `FACT-C`).
- `ST-06` (Silas Vane): **UNVERIFIED (PLAUSIBLE)** (Consistent with `EVT-11`, lacks positive third-party corroboration; not disproven).
- `ST-07` (Zara Sterling): **UNVERIFIED (PLAUSIBLE)** (Consistent with `EVT-05`, no interior camera in IDF-4; not disproven).

#### Key Deduction & Logical Solvability
Elena Rostova fabricated an alibi. She claimed she was having coffee in the staff cafeteria from 02:30 to 03:00 UTC and executed no commands. However, `FACT-D` establishes zero cafeteria entries during that entire hour, while PAM logs confirm her biometric session on terminal `DC-V-01` remained active through 02:58 UTC. Furthermore, `FACT-E` proves commit `#4091` was signed with her private key `ED25519-MASTER` at 02:56 UTC.

Crucially, players do not treat missing camera footage in Testing Lab C (`ST-06`) or IDF Closet 4 (`ST-07`) as falsehoods; statements without contradicting or verifying forensic records are properly tagged **UNVERIFIED (PLAUSIBLE)**. Elena Rostova is the **sole suspect with a demonstrably perjured alibi**.

#### Hints & Penalties
- **Hint 1 (90s, -10 pts):** "Check the cafeteria physical security logs in `FACT-D`. Did anyone actually enter the cafeteria during the breach window?"
- **Hint 2 (Optional, -20 pts):** "Examine `FACT-C` and `FACT-E`. Who holds the cryptographic key authorized to push to branch `hotfix-critical`?"
- **Final Nudge (Optional, -30 pts):** "Elena Rostova's statement `ST-04` is a complete fabrication. She was in the Vault using terminal `DC-V-01` to sign commit `#4091`."

#### Validation & Scoring
- Accurate tagging of all 7 suspect statements: **60 base points** (~8.57 pts each: rounded to 8 pts for 6 tags, 12 pts for the perjured statement).
- Identification of the perjured alibi (`ST-04` - Elena Rostova) with contradicting fact (`FACT-D`): **40 base points**.
- Deductions: 0 pts for 1st submission; -15 pts for 2nd submission (if incorrect); -30 pts for 3rd and each subsequent incorrect submission; clue penalties deducted; round floor bounded at 0.

---

### Round 3: BLACK BOX
- **Theme:** Service Mesh Access Control & Empirical Experimentation.
- **Core Mechanic:** The attacker established an internal network proxy into the administration service mesh. The security gateway operates under an unknown, deterministic rule table. Teams are allocated an approved budget of **5 experiment tokens** (updated from legacy 4-token draft in accordance with fixed stakeholder decisions) to configure and transmit test probe packets (Origin Subnet, Protocol, Destination Zone, Header Clearance) to discover the hidden rule and identify which suspect could have pivoted into `VLAN-CORE-ADMIN`.

#### The Hidden Access-Control Rule Table (Server-Authoritative Truth)
The gateway evaluates inbound traffic sequentially according to the following deterministic rules:

```
RULE 1: IF Destination == 'VLAN-DEV-SANDBOX' -> PERMIT (Sandbox is open to all internal subnets and protocols)
RULE 2: IF Origin == 'VLAN-TESTING-LAB' -> DROP (Zone isolated by default; untrusted source subnet)
RULE 3: IF Destination == 'VLAN-CORE-ADMIN':
          IF Protocol == 'SSH_TUNNEL' -> DROP (SSH protocol disallowed on core administrative gateway)
          IF Protocol == 'GRPC_TLS':
            IF Origin in ['VLAN-ALPHA', 'VLAN-BETA'] -> PERMIT (Permitted only from privileged internal subnets)
            ELSE -> DROP (Untrusted origin for TLS tunneling)
          IF Protocol == 'RAW_TCP':
            IF HeaderClearance >= Level 4 -> PERMIT (Requires administrative master clearance)
            ELSE -> DROP (Clearance violation)
RULE 4: DEFAULT -> DROP (All unhandled egress/ingress dropped)
```

#### Deterministic Server Evaluation Function (TypeScript Specification)
```typescript
interface ProbeVector {
  originSubnet: 'VLAN-ALPHA' | 'VLAN-BETA' | 'VLAN-GAMMA' | 'VLAN-TESTING-LAB';
  protocol: 'GRPC_TLS' | 'RAW_TCP' | 'SSH_TUNNEL';
  destinationZone: 'VLAN-CORE-ADMIN' | 'VLAN-DEV-SANDBOX' | 'VLAN-CORP-DESKTOP';
  clearanceHeader: 'LEVEL_2' | 'LEVEL_3' | 'LEVEL_4';
}

interface ProbeResult {
  verdict: 'PERMITTED' | 'DENIED';
  statusCode: string;
  telemetryTrace: {
    latencyMs: number;
    hopCount: number;
    ingressNode: string;
    egressNode: string;
    logMessage: string;
  };
}

function evaluateGatewayProbe(probe: ProbeVector): ProbeResult {
  // Rule 1: Dev Sandbox open destination
  if (probe.destinationZone === 'VLAN-DEV-SANDBOX') {
    return {
      verdict: 'PERMITTED',
      statusCode: 'PERMIT_DEV_OPEN',
      telemetryTrace: {
        latencyMs: 8,
        hopCount: 1,
        ingressNode: `INGRESS-GW-${probe.originSubnet.replace('VLAN-', '')}`,
        egressNode: 'DEV-SANDBOX-ROUTER',
        logMessage: 'Sandbox ingress permitted: unrestricted test zone.',
      },
    };
  }

  // Rule 2: Testing lab origin isolation
  if (probe.originSubnet === 'VLAN-TESTING-LAB') {
    return {
      verdict: 'DENIED',
      statusCode: 'DENIED: UNTRUSTED_SOURCE_SUBNET',
      telemetryTrace: {
        latencyMs: 2,
        hopCount: 0,
        ingressNode: 'INGRESS-FILTER',
        egressNode: 'NONE',
        logMessage: 'DENIED: UNTRUSTED_SOURCE_SUBNET [VLAN-TESTING-LAB traffic quarantined].',
      },
    };
  }

  // Rule 3: Core Administrative Zone
  if (probe.destinationZone === 'VLAN-CORE-ADMIN') {
    if (probe.protocol === 'SSH_TUNNEL') {
      return {
        verdict: 'DENIED',
        statusCode: 'DENIED: GATEWAY_PROTOCOL_FILTER',
        telemetryTrace: {
          latencyMs: 4,
          hopCount: 1,
          ingressNode: `INGRESS-GW-${probe.originSubnet.replace('VLAN-', '')}`,
          egressNode: 'CORE-FILTER',
          logMessage: 'DENIED: GATEWAY_PROTOCOL_FILTER [Protocol SSH_TUNNEL rejected on CORE_ADMIN ingress].',
        },
      };
    }

    if (probe.protocol === 'GRPC_TLS') {
      if (probe.originSubnet === 'VLAN-ALPHA' || probe.originSubnet === 'VLAN-BETA') {
        return {
          verdict: 'PERMITTED',
          statusCode: 'PERMIT_PRIVILEGED_MESH',
          telemetryTrace: {
            latencyMs: 14,
            hopCount: 3,
            ingressNode: `INGRESS-GW-${probe.originSubnet.replace('VLAN-', '')}`,
            egressNode: 'HSM-CORE-MESH',
            logMessage: 'TLS handshake verified. 3-hop proxy tunnel established into VLAN-CORE-ADMIN.',
          },
        };
      } else {
        return {
          verdict: 'DENIED',
          statusCode: 'DENIED: UNTRUSTED_SOURCE_SUBNET',
          telemetryTrace: {
            latencyMs: 5,
            hopCount: 1,
            ingressNode: `INGRESS-GW-${probe.originSubnet.replace('VLAN-', '')}`,
            egressNode: 'CORE-FILTER',
            logMessage: 'DENIED: UNTRUSTED_SOURCE_SUBNET [Origin subnet lacks mesh routing privilege].',
          },
        };
      }
    }

    if (probe.protocol === 'RAW_TCP') {
      if (probe.clearanceHeader === 'LEVEL_4') {
        return {
          verdict: 'PERMITTED',
          statusCode: 'PERMIT_LEVEL4_AUTH',
          telemetryTrace: {
            latencyMs: 11,
            hopCount: 2,
            ingressNode: `INGRESS-GW-${probe.originSubnet.replace('VLAN-', '')}`,
            egressNode: 'HSM-CORE-MESH',
            logMessage: 'Direct TCP socket accepted: Level 4 master authorization header validated.',
          },
        };
      } else {
        return {
          verdict: 'DENIED',
          statusCode: 'DENIED: INSUFFICIENT_SECURITY_CLEARANCE',
          telemetryTrace: {
            latencyMs: 3,
            hopCount: 1,
            ingressNode: `INGRESS-GW-${probe.originSubnet.replace('VLAN-', '')}`,
            egressNode: 'CORE-AUTH-FILTER',
            logMessage: 'DENIED: INSUFFICIENT_SECURITY_CLEARANCE [RAW_TCP requires Clearance >= 4 on CORE_ADMIN].',
          },
        };
      }
    }
  }

  // Rule 4: Default Drop
  return {
    verdict: 'DENIED',
    statusCode: 'DENIED: DEFAULT_ROUTE_DROP',
    telemetryTrace: {
      latencyMs: 2,
      hopCount: 0,
      ingressNode: 'DEFAULT-EGRESS',
      egressNode: 'NONE',
      logMessage: 'DENIED: DEFAULT_ROUTE_DROP [Unhandled routing vector dropped].',
    },
  };
}
```

#### Competing Hypotheses Presented to Players
1. **Hypothesis 1:** *"Traffic to `VLAN-CORE-ADMIN` requires an origin on `VLAN-ALPHA` regardless of protocol."*
2. **Hypothesis 2 [CORRECT]:** *"Traffic to `VLAN-CORE-ADMIN` permits `GRPC_TLS` from privileged internal subnets (Alpha/Beta), drops `SSH_TUNNEL` regardless of origin, and requires Level 4 clearance for `RAW_TCP`."*
3. **Hypothesis 3:** *"Any packet carrying a Level 4 clearance header is unconditionally permitted to any destination regardless of protocol or origin."*

#### Approved Five-Probe Experiment Plan & Proof of Uniqueness

| Probe ID | Origin Subnet | Protocol | Destination Zone | Clearance Header | Expected Result | Telemetry Revealed to Players | Hypotheses Eliminated | Analytical Purpose & Non-Redundancy | Token Cost & Deduplication |
|---|---|---|---|---|---|---|---|---|---|
| `PROBE-01` | `VLAN-ALPHA` | `SSH_TUNNEL` | `VLAN-CORE-ADMIN` | `LEVEL_4` | **DENIED** | `DENIED: GATEWAY_PROTOCOL_FILTER [Protocol SSH_TUNNEL rejected on CORE_ADMIN ingress]` | **Eliminates Hypothesis 1 & Hypothesis 3** | **Critical Falsification:** Originating from Alpha does not guarantee access (disproves H1); carrying Level 4 does not override protocol blocks (disproves H3). | Consumes 1 token; repeat requests return cached trace at 0 token cost. |
| `PROBE-02` | `VLAN-ALPHA` | `GRPC_TLS` | `VLAN-CORE-ADMIN` | `LEVEL_3` | **PERMITTED** | `PERMITTED [Latency: 14ms \| Hops: 3 \| Route: INGRESS_GW_ALPHA -> PROXY_MESH -> CORE_ADMIN]` | **Falsifies H3 clearance requirement; supports H2** | **Protocol Verification:** Confirms `GRPC_TLS` successfully traverses the gateway into `CORE-ADMIN` with 3 hops even with Level 3 header. | Consumes 1 token; cached on replay. |
| `PROBE-03` | `VLAN-BETA` | `GRPC_TLS` | `VLAN-CORE-ADMIN` | `LEVEL_3` | **PERMITTED** | `PERMITTED [Latency: 14ms \| Hops: 3 \| Route: INGRESS_GW_BETA -> PROXY_MESH -> CORE_ADMIN]` | **Falsifies H1 Alpha-only claim; proves H2 multi-subnet privileged access** | **Scope Expansion:** Proves Beta also has mesh transit rights, directly corroborating H2 ("privileged internal subnets") and disproving H1's Alpha-only assumption. | Consumes 1 token; cached on replay. |
| `PROBE-04` | `VLAN-GAMMA` | `RAW_TCP` | `VLAN-CORE-ADMIN` | `LEVEL_3` | **DENIED** | `DENIED: INSUFFICIENT_SECURITY_CLEARANCE [RAW_TCP requires Clearance >= 4 on CORE_ADMIN]` | **Supports H2 clearance threshold; refutes unconstrained TCP** | **Clearance Gate Verification:** Proves `RAW_TCP` requires Level 4 clearance, testing lower bound. | Consumes 1 token; cached on replay. |
| `PROBE-05` | `VLAN-GAMMA` | `RAW_TCP` | `VLAN-CORE-ADMIN` | `LEVEL_4` | **PERMITTED** | `PERMITTED [Latency: 11ms \| Hops: 2 \| Route: INGRESS_GW_GAMMA -> CORE_ADMIN]` | **Confirms H2 Level 4 TCP bypass; proves Gamma can reach Core under Level 4** | **Boundary Confirmation:** Completes the proof for H2 by demonstrating Level 4 elevates `RAW_TCP` from unprivileged subnet Gamma. | Consumes 1 token; cached on replay. |

#### Proof of Unique Hypothesis Identification
- **Probe 1** immediately eliminates Hypothesis 1 (Alpha origin alone is insufficient) and Hypothesis 3 (Level 4 header cannot force an SSH tunnel through).
- **Probe 2 & 3** establish that `GRPC_TLS` succeeds from both Alpha and Beta, directly supporting Hypothesis 2.
- **Probe 4 & 5** establish the precise threshold for `RAW_TCP` (Level 3 is rejected; Level 4 is permitted).
- **Result:** Hypothesis 2 is **uniquely confirmed** and all alternate hypotheses are conclusively eliminated without ambiguity or leftover contradictions.

#### Suspect Linkage & Exploit Path
Elena Rostova originated from `VLAN-ALPHA` and possessed Level 4 clearance. She deployed a container backdoor that established a 3-hop `GRPC_TLS` proxy chain into `VLAN-CORE-ADMIN`. Kaelen Cross attempted an `SSH_TUNNEL` from Beta (which failed per `PROBE-01`).

#### Team-Shared Budget & Concurrency Enforcement
1. **Shared Team Token Counter:** The 5-token budget is shared across all teammates in the squad.
2. **Server Concurrency Guard:** Token decrements are executed inside an atomic transaction on `Submission.metadata` (`experimentTokens: 5 -> 0`). If two teammates click simultaneously when 1 token remains, the second transaction detects `experimentTokens <= 0` and is safely rejected with HTTP 400 (`EXPERIMENT_BUDGET_EXHAUSTED`).
3. **Idempotent Probing:** Submitting an identical probe vector already present in `Submission.metadata.probeLog` returns the existing result without consuming an additional token.
4. **Anti-Leakage Guarantee:** The rule table and server evaluation function never leave the server. Clients receive only the formatted `ProbeResult` telemetry.

#### Hints & Penalties
- **Hint 1 (90s, -10 pts):** "Try sending an `SSH_TUNNEL` probe from `VLAN-ALPHA` to `VLAN-CORE-ADMIN`. Does originating from Alpha guarantee access?"
- **Hint 2 (Optional, -20 pts):** "Compare `GRPC_TLS` against `RAW_TCP` with Level 3 versus Level 4 clearance headers."
- **Final Nudge (Optional, -30 pts):** "The correct rule is Hypothesis 2: `SSH_TUNNEL` is blocked everywhere; `GRPC_TLS` is permitted from privileged subnets."

#### Validation & Scoring
- Selecting correct Hypothesis (Hypothesis 2): **60 base points**.
- Identifying the operative whose credentials satisfied the `CORE_ADMIN` rule (Elena Rostova): **40 base points**.
- Deductions: 0 pts for 1st submission; -15 pts for 2nd submission (if incorrect); -30 pts for 3rd and each subsequent incorrect submission; clue penalties deducted; round floor bounded at 0.

---

### Round 4: CHAIN REACTION
- **Theme:** Hardware Security Module Tampering & Causal Reconstruction.
- **Core Mechanic:** Players are presented with 10 forensic event nodes. They must connect the nodes using directed causal arrows on an interactive graph canvas to map the exact causal attack chain from initial console login to final key extraction, while filtering out three seductive correlation distractors.

#### Causal Graph Nodes
- `NODE-01`: **Data Center Vault Terminal Login** (Elena Rostova authenticates at `DC-V-01` at 02:44 UTC).
- `NODE-02`: **Physical JTAG Connector Attached** (JTAG interface clipped onto HSM board in Rack DC-04 at 02:46 UTC).
- `NODE-03`: **Custom Firmware v3.4 Flashed** (Bootloader overwritten at 1200 MHz bus clock at 02:48 UTC).
- `NODE-04`: **Bus Timing Alteration** (Memory encryption bypass triggered on crypto accelerator at 02:51 UTC).
- `NODE-05`: **Poisoned Commit #4091 Pushed** (Container hook injected into `hotfix-critical` at 02:56 UTC).
- `NODE-06`: **GRPC Reverse Tunnel Established** (Container backdoor connects to unencrypted HSM bus buffer at 02:58 UTC).
- `NODE-07`: **Master Key ED25519 Extracted** (Private platform signing key copied from bus buffer at 03:01 UTC).
- `NODE-D1` [Distractor]: **IDF-4 Ground Fault Power Surge** (Breaker trip caused by Zara Sterling at 02:44 UTC).
- `NODE-D2` [Distractor]: **Testing Lab Database Vacuum** (Silas Vane cron job at 03:10 UTC).
- `NODE-D3` [Distractor]: **East Wing Switch Latency Spike** (Transient backup jitter at 02:38 UTC).

#### Valid Directed Causal Graph
```
           ┌────────────────────────────────────────┐
           │ NODE-01: Terminal Login (02:44 UTC)    │
           └───────┬────────────────────────┬───────┘
                   │                        │
       [Physical Causal Branch]  [Software Causal Branch]
                   │                        │
                   ▼                        ▼
┌─────────────────────────────────┐   ┌────────────────────────────────┐
│ NODE-02: JTAG Attached (02:46)  │   │ NODE-05: Poisoned Commit (02:56)│
└──────────────────┬──────────────┘   └────────────────┬───────────────┘
                   │                                   │
                   ▼                                   │
┌─────────────────────────────────┐                    │
│ NODE-03: Firmware v3.4 (02:48)  │                    │
└──────────────────┬──────────────┘                    │
                   │                                   │
                   ▼                                   │
┌─────────────────────────────────┐                    │
│ NODE-04: Bus Encryption Bypassed│                    │
│          (02:51 UTC)            │                    │
└──────────────────┬──────────────┘                    │
                   │                                   │
                   └───────────────┬───────────────────┘
                                   │
                         [Causal Convergence]
                                   │
                                   ▼
              ┌────────────────────────────────────────┐
              │ NODE-06: Reverse Proxy Connects to Bus │
              │          (02:58 UTC)                   │
              └────────────────────┬───────────────────┘
                                   │
                                   ▼
              ┌────────────────────────────────────────┐
              │ NODE-07: Master Key Extracted (03:01)  │
              └────────────────────────────────────────┘
```

#### Chronological Fallacy Traps (Distractors)
- `NODE-D1` (IDF-4 Surge): Happened at 02:44 UTC—the exact same minute as `NODE-01`. However, circuit telemetry proves the breaker was localized to lighting in IDF-4. Connecting `NODE-D1 -> NODE-03` is a classic *post hoc ergo propter hoc* fallacy.
- `NODE-D2` (DB Vacuum): Happened at 03:10 UTC. Occurred after the key was already extracted (`03:01 UTC`); it cannot be a cause.
- `NODE-D3` (Switch Jitter): Preceded the breach at 02:38 UTC; unrelated background traffic.

#### Hints & Penalties
- **Hint 1 (90s, -10 pts):** "Beware of events that occurred at the same time but in completely different electrical circuits. Did the IDF-4 closet power supply actually power the Data Center Vault racks?"
- **Hint 2 (Optional, -20 pts):** "The attack relies on two independent causal branches—one physical (hardware tampering) and one logical (CI/CD container)—converging at the reverse proxy."
- **Final Nudge (Optional, -30 pts):** "Connect `NODE-01` to both `NODE-02` (physical) and `NODE-05` (logical). Both paths meet at `NODE-06`, which directly leads to `NODE-07`."

#### Validation & Scoring
- Each correct causal link placed (7 required edges): **10 base points** (70 pts max).
- Successfully excluding all three distractor nodes: **30 base points**.
- Deductions: 0 pts for 1st submission; -15 pts for 2nd submission (if incorrect); -30 pts for 3rd and each subsequent incorrect submission; clue penalties deducted; floor bounded at 0.

---

### Round 5: THE PERFECT ACCUSATION
- **Theme:** Final Syndicate Handshake & The Specter Conviction.
- **Core Mechanic:** The climax of the investigation. The team selects the primary culprit from the seven suspects AND constructs a complete **Four-Pillar Evidentiary Indictment** by assigning four specific evidence cards into dedicated evidentiary slots:
  - `Slot 1: Means` (Clearance, physical access, signing capability)
  - `Slot 2: Motive & Syndicate Destination` (Financial link, escrow destination, cipher suite)
  - `Slot 3: Opportunity & Timeline Proof` (Disproven alibi, active terminal session)
  - `Slot 4: Technical Execution Mechanism` (Firmware override, proxy tunnel, bus extraction)

#### Suspect Selection
- Accused: **Elena Rostova (`SUSPECT-04`)**

#### Available Evidence Cards (8 Cards: 4 Valid Pillars + 4 Plausible Distractors)
1. `PILLAR-MEANS` [CORRECT]: *Level 4 Biometric Bypass & ED25519-MASTER Authority* — "Validates that only two personnel held deploy authority; Dr. Vance was under continuous SOC observation."
2. `PILLAR-MOTIVE` [CORRECT]: *Swiss Escrow Syndicate Contract ESCROW-CH-994* — "Confirms outbound burst telemetry encrypted with ChaCha20-Poly1305 directed to offshore vault registered to Rostova's private ledger."
3. `PILLAR-OPPORTUNITY` [CORRECT]: *DC-V-01 Terminal Forensics & Demolished Cafeteria Alibi* — "Proves active biometric session on terminal DC-V-01 through 02:58 UTC while cafeteria turnstiles remained empty."
4. `PILLAR-MECHANISM` [CORRECT]: *JTAG v3.4 Custom Firmware & GRPC_TLS Lateral Proxy* — "Proves the physical bus timing bypass matched Rostova's custom code flashed via direct hardware interface."
5. `PILLAR-DIS-01` [Distractor - Means]: *Database DBA Superuser Token* (Belongs to Silas Vane; irrelevant to hypervisor/HSM).
6. `PILLAR-DIS-02` [Distractor - Motive]: *Cyprus Escrow Account ESCROW-CY-488* (Decoy link associated with Marcus Thorne's relative; unused during exfiltration).
7. `PILLAR-DIS-03` [Distractor - Opportunity]: *Wiring Closet IDF-4 Ground Fault Log* (Zara Sterling's optical maintenance).
8. `PILLAR-DIS-04` [Distractor - Mechanism]: *SSH Tunneling through Sandbox VLAN* (Kaelen Cross's diagnostic attempt; blocked by firewall).

#### Evidentiary Sufficiency Rule
Selecting Elena Rostova alone without the correct four pillars is legally insufficient and earns only **30 points** (an uncorroborated warrant). Accusing an innocent suspect (e.g. Marcus Thorne) earns **0 points** regardless of cards selected. Full conviction requires:
`Elena Rostova + PILLAR-MEANS + PILLAR-MOTIVE + PILLAR-OPPORTUNITY + PILLAR-MECHANISM = 100 points`.

#### Hints & Penalties
- **Hint 1 (90s, -10 pts):** "Review the escrow telemetry from Round 3 and the narrative bible. Which offshore jurisdiction and cipher suite was used: Cyprus (AES-256) or Switzerland (ChaCha20)?"
- **Hint 2 (Optional, -20 pts):** "An uncorroborated accusation will be dismissed by the magistrate. You must provide all four pillars: Means, Motive, Opportunity, and Mechanism."
- **Final Nudge (Optional, -30 pts):** "The culprit is Elena Rostova. Assign Cards 1, 2, 3, and 4 to the respective indictment slots."

#### Validation, Scoring & Edge-Case Rules
- **Correct Culprit Selected (Elena Rostova):** **30 raw points**.
- **Correct Pillar Cards Assigned:** **17.5 raw points per correct card** assigned to its proper slot (up to 70 points for all 4 correct pillars).
- **Wrong Suspect Accused:** Accusing an innocent suspect (e.g., Marcus Thorne) awards **0 raw points** for the entire warrant submission, regardless of which evidence cards are attached. The legal warrant is dismissed outright.
- **Incomplete Proofs (Partial Credit):** Selecting Elena Rostova with $N < 4$ valid pillars awards $30 + (N \times 17.5)$ raw points (e.g., Elena Rostova + 2 valid cards = $30 + 35 = 65.0\text{ raw points}$).
- **Duplicate Evidence IDs:** Submissions containing duplicate card IDs across different slots are rejected by the API with HTTP 400 (`DUPLICATE_PILLAR_CARD`) without consuming an attempt or penalizing points; or if parsed, each unique card scores at most once in its matching slot.
- **Invalid Pillar Assignments:** Assigning a distractor card (e.g., `PILLAR-DIS-01`) or placing a valid card in the wrong slot awards **0 points** for that slot.
- **Malformed Payloads:** Submissions with missing fields, invalid IDs, or extra unrecognized parameters fail schema validation and return HTTP 400 (`INVALID_PAYLOAD`), incurring 0 score change and 0 attempt deduction.
- **Deductions:** 0 pts for 1st submission; -15 pts for 2nd submission (if incorrect); -30 pts for 3rd and each subsequent incorrect submission; clue penalties deducted; floor bounded at 0.

---

## 4. Clue System & Progressive Assistance

### 4.1 Clue Architecture
Every round features a dedicated three-tier clue ladder designed to support struggling teams without spoiling the investigative discovery.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            ROUND TIMER (120 SECONDS)                        │
└─────────────────────────────────────────────────────────────────────────────┘
  0s ──────────────────────── 90s ──────────────────────── 120s
   [LOCKED INVESTIGATION]       ▲ [CLUE 1 UNLOCKED]          ▲ [ROUND EXPIRES]
                                │ (Team-Shared: -10 pts)
                                │
                                ├──► [CLUE 2 UNLOCKED] (Team-Shared: -20 pts)
                                │
                                └──► [FINAL NUDGE] (Team-Shared: -30 pts)
```

### 4.2 Core Clue Rules
1. **Team-Shared State:** Clues are shared across the entire team squad. When any teammate unlocks a clue, it is unlocked immediately for all team members. Exactly one shared penalty is incurred per clue tier per team.
2. **Server-Gated Timing:** Clues remain strictly locked until `elapsedRoundTime >= 90 seconds`. The server enforces this cutoff using `session.challengeStartTime`; any client request received before $T + 90\text{s}$ is rejected with HTTP 400 (`CLUE_LOCKED_UNTIL_90S`).
3. **Optional Activation:** Clues are never forced onto players. A glowing HUD indicator alerts teams that a clue is available. Any team member can click **UNLOCK CLUE**.
4. **Sequential Clue Progression:**
   - **Hint 1:** Available at $T \ge 90\text{s}$; incurs **-10 points** penalty.
   - **Hint 2:** Requires Hint 1 unlocked first; incurs **-20 points** penalty (cumulative -30 points).
   - **Final Nudge:** Requires Hint 2 unlocked first; incurs **-30 points** penalty (cumulative -60 points).
   - *Total maximum clue penalty per round:* **60 points**.
5. **Idempotency Guarantee:** If teammate A unlocks Clue 1, and teammate B simultaneously clicks unlock, teammate B receives the cached clue text with **zero additional point deduction**.
6. **Score Floor Protection:** Clue penalties are subtracted from the round's earned score, but the round score is bounded:
   $$\text{RoundScore} = \text{clamp}(\text{RawPoints} - \text{CluePenalties} - \text{AttemptPenalties}, 0, 100)$$
   A team's score can never drop below zero for any round.
7. **Round-End Cutoff:** No clue can be requested or unlocked once a round has reached `ROUND_LOCKED`, `QUESTION_LOCKED`, `RESULTS`, or `ENDED`.

### 4.3 Technical Concurrency Strategy & Operational Flow for Team-Shared Clues

#### Technical Concurrency Analysis
In the current architecture, team and player state is stored in polymorphic JSON columns (`Submission.metadata`). In standard relational databases and Prisma ORM, JSON columns lack field-level partial-key locking. If two teammates submit a clue unlock request simultaneously, a classic read-modify-write race condition can occur:
- Both requests read `metadata.cluesUnlocked = []`.
- Both requests calculate a 10-point deduction.
- Both write back `metadata.cluePenalty = 10` or overwrite each other, potentially causing duplicate penalty charges, desynchronized clue indices, or lost updates.

#### Chosen Concurrency Strategy
To guarantee absolute concurrency safety and idempotency, the server employs a **Prisma Interactive Transaction with Row-Level Locking** (`prisma.$transaction`) combined with an in-memory per-team mutex queue:
1. **Interactive Transaction:** The clue unlock operation executes inside `prisma.$transaction(async (tx) => { ... })`.
2. **Row-Level Lock:** The transaction queries the team's active `Submission` record using raw SQL `SELECT * FROM "Submission" WHERE "id" = $1 FOR UPDATE`, acquiring an exclusive row-level lock for the duration of the transaction.
3. **Optimistic Version Counter:** Alternatively, for database engines where raw locking is restricted, a monotonic integer column or metadata version counter (`metadata.version`) is incremented atomically; if a concurrent write occurs, the second transaction retries or returns the freshly committed cached state.

#### Eight-Stage Operational Flow for Clue Requests
```
Client (Teammate A)       Server Route (/witness-clue)      Prisma DB ($transaction)     Socket.IO Team Room
     │                                │                                │                         │
     │── 1. POST witness-clue ───────►│                                │                         │
     │   (sessionCode, chalId, index) │                                │                         │
     │                                │── 2. Authenticate & Resolve ──►│                         │
     │                                │      (SessionPlayer -> TeamId) │                         │
     │                                │── 3. Validate T >= 90s         │                         │
     │                                │      (vs challengeStartTime)   │                         │
     │                                │                                │                         │
     │                                │── 4. Begin tx & Lock Row ─────►│                         │
     │                                │   (SELECT ... FOR UPDATE)      │                         │
     │                                │── 5. Check Idempotency:        │                         │
     │                                │      Is clue already in        │                         │
     │                                │      metadata.cluesUnlocked?   │                         │
     │                                │      [YES -> Return Cached 0]  │                         │
     │                                │      [NO  -> Proceed to 6]     │                         │
     │                                │── 6. Append clue index,        │                         │
     │                                │      deduct penalty, commit ──►│                         │
     │                                │                                │                         │
     │◄── 7. HTTP 200 OK (Clue Text) ─│                                │                         │
     │                                │── 8. Emit witness_clue_unlocked ────────────────────────►│
     │                                │      (Broadcast clue text & penalty to entire team)      │
```
1. **Step 1 (Client Request):** A player clicks "UNLOCK CLUE" on Screen 9. The client transmits `POST /api/sessions/:code/witness-clue` with `{ challengeId, clueIndex }` and bearer token.
2. **Step 2 (Authentication & Team Resolution):** The server verifies the player's session token and resolves the player's active `teamId` via `resolvePlayerSession()`.
3. **Step 3 (Timing Validation):** The server compares the current timestamp against `Session.challengeStartTime`. If $\text{elapsedTime} < 90\text{s}$, the request is rejected with HTTP 400 (`CLUE_LOCKED_UNTIL_90S`).
4. **Step 4 (Atomic Concurrency Lock):** The server acquires an exclusive lock on the team's active `Submission` row within `prisma.$transaction`.
5. **Step 5 (Idempotency Inspection):** The server inspects `Submission.metadata.cluesUnlocked`. If the requested `clueIndex` is already recorded (e.g., teammate B unlocked it 200ms prior), the server releases the lock, bypasses deductions, and immediately returns the cached clue payload with `penaltyDeducted: 0`.
6. **Step 6 (Atomic State Mutation):** If not yet unlocked, the server validates sequential order ($n = 0$, or $n-1$ already unlocked), appends `clueIndex` to `cluesUnlocked`, adds the tier penalty (-10, -20, or -30) to `cluePenalty`, records `unlockedBy: player.name`, and commits the transaction atomically.
7. **Step 7 (Authoritative HTTP Response):** The initiating client receives `HTTP 200 OK` containing `{ success: true, clueIndex, clueText, penaltyDeducted, totalCluePenalty, unlockedBy }`.
8. **Step 8 (Team Broadcast & Reconnect Recovery):** The server broadcasts `witness_clue_unlocked` to the team-isolated room `session:${roomCode}:team:${teamId}`. All squad members' HUDs slide open with the clue and deduction indicator. Reconnecting or late-joining players calling `GET /api/sessions/:code/witness-state` receive the authoritative `cluesUnlocked` array, reconstructing identical HUD state.

---

## 5. Scoring Model, Tie-Breakers & Worked Examples

### 5.1 Authoritative Scoring Formula
Each round has a strict maximum score cap of **100 points**. In accordance with approved stakeholder decisions:
- **Speed Bonus Disabled:** The speed bonus is **disabled for the initial release** to ensure pure analytical deduction without encouraging rushed guessing. Speed bonus is set to 0 across all active scoring formulas and worked examples (deferred to a future release).
- **Round Score Bounds:** Each round is bounded between a floor of 0 and a ceiling of 100 points.
- **Tournament Cumulative Maximum:** Across all five rounds, the maximum possible tournament score is strictly **500 points**.

#### The Approved Scoring Formula
$$\text{RoundScore} = \text{clamp}\left(\text{RawPoints} - \text{CluePenalties} - \text{AttemptPenalties}, 0, 100\right)$$

Where $\text{clamp}(x, 0, 100) = \max(0, \min(100, x))$.

#### Component Definitions
1. **Raw Puzzle Points ($\text{RawPoints}$):**
   - Maximum 100 points per round for an exhaustive, complete solution.
   - Partial credit is awarded for validated independent sub-goals:
     - **Round 1 (TIME FRACTURE):** 50 pts for correct chronological sequence + 50 pts for identifying fraudulent card `CARD-R1-04` with correct mismatch reason.
     - **Round 2 (THE LIAR PROTOCOL):** 60 pts for classifying all 7 suspect statements (8 pts per truthful/unverified statement, 12 pts for the lie) + 40 pts for identifying `ST-04` (Elena Rostova) with contradicting fact `FACT-D`.
     - **Round 3 (BLACK BOX):** 60 pts for selecting correct Hypothesis 2 + 40 pts for identifying operative Elena Rostova satisfying the gateway rule.
     - **Round 4 (CHAIN REACTION):** 70 pts for 7 correct directed causal links (10 pts each) + 30 pts for excluding all three distractors (`NODE-D1`, `NODE-D2`, `NODE-D3`).
     - **Round 5 (THE PERFECT ACCUSATION):** 30 pts for identifying culprit Elena Rostova + 70 pts for correctly assigning all 4 indictment pillars (17.5 pts per pillar card).

2. **Clue Penalties ($\text{CluePenalties}$):**
   - Team-shared deductions for unlocked hints (locked until $T \ge 90\text{s}$):
     - **Hint 1:** 10 points.
     - **Hint 2:** 20 points (cumulative 30 points).
     - **Final Nudge:** 30 points (cumulative 60 points).
   - Maximum clue penalty per round: **60 points**.
   - Repeated views or concurrent unlocks incur **zero additional deduction**.

3. **Cumulative Attempt Penalties ($\text{AttemptPenalties}$):**
   To balance rigorous deductive caution against excessive trial-and-error, attempt penalties follow a **cumulative per-incorrect-submission schedule**:
   - **First Submission:** 0 points deduction (no penalty on initial attempt).
   - **Second Submission, if incorrect:** −15 points.
   - **Third and Subsequent Incorrect Submissions:** −30 points per additional incorrect submission.
   - **Correct Submissions:** A correct submission incurs **zero** attempt penalty for itself.
   - **Idempotent Duplicate Retries:** Resubmitting an identical payload (or request with matching idempotency key) returns the cached evaluation and incurs **zero additional attempt penalty**.
   - **Numerical Summary:**
     - Solved on Attempt 1: **0 pts penalty**.
     - Failed Attempt 1, solved on Attempt 2: **−15 pts penalty**.
     - Failed Attempt 1, failed Attempt 2, solved on Attempt 3: **−45 pts penalty** (−15 + −30).
     - Failed Attempts 1, 2, 3, solved on Attempt 4: **−75 pts penalty** (−15 + −30 + −30).

4. **Speed Bonus ($\text{SpeedBonus}$):**
   - **DISABLED FOR INITIAL RELEASE:** Set to `0.0` points for all calculations.

5. **Round 5 Evidence Scoring Details & Edge Cases:**
   - **Culprit Selection:** Identifying Elena Rostova (`SUSPECT-04`) earns **30 raw points**. Accusing an innocent suspect earns **0 raw points** for the entire warrant submission, dismissing the accusation regardless of cards selected.
   - **Pillar Assignment:** Each of the 4 valid pillars (`PILLAR-MEANS`, `PILLAR-MOTIVE`, `PILLAR-OPPORTUNITY`, `PILLAR-MECHANISM`) assigned to its corresponding slot contributes **17.5 raw points** (70 points max).
   - **Incomplete Proofs (Partial Credit):** Selecting Elena Rostova with $N < 4$ valid pillars awards $30 + (N \times 17.5)$ raw points (e.g., Elena + 2 valid pillars = 65 raw points).
   - **Duplicate Evidence IDs:** Submissions containing duplicate card IDs across different slots are rejected by the API with HTTP 400 (`DUPLICATE_PILLAR_CARD`) without consuming an attempt or penalizing points; or if parsed, each unique card scores at most once in its matching slot.
   - **Invalid Pillar Assignments:** Assigning a distractor card (e.g., `PILLAR-DIS-01`) or placing a valid card in the wrong slot awards **0 points** for that slot.
   - **Malformed Payloads:** Submissions with missing fields, invalid IDs, or extra unrecognized parameters fail schema validation and return HTTP 400 (`INVALID_PAYLOAD`), incurring 0 score change and 0 attempt deduction.

### 5.2 Leaderboard Tie-Breaking Rules
When two or more teams finish with identical cumulative scores across the 5 rounds, ranks are authoritatively resolved using the following 5-tier tie-breaking hierarchy:
1. **Total Final Cumulative Score** (Highest tournament score wins).
2. **Total Raw Base Points** (Sum of unpenalized raw base points across all 5 rounds; rewards higher puzzle accuracy).
3. **Total Clues Unlocked** (Fewest hints requested across all 5 rounds wins).
4. **Total Incorrect Submission Attempts** (Fewest incorrect submissions wins).
5. **Earliest Final Submission Timestamp** (First team to lock the Round 5 indictment warrant in server time wins).

### 5.3 Recalculated Worked Scoring Examples

#### Scenario 1: Flawless First-Attempt Deduction (Fast Solve, No Hints)
- **Round:** Round 1 (TIME FRACTURE).
- **Elapsed Time:** 42 seconds.
- **Raw Points Earned:** 50 (timeline) + 50 (contradiction) = 100.0 pts.
- **Clue Penalty:** 0 pts (no hints requested).
- **Attempt Penalty:** 0 pts (solved on 1st submission).
- **Speed Bonus:** 0 pts (disabled for initial release).
- **Round Score:** $\text{clamp}(100.0 - 0 - 0, 0, 100) = \mathbf{100.0\text{ points}}$.

#### Scenario 2: Struggling Team Using All Three Hints
- **Round:** Round 2 (THE LIAR PROTOCOL).
- **Elapsed Time:** 112 seconds.
- **Clues Unlocked:** Hint 1 (-10), Hint 2 (-20), Final Nudge (-30). Total Clue Penalty = 60.0 pts.
- **Submission:** Correctly tags all 7 statements (60 pts) and flags Elena Rostova perjury (40 pts) on 1st submission.
- **Raw Points Earned:** 100.0 pts.
- **Attempt Penalty:** 0 pts (1st submission was correct).
- **Speed Bonus:** 0 pts (disabled).
- **Round Score:** $\text{clamp}(100.0 - 60.0 - 0, 0, 100) = \mathbf{40.0\text{ points}}$.

#### Scenario 3: Multiple Incorrect Attempts Before Solving
- **Round:** Round 3 (BLACK BOX).
- **Elapsed Time:** 104 seconds.
- **Attempt 1:** Submits Hypothesis 1 -> Failed (1st incorrect submission; 0 pts attempt penalty).
- **Attempt 2:** Submits Hypothesis 3 -> Failed (2nd incorrect submission; −15 pts attempt penalty staged).
- **Attempt 3:** Probes gateway with remaining tokens, correctly selects Hypothesis 2 (60 pts) and Elena Rostova (40 pts) -> Correct!
- **Raw Points Earned:** 100.0 pts.
- **Clues Unlocked:** Hint 1 unlocked at 92s (-10.0 pts).
- **Attempt Penalty:** Two prior incorrect submissions = $0 + 15 + 30 = \mathbf{-45.0\text{ pts}}$ total attempt penalty.
- **Total Deductions:** Clues (-10.0) + Attempts (-45.0) = -55.0 pts.
- **Speed Bonus:** 0 pts (disabled).
- **Round Score:** $\text{clamp}(100.0 - 10.0 - 45.0, 0, 100) = \mathbf{45.0\text{ points}}$.

#### Scenario 4: Timer Expiry with Partial Progress
- **Round:** Round 4 (CHAIN REACTION).
- **Elapsed Time:** 120 seconds (Timer expired).
- **Canvas State at Expiry:** 5 of 7 correct causal links connected (50 pts); all 3 distractors quarantined (30 pts).
- **Raw Points Earned:** 80.0 pts.
- **Clues Unlocked:** Hint 1 unlocked at 95s (-10.0 pts).
- **Attempt Penalty:** 0 pts (No prior failed submissions; auto-submitted on timer expiry).
- **Speed Bonus:** 0 pts (disabled).
- **Round Score:** $\text{clamp}(80.0 - 10.0 - 0, 0, 100) = \mathbf{70.0\text{ points}}$.
- *Progression Guarantee:* Team advances to Round 5 without elimination.

#### Scenario 5: Full 5-Round Playthrough Reaching CASE CLOSED
- **Round 1 (TIME FRACTURE):** Solved at 42s; Raw 100.0, Deductions 0, Speed 0 -> **100.0 pts**.
- **Round 2 (THE LIAR PROTOCOL):** Solved at 75s; Raw 100.0, Hint 1 (-10.0), Attempts 0, Speed 0 -> **90.0 pts**.
- **Round 3 (BLACK BOX):** Solved at 88s on Attempt 2 (1 prior failed submission: -15.0); Raw 100.0, Hints 0, Speed 0 -> **85.0 pts**.
- **Round 4 (CHAIN REACTION):** Timer expired at 120s; Raw 80.0 (partial credit), Hint 1 (-10.0), Attempts 0, Speed 0 -> **70.0 pts**.
- **Round 5 (THE PERFECT ACCUSATION):** Solved at 105s on Attempt 1; Culprit Elena Rostova (30.0 pts) + 3 of 4 pillars (52.5 pts) = 82.5 raw pts; Hint 1 (-10.0), Attempts 0, Speed 0 -> **72.5 pts**.
- **Cumulative Final Tournament Score:** $100.0 + 90.0 + 85.0 + 70.0 + 72.5 = \mathbf{417.5 / 500.0\text{ points}}$.
- **Outcome:** Terminal displays full **CASE CLOSED** screen, complete forensic narrative debrief, and official ranking on the final leaderboard.

---

## 6. Round Lifecycle & State Machine

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    THE WITNESS: SESSION STATE MACHINE                       │
└─────────────────────────────────────────────────────────────────────────────┘

       [LOBBY] ───────────────► [STARTING] (3s countdown)
                                    │
                                    ▼
       ┌────────────────► [ROUND_ACTIVE] ◄────────────────┐
       │                  (Timer: 120s)                    │
       │                   │          │                    │
  (Next Round)     [Solve] │          │ [Expire / Host]    │ (Unpause)
       │                   ▼          ▼                    │
       │            [ROUND_LOCKED] / [RESULTS]             │
       │                   │          │                    │
       │                   ▼          │                    │
       │            [STORY REVEAL] ◄──┘                    │
       │                   │                               │
       │                   ▼                               │
       ├────────────── [PAUSED] ───────────────────────────┘
       │            (Host Hold)
       │
       ▼ (After Round 5)
   [CASE CLOSED] ─────────────► [FINAL LEADERBOARD] ───────► [ENDED]
```

### 6.1 State Definitions & Lifecycle Rules
1. **LOBBY:** Squad formation, team member sync, case briefing read.
2. **ROUND_ACTIVE:** Active countdown timer ($T = 120\text{s}$). Interactive canvas unlocked. At $T = 90\text{s}$, Clue 1 unlocks. Real-time teammate synchronization active.
3. **ROUND_LOCKED:** Triggered immediately when:
   - The team solves the puzzle;
   - The countdown timer reaches 0; or
   - The Game Master manually ends the round via GM host controls.
   *Security enforcement:* Further submissions from players are rejected with HTTP 400 (`ROUND_NOT_ACTIVE`).
4. **RESULTS / STORY REVEAL:**
   - Displays round outcome (SUCCESS, PARTIAL, or TIME_EXPIRED).
   - Shows detailed score breakdown: base points, partial credit, clue deductions, and attempt penalties (speed bonus disabled for initial release).
   - Reveals the canonical forensic lead connecting to the next round.
5. **CASE CLOSED (Terminal Screen after Round 5):**
   - Unlocked regardless of whether Round 5 was won or lost.
   - Cinematic presentation of THE SPECTER's identity: Elena Rostova.
   - Full case debriefing: motive, JTAG hardware exploit, Swiss escrow details, and security remediation.
   - Comprehensive team performance audit: total score, rank, hints used, accuracy rate.
6. **FINAL LEADERBOARD:** Authoritative rankings across all teams with tie-break indicators.

---

## 7. UI/UX Blueprint & Wireframe Specifications

### 7.1 Design Tokens & Thematic Aesthetics
Adheres strictly to the existing TERMINAL cybercore design language:
- **Backgrounds:** `bg-slate-950` (#020617) canvas with subtle grid overlay; panels in `bg-slate-900/90` with backdrop blur (`backdrop-blur-md`).
- **Borders & Accents:** High-tech cyan borders (`border-cyan-500/30`), amber warnings (`amber-400`), emerald successes (`emerald-400`), and crimson alerts (`rose-500`).
- **Typography:**
  - Headers / Badges: Monospace cyber headers (`font-mono tracking-wider uppercase`).
  - Dossier / Story Body: High-legibility sans-serif (`Inter`, `system-ui`).
- **Interactive States:** Hover micro-glows (`shadow-[0_0_15px_rgba(6,182,212,0.25)]`), keyboard focus rings (`focus:ring-2 focus:ring-cyan-400 focus:outline-none`).
- **Accessibility:** Minimum touch target size $\ge 44 \times 44\text{px}$; full keyboard navigation support; high contrast ratio $\ge 4.5:1$ on all text.

---

### 7.2 Detailed Screen Blueprint (13 Screens & States)

#### Screen 1: Team Join & Case Briefing Modal
- **Layout:** Centered terminal window with glowing red classified badge: `TOP SECRET // LEVEL 4 CLEARANCE ONLY`.
- **Elements:**
  - Case Title: "OPERATION PHANTOM CORE: THE CITADEL BREACH".
  - Audio/Visual Telemetry: Animated audio waveform with ambient cyber hum.
  - Briefing Summary: 3-bullet overview of the incident at 02:44 UTC.
  - "DISMISS & PROCEED TO SQUAD LOBBY" primary button (`Tab` + `Enter` accessible).

#### Screen 2: Shared Squad Lobby
- **Layout:** Two-column tactical dispatch.
- **Left Column:** Squad roster card showing connected teammates, real-time presence indicators (green pulsating blip), and assigned detective handles.
- **Right Column:** Case file dossier index showing 5 locked case files and suspect list preview.
- **Footer:** "READY FOR DISPATCH" status toggle.

#### Screen 3: Round Introduction & Rules Overlay
- **Trigger:** Automatic 5-second splash at start of each round.
- **Content:** Round title (e.g. "ROUND 1: TIME FRACTURE"), primary objective, interaction instructions (e.g. "Drag event cards to arrange timeline; click contradiction"), and available time ($120\text{s}$).

#### Screen 4: Puzzle Interface 1 — TIME FRACTURE (Round 1)
- **Top Bar:** HUD with Timer ($120\text{s}$ countdown), Attempt Counter, and Clue Status Badge.
- **Main Canvas:**
  - Horizontal timeline track with 8 chronological target slots marked with timestamps.
  - Bottom card tray containing draggable forensic cards with grip handles.
  - Keyboard accessible: Number keys `1`–`8` select cards; Arrow keys move cards between slots; `Space` drops card.
- **Contradiction Drawer:** Expandable bottom panel: "SELECT CONTRADICTORY CARD & REASON".

#### Screen 5: Puzzle Interface 2 — THE LIAR PROTOCOL (Round 2)
- **Layout:** Split-view matrix.
- **Left Panel (Evidence Terminal):** 5 verified forensic facts with expandable telemetry snippets.
- **Right Panel (Testimony Grid):** 7 suspect statement cards. Each card features three tactical segmented buttons: `[TRUE]` (Emerald), `[FALSE]` (Rose), `[UNVERIFIED]` (Slate).
- **Accusation Banner:** "IDENTIFY PERJURED ALIBI" dropdown at base of screen.

#### Screen 6: Puzzle Interface 3 — BLACK BOX (Round 3)
- **Layout:** Interactive schematic of the security gateway router.
- **Control Deck:** 4 parameter selector wheels (Origin Subnet, Protocol, Destination Zone, Auth Header).
- **Action Button:** "TRANSMIT PROBE (Tokens Remaining: X/5)" glowing button.
- **Right Panel (Telemetry Readout):** Real-time CRT terminal stream printing server probe logs with simulated packet animation.
- **Bottom Panel:** Radio card selector for the 3 competing hypotheses.

#### Screen 7: Puzzle Interface 4 — CHAIN REACTION (Round 4)
- **Layout:** Full-screen nodal graph canvas.
- **Node Palette:** 10 draggable forensic nodes with connection anchor points.
- **Interaction:** Drag line from Node output port to Node input port to create directed arrow. Click arrow to sever connection.
- **Trash Bin / Quarantine Zone:** Dedicated drop zone to park distractor nodes.
- **Keyboard Support:** Node selection via number keys; `C` to initiate connect mode; `Delete` to sever selected edge.

#### Screen 8: Puzzle Interface 5 — THE PERFECT ACCUSATION (Round 5)
- **Layout:** Grand jury indictment board.
- **Top Panel:** Suspect Mugshot Selector (Carousel of 7 suspects with status badges).
- **Bottom Panel:** 4 Indictment Pillars with drop target slots:
  - `[ PILLAR 1: MEANS ]` (Requires Level 4 Biometric / ED25519-MASTER Authority card)
  - `[ PILLAR 2: MOTIVE ]` (Requires Swiss Escrow Syndicate Contract card)
  - `[ PILLAR 3: OPPORTUNITY ]` (Requires DC-V-01 Terminal Forensics / Cafeteria Alibi card)
  - `[ PILLAR 4: MECHANISM ]` (Requires JTAG v3.4 Firmware / GRPC Proxy card)
- **Right Drawer:** 8 draggable Evidence Cards (4 valid pillars + 4 plausible distractors).
- **Action Button:** "FILE FORMAL INDICTMENT WARRANT" (Prominent crimson CTA).

#### Screen 9: Clue Drawer / HUD Component (Locked & Unlocked States)
- **Locked State ($T < 90\text{s}$):** Sleek lock badge: `"CLUE PROTOCOL LOCKED (Available in XXs)"`.
- **Available State ($T \ge 90\text{s}$):** Pulsing amber button: `"CLUE AVAILABLE (-10 PTS) — CLICK TO REVEAL"`.
- **Unlocked State:** Slide-over tactical drawer displaying progressive hints with confirmed shared penalty receipt and teammate reveal indicator ("Unlocked by Kaelen — Shared with Squad").

#### Screen 10: Feedback Overlays (Wrong-Answer & Partial Credit)
- **Wrong Answer Banner:** Top slide-in crimson banner: `"DEDUCTION FAILED — Forensic contradiction remains. Attempt penalty applied (-15 pts). Attempts remaining: X"`.
- **Partial Credit Banner:** Amber banner: `"PARTIAL ADVANCEMENT — Timeline verified (50 pts), but contradiction unresolved"`.

#### Screen 11: Timer Warning & Expiry Dialog
- **Timer Warnings:**
  - $T \le 30\text{s}$: Timer font shifts from cyan to amber.
  - $T \le 10\text{s}$: Timer font shifts to crimson with rhythmic pulse and audio warning tick.
- **Timer Expiry Dialog:** Modal overlay: `"ROUND TIMEOUT EXPIRED — Gateway locked. Compiling current telemetry..."`. Disables inputs and transitions cleanly to Story Reveal.

#### Screen 12: Round Result & Story Reveal Transition Screen
- **Header:** "ROUND COMPLETE // FORENSIC SUMMARY".
- **Score Breakdown Card:** Clean tabular display of Base Score, Partial Credit, Clue Deductions, and Attempt Deductions (Speed Bonus disabled for initial release).
- **Story Reveal Window:** Atmospheric narrative terminal decrypting the canonical story lead into the next round.
- **Button:** "PROCEED TO NEXT PHASE".

#### Screen 13: CASE CLOSED & Final Leaderboard
- **Top Section:** Dramatic stamp: `CASE CLOSED // PERPETRATOR APPREHENDED`.
- **Culprit Showcase:** Elena Rostova mugshot, motive debrief, and recovered master key status.
- **Squad Performance Report:** Full game statistics (Cumulative Score, Final Rank, Total Clues, Deduction Accuracy).
- **Leaderboard View:** Top 10 squads displaying the 5-tier tie-breaking metrics (Cumulative Score, Raw Base Accuracy, Clues Unlocked, Incorrect Attempts, Final Submission Timestamp).
- **Host Control Bar (GM View):** Live GM broadcast controls (Advance All, Re-open Review, Export Audit XLSX).

---

## 8. Proposed Interaction Contracts & API Payloads

> **Note:** The following JSON schemas and event signatures represent proposed interaction contracts for implementation in a future phase. They are designed to integrate seamlessly into existing `sessions.ts` and `WitnessChallenge.tsx` patterns.

### 8.1 Round Configuration Schema (`Challenge.config`)

```json
{
  "caseTitle": "Operation Phantom Core",
  "roundNumber": 1,
  "mechanic": "TIME_FRACTURE",
  "timeLimit": 120,
  "basePoints": 100,
  "clueLadder": [
    { "index": 0, "unlockTimeSecs": 90, "penalty": 10, "text": "Cross-reference the clearance required by terminal DC-V-01 against suspect dossiers." },
    { "index": 1, "unlockTimeSecs": 90, "penalty": 20, "text": "Marcus Thorne only possesses Level 3 token credentials; DC-V-01 requires Level 4 biometric." },
    { "index": 2, "unlockTimeSecs": 90, "penalty": 30, "text": "Card CARD-R1-04 is fraudulent. The terminal required Level 4 biometric authentication." }
  ],
  "eventCards": [
    { "id": "CARD-R1-01", "timeText": "01:45 UTC", "timestamp": 105, "title": "DevOps Login", "desc": "Nadia Chen initiates terminal session in East Wing." },
    { "id": "CARD-R1-04", "timeText": "02:44 UTC", "timestamp": 164, "title": "Official Vault Log", "desc": "Terminal DC-V-01 records Marcus Thorne Level 3 login." }
  ],
  "validSequences": [
    ["CARD-R1-01", "CARD-R1-02", "CARD-R1-03", "CARD-R1-04", "CARD-R1-05", "CARD-R1-06", "CARD-R1-07", "CARD-R1-08"],
    ["CARD-R1-01", "CARD-R1-02", "CARD-R1-03", "CARD-R1-05", "CARD-R1-04", "CARD-R1-06", "CARD-R1-07", "CARD-R1-08"]
  ],
  "contradictoryCardId": "CARD-R1-04",
  "correctContradictionOption": "CLEARANCE_MISMATCH",
  "serverPrivate": {
    "secretCulpritId": "SUSPECT-04",
    "secretCulpritName": "Elena Rostova"
  }
}
```

### 8.2 Client Clue Request & Server Response

#### Request: `POST /api/sessions/:code/witness-clue`
```json
{
  "challengeId": "chal_witness_r1_01",
  "clueIndex": 0
}
```

#### Response: `HTTP 200 OK`
```json
{
  "success": true,
  "clueIndex": 0,
  "clueText": "Cross-reference the clearance required by terminal DC-V-01 against suspect dossiers.",
  "penaltyDeducted": 10,
  "totalCluePenalty": 10,
  "unlockedBy": "Kaelen Cross",
  "unlockedAt": 1729994800000
}
```

### 8.3 Round 1 Submission Payload & Validation Response

#### Request: `POST /api/sessions/active/submit`
```json
{
  "challengeId": "chal_witness_r1_01",
  "answer": {
    "mechanic": "TIME_FRACTURE",
    "timelineOrder": ["CARD-R1-01", "CARD-R1-02", "CARD-R1-03", "CARD-R1-04", "CARD-R1-05", "CARD-R1-06", "CARD-R1-07", "CARD-R1-08"],
    "flaggedContradictionCardId": "CARD-R1-04",
    "selectedContradictionReason": "CLEARANCE_MISMATCH"
  }
}
```

#### Response: `HTTP 200 OK`
```json
{
  "success": true,
  "isCorrect": true,
  "isPartial": false,
  "scoreBreakdown": {
    "baseEarned": 100,
    "timelineScore": 50,
    "contradictionScore": 50,
    "cluePenalty": -10,
    "attemptPenalty": 0,
    "speedBonus": 0,
    "finalRoundScore": 90.0
  },
  "revealText": "Telemetry confirms Elena Rostova used her Level 4 biometric bypass at the Data Center Vault terminal at exactly 02:44 UTC.",
  "isRoundComplete": true
}
```

### 8.4 Round 3 Experiment Probe Payload & Response

#### Request: `POST /api/sessions/:code/witness-experiment`
```json
{
  "challengeId": "chal_witness_r3_01",
  "probeVector": {
    "originSubnet": "VLAN-ALPHA",
    "protocol": "GRPC_TLS",
    "destinationZone": "VLAN-CORE-ADMIN",
    "clearanceHeader": "LEVEL_4"
  }
}
```

#### Response: `HTTP 200 OK`
```json
{
  "success": true,
  "tokensRemaining": 4,
  "tokensUsed": 1,
  "verdict": "PERMITTED",
  "telemetryTrace": {
    "latencyMs": 14,
    "hopCount": 3,
    "ingressNode": "INGRESS-GW-ALPHA",
    "egressNode": "HSM-CORE-MESH",
    "logMessage": "TLS handshake verified. 3-hop proxy tunnel established into VLAN-CORE-ADMIN."
  }
}
```

### 8.5 Socket.IO Real-Time Synchronization Events

| Event Name | Direction | Payload | Description |
|---|---|---|---|
| `witness_team_canvas_sync` | Client -> Server -> Team Room | `{ challengeId, teamId, stateDelta, actorName }` | Synchronizes drag/drop positions and matrix clicks among teammates. |
| `witness_clue_unlocked` | Server -> Team Room | `{ challengeId, clueIndex, clueText, penalty, unlockedBy }` | Notifies all teammates that a clue has been unlocked and updates team HUD. |
| `witness_experiment_logged` | Server -> Team Room | `{ challengeId, tokensRemaining, probeResult }` | Broadcasts experiment result to teammates' CRT readouts. |
| `witness_round_resolved` | Server -> Session Room | `{ challengeId, teamScores, storyReveal }` | Emitted when round locks, advancing all clients to results. |

---

## 9. Test Strategy & Verification Matrix

### 9.1 Verification Hierarchy
In compliance with the **GRAVITAS** and **systematic-debugging** frameworks, testing is structured across four distinct verification tiers:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       VERIFICATION HIERARCHY MATRIX                         │
└─────────────────────────────────────────────────────────────────────────────┘
  TIER 1: Static Type & Syntax Validation (tsc --noEmit, eslint, node --check)
  TIER 2: Deterministic Unit Logic Tests (Pure puzzle validation functions)
  TIER 3: Integration Tests (Isolated database & mock socket testing)
  TIER 4: Full Multi-User Concurrency & Regression Verification
```

### 9.2 Comprehensive Test Matrix

| Test ID | Test Category | Target Mechanic / Scenario | Test Condition | Expected Authoritative Result |
|---|---|---|---|---|
| `TEST-WIT-01` | Static | Contract & Types | Inspect puzzle interfaces and JSON schemas | 100% type safety; zero `any` leaks. |
| `TEST-WIT-02` | Unit | Round 1 Sequence | Submit valid sequence with `02:44` cards inverted | `isCorrect: true` (both concurrent orderings accepted). |
| `TEST-WIT-03` | Unit | Round 1 Contradiction | Submit correct sequence, but wrong contradiction card | `isPartial: true`, score = 50 pts. |
| `TEST-WIT-04` | Unit | Round 2 Truth Matrix | Classify 7 statements; flag Elena Rostova perjury | `isCorrect: true`, score = 100 pts. |
| `TEST-WIT-05` | Unit | Round 3 Rule Engine | Test `SSH_TUNNEL` to `CORE_ADMIN` with Level 4 header | Result: `DENIED: GATEWAY_PROTOCOL_FILTER`. |
| `TEST-WIT-06` | Unit | Round 3 Token Budget | Attempt 6th experiment probe when budget = 5 | Server returns HTTP 400 `EXPERIMENT_BUDGET_EXHAUSTED`. |
| `TEST-WIT-07` | Unit | Round 4 Causal Graph | Connect all 7 valid edges; omit distractors | `isCorrect: true`, score = 100 pts. |
| `TEST-WIT-08` | Unit | Round 4 Chrono Fallacy | Connect `NODE-D1` (IDF surge) to `NODE-03` | Link flagged invalid; distractor penalty applied. |
| `TEST-WIT-09` | Unit | Round 5 Sufficiency | Accuse Elena Rostova with only 2 of 4 pillars | `isPartial: true`, score = 65 pts (30 + 35). |
| `TEST-WIT-10` | Unit | Round 5 False Accusation | Accuse Marcus Thorne with all 4 pillars | `isCorrect: false`, score = 0 pts. |
| `TEST-WIT-11` | Integration | Clue Timing Lock | Request clue at $T = 89\text{s}$ vs $T = 90\text{s}$ | At 89s: HTTP 400 rejected. At 90s: HTTP 200 unlocked. |
| `TEST-WIT-12` | Integration | Clue Idempotency | Teammates A & B request Clue 1 simultaneously | Exactly one -10 pt penalty applied; both get clue. |
| `TEST-WIT-13` | Integration | Score Floor Bound | Team with 20 partial points uses 60 pts of clues | Final score = $\max(0, 20 - 60) = 0\text{ pts}$ (never negative). |
| `TEST-WIT-14` | Integration | Reconnect Recovery | Player disconnects and calls `GET .../witness-state` | Server returns full canvas state, history, and clues. |
| `TEST-WIT-15` | Integration | Post-Expiry Submission| Submit answer 1 second after timer reaches 0 | Server returns HTTP 400 `ROUND_NOT_ACTIVE`. |
| `TEST-WIT-16` | Security | Anti-Leakage Audit | Inspect public `session_state_update` payload | Zero occurrences of `secret`, `culpritId`, or answer keys. |
| `TEST-WIT-17` | Regression | Existing Suite | Run Quiz, Rapid Fire, Threshold, Scanner suites | 100% green; zero regressions on legacy engines. |
| `TEST-WIT-18` | Unit | Cumulative Attempts | Submit 2 incorrect answers before 1 correct answer | Cumulative attempt penalty = -45 pts (-15 for 2nd, -30 for 3rd). |
| `TEST-WIT-19` | Unit | Speed Bonus Disabled | Solve round correctly at $T = 20\text{s}$ | Speed bonus awarded = 0 pts; final score equals net base points. |
| `TEST-WIT-20` | Unit | Round 5 Duplicate Cards | Submit payload with duplicate card IDs in multiple slots | Server returns HTTP 400 `DUPLICATE_PILLAR_CARD` with 0 penalty. |

---

## 10. Existing Code Reuse & Prisma Schema Runtime Capability Audit

### 10.1 Prisma Schema & Runtime Capability Matrix

The design previously asserted that the existing Prisma schema was "100% reusable without migrations." While polymorphic JSON columns (`Challenge.config` and `Submission.metadata`) provide raw data-storage feasibility, a schema field alone does not guarantee runtime concurrency safety, idempotency, team synchronization, or lifecycle handling.

The following capability matrix audits each required runtime capability against verified repository implementations in `prisma/schema.prisma`, `server/src/routes/sessions.ts`, `server/src/services/sessionService.ts`, and `server/src/engine/Validator.ts`.

| Requirement | Existing Schema Support | Existing Code Support | Additional Work Required | Database Change Required? |
|---|---|---|---|---|
| **Challenge Configuration Storage** | **VERIFIED:** `Challenge.config` (`Json`) and `Challenge.prompt` (`String`), `Challenge.points` (`Int`), `Challenge.timeLimit` (`Int`) in `prisma/schema.prisma`. | **VERIFIED:** `seed-witness-mystery.ts` seeds JSON objects; `sessionService.ts` loads config from DB/snapshot. | Extend configuration schema to include visual card arrays, graph nodes, and rule tables for the 5 visual rounds. | **NO** (Fully supported by existing `Challenge.config` JSON). |
| **Submission Metadata & State Storage** | **VERIFIED:** `Submission.metadata` (`Json?`), `Submission.answer` (`String`), `Submission.score` (`Int`), `Submission.isCorrect` (`Boolean`). | **PARTIAL:** `sessions.ts` currently reads/writes `inquiryHistory`, `activeSuspectIds`, `eliminatedSuspectIds` for query deduction. | Extend metadata handler in `sessions.ts` to store visual canvas state, causal edges, tagged statements, and clue state. | **NO** (Fully supported by `Submission.metadata` JSON). |
| **Team Membership & Shared Canvas State** | **VERIFIED:** `Team`, `TeamMember`, `SessionPlayer.teamId`, `Submission.teamId`. | **PARTIAL:** `sessions.ts` resolves player team via `resolvePlayerSession()`. Socket events currently broadcast to session room `session:${roomCode}`, not team room `session:${roomCode}:team:${teamId}`. | Implement team-isolated room join in Socket.IO gateway (`socket.join('session:${roomCode}:team:${teamId}')`) and emit `witness_team_canvas_sync`. | **NO** (Schema already links `SessionPlayer` to `Team`). |
| **Clue Unlocks & Clue Penalty Deductions** | **VERIFIED:** Can be persisted in `Submission.metadata` (`cluesUnlocked: []`, `cluePenalty: number`). | **NOT IMPLEMENTED:** No clue endpoint exists in `server/src/routes/sessions.ts` (only `witness-query`, `witness-state`, `witness-preview`). | Implement `POST /api/sessions/:code/witness-clue` endpoint with 90s server cutoff check and metadata persistence. | **NO** (Persistent state safely stored in `Submission.metadata`). |
| **Experiment Budgets & Telemetry Probes (R3)** | **VERIFIED:** Budget counters and probe logs can be stored in `Submission.metadata` (`experimentTokens: 5`, `probeLog: []`). | **NOT IMPLEMENTED:** No gateway probe endpoint exists in `sessions.ts`. | Implement `POST /api/sessions/:code/witness-experiment` with 5-token budget decrementing, rule evaluation, and probe log recording. | **NO** (Stored within existing `Submission.metadata` JSON). |
| **Idempotency of Clue & Answer Requests** | **VERIFIED:** Unique compound constraint `@@unique([sessionId, challengeId, playerId, runId])` on `Submission`. | **PARTIAL:** Clue idempotency is not yet written. Submission route handles duplicate requests for some game types, but `THE_WITNESS` currently allows multiple attempts. | Add atomic clue unlock checking: if clue already unlocked in team metadata, return cached text with 0 delta. Add payload hash check to prevent charging duplicate retries. | **NO** (Handled in application service logic with transactions/upsert). |
| **Round Timer & Lifecycle State Transitions** | **VERIFIED:** `Session.status` (`SessionStatus`), `Session.challengeStartTime` (`DateTime?`), `Session.questionEndsAt` (`DateTime?`). | **VERIFIED:** `sessionLifecycle.ts` and `sessions.ts` enforce server-time deadlines and automatic sweep transitions (`ROUND_ACTIVE` -> `ROUND_LOCKED` -> `RESULTS`). | Add `THE_WITNESS` to automated sweep handlers if custom transition hooks are required. | **NO** (Fully supported by existing lifecycle state machine). |
| **Resolved-Round Submission Rejection** | **VERIFIED:** `Session.status` tracked in database. | **VERIFIED:** `sessions.ts` lines 623, 2515 reject submissions/queries if status is not `ROUND_ACTIVE` or `QUESTION_ACTIVE`. | Ensure new `witness-clue` and `witness-experiment` endpoints enforce the same guard. | **NO** (Application logic guard already in place). |
| **Score Aggregation & Team Averages** | **VERIFIED:** `Submission.score` (`Int`), `Game.speedBonus` (`Boolean`). | **VERIFIED:** `scoringService.ts` aggregates team member scores using stable denominator `Math.max(team.membersCount, 1)` and ranks teams. Speed bonus is disabled for initial release (`Game.speedBonus = false`). | Ensure round validator passes computed round score (bounded between 0 and 100) directly into `Submission.score`. | **NO** (Fully supported by existing `scoringService.ts`). |
| **Reconnect Recovery** | **VERIFIED:** `SessionPlayer` session mapping and `Submission` history. | **PARTIAL:** `GET /api/sessions/:code/witness-state` exists, but returns query deduction state, not visual canvas or clue state. | Update `witness-state` route to serialize visual round canvas state, unlocked clues, and experiment tokens from `Submission.metadata`. | **NO** (Existing endpoints and schema suffice). |
| **Socket.IO Event Authorization & Team Isolation** | **VERIFIED:** Socket connection handshake authenticates user token. | **NOT IMPLEMENTED:** Team room isolation for `THE_WITNESS` is not implemented in `server/src/index.ts` or `sessionService.ts`. | Add authenticated socket handler to join team-scoped rooms and verify sender's `teamId` before broadcasting canvas sync deltas. | **NO** (Pure runtime Socket.IO room management). |

### 10.2 Architectural Finding on Schema Reusability
The assertion that **zero schema migrations are required** is **VALIDATED FOR DATA STORAGE**, but **INVALID AS A CLAIM OF ZERO WORK**.
- The existing Prisma schema is completely capable of housing all Phase 2C data within existing polymorphic columns (`Challenge.config` and `Submission.metadata`). No `prisma migrate dev` or database DDL changes are needed.
- However, significant runtime server logic (endpoints for clues and experiments, atomic team metadata updates, socket room isolation, and pure validation algorithms in `Validator.ts`) must be implemented in application code before Phase 2C is functional.

---

## 11. Implementation Roadmap & Staged Rollout Plan

### 11.1 Staged Rollout Overview
Implementation should be executed in six strictly isolated stages, gated by explicit user authorization between phases:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      PROPOSED IMPLEMENTATION PHASES                         │
└─────────────────────────────────────────────────────────────────────────────┘
  STAGE 1: Pure Validator Engine Logic (Zero DB, zero API mutations)
           - Implement validateTimeFracture, validateLiarProtocol, validateBlackBox,
             validateChainReaction, validatePerfectAccusation in Validator.ts
  STAGE 2: Seed Script Enhancement (Update seed-witness-mystery.ts with 5 visual configs)
           - Update Challenge.config definitions for all 5 rounds
  STAGE 3: REST & Socket Endpoints (witness-clue, witness-experiment, state sync)
           - Add endpoints with 90s server lock, idempotency, and team metadata upserts
  STAGE 4: Frontend Subcomponent Suite (Visual UI for Rounds 1 through 5)
           - TimeFractureView, LiarProtocolView, BlackBoxView, ChainReactionView, AccusationView
  STAGE 5: Stage / Projector Spectator Mode Integration
           - Update StagePage.tsx to display real-time investigation telemetry and story reveals
  STAGE 6: Full Integration Testing & Multi-User Simulated Load QA
           - Run automated integration suite verifying idempotency, speed caps, and case closure
```

### 11.2 Stage 1 Prototype Recommendation
**Recommendation:** Implement **Round 1 (TIME FRACTURE)** as an isolated vertical slice prototype before touching Rounds 2–5.
- Demonstrates timeline drag/drop mechanics and contradiction detection.
- Validates the 90-second clue unlock and idempotency logic.
- Verifies team state synchronization across multiple browser contexts.
- Confirms zero regressions on existing games with minimal blast radius.

---

## 12. Risk Management & Design Governance

| Identified Risk | Severity | Mitigation Strategy |
|---|---|---|
| **Secret Leakage in Client Payload** | High | Enforce server-authoritative sanitization via `safeChallenge()` in `sessionService.ts`. Answers, distractor flags, and rule tables never leave the server. |
| **Concurrency Hazards on `Submission.metadata`** | High | Prisma JSON columns lack partial-key locking. Use `prisma.$transaction` with row-level locks (`SELECT ... FOR UPDATE`) and per-team mutex queue. Subsequent requests return cached clue or probe at 0 additional cost. |
| **Team Token Race Conditions during Probing (R3)** | High | Simultaneous probe transmissions could over-consume tokens. Enforce atomic token decrement inside the interactive transaction; reject with HTTP 400 (`EXPERIMENT_BUDGET_EXHAUSTED`) when tokens reach 0. |
| **Mobile Screen Real-Estate Constraints** | Medium | Desktop multi-column layouts adapt into tabbed single-column views with sticky HUDs and collapsible bottom drawers on viewports $< 768\text{px}$. |
| **Touch / Drag-and-Drop Inaccessibility** | Medium | Every drag-and-drop interaction is paired with an accessible tap-to-select and keyboard alternative (`Space` to grab, arrows to position). |
| **Score Ceiling Drift Beyond 100 Points** | Low | Hardcode clamp `clamp(RawPoints - CluePenalties - AttemptPenalties, 0, 100)` in server-side validator and scoring service. Speed bonus disabled (0 pts). |
| **Database Schema Bloat** | Low | All round states, probe logs, and causal graphs are stored within existing polymorphic `Json` fields (`Challenge.config` and `Submission.metadata`), avoiding schema migrations. |

---

## 13. Audit Findings, Approvals Ledger & Verification Checklist

### 13.1 Audited & Resolved Consistency Fixes (Phase 2C.2)
1. **Statement Count Reconciled (7 Statements Total):** Reconciled the statement-count contradiction. Exactly seven suspect statements exist: **4 Verified True** (`ST-01`, `ST-02`, `ST-03`, `ST-05`), **1 False (Lie)** (`ST-04` Elena Rostova), and **2 Unverified (Plausible)** (`ST-06` Silas Vane, `ST-07` Zara Sterling). Total: $4 + 1 + 2 = 7$. Elena's perjury is independently disproven by cafeteria biometric logs and PAM session timestamps (`FACT-D`).
2. **Cumulative Attempt Penalty Policy Formulated:** Adopted the approved cumulative per-incorrect-submission schedule: Attempt 1 incurs 0 penalty; Attempt 2 (if incorrect) incurs -15 points; Attempt 3 and each subsequent incorrect attempt incurs -30 points. Two failed attempts before a correct solve incur exactly -45 points total (-15 + -30). Correct submissions incur 0 attempt penalty. Idempotent duplicate retries incur 0 penalty.
3. **Authoritative Scoring Formula Finalized & Speed Bonus Disabled:** Implemented the approved formula $\text{RoundScore} = \text{clamp}(\text{RawPoints} - \text{CluePenalties} - \text{AttemptPenalties}, 0, 100)$. Speed bonus is disabled for initial release (0 points awarded; removed from active scoring formulas and worked examples). Round floor is 0; ceiling is 100; cumulative 5-round maximum is strictly 500 points.
4. **Round 5 Four-Pillar Evidence Scoring & Edge Cases:** Specified 30 raw points for culprit identification (Elena Rostova) + 17.5 raw points per valid evidentiary pillar card (70 points max; 100 points total). Accusing an innocent suspect awards 0 raw points for the entire warrant. Duplicate evidence IDs across slots are rejected with HTTP 400 (`DUPLICATE_PILLAR_CARD`) without penalty. Incomplete proofs award partial credit ($30 + N \times 17.5$).
5. **Team-Shared Clues & Concurrency Architecture:** Clues are shared across the team squad. Exactly one unlock and one shared penalty per tier. Clues locked until $T \ge 90\text{s}$. Detailed 8-stage operational flow and Prisma interactive transaction row-locking strategy (`prisma.$transaction` + `SELECT ... FOR UPDATE`) to prevent race conditions on JSON columns.
6. **Round 3 Black Box 5-Token Budget & Lifecycle:** Reconciled Black Box experiment tokens to exactly 5 tokens per team. Deduplication and invalid payloads incur 0 token cost. 6th probe is rejected with HTTP 400 (`EXPERIMENT_BUDGET_EXHAUSTED`). Remaining tokens do not award bonus points.

### 13.2 Approved Stakeholder Decisions
The following design parameters have been formally approved as fixed stakeholder decisions:
1. **Five Black Box Experiment Tokens:** Approved. Teams receive exactly 5 tokens for gateway probing in Round 3.
2. **Speed Bonus Disabled for Initial Release:** Approved. Speed bonus is set to 0.0 points across all active scoring formulas and worked examples (deferred to a future expansion).
3. **Round 5 Evidentiary Weighted Scoring (30 + 17.5 × 4):** Approved. 30 raw points for culprit + 17.5 raw points per correct pillar card = 100 raw points maximum.
4. **Team-Shared Clue Unlocks (90s Gate):** Approved. Single unlock and shared penalty per tier per team; unlocked via team socket broadcast.
5. **Zero Elimination / Guaranteed CASE CLOSED:** Approved. All teams progress through all 5 rounds and reach the CASE CLOSED debrief and final leaderboard.
6. **Status of Unresolved Items:** **Zero unresolved blockers remain.** All narrative, chronological, mathematical, and architectural parameters are finalized and approved for implementation.

### 13.3 Implementation Verification Checklist

- [ ] `Validator.ts`: Implement `validateTimeFracture` verifying dual valid sequences (`04` before `05` or `05` before `04`) and contradiction selection `CARD-R1-04` + `CLEARANCE_MISMATCH`.
- [ ] `Validator.ts`: Implement `validateLiarProtocol` scoring 60 pts for 7 statement tags (4 true, 1 false, 2 unverified) and 40 pts for identifying `ST-04` + `FACT-D`.
- [ ] `Validator.ts`: Implement `validateBlackBox` evaluating deterministic rule table (Rules 1–4) and verifying Hypothesis 2 + Elena Rostova with 5-token budget.
- [ ] `Validator.ts`: Implement `validateChainReaction` validating 7 directed edges and penalizing distractors `NODE-D1`, `NODE-D2`, `NODE-D3`.
- [ ] `Validator.ts`: Implement `validatePerfectAccusation` requiring `SUSPECT-04` (30 pts) + 4 specific pillar cards (`PILLAR-MEANS`, `PILLAR-MOTIVE`, `PILLAR-OPPORTUNITY`, `PILLAR-MECHANISM`, 17.5 pts each; 0 pts if wrong suspect accused).
- [ ] `sessionService.ts`: Verify `safeChallenge()` strips `serverPrivate`, `secretCulpritId`, `answerKeys`, and distractor annotations before emitting to players.
- [ ] `sessions.ts`: Implement `POST /api/sessions/:code/witness-clue` enforcing 90s server cutoff, idempotency, and atomic team metadata updates via `prisma.$transaction`.
- [ ] `sessions.ts`: Implement `POST /api/sessions/:code/witness-experiment` enforcing 5-token budget, probe trace generation, and idempotency.
- [ ] `scoringService.ts`: Enforce scoring formula `clamp(RawPoints - CluePenalties - AttemptPenalties, 0, 100)`, disable speed bonus (0 pts), and implement 5-tier tie-breaking rules.
- [ ] `WitnessChallenge.tsx`: Build visual UI router rendering modular views without command-line inputs.

---

## 14. Safety & Compliance Sign-Off

This document constitutes a **strictly non-mutating design specification update**. In compliance with governing instructions:
- Exactly one file was modified: `docs/THE_WITNESS_GAME_DESIGN.md`.
- Zero application source code files, seed scripts, or test scripts were altered.
- Zero Prisma migrations, seeds, or mutating database commands were executed.
- Zero dependencies were installed.
- The working tree remains clean of unauthorized mutations.

*Phase 2C.2 design consistency correction complete and ready for human review and formal implementation authorization.*
