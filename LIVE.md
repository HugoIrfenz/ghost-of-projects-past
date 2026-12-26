# Private Sprite setup

Use a private, authenticated Fly Sprite with Git and Node 22.13+. Keep its URL behind Sprite authentication. The single-user server has no public sign-in system. The bundled offline replay is suitable for sharing.

1. Copy the three fixtures to the same paths in an approved GitHub teaching repository, preserving LF endings. Add descriptive commit subjects. Pin the 40-character commit ID of the complete tree.
2. In the Fly dashboard, connect GitHub and OpenAI. Restrict the Sprite grant and repository access as much as possible. Review OAuth scopes carefully. Use only approved non-sensitive data and confirm model billing. Inside the Sprite, check each connector using `sprite-env connectors find github` and `sprite-env connectors find openai`. Both must say connected.
3. Copy the source without local state, credentials or .git. Run the following from the source directory on the Sprite. Replace both placeholders.

```sh
node --test
HOST=0.0.0.0 PORT=8080 ENGINE=openai MODEL_CALLS=3 \
DEMO_REPO=OWNER/REPOSITORY DEMO_SHA=FULL_LOWERCASE_COMMIT_ID node server.mjs
```

For persistent operation register this command as the authenticated Sprite HTTP service on port 8080. Use one server per state directory. The default state folder is .state. MODEL_CALLS accepts one to three attempts per state directory and defaults to one. Failed attempts count. Sleep, restart and village resets do not replenish the ledger. This controls request count, not monetary billing. Do not clear the ledger casually. Use a separate approved state directory for an intentionally new rehearsal.

GitHub access reads the latest commit at the pinned path and its contents. OpenAI uses the connector’s chat completions endpoint with store disabled and 220 output tokens maximum. Gateway discovery accepts only the provider-specific Sprite internal address or the supported HTTPS gateway. No personal API key belongs in this source. The optional local ENGINE=codex path uses an authenticated CLI and is independent of the Sprite OpenAI setup.

Inspect the result and verify the downloaded patch with git apply --check in a clean checkout of the pin. A saved result proves a prior verification, not a new API request. For troubleshooting, a GitHub 404 may mean the connected account lacks access to a private repository. For missing credentials or limits, the agent stops rather than substituting another provider.

[Fly Sprite connectors](https://docs.fly.io/sprites/sprites-2/connectors) · [Hack-mas](https://fly.io/hackmas/)
