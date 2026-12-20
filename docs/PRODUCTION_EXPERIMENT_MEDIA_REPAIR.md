# Production experiment media repair

The three real experiment records published on December 20, 2026 referenced MP4/JPEG UUIDs absent from the `e50bb9b` Render build. Their exact processed originals were present in the ignored V2 `var/experiment-media/` directory. The original SauceLab project's media directory contained only the older `0a5ba30e-4deb-4a79-9ec9-6e396cb06240` pair. No MongoDB record or media reference was changed.

Each published video ID matches the local filename. The record's byte count and duration also match the original file and FFprobe output exactly. The JPEG thumbnail has the same UUID and was preserved byte-for-byte. These six files were copied into `client/public/assets/experiment-media/` for the existing build-asset fallback, without transcoding or renaming:

| Media UUID | Published bytes | Duration | MP4 SHA-256 | JPEG SHA-256 |
|---|---:|---:|---|---|
| `d2a03b65-733d-4d6c-a9ac-7412cc3fd78d` | 44,859,014 | 24.067 s | `908e730ecad71eecb36fd1b31b4596f36d9f34a8fed1777450e1f735408fc721` | `f4bd908fec7310d689c8381e8e304d846f63d338f95d1a4b3ae7c3d362604c7a` |
| `6bc66fa9-fb71-46a1-bdf7-c8322e3f62c3` | 45,514,217 | 24.267 s | `043208728a3ad98645ef20512058a55b8ec027c05a0c24851fa182f8339adbe3` | `ebba2cb898f187a6321ac4ef843f16369c1efae5991495ab679b3f26f4745bba` |
| `99998642-891e-42c3-ae29-5df7001693aa` | 26,705,229 | 15.017 s | `5c546df06e8899d5f35bfd1dbcc33ab39b0596a8cf81422d76fb269a929a23ea` | `48ed99c0b1225b5cb40c7826fb9ca682e1c35d60fd19ebc9bc7966bd83877c01` |

The existing isolated media fallback test now checks HTTP 206 ranges and valid JPEG responses for all three current IDs plus the older bundled ID. The test uses an isolated temporary MongoDB instance and does not write to Atlas. This remains a snapshot for already published media; future uploads need durable storage before they can be relied on across Render redeploys.
