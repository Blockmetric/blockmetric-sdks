# Webhook receiver with the SDK (Node and Python)

The receiver of this recipe with the official `blockmetric` SDK: `receiver.mjs` (Node 18+, `node:http`) and
`receiver.py` (Python 3.9+, `http.server`) read the raw body, verify `Blockmetric-Signature` with the SDK (constant
time, 300 s tolerance, the second `v1` during a secret rotation is accepted), answer `204` at once and deduplicate on
the event id. Webhooks are part of Desk and Business. Needs `blockmetric` 0.7.0 or later.

```bash
npm install                      # Node: installs blockmetric from npm
pip install -r requirements.txt  # Python: installs blockmetric from PyPI

export BLOCKMETRIC_WEBHOOK_SECRET=whsec_...   # the endpoint's signing secret from /account/webhooks
node receiver.mjs                             # or: python receiver.py   (http://localhost:3000/hook)
```

## Test locally without exposing your machine

The CLI forwards live events (or, without Desk or Business, newly polled events) to a local URL and signs them exactly like
real webhooks with a local secret it prints:

```bash
npx blockmetric listen --forward-to http://localhost:3000/hook
# prints "Webhook signing secret (local, for this session): whsec_...": use it as BLOCKMETRIC_WEBHOOK_SECRET

npx blockmetric webhooks trigger big_liquidation --forward-to http://localhost:3000/hook --secret whsec_...
```

Without the SDK the check is about 20 lines of standard library code: `receiver.mjs` and `receiver.py` one folder up.
