/* Mission: Sam — built-in content (missions, rewards, achievements). No personal data. */
'use strict';

const CATS = {
  rom:  { name: 'Romance',        emoji: '💕', color: '#ff5c8a' },
  adv:  { name: 'Adventure',      emoji: '🧭', color: '#ff9f1c' },
  coz:  { name: 'Cozy',           emoji: '🧸', color: '#c98b5a' },
  self: { name: 'Self-care',      emoji: '🛁', color: '#3fb8aa' },
  baby: { name: 'Baby Prep',      emoji: '🍼', color: '#6f9bff' },
  food: { name: 'Foodie',         emoji: '🍰', color: '#f26a4f' },
  cre:  { name: 'Creative',       emoji: '🎨', color: '#a66cff' },
  sil:  { name: 'Silly',          emoji: '🤪', color: '#e8ae00' },
  fit:  { name: 'Fitness-gentle', emoji: '🧘', color: '#34b97a' },
};

const DIFFS = {
  1: { name: 'Easy peasy', short: 'Easy',   pts: 10,  stars: '⭐' },
  2: { name: 'Medium',     short: 'Medium', pts: 25,  stars: '⭐⭐' },
  3: { name: 'Hard',       short: 'Hard',   pts: 50,  stars: '⭐⭐⭐' },
  4: { name: 'Epic',       short: 'Epic',   pts: 100, stars: '🌟🌟🌟🌟' },
};

/* cat|title|description|difficulty|repeatable(r) */
const MISSION_SRC = [
// ---- Romance
'rom|Love Note Ambush|Hide a handwritten love note somewhere Harry will find it today.|1|r',
'rom|Memory Lane|Pick your favourite photo of the two of you and tell Harry why you love it.|1',
'rom|Kitchen Dance|One whole song, slow dancing with Harry in the kitchen. Phones away!|1|r',
'rom|Compliment Shower|Give Harry three genuine compliments before bedtime.|1|r',
'rom|Say It Out Loud|Tell Harry one thing he did this week that made you feel loved.|1|r',
'rom|Couple Selfie|Take a cute selfie together and make it your lock screen for a week.|1',
'rom|Question Game|Ask each other 10 "get to know you" questions over a hot drink.|2|r',
'rom|Stargazing Cuddle|Wrap up warm and look at the stars (or the moon) together for 10 minutes.|2',
'rom|Playlist of Us|Build a 10-song playlist that tells the story of the two of you, then share it.|2',
'rom|Date Night In|Plan a candlelit date night at home. You pick the theme, the food and the film.|3',
'rom|First Date Redo|Recreate your first date (the food, the outfit, the questions) as best you can.|3',
'rom|The Love Letter|Write Harry a full-page letter about your favourite memories together.|3',
'rom|Slow Morning|Spend a whole morning screen-free: hot drinks, blankets and each other.|3',
// ---- Adventure
'adv|New Café Quest|Try a café neither of you has been to before. Rate the hot chocolate out of 10.|1|r',
'adv|Mystery Drive|Let Harry drive somewhere you have never been. You choose the snack stop.|2',
'adv|Local Tourist|Visit a Vancouver spot you have never been to, and take one photo to prove it.|2',
'adv|Sunset Spot|Catch a sunset somewhere beautiful (blanket and flask optional).|2|r',
'adv|Picnic Date|Picnic outdoors if the weather is kind. A blanket on the living room floor also counts.|2',
'adv|Hidden Gem Walk|Find a street, park or trail you have never walked and explore it together.|2',
'adv|Photo Safari|Take 10 photos of the most interesting things in your neighbourhood.|2',
'adv|Farmers Market Find|Browse a local market and pick one thing neither of you has tried.|2',
'adv|Festive Lights Tour|Go and see Christmas lights near you. Bonus: rate the best house.|2',
'adv|Scenic Lookout|Head to a view that makes you say "wow". Sit a while and soak it up.|2',
'adv|Dream Trip Planning|Pick a dream destination together and sketch a rough 5-day itinerary.|3',
'adv|Babymoon Day Out|Plan and enjoy a mini "babymoon" day: somewhere calm, comfy and just for the two of you.|4',
'adv|Say Yes Day|For 4 hours you both say yes to each other\'s (reasonable!) spontaneous ideas.|4',
// ---- Cozy
'coz|Hot Chocolate Bar|Set up a hot chocolate station with at least three toppings.|1|r',
'coz|Cuddle Session|20 minutes of pure cuddling. No phones, no TV.|1|r',
'coz|Candlelit Reading Hour|Read side by side for an hour with a candle and a blanket.|1',
'coz|Cosy Playlist|Make a "rainy day at home" playlist and play it all evening.|1',
'coz|Tea Swap|Make each other the perfect hot drink, exactly how the other likes it.|1|r',
'coz|Read Aloud|Read a chapter of a book out loud, to Harry or to the bump.|1|r',
'coz|Blanket Fort|Build a blanket fort big enough for two (and snacks) and spend the evening in it.|2',
'coz|Board Game Night|Play a board or card game. Loser does the next hot drink run.|2|r',
'coz|Puzzle Time|Work on a jigsaw together for at least 30 minutes.|2',
'coz|Pyjama Day|A full day in pyjamas. Zero guilt allowed.|2',
'coz|Movie Marathon|Pick a cosy film trilogy (or three favourites) and watch them back-to-back with snacks.|3',
'coz|Lazy Sunday Nap|A proper afternoon nap together, curtains drawn.|2',
// ---- Self-care
'self|Water Challenge|Drink 8 glasses of water today. Tick them off as you go.|1|r',
'self|Early Night|Be in bed with the lights out by 9:30pm.|1|r',
'self|Gratitude Three|Write down three things you are grateful for today.|1|r',
'self|Journal Page|Write one page in a journal about how you are feeling right now.|1|r',
'self|Mini Meditation|Five quiet minutes of breathing or a guided meditation.|1|r',
'self|Power Nap|A 20-minute nap. Alarm optional, guilt not allowed.|1|r',
'self|Warm Bubble Bath|A comfortably warm (not hot!) bath with music or a podcast.|1|r',
'self|Ask For Help|Tell Harry one thing you need help with today. He is delighted to be asked.|1|r',
'self|Kind Words To Self|Say three kind things about yourself out loud, in the mirror.|1|r',
'self|Treat Yourself|Pick out one little treat just for you. Harry is not allowed to veto it.|1',
'self|Face Mask & Tunes|Face mask on, favourite songs up. Ten minutes of pure pampering.|1',
'self|Phone-Free Hour|One whole hour with your phone in another room.|2',
'self|Pamper Evening|Mani-pedi (or Harry-assisted foot soak) and fluffy socks.|2',
'self|Home Spa Day|Full at-home spa day: bath, mask, massage, snacks, comfy robe. Harry is on staff.|4',
// ---- Baby Prep
'baby|Sing To The Bump|Sing (or hum) a song to the bump. Any song counts.|1|r',
'baby|Bump Talk|Tell the bump about your day. Bonus points for silly voices.|1|r',
'baby|Bump Photo|Take a bump photo today and add it to the album.|1|r',
'baby|Hospital Bag Check|Re-check the hospital bag against the list and top up anything missing.|2',
'baby|Name Shortlist|Each write your top 5 names. Compare notes and see what matches.|2',
'baby|Wash The Tiny Clothes|Wash and fold a load of tiny baby clothes. Try not to melt.|2',
'baby|Nursery Corner Tidy|Tidy one corner of the nursery or baby area until it is perfect.|2',
'baby|Diaper Station Setup|Set up a changing station with everything within arm\'s reach.|2',
'baby|First Playlist|Build a playlist of songs you want the baby to grow up with.|2',
'baby|Phone Numbers List|Write the midwife, doctor and hospital numbers and stick them on the fridge.|2',
'baby|Swaddle School|Watch a swaddle tutorial and teach Harry. Practise on a teddy.|2',
'baby|Car Seat Check|Make sure the car seat is fitted properly and you both know how it works.|3',
'baby|Birth Plan Chat|Sit down together and note your preferences. Keep it flexible and kind.|3',
'baby|Freezer Meal Prep|Cook and freeze one batch of easy dinners for the newborn weeks.|3',
'baby|Letter To Baby|Write a letter to your little one for them to read when they are older.|3',
'baby|Newborn Readiness Run|Go through the full checklist: bag, car seat, meals, contacts, nursery. All done!|4',
'baby|Time Capsule|Fill a box with notes, photos and little keepsakes for baby\'s 18th birthday.|4',
// ---- Foodie
'food|Try It Tuesday|Try one food you have never eaten before (pregnancy-safe, of course).|1|r',
'food|Dessert First|Have dessert before dinner. Just once. Just today.|1',
'food|Snack Board|Build a snack board with at least five different things.|1|r',
'food|Smoothie Showdown|Each make a smoothie. Harry judges, then secretly loves both.|1',
'food|Cuppa Queen|Make Harry a proper cup of tea, exactly how he likes it.|1|r',
'food|Breakfast Surprise|Make breakfast for Harry before he asks (or have it ready when he wakes).|2',
'food|Cook Together|Pick a recipe and cook it side by side. Taste as you go.|2|r',
'food|Takeaway Taste Test|Try a new takeaway place and score it together.|2',
'food|Pancake Stack|Make a ridiculous stack of pancakes with at least three toppings.|2',
'food|Cookie Bake|Bake a batch of cookies and share them with someone sweet.|2',
'food|Sunday Roast|Cook (or plan) a proper Sunday roast with all the trimmings.|3',
'food|Homemade Pizza Night|Make pizzas from scratch, each with your own toppings.|3',
'food|Menu Night|Design a 3-course menu and serve it with candles on the table.|3',
'food|Grand Feast|Cook a full three-course dinner for the two of you, with proper table setting.|4',
// ---- Creative
'cre|Song Dedication|Pick a song that is "us" and send it to Harry with a short message.|1',
'cre|Draw Each Other|Five-minute portraits of each other. No erasing, no judging.|2',
'cre|Scrapbook Page|Make one scrapbook page about a favourite memory.|2',
'cre|Poem For Harry|Write a short poem about Harry. Rhymes optional, feelings mandatory.|2',
'cre|Handmade Card|Make a handmade card for someone you love.|2',
'cre|Video Message|Record a one-minute video message for the baby to watch one day.|2',
'cre|Couple Bucket List|Write a bucket list of 20 things to do together.|2',
'cre|Silly Story|Write a short story where Harry is the hero (or the villain).|2',
'cre|Photo Album Curation|Pick 20 favourite photos and put them in a shared album.|3',
'cre|Paint Night|Paint something together. It is allowed to look terrible.|3',
'cre|Nursery Collage|Make a collage or little artwork for the nursery wall.|3',
'cre|Bump Painting|Paint a design on your bump (with safe, washable paint) and take photos.|3',
'cre|Family Memory Book|Start a memory book: first chapters, photos and little stories of your journey.|4',
// ---- Silly
'sil|Dad Joke Duel|Trade dad jokes until someone groans. Loser makes the tea.|1|r',
'sil|Funny Voices Dinner|Talk in an accent of your choice all the way through dinner.|1',
'sil|Secret Handshake|Invent a secret handshake or code word that only you two know.|1',
'sil|Silly Selfie Series|Take five increasingly silly selfies with Harry.|1|r',
'sil|Plushie Hide-and-Seek|Hide a plushie somewhere in Harry\'s day (bag, coat pocket, sock drawer).|1',
'sil|Weather Reporter|Deliver tomorrow\'s forecast in a dramatic news-reporter voice.|1|r',
'sil|Sock Puppet Show|Put on a two-minute sock puppet show for Harry.|2',
'sil|Lip Sync Battle|Pick a song each and lip-sync it like you mean it. Harry judges.|2',
'sil|Living Room Fashion Show|Strut the living room in your silliest outfit combo. Harry commentates.|2',
'sil|Charades Night|Play charades with movies, songs or baby names.|2|r',
'sil|Bad Movie Night|Pick the worst-rated film you can find and heckle it together.|2',
'sil|Awards Ceremony|Host an at-home awards ceremony with homemade trophies and speeches.|4',
// ---- Fitness-gentle (always check with your doctor or midwife)
'fit|Gentle Stroll|A relaxed 15-minute stroll. Fresh air is the goal, not speed.|1|r',
'fit|Stretch Break|Five minutes of gentle stretching.|1|r',
'fit|Birthing Ball Bounce|Ten minutes on the birthing ball with some gentle hip circles.|1|r',
'fit|Dance Break|One song. Dance however you like in the living room.|1|r',
'fit|Breathing Practice|Five minutes of slow, deep breathing practice.|1|r',
'fit|Evening Stroll Together|A quiet walk with Harry after dinner.|1|r',
'fit|Shoulder Roll Hour|Do shoulder rolls and neck stretches once an hour for a morning.|1',
'fit|Foot Stretch & Roll|Roll your feet over a ball and stretch your calves. Aaah.|1',
'fit|Prenatal Yoga Flow|A short, doctor-approved prenatal yoga video or flow.|2|r',
'fit|Walk & Talk|A 30-minute walk where you chat about anything except chores.|2',
'fit|Park Loop|Do a full loop of your favourite park at your own pace.|2',
'fit|Gentle Swim|If your doctor approves, an easy float or swim to relax your body.|3',
];

const MISSIONS = MISSION_SRC.map((line, i) => {
  const [cat, title, desc, diff, rep] = line.split('|');
  const d = +diff;
  return { id: 'm' + String(i + 1).padStart(3, '0'), cat, title, desc, diff: d, pts: DIFFS[d].pts, rep: rep === 'r' };
});

/* Default rewards: id, emoji, title, cost, desc */
const REWARD_SRC = [
'🫖|Tea in Bed|Harry brings you a hot drink in bed, just the way you like it.|20',
'🍫|Hot Chocolate Delivered|A big mug, whipped cream and marshmallows. On the sofa, on request.|25',
'🎬|Movie Pick|You choose tonight\'s film. No arguments, no "are you sure?".|30',
'🛋️|Snuggle Marathon|Harry is your personal blanket for an hour. No phone allowed.|30',
'📺|Pick The Show|You choose what to watch all week.|30',
'🎶|Car Playlist Control|You are in charge of the music for the next car ride.|25',
'🦶|Foot Rub|A proper 15-minute foot rub from Harry.|40',
'🎩|Silly Hat Day|Harry wears a silly hat of your choosing for a whole day.|45',
'🍽️|Dishes Dodged|Harry does all the dishes today.|40',
'🧺|Laundry Done|Harry does a full load of laundry, washed, dried and folded.|50',
'🍦|Dessert Run|Harry fetches your dessert of choice. Weather and time are no excuse.|50',
'🧾|Skip-A-Chore Voucher|Skip any one chore, no questions asked.|50',
'🥞|Breakfast in Bed|Harry makes breakfast and serves it to you in bed. Tray included.|60',
'💆|Back Massage|20 minutes of back and shoulder massage.|60',
'🛁|Candlelit Bath Run|Harry runs you a warm bath with candles and a playlist of your choice.|60',
'😴|Nap Guard Duty|Harry guards your nap for two hours. Nobody disturbs the queen.|80',
'🍝|Harry Cooks Dinner|Harry cooks dinner of your choice, and cleans up after.|100',
'🥡|Takeaway of Choice|Your favourite takeaway, your choice, Harry pays.|100',
'🌷|Flowers|A bouquet of your favourite flowers, delivered with a handwritten note.|120',
'🛌|Sleep-In Pass|Harry takes the morning shift while you sleep in.|120',
'🍼|Harry Does a Night Feed|Harry takes one night feed so you get a solid stretch of sleep.|150',
'💝|Pamper Kit|A little box of pampering goodies picked by Harry.|150',
'🧘|Solo Time|Two hours to yourself while Harry takes care of everything.|150',
'⚖️|Final Say Veto|One veto on a small household decision. Use it wisely.|175',
'🧹|Chore-Free Day|Harry does every chore for one whole day.|200',
'🎁|Surprise Gift|Harry gets you a surprise gift (under $30) that he thinks you will love.|200',
'🥂|Weekend Brunch Out|Brunch at a place of your choice. Harry pays and drives.|250',
'🧞|Wish Granted|One (reasonable!) wish, granted by Harry.|250',
'🌹|Date Night Out|Harry plans and pays for a proper date night out.|300',
'🌙|Night Shift Hero|Harry does ALL the night duties tonight. You sleep. Really.|350',
'💅|Spa Day|A spa day: massage, treatments or at-home pampering. Harry sorts it all.|400',
];

const REWARDS = REWARD_SRC.map((line, i) => {
  const [emoji, title, desc, cost] = line.split('|');
  return { id: 'r' + String(i + 1).padStart(3, '0'), emoji, title, desc, cost: +cost };
});

const LEVEL_TITLES = ['Rookie Sweetheart','Mission Cadet','Cuddle Scout','Snack Strategist','Romance Ranger','Cozy Captain','Adventure Ace','Nesting Knight','Queen of Quests','Legend of Love','Supreme Sweetheart','Mission Master'];

/* Achievements: id, emoji, name, description, [stat key, goal] */
const ACH_SRC = [
// volume
'🌱|First Steps|Complete your first mission.|done|1',
'🖐️|High Five|Complete 5 missions.|done|5',
'🔟|Double Digits|Complete 10 missions.|done|10',
'🏅|Quarter Century|Complete 25 missions.|done|25',
'🥈|Half Century|Complete 50 missions.|done|50',
'🏆|Centurion|Complete 100 missions.|done|100',
// streaks
'🔥|On a Roll|Reach a 3-day mission streak.|streak|3',
'⚡|Week of Wonder|Reach a 7-day mission streak.|streak|7',
'🌟|Fortnight of Fun|Reach a 14-day mission streak.|streak|14',
'👑|Unstoppable|Reach a 30-day mission streak.|streak|30',
// categories
'💞|Hopeless Romantic|Complete 5 Romance missions.|c_rom|5',
'🗺️|Intrepid Explorer|Complete 5 Adventure missions.|c_adv|5',
'🧣|Cozy Champion|Complete 5 Cozy missions.|c_coz|5',
'🌸|Zen Master|Complete 5 Self-care missions.|c_self|5',
'👶|Nesting Pro|Complete 5 Baby Prep missions.|c_baby|5',
'🍕|Foodie Fan|Complete 5 Foodie missions.|c_food|5',
'🖌️|Creative Spark|Complete 5 Creative missions.|c_cre|5',
'🤡|Class Clown|Complete 5 Silly missions.|c_sil|5',
'🌿|Gentle Mover|Complete 5 Fitness-gentle missions.|c_fit|5',
'🌈|All-Rounder|Complete at least one mission in every category.|cats|9',
// points & levels
'💰|Pocket Money|Earn 100 points in total.|earned|100',
'💎|Point Collector|Earn 500 points in total.|earned|500',
'🪙|Treasure Hunter|Earn 1,000 points in total.|earned|1000',
'🏰|Point Palace|Earn 2,500 points in total.|earned|2500',
'🎖️|Level 5|Reach level 5.|level|5',
'🚀|Level 10|Reach level 10.|level|10',
// rewards
'🎀|First Treat|Redeem your first reward.|redeemed|1',
'🛍️|Treat Yourself|Redeem 5 rewards.|redeemed|5',
'💸|Big Spender|Redeem a reward worth 300 points or more.|maxcost|300',
// special
'⚔️|Epic Hero|Complete an Epic mission.|epics|1',
'🐦|Early Bird|Finish a mission before its due date.|early|1',
'🎯|Triple Threat|Complete 3 missions in a single day.|perday|3',
'🏖️|Weekend Warrior|Complete a mission on a Saturday or Sunday.|weekend|1',
'🦉|Night Owl|Claim a mission after 9pm.|night|1',
'📖|Storyteller|Add a note to 5 of your claims.|notes|5',
'🔁|Back For More|Complete the same repeatable mission 3 times.|repeats|3',
'🎁|Sweet Surprise|Receive bonus points from Harry.|bonus|1',
'🤝|Trust Fall|Self-complete a mission in Trust Mode.|selfdone|1',
'🧱|Rebuilt|Try again after a "not quite" and nail it.|retry|1',
'🥇|Mission Master|Unlock 30 other achievements.|achs|30',
];

const ACHIEVEMENTS = ACH_SRC.map((line, i) => {
  const [emoji, name, desc, stat, goal] = line.split('|');
  return { id: 'a' + String(i + 1).padStart(2, '0'), emoji, name, desc, stat, goal: +goal };
});
