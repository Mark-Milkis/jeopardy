/** Original sample content for the prototype. Nothing here is real show content. */

export type ClueSeed = [question: string, answer: string];
export type CategorySeed = { title: string; note?: string; clues: ClueSeed[]; dd?: number; media?: number };

export const ROUND_ONE: CategorySeed[] = [
  {
    title: 'World Capitals',
    clues: [
      ['The Romans called this capital on the Seine Lutetia.', 'What is Paris?'],
      ['This capital on the Danube is two cities, Buda and Pest, joined in 1873.', 'What is Budapest?'],
      ['In 1908 this city was chosen as Australia\u2019s capital site, a compromise between Sydney and Melbourne.', 'What is Canberra?'],
      ['Ouagadougou is the capital of this West African country, once called Upper Volta.', 'What is Burkina Faso?'],
      ['This New Zealand capital, on Cook Strait, is the southernmost national capital in the world.', 'What is Wellington?'],
    ],
  },
  {
    title: 'Shakespeare\u2019s Second-Best Bed & Other Famous Bequests',
    note: 'Every response is something left to someone in a will.',
    clues: [
      ['Alfred Nobel left most of his fortune to fund these annual prizes.', 'What are the Nobel Prizes?'],
      ['Cecil Rhodes\u2019s will set up this scholarship at Oxford.', 'What is the Rhodes Scholarship?'],
      ['An Englishman who never visited America, James Smithson, left his fortune to found this Washington institution.', 'What is the Smithsonian?'],
      ['John Harvard left his college half his estate and about 400 of these.', 'What are books?'],
      ['In his 1616 will, this playwright left his wife Anne his \u201csecond-best bed.\u201d', 'Who is William Shakespeare?'],
    ],
  },
  {
    title: 'Potpourri',
    dd: 2,
    clues: [
      ['A baker\u2019s dozen is this many.', 'What is thirteen?'],
      ['This \u201cred planet\u201d is named for the Roman god of war.', 'What is Mars?'],
      ['The Mona Lisa hangs in this Paris museum.', 'What is the Louvre?'],
      ['The most powerful chess piece, it combines the moves of the rook and the bishop.', 'What is the queen?'],
      ['A fathom is a unit of depth equal to this many feet.', 'What is six?'],
    ],
  },
  {
    title: 'The 19th Century English Novel',
    clues: [
      ['In Dickens\u2019s A Christmas Carol, this miser is visited by three ghosts.', 'Who is Scrooge?'],
      ['Charlotte Bront\u00eb\u2019s 1847 novel about an orphaned governess takes its title from her name.', 'What is Jane Eyre?'],
      ['Mary Shelley\u2019s 1818 novel is subtitled \u201cThe Modern\u201d this Titan.', 'Who is Prometheus?'],
      ['Thomas Hardy set his novels in this fictional region based on Dorset.', 'What is Wessex?'],
      ['The author of Middlemarch, \u201cGeorge Eliot\u201d was the pen name of this woman.', 'Who is Mary Ann (Marian) Evans?'],
    ],
  },
  {
    title: 'State Nicknames',
    media: 3,
    clues: [
      ['The Sunshine State.', 'What is Florida?'],
      ['The Lone Star State.', 'What is Texas?'],
      ['The Granite State.', 'What is New Hampshire?'],
      ['Shown on the map, this \u201cEvergreen State\u201d borders Canada and Idaho.', 'What is Washington?'],
      ['\u201cLand of Lincoln\u201d appears on this state\u2019s license plates.', 'What is Illinois?'],
    ],
  },
  {
    title: 'Science Names',
    clues: [
      ['Marie Curie won Nobel Prizes in physics and in this other science.', 'What is chemistry?'],
      ['Isaac Newton\u2019s 1687 Principia set out his three laws of this.', 'What is motion?'],
      ['This Russian chemist arranged the elements by atomic weight in 1869, leaving gaps for ones yet to be found.', 'Who is Dmitri Mendeleev?'],
      ['Rosalind Franklin\u2019s \u201cPhoto 51\u201d helped reveal the structure of this molecule.', 'What is DNA?'],
      ['In 1928 Alexander Fleming saw a mould of this genus kill bacteria, leading to penicillin.', 'What is Penicillium?'],
    ],
  },
];

export const ROUND_TWO: CategorySeed[] = [
  {
    title: 'Rivers',
    dd: 3,
    clues: [
      ['The longest river in Africa flows north into the Mediterranean.', 'What is the Nile?'],
      ['The Danube empties into this sea.', 'What is the Black Sea?'],
      ['This river runs through Baghdad.', 'What is the Tigris?'],
      ['Brazil\u2019s great river, it discharges more water than any other.', 'What is the Amazon?'],
      ['The Mekong\u2019s delta lies in the south of this country.', 'What is Vietnam?'],
    ],
  },
  {
    title: 'The Elements',
    clues: [
      ['The symbol Au stands for this precious metal.', 'What is gold?'],
      ['This gas makes up about 78% of Earth\u2019s air.', 'What is nitrogen?'],
      ['The element with atomic number 1.', 'What is hydrogen?'],
      ['Polonium was named by Marie Curie for her homeland, this country.', 'What is Poland?'],
      ['This noble gas, symbol Ne, glows red-orange in signs.', 'What is neon?'],
    ],
  },
  {
    title: 'Composers',
    clues: [
      ['He wrote his Ninth Symphony while almost totally deaf.', 'Who is Beethoven?'],
      ['This Austrian composed The Magic Flute.', 'Who is Mozart?'],
      ['Swan Lake and The Nutcracker were composed by this Russian.', 'Who is Tchaikovsky?'],
      ['This Venetian Baroque composer wrote The Four Seasons.', 'Who is Vivaldi?'],
      ['He composed Rhapsody in Blue in 1924.', 'Who is George Gershwin?'],
    ],
  },
  {
    title: 'World Landmarks',
    clues: [
      ['The Eiffel Tower was built for this city\u2019s 1889 World\u2019s Fair.', 'What is Paris?'],
      ['Machu Picchu was built by this empire.', 'What is the Inca?'],
      ['Shah Jahan built this Indian mausoleum for his wife Mumtaz Mahal.', 'What is the Taj Mahal?'],
      ['The Colosseum stands in this city.', 'What is Rome?'],
      ['The rose-red city of Petra is carved into cliffs in this country.', 'What is Jordan?'],
    ],
  },
  {
    title: 'Olympic History',
    dd: 2,
    clues: [
      ['The first modern Olympics, in 1896, were held in this country\u2019s capital.', 'What is Greece (Athens)?'],
      ['The Olympic flag shows this many interlocking rings.', 'What is five?'],
      ['Jesse Owens won four golds at the 1936 Games in this city.', 'What is Berlin?'],
      ['Nadia Com\u0103neci scored the first perfect 10 at the 1976 Games in this Canadian city.', 'What is Montreal?'],
      ['Paris hosted the Summer Games in 1900, 1924 and in this year.', 'What is 2024?'],
    ],
  },
  {
    title: 'Some Numbers',
    clues: [
      ['Pi, rounded to two decimal places.', 'What is 3.14?'],
      ['A triangle\u2019s interior angles add up to this many degrees.', 'What is 180?'],
      ['The square root of 144.', 'What is 12?'],
      ['This Roman numeral stands for 500.', 'What is D?'],
      ['This sequence begins 1, 1, 2, 3, 5, 8 and bears the name of an Italian mathematician.', 'What is the Fibonacci sequence?'],
    ],
  },
];

export const FINAL = {
  category: '20th Century English Nobility',
  clue: 'In 1922 this peer\u2019s sponsorship led Howard Carter to open Tutankhamun\u2019s tomb.',
  answer: 'Who is Lord Carnarvon?',
};

export const FINAL_GUESSES = [
  'Who is Lord Carnarvon?',
  'Who is Lord Carnarvon?',
  'Who is Lord Byron?',
  'Who is Howard Carter?',
  'Who is Lord Tennyson?',
  'Who is Lord Kitchener?',
];

type PoolEntry = { short: string; long: string; connected?: boolean };

/** Players in join order. The long names are the stress case. */
export const POOL: PoolEntry[] = [
  { short: 'Priya', long: 'Priya Venkataraghavan' },
  { short: 'Marcus', long: 'Marcus Aurelius-Whitfield' },
  { short: 'Josephine M', long: 'Josephine Marguerite Delacroix' },
  { short: 'Dmitri', long: 'Dmitri Alexandrovich Volkov' },
  { short: 'Ana', long: 'Ana Beatriz Fernandes Costa' },
  { short: 'Wei Ling', long: 'Wei Ling Zhang-Hartmann', connected: false },
  { short: 'Tom\u00e1s', long: 'Tom\u00e1s Rodr\u00edguez de la Cruz' },
  { short: 'Siobh\u00e1n', long: 'Siobh\u00e1n O\u2019Callaghan-Reyes' },
  { short: 'Jean-Luc', long: 'Jean-Baptiste Lemaire-Dubois' },
  { short: 'Olumide', long: 'Olumide Adeyemi-Johnson' },
  { short: 'Sofia', long: 'Sofia Alexandra Papadopoulos' },
  { short: 'Ravi', long: 'Ravindranath Krishnamurthy' },
];

/** Deterministic scores used when a shortcut fast-forwards the game. */
export const SAMPLE_SCORES = [1400, 600, 800, 2200, -200, 400, 1000, 1800, 0, 1200, 200, 3000];
