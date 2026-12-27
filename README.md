# Daybreak

Double-click **Daybreak.cmd** and choose **1**. Review each game's name, source, location and launch target. Use Y or N individually, A or D for everything remaining, S to skip or Q to cancel before saving. Only approve trusted installations. Windows may prompt for permission to update a protected Sunshine installation. Run as your ordinary Windows user so package registrations and shortcuts match the desktop.

Requires Windows, Node.js 16 or newer, built-in Windows PowerShell and Sunshine. No npm install, storefront account access or Playnite required. Keep this folder in place because Sunshine references the PNGs in it.

| Command | Effect |
| --- | --- |
| node daybreak.js dry-run | Scan ready local fixed and removable drives and preview changes |
| node daybreak.js sync | Review new games and apply decisions |
| node daybreak.js review | Revisit all decisions, including previously denied games |
| node daybreak.js watch | Rescan every 30 minutes until closed, apply prior approvals and removals, leave new games pending for sync |
| node daybreak.js rollback | Restore the previous configuration only if it has not changed since the last write |
| node test.js | Run offline synchronization tests |

Watch runs in the foreground. A protected write can still require UAC. No scheduled task is installed. If Sunshine is busy or its status cannot be verified, reload it manually when idle. For a launcher handoff, use Moonlight's Quit Session when done. The detached game can continue running on the host. Store clients still need their normal sign-in and any required hardware.

## Settings

Copy settings.example.json to settings.json. Use forward slashes in JSON paths. Set directories to an array of additional folders such as ["D:/Arcade"]. Use one subfolder per game. Exclude uses case-insensitive fragments of game name, identifier or installation path. Excluding an existing managed game removes its unchanged entry at the next sync. Set sunshine to the folder containing sunshine.exe or apps to an absolute path for a custom configuration. The default expects config/sunshine.conf under the installation. Set onlineArt to false for local-only art. Change minutes to tune watch (minimum five).

## Detection and recovery

Daybreak checks Steam libraries and installed-state flags, Epic manifests, Xbox and Store registrations, GOG play tasks, publisher registry records, Battle.net markers, shortcuts, common game folders and engine files. It skips protected system trees, junctions and developer caches. It cannot identify every standalone executable, game package, DLC or custom launcher. EA, Rockstar and Battle.net games using direct executables may need their launcher open. No DRM or license checks are bypassed.

The .local folder contains review decisions, detected games, inaccessible paths, cache, backups and the exact last managed entries. Keep it private and back it up. A missing executable on a mounted drive allows removal. A disconnected drive or a manually edited entry is left alone. If the file has changed since sync, rollback refuses to overwrite it. Compare the backup manually in that case. Each replacement also creates a timestamped .bak alongside the original. Deleting a cached PNG regenerates it on sync.

Daybreak does not store Sunshine credentials. It uses the JSON fallback with validated staging, a pre-write hash check and atomic replacement. For the detected Sunshine service it checks the local current game and server state twice before restarting. A new session starting in the brief gap after those checks could be interrupted. Check Sunshine's Applications tab and refresh the host in your paired Moonlight client after changes.
