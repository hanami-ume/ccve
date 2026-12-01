# <target> <component> <vulnerability class>

<One paragraph: what the defect is, where it lives, who is affected, what an attacker gets.>

## Root cause

<Code locations and explanation, split by defect, with the trigger path.>

### Untrusted content source

<Which channel carries the attacker's input into the agent, and whether the agent fetches it by default.>

### Trust boundary crossing

<The step where untrusted content becomes control over tool arguments or host commands.>

## Impact

<Affected software versions. Which deployment shapes are affected and which are not.>

## Exploit analysis

<What the attacker gains, and how the chain works.>

### Preconditions

<What privileges or deployment configuration are needed, and which preconditions do not hold in realistic environments.>

## Remediation

<How upstream fixed it, or what should change.>
