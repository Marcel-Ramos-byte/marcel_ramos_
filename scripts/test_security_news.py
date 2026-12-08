import unittest
from security_news import allowed, DOMAINS
class Links(unittest.TestCase):
    def test_allowlist(self):
        hosts = DOMAINS['PortSwigger']
        self.assertTrue(allowed('https://portswigger.net/research/test', hosts))
        for url in ['http://portswigger.net/a','https://portswigger.net.evil.example/a','https://portswigger.net@evil.example/a','https://evil.example@portswigger.net/a','https://portswigger.net:444/a','javascript:alert(1)']:
            self.assertFalse(allowed(url, hosts), url)
if __name__ == '__main__':
    unittest.main()
