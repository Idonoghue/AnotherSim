# Trade, 29 December
- Done. Both panels mount per README, with a standalone trade/page.html. Use the game's local server at /experiments/prototype/trade/page.html. No page or sim changes needed.
- node trade/check.mjs passed on the real region. 143 months, all owner kinds, 108 letters and 72 counters. Includes both loan directions, a write-off, missed payments, hiring, leases, prices, money conservation and duplicate due calls.
- node trade/sweep.mjs 3 24 tried 6,937 offers on three economic seeds using the same map. Money error at most 1.9e-9 pounds. Fixed windfalls on hiring claims, duplicate arrears, overlapping guarantees and inflated plot prices. Sweeps are samples, not a proof of balance.
- node gpu.mjs node trade/look.mjs. Inspected pictures in out/trade at 420 and 1360. Tested scroll, focus, all 18 owners, refusals, counteroffers, signing and breaking.
- Limit: sim records actual crossings for the region only. Place figures for in/out are labelled estimates from production and use. Prices and cash projections are estimates too.
