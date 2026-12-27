import hashlib
import hmac
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from blockmetric import BlockmetricError, construct_event, parse_signature_header, sign_webhook, verify_webhook  # noqa: E402

SECRET = "whsec_test"
BODY = '{"id":"evt_1","type":"hack","created":1792756800,"data":{"id":1,"title":"Exploit: Ünïcode"}}'
T = 1792756800


def expected(secret: str = SECRET, body: str = BODY, t: int = T) -> str:
    return hmac.new(secret.encode(), f"{t}.".encode() + body.encode("utf-8"), hashlib.sha256).hexdigest()


class WebhookTest(unittest.TestCase):
    def test_known_vector(self) -> None:
        header = f"t={T},v1={expected()}"
        self.assertTrue(verify_webhook(BODY, header, SECRET, now=T))
        self.assertTrue(verify_webhook(BODY.encode("utf-8"), header, SECRET, now=T + 299))
        self.assertTrue(verify_webhook(bytearray(BODY.encode("utf-8")), header, SECRET, now=T - 299))
        self.assertEqual(sign_webhook(BODY, SECRET, t=T), header)

    def test_rejections(self) -> None:
        header = f"t={T},v1={expected()}"
        self.assertFalse(verify_webhook(BODY, header, SECRET, now=T + 301))  # too old
        self.assertFalse(verify_webhook(BODY, header, SECRET, now=T - 301))  # from the future
        self.assertFalse(verify_webhook(BODY + " ", header, SECRET, now=T))  # tampered body
        self.assertFalse(verify_webhook(BODY, header, "whsec_other", now=T))
        self.assertFalse(verify_webhook(BODY, None, SECRET, now=T))
        self.assertFalse(verify_webhook(BODY, "", SECRET, now=T))
        self.assertFalse(verify_webhook(BODY, header, "", now=T))
        self.assertFalse(verify_webhook(BODY, f"v1={expected()}", SECRET, now=T))  # no t
        self.assertFalse(verify_webhook(BODY, f"t={T}", SECRET, now=T))  # no v1
        self.assertFalse(verify_webhook(BODY, f"t={T},v1=xyz", SECRET, now=T))
        self.assertTrue(verify_webhook(BODY, header, SECRET, tolerance=10_000, now=T + 5_000))

    def test_rotation_any_v1_and_unknown_keys(self) -> None:
        header = f"t={T},v1={expected('whsec_new')},v1={expected('whsec_old')},v2=future"
        self.assertTrue(verify_webhook(BODY, header, "whsec_old", now=T))
        self.assertTrue(verify_webhook(BODY, header, "whsec_new", now=T))
        self.assertEqual(sign_webhook(BODY, ["whsec_new", "whsec_old"], t=T), f"t={T},v1={expected('whsec_new')},v1={expected('whsec_old')}")
        self.assertEqual(parse_signature_header(" t = 5 , v1=" + "A" * 64), (5, ["a" * 64]))

    def test_construct_event(self) -> None:
        event = construct_event(BODY.encode("utf-8"), sign_webhook(BODY, SECRET, t=T), SECRET, now=T)
        self.assertEqual(event["data"]["title"], "Exploit: Ünïcode")
        with self.assertRaises(BlockmetricError) as cm:
            construct_event(BODY, "t=1,v1=" + "0" * 64, SECRET, now=T)
        self.assertEqual(cm.exception.code, "invalid_signature")

    def test_external_vector_from_env(self) -> None:
        """Cross-check with a header produced by the server implementation (TypeScript), passed in through the environment."""
        header = os.environ.get("BLOCKMETRIC_TEST_SERVER_HEADER")
        if not header:
            self.skipTest("BLOCKMETRIC_TEST_SERVER_HEADER not set")
        body = os.environ["BLOCKMETRIC_TEST_SERVER_BODY"]
        t = int(os.environ["BLOCKMETRIC_TEST_SERVER_T"])
        self.assertTrue(verify_webhook(body.encode("utf-8"), header, os.environ["BLOCKMETRIC_TEST_SERVER_SECRET"], now=t))
        self.assertTrue(verify_webhook(body.encode("utf-8"), header, os.environ["BLOCKMETRIC_TEST_SERVER_OLD_SECRET"], now=t))


if __name__ == "__main__":
    unittest.main()
