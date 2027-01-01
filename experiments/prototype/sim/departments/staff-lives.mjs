// What a working life is written with: names, posts, and what came of them. Words only. Who somebody is, is settled in
// heads.mjs, and these lines are chosen to fit: a player who reads them can guess what a person is good at and how
// they lean, and is now and then wrong.
//   nameFor(n, woman)          the n-th name of a game. Ninety-seven go by before a surname comes again
//   years(n)                   'Fourteen years'
//   POSTS[field]               [what it was, what they rose to, [from, until]]
//   CAME[field]                what came of it: [ill, middling, well]. {year} is a year in which they had that post
//   DAILY[field]               the same for a clerk of our own
//   LEANS[leaning]             [if it is against, if it is for]
//   FOLK                       what people do who have never sat in an office. {place}
export const SURNAMES =
  `Aldous Birkett Cotterell Dacre Endicott Fenn Gedge Haslam Ibbotson Jessop Kitching Lomax Mercer Nuttall Ormerod
  Pargeter Quested Rowntree Sallis Tebbutt Underhill Varley Wadham Yelland Ackroyd Bonsall Crouch Dunnett Elphick
  Farrant Goddard Hebblewhite Inskip Jellicoe Kemble Larkham Mawson Norcott Oldroyd Penhale Raikes Stannard Thirkell
  Upjohn Venables Warburton Yarrow Ashcombe Blakeway Chaffey Dimmock Eversley Fothergill Greatorex Hurrell Isherwood
  Jephcott Kershaw Liddiard Marchbanks Nesbitt Openshaw Plowright Rimmer Scarfe Thwaite Unwin Vickery Wolstenholme
  Askew Bellamy Cheeseman Doughty Ellwood Furness Gaunt Hallam Ingleby Judd Knowles Lathbury Maddox Newsome Orchard
  Pinder Ramsden Stobbs Tyndall Usher Voysey Wragg Attwater Brindley Coldwell Drewitt Eccles Fairclough`.split(/\s+/);
const MEN =
    `Edwin Arthur Walter Herbert Thomas Alfred Frederick Samuel Ernest Joseph Harold Percy Albert Henry Francis Hugh
  Robert Edmund Charles Matthew Leonard Wilfred Amos Philip`.split(/\s+/),
  WOMEN = `Clara Edith Margaret Florence Ada Beatrice Harriet Constance Emily Agnes Mabel Winifred`.split(/\s+/);
export const nameFor = (n, woman) => {
  const L = woman ? WOMEN : MEN;
  // 37 has no divisor in common with the number of surnames, and so each is used once before any is used again
  return `${L[(n * 7) % L.length]} ${SURNAMES[(n * 37) % SURNAMES.length]}`;
};

const WORDS = `no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen
  seventeen eighteen nineteen twenty`.split(/\s+/);
export const few = n => WORDS[n] ?? String(n);
export const years = n => `${few(n)} year${n === 1 ? '' : 's'}`;

export const POSTS = {
  finance: [
    ['in a savings bank', 'as cashier'],
    ['in the rates office of a town', 'as chief collector'],
    ['with a firm of auditors', 'as a partner'],
    ['in the counting house of a mill', 'in charge of it'],
    ['with a building society', 'as its secretary'],
    ["in a county treasurer's office", 'as deputy', [1889]],
    ['in a tax office', 'as inspector', [1910]],
  ],
  works: [
    ["in a borough surveyor's office", 'as deputy'],
    ['with a builder', 'as foreman'],
    ['laying line for a railway', 'as inspector'],
    ['with a firm that lays water mains', 'in charge of the work'],
    ['on the roads of a county', 'with a district of it', [1889]],
    ['with an electric supply company', 'as engineer', [1895]],
  ],
  planning: [
    ['in the office of a large estate', 'as agent'],
    ['with an auctioneer and valuer', 'as a partner'],
    ['with a corn merchant', 'as manager'],
    ['in the land office of a railway', 'in charge of it'],
    ['with a brick company', 'as manager'],
    ['with a society that builds houses to let', 'as its secretary', [1907]],
  ],
  staff: [
    ['with a solicitor', 'as managing clerk'],
    ['in the office of a board of guardians', 'as clerk to the board', [1834, 1930]],
    ['with the education committee of a county', 'as its secretary', [1903]],
    ['in the army', 'as quartermaster'],
    ['on a railway', 'as stationmaster'],
    ['at a labour exchange', 'as manager', [1910]],
  ],
};
export const HERE = ['in this office', 'as head clerk'];

export const CAME = {
  finance: [
    [
      'The accounts for {year} had to be made up again by somebody else.',
      'Left in {year}, when £70 could not be accounted for. Nobody was charged.',
      'Has kept ledgers, and has never had to find a loan.',
    ],
    [
      'The books were in on the day, with the usual corrections.',
      'Had the wages of two hundred people to make up each week.',
      'Kept the ledgers, and twice made up the estimates when the treasurer was ill.',
    ],
    [
      'Found £640 in {year} that two audits had passed over.',
      'The books were made up every Saturday, and no auditor sent them back.',
      'Got a loan of £9,000 for the waterworks at a half per cent less than was asked.',
    ],
  ],
  works: [
    [
      'A culvert laid in {year} fell in the spring after.',
      'The last contract was finished by another firm.',
      'Has drawn plans for roads, and has not yet made one.',
    ],
    [
      'Three miles of road and a school, and the school was four months late.',
      'Kept a gang of thirty at work through two winters.',
      "Has built a good deal to other people's drawings.",
    ],
    [
      'Two bridges and eleven miles of road, all finished within the estimate.',
      'Laid the mains of a town of nine thousand, and the streets were whole again by the winter.',
      'Was sent for in {year}, when the drains of another firm had to be dug up.',
    ],
  ],
  planning: [
    [
      'Took a brickfield in {year}, and the clay ran out in two years.',
      'Sold building land in {year} for what had been given for it.',
      'Three shops were opened on that advice, and two of them have shut.',
    ],
    [
      'Collected the rents and saw to the leases.',
      'Valued land for the railway, and for people who sold to it.',
      'Some houses were sold well in those years, and some were not.',
    ],
    [
      'In {year}, a bad year, there was a tenant for every one of forty farms.',
      'Bought the ground for a siding in {year}, before the price went up.',
      'Brought a boot factory of ninety hands to the town, and it is there still.',
    ],
  ],
  staff: [
    [
      'The office had five head clerks in four years.',
      'Left after a disagreement about who had engaged whom.',
      'Has not had charge of more than one boy.',
    ],
    [
      'Engaged the clerks and kept the minutes.',
      'The office went on much as it had before.',
      'Had nine people to look after, and most of them stayed.',
    ],
    [
      'Took over an office that was half a year behind, and had it straight by Christmas.',
      'Three of the clerks who were trained there have offices of their own.',
      'Engaged forty teachers in six years, and two of them had to go.',
    ],
  ],
};

// The same for our own clerks. Everybody knows what was done here and what wasn't, so these say what they do all day
export const DAILY = {
  finance: [
    ['The quarter has been closed late three times in four.', 'Was moved from the rate books to the letters.'],
    ['Keeps the rate books, and makes few mistakes.', 'Goes round with the collectors, and is known at most doors.'],
    [
      'The others bring their sums to this desk when they will not come out.',
      'Can say without looking who is behind with the rates.',
    ],
  ],
  works: [
    [
      'Has charge of the store, and the store is never right.',
      'Two of the last orders for stone went to the wrong road.',
    ],
    ['Orders the stone, and measures up what has been laid.', 'Keeps the time sheets of the road men.'],
    [
      'Has put more than one estimate right before it went out.',
      'The foremen come to this desk sooner than to any other.',
    ],
  ],
  planning: [
    [
      'Writes the letters about land, and some have to be written twice.',
      'Has mislaid a lease, and it has not been found.',
    ],
    ['Keeps the register of plots and leases.', 'Goes out with the chain when land is to be measured.'],
    ['Knows what every field here was last sold for.', 'Is sent for when an owner has to be talked to.'],
  ],
  staff: [
    ['Has fallen out with most of the other clerks.', 'Engaged two boys last year, and neither has stayed.'],
    ['Keeps the minutes and the wages book.', 'Sees to the post and the stationery.'],
    ['New clerks are put at this desk to be taught.', 'The office is this clerk in all but name.'],
  ],
};

export const LEANS = {
  daring: [
    [
      'Has never owed anybody money.',
      'Advised against every loan that was proposed there.',
      "Kept two years' wages at the bank, and would not have them touched.",
    ],
    [
      'Lost £300 in a tramway company, and put as much into the next.',
      'Was for borrowing the whole sum at once and building in one summer.',
      'Persuaded the last employer to mortgage the old works to build a new one.',
    ],
  ],
  public: [
    [
      'Spoke against the town buying the gasworks.',
      'Is of opinion that a council should own its office and nothing else.',
      "Had the town's carting let to a contractor.",
    ],
    [
      'Spoke for the town buying the gasworks.',
      'Has written to the paper that water and trams should belong to the rates.',
      "Took the town's carting away from the contractor, and had it done by the town's own men.",
    ],
  ],
  care: [
    [
      'Shut the night school in {year}, because it did not pay.',
      'Put the rents up in {year}, and got them.',
      'Had the out-relief brought down by a third in one winter.',
    ],
    [
      'Treasurer of the soup kitchen in the winter of {year}.',
      'Was for keeping the hands on in {year}, when there was half work for them.',
      'Got the school a stove, and dinners for those who came without.',
    ],
  ],
  kin: [
    [],
    [
      'Found places in the office for two cousins and a brother-in-law.',
      'Most of the clerks there came from the one chapel.',
      'Has brought the same three clerks along from post to post.',
    ],
  ],
};

export const FOLK = [
  'a carter at {place}',
  'at the mill',
  'on the farms round {place}',
  'behind a shop counter at {place}',
  'teaching at the school',
  'in the pit',
  'in service at {place}',
  'on the railway',
  'keeping an inn at {place}',
  'a bricklayer at {place}',
  'baking at {place}',
  'mending boots at {place}',
];
