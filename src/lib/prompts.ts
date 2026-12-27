/**
 * 100 festive Christmas prompts mixing easy objects, holiday actions,
 * and hilarious party scenarios.
 */
export const CHRISTMAS_PROMPTS: readonly string[] = [
  // Easy Objects & Classics (30)
  "A smiling snowman with a carrot nose",
  "A giant candy cane",
  "Santa's red sleigh",
  "A steaming mug of hot cocoa",
  "A decorated Christmas tree",
  "A gingerbread house",
  "Rudolph with a glowing red nose",
  "A shiny golden star",
  "A pair of fuzzy Christmas stockings",
  "A wrapped present with a huge bow",
  "A snowy log cabin",
  "A wooden nutcracker soldier",
  "A festive wreath on a front door",
  "A plate of milk and cookies",
  "A crystal snow globe",
  "A pair of ice skates",
  "A jingling silver bell",
  "A sprig of mistletoe",
  "A cozy fireplace with stockings",
  "A twinkling string of fairy lights",
  "An ugly Christmas sweater",
  "A bowl of eggnog with cinnamon",
  "A miniature toy train",
  "A plump Christmas pudding",
  "A shiny red ornament",
  "A pile of snowballs",
  "A wooden rocking horse",
  "A North Pole signpost",
  "A knitted Santa hat",
  "A snowflake under a magnifying glass",

  // Holiday Actions (35)
  "Untangling a giant knot of Christmas lights",
  "Wrapping a bicycle in gift paper",
  "Building an overly ambitious snowman",
  "Carrying a Christmas tree on a tiny car",
  "Baking burnt gingerbread cookies",
  "Hanging ornaments on the highest branch",
  "Sledding downhill way too fast",
  "Singing Christmas carols in the snow",
  "Sneaking a peek at hidden presents",
  "Drinking hot chocolate with way too many marshmallows",
  "Ice skating while holding a cup of cocoa",
  "Kissing under the mistletoe",
  "Shoveling a mountain of snow",
  "Making snow angels in pajamas",
  "Tossing tinsel all over the living room",
  "Writing a three-mile-long wish list",
  "Roasting chestnuts over an open fire",
  "Trying to assemble a complicated toy on Christmas Eve",
  "Wearing matching family holiday pajamas",
  "Putting the star on top of a wobbly ladder",
  "Having an epic snowball fight",
  "Waiting up all night to catch Santa",
  "Shopping at the mall on Christmas Eve",
  "Carving a giant roast turkey",
  "Opening a pair of socks and pretending to love them",
  "Decorating a dog like a reindeer",
  "Knitting a scarf that is way too long",
  "Building a snow fort with a drawbridge",
  "Sliding across the kitchen floor in holiday socks",
  "Hanging a stocking bigger than a person",
  "Drinking eggnog straight from the punch bowl",
  "Trying to fold wrapping paper neatly",
  "Tasting cookie dough before it hits the oven",
  "Giving a very confused cat a Santa hat",
  "Lighting the tallest fireplace log",

  // Funny Holiday Scenarios (35)
  "Santa stuck upside down in a tiny chimney",
  "A reindeer drinking an iced espresso",
  "A gingerbread man running from a hungry golden retriever",
  "A snowman sunbathing on a tropical beach",
  "Elves going on strike for more candy canes",
  "A cat knocking over the Christmas tree",
  "Santa getting a speeding ticket in his sleigh",
  "A polar bear wearing sunglasses and a scarf",
  "Mrs. Claus lifting weights at the North Pole gym",
  "A penguin snowboarding down an iceberg",
  "Rudolph leading the sleigh through a drive-thru",
  "A turkey disguising itself as a Christmas tree",
  "Frosty the Snowman using a hair dryer",
  "Santa trying to parallel park his sleigh",
  "A nutcracker cracking a giant coconut",
  "Two elves arguing over a map of the world",
  "A yeti wrapping presents with giant mittens",
  "Santa checking his naughty list on a smartphone",
  "A dog eating all of Santa's cookies",
  "A snowman trying to drink hot soup",
  "Reindeer playing poker in the barn",
  "Santa accidentally delivering coal to himself",
  "A Christmas tree wearing an ugly sweater",
  "A gingerbread man taking a bubble bath in milk",
  "Elves riding a Roomba across the workshop",
  "Santa getting tangled in his own beard",
  "A penguin slipping on a banana peel",
  "A squirrel stealing shiny ornaments from a tree",
  "Snowmen having a heated snowball duel",
  "Santa riding a skateboard down a snowy roof",
  "A polar bear trying to fit down a chimney",
  "Rudolph's nose powering a disco ball",
  "A mischievous elf hiding inside the cookie jar",
  "Mrs. Claus winning a sleigh race against Santa",
  "A snowman melting in front of a cozy fireplace",
] as const;

export function pickUnusedPrompts(count: number, usedPrompts: string[]): {
  picked: string[];
  updatedUsed: string[];
} {
  const usedSet = new Set(usedPrompts);
  let pool = CHRISTMAS_PROMPTS.filter((p) => !usedSet.has(p));

  // If fewer unused prompts remain than players, reset the cycle smoothly
  // while avoiding any prompt already picked in this round.
  const picked: string[] = [];
  const nextUsed = new Set(usedPrompts);

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  pool = shuffle(pool);
  while (picked.length < count && pool.length > 0) {
    const next = pool.pop()!;
    picked.push(next);
    nextUsed.add(next);
  }

  if (picked.length < count) {
    const pickedSet = new Set(picked);
    const freshPool = shuffle(CHRISTMAS_PROMPTS.filter((p) => !pickedSet.has(p)));
    const resetUsed = new Set<string>(picked);
    while (picked.length < count && freshPool.length > 0) {
      const next = freshPool.pop()!;
      picked.push(next);
      resetUsed.add(next);
    }
    return { picked, updatedUsed: Array.from(resetUsed) };
  }

  return { picked, updatedUsed: Array.from(nextUsed) };
}
