"""Multi-chain dApp backend with Blockmetric RPC and web3.py v7: the native balance of one address on every chain and
incoming token transfers read in log ranges the chain allows. One token for all chains.

    pip install web3
    export BLOCKMETRIC_RPC_URL=https://YOUR_ENDPOINT    # placeholder: the endpoint address you receive with access
    export BLOCKMETRIC_RPC_TOKEN=...                    # your endpoint token (keep it on the server)
    ADDRESS=0x... python backend_web3.py

Credits: every JSON-RPC call is 1 request. eth_getLogs covers at most 10,000 blocks per call (HyperEVM: 50).
"""
import os

from web3 import Web3

RPC = os.environ.get("BLOCKMETRIC_RPC_URL", "").rstrip("/")
TOKEN = os.environ.get("BLOCKMETRIC_RPC_TOKEN")
ADDRESS = Web3.to_checksum_address(os.environ.get("ADDRESS", "0x0000000000000000000000000000000000000000"))
if not RPC or not TOKEN:
    raise SystemExit("Set BLOCKMETRIC_RPC_URL and BLOCKMETRIC_RPC_TOKEN")

# slug, gas token, eth_getLogs block limit
CHAINS = [("eth", "ETH", 10_000), ("base", "ETH", 10_000), ("arbitrum", "ETH", 10_000), ("optimism", "ETH", 10_000), ("polygon", "POL", 10_000), ("bsc", "BNB", 10_000), ("avalanche", "AVAX", 10_000), ("hyperevm", "HYPE", 50)]


def w3(slug):
    return Web3(Web3.HTTPProvider(f"{RPC}/{slug}/{TOKEN}", request_kwargs={"timeout": 15}))


# 1. Balance and head block on every chain; one batch request per chain (2 calls = 2 credits).
for slug, symbol, _ in CHAINS:
    client = w3(slug)
    try:
        with client.batch_requests() as batch:
            batch.add(client.eth.get_block_number())
            batch.add(client.eth.get_balance(ADDRESS))
            block, wei = batch.execute()
        print(f"{slug:<10} block {block:>10}  {Web3.from_wei(wei, 'ether')} {symbol}")
    except Exception as e:  # noqa: BLE001 - 429: slow down; 403: chain or method not in your plan
        print(f"{slug:<10} {e}")

# 2. Incoming USDC transfers on Base over the last 20,000 blocks, read in steps of the chain's log limit.
USDC_BASE = Web3.to_checksum_address("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913")
base = w3("base")
head = base.eth.block_number
topic = "0x" + Web3.keccak(text="Transfer(address,address,uint256)").hex().removeprefix("0x")
to_topic = "0x" + ADDRESS[2:].lower().rjust(64, "0")
total = 0
for start in range(head - 20_000, head + 1, 10_000):
    logs = base.eth.get_logs({"address": USDC_BASE, "fromBlock": start, "toBlock": min(start + 9_999, head), "topics": [topic, None, to_topic]})
    total += sum(int(log["data"].hex(), 16) for log in logs)
print(f"USDC received on Base in the last 20,000 blocks: {total / 10**6}")
