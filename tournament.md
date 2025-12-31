
# TOURNAMENT LOGIC SPECIFICATION

**(Arcade / Fantasy / Competitive Game System)**

---

## 1. TOURNAMENT BANNER & DISCOVERY FLOW

### 1.1 Tournament Banner (Frontend)

Each tournament is represented by a **clickable banner card** containing the following fields:

* Tournament Name
* Prize Pool
* Number of Participants (e.g., 8/8)
* Game Mode
* Tournament Status
  (`Upcoming | Live | Completed`)
* Commencement Time (Countdown Timer)

All banner fields are **fully configurable from the Admin Panel**.

---

### 1.2 Banner Interaction Flow

1. User clicks tournament banner
2. System checks:

   * Social account connected (X or Farcaster)
   * Eligibility status
3. If not connected → prompt social connection
4. If connected → proceed to **Pre-Join Tasks**

---

## 2. SOCIAL TASK GATING SYSTEM

### 2.1 Purpose

Social tasks act as a **participation gate** before joining a tournament.

---

### 2.2 Admin Configuration

From the Admin Panel, admins can:

* Add/remove social tasks
* Define task type:

  * Follow account
  * Like post
  * Repost
  * Join Farcaster channel
* Define validation method (API / webhook)
* Set tasks as:

  * Mandatory
  * Optional

---

### 2.3 User Flow

1. User views required tasks
2. Completes all mandatory tasks
3. Backend validates completion
4. On success → **Join Tournament button unlocked**

---

## 3. TOURNAMENT ENROLLMENT LOGIC

### 3.1 Player Limit Enforcement

* Tournament has a fixed `MAX_PLAYERS` value (e.g., 8)
* Players are enrolled on **first-come basis**
* When player count reaches limit:

  * Tournament status → `Locked`
  * No new participants allowed

---

### 3.2 Enrollment Conditions

A user can join only if:

* Social profile is connected
* All social tasks are validated
* Tournament is not locked
* User is not already enrolled

---

### 3.3 Tournament Start Time

* Tournament has a **backend-controlled start timestamp**
* Editable by admin
* Tournament automatically transitions:

  * `Upcoming` → `Live` at start time

---

## 4. SOCIAL IDENTITY REQUIREMENT

### 4.1 Username & Profile Picture

* Username and PFP are **pulled directly from**:

  * X (Twitter)
  * Farcaster
* These values are:

  * Read-only
  * Non-editable by user
* If not connected:

  * User is blocked from joining
  * Prompted to connect social account

---

## 5. PLAYER DISPLAY & MATCH BRACKETS

### 5.1 Player Box

Once tournament is locked:

* A **Player Grid** displays:

  * Username
  * Profile Picture
  * Seed position

---

### 5.2 Bracket Tree Mapping

* Backend generates a **single-elimination bracket**
* Example (8 players):

```
Round 1:
P1 vs P8
P2 vs P7
P3 vs P6
P4 vs P5

Round 2:
Winner(1) vs Winner(2)
Winner(3) vs Winner(4)

Final:
Winner vs Winner
```

* Bracket is immutable once generated

---

## 6. GAME RULES & MATCH LOGIC

### 6.1 Practice Mode

* Practice mode is enabled **before tournament goes live**
* Practice scores:

  * Are not recorded
  * Do not affect tournament results

---

### 6.2 Match Play Window

* Each round has a **defined play window**
* All players must play within that period
* Missed window = automatic loss

---

### 6.3 Play Restrictions

* Players can only play **once per round**
* Replays are not allowed
* Match attempt is locked after submission

---

### 6.4 Quit / Disconnect Logic

* Quitting mid-game = loss
* Disconnect timeout:

  * If not reconnected within allowed time → loss

---

## 7. WINNER DETERMINATION

### 7.1 Result Evaluation

Winner is determined by:

1. Highest score
2. Shortest completion time (tie-breaker)

---

### 7.2 Advancement Logic

* Winner advances to next round
* Loser is eliminated
* Backend automatically:

  * Generates next match
  * Updates bracket UI

---

## 8. TOURNAMENT COMPLETION

### 8.1 Final Winner

* Last remaining player is declared **Tournament Champion**
* Tournament status → `Completed`

---

### 8.2 Post-Tournament Actions

* Winner announcement
* Reward distribution
* Tournament archived
* New tournament instance prepared

---

## 9. ADMIN CONTROLS SUMMARY

Admin can:

* Create/edit tournament
* Set start time
* Define social tasks
* Lock/unlock tournament
* Monitor live matches
* Override results (logged)
* Cancel or pause tournament

---

## 10. EDGE CASES & ENFORCEMENT

* Duplicate entries blocked
* Multi-account attempts flagged
* Late joins prevented
* All actions logged for audit

---

## 11. STATUS ENUMS

```text
Tournament:
Upcoming → Locked → Live → Completed

Player:
Registered → Active → Eliminated → Winner

Match:
Pending → Live → Completed
```
