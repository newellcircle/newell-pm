# Hamilton Blackout for Project Zomboid: test 1

This checks the risky part before the rest is built: can a human neighbor live in a locked house,
with no zombies, and react when you break in? It works on any house on any map.

**Nobody has run this in the game yet.** Expect something to be off.

## Install

1. Unzip so that you have `C:\Users\<you>\Zomboid\mods\HamiltonBlackoutTest\42\mod.info`.
2. Start the game. Under **Mods**, enable "Hamilton Blackout: neighbor test". Turn off other mods.

## Set up a throwaway save

Use a new **Sandbox** game, never a save you care about: once the neighbor moves in, the mod removes every other zombie.

- Zombie count: **None**
- Water and electricity shutoff: **Instant**
- Starting day and everything else: defaults

## Test

1. Stand outside a house. Right-click it and choose **[Hamilton test] A neighbor lives here**.
2. Note what you see: do they look like a person, or a zombie? Stand, walk and sound like one?
3. Walk up to a door. They should tell you to leave. The door should be locked.
4. Smash a window. They should shout and come to it.
5. Climb in. They should attack you.
6. Run more than 10 tiles away and wait. They should calm down and go back.
7. Right-click and choose **[Hamilton test] Report**, then quit to the menu.

## Send back

- What happened at each step (a screenshot of the neighbor helps).
- `C:\Users\<you>\Zomboid\console.txt`. Lines starting `[HBTest]` show what worked.
