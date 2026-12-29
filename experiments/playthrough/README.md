# Ten years at Marrable

What happened in the playthrough, March 1904 to January 1914, in words. The player ran the Administration in a thread and an AI ran everyone else. What it taught us is in [doc 25](../../docs/design/25-ten-years-by-hand.md#what-it-found).

## The region

| Place | People, 1904 | People, 1914 | What it lives on |
|---|---|---|---|
| **Marrable**, the market town: Market, Tanyard, Overhill | 6,498 | 8,425 | Ockenden's foundry, Tolley's brewery, farms |
| **Holm Weir** | 2,197 | 3,024 | Pallister's weaving mill |
| **Stennet** | 830 | 817 | The pit, run by Broome for owners Outside |
| **Gant's End** | 706 | 789 | The railhead and its carters |
| **Cray** | 663 | 853 | Farms and woods |
| **Lowmere** | 571 | 760 | Farms, Lorrimer's brick kiln |

**The staff:** Garside (chief of staff), Pym (money), Cobb (planning), Thrale and Iredale (works and water).
**Others who mattered:** Averill, who owned the meadow and marsh and fought the railway. Agnes Thorley, who ran the flour mill. Fairlie, who farmed Site F. Wren Ackroyd and then Haddow, who chaired Holm Weir's council.

## What happened

- **1904.** Pallister raised his weir. The Marrable main burst, Tanyard went back to its wells, and fever killed four. Long Field was sold to Tolley for 2,100. The Administration laid out 45 plots on land bought from the farms.
- **1905.** A bigger pump, and a raised bank to Gant's End for 12,000. The railway Company offered to come on to Marrable if we paid half, 11,000. Averill's land was taken by order and he lost in court.
- **1906.** Cloth fell. Pallister refused half the weir rent in return for keeping everyone, and put 126 off. A year without rent kept nine families in their houses. The first train reached Marrable in August, with 580 left in the bank, and the carters at Gant's End lost their work.
- **1907.** The Administration opened its own flour mill under Thorley. Pallister took 58 people back. Land prices boomed and fell.
- **1908.** Site F was cleared and farmed. In the winter the seam at Stennet thinned.
- **1909.** The owners paid half of a boring, which found nothing. Cray's woods were cut for fuel. The player signed for coal from Outside and started a small dam, helped by free power for Averill.
- **1910.** 2,000 in bonds sold locally. The pit closed in November with 313 people in it, some of whom went to the dam.
- **1911.** Dam and wire working. 33,600 tonnes of coal turned up at the pit head, and the owners sold it at .40 a tonne, which brought in 480 a month. A sawmill and a joinery opened at Stennet. Pallister agreed to sell half his cloth ahead and to rent a clothing shed.
- **1912.** Overhill's water fixed. Holm Weir got its own council. Holm Row's damp was traced to the weir approved in 1904.
- **1913.** The council paid half the drain, then voted Ackroyd out. The railway loan was cleared and more plots laid out.

## The numbers

Each January, except the first row, which is the start.

| | People | Cash | Debt | Hands at the mill | Hands at the pit |
|---|---|---|---|---|---|
| **1904** | 11,465 | 14,500 | 30,000 | 567 | 137 |
| **1905** | 11,763 | 10,985 | 29,100 | 676 | 143 |
| **1906** | 12,132 | 8,141 | 44,436 | 641 | 174 |
| **1907** | 12,477 | 5,035 | 47,833 | 515 | 193 |
| **1908** | 12,813 | 1,689 | 47,824 | 573 | 201 |
| **1909** | 13,167 | 1,546 | 45,239 | 545 | 243 |
| **1910** | 13,547 | 14,423 | 57,034 | 545 | 291 |
| **1911** | 13,911 | 3,795 | 57,691 | 545 | 0 |
| **1912** | 14,048 | 2,452 | 53,949 | 610 | 0 |
| **1913** | 14,320 | 3,444 | 46,945 | 610 | 0 |
| **1914** | 14,668 | 1,131 | 40,854 | 582 | 0 |

**Don't build on the numbers.** The script handed out [three in four jobs with nobody paying](../../docs/design/32-shops-and-savings.md#what-the-playthrough-hid), its [farms grew far too much](../../docs/design/31-goods-1900.md#what-it-caught), and its [land prices chased themselves](../../docs/design/23-money-and-land.md#what-could-go-wrong).

## What is kept here

| File | What it is |
|---|---|
| `books.mjs`, `flour.mjs`, `sealed/` | The script that ran the months, and the secrets drawn at the start |
| `books.json` | The last month, with every month's main figures under `history` |
| `dice.log` | Every order, the odds before each roll, and the result |
| `map.mjs`, `map-page.js` | Where everything stood. It can redraw the last month |
| `after/` | The playable screens that came out of it |

The pictures and monthly snapshots aren't kept in git.
