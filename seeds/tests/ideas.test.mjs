import test from 'node:test';
import assert from 'node:assert/strict';
import { understand, suggest, preview, check, EXAMPLES } from '../src/ideas.js';

const START = '2027-01-02';
const year = (goal, minutes = 10, days = 365, more = {}) => preview({ goal, start: START, date: START, minutes, ...more }, days);
const kind = goal => understand(goal).kind;

// Goals the way people type them: everyday, odd, misspelled, in other languages and vague
const GOALS = `Run a 10K|Run a half marathon|run a mile without dying|Walk 10,000 steps a day|Walk every day|Do 50 push-ups|go to the gym 3x a week|get in shape|loose 8 kilos|make the soccer team|make varsity basketball|ride my bike to work|do a cartwheel|Learn to swim|Do the splits|More sleep|eat healthier|drink 8 cups of water|be on my phone less|play less fortnite|stop drinking soda|eat less takeout|Stop smoking|quit vapeing|stop biting my nails|floss every day|Save $1,000|Ahorrar dinero para visitar a mi familia|Pay off my credit card|pay off $12,000 in student loans|Read 24 books|read Harry Potter|Write a novel|Write poetry|Write down our family stories|Journal every day|Learn Spanish|lern english beter for my job|learn sign language|Play guitar|Sing in front of people|Draw every day|Learn watercolor|Get better at photography|Learn to cook Thai food|Bake sourdough|Grow tomatoes|learn to knit a sweater|Woodworking|Learn Python|Build an app|get better grades in chemistry|get an A in APUSH|Get a 1500 on the SAT|Learn to drive|Get into Stanford|find a new job i actually like|Get a promotion|open a bakery|Start a podcast|stop procrastinating|Declutter my house|Renovate the kitchen|Launch my portfolio|Plan my wedding|Build a treehouse|play with the kids more|Jugar mas con mis hijos|teach my son to read|talk to my mom every sunday|Make more friends|Find a girlfriend|Be a better husband|Be kinder|Pray every day|Meditate|beat my anxiety|Volunteer at the animal shelter|Travel to Japan|Travel more|Get better at public speaking|Learn chess|get better at excel for work|Learn about Roman history|become a nurse|Be more patient|be a better listener|Learn to make video calls with my grandson|learn how to use my new ipad|Get pregnant|get through my divorce|take care of my sick mother|Recover from surgery|Come out to my parents|get my green card|get my own apartment|win the regional robotics competition|Adopt a dog|Run for class president|学习英语|idk`.split('|');

test('the same input always gives the same answer', () => {
  for (const goal of GOALS) for (const skip of [0, 1, 3]) {
    const ask = { goal, date: '2027-04-09', start: START, minutes: 10, count: 50, recent: ['Walk for 10 minutes'], skip };
    assert.deepEqual(suggest(ask), suggest({ ...ask }));
  }
});

test('a whole year at all three lengths: clean sentences, no near repeats, few generic lines', () => {
  for (const goal of GOALS) for (const minutes of [5, 10, 20]) {
    const days = year(goal, minutes), times = {}; let generic = 0;
    assert.equal(days.length, 365);
    days.forEach((x, i) => {
      const at = `${goal}, ${minutes} min, day ${i}: ${x.t} ~ ${x.why}`;
      for (const s of [x.t, x.why]) {
        assert.doesNotMatch(s, /undefined|null|NaN|[<>{}[\]@#%~^|]|\(s\)|\?\?| {2}| [,.]|^\s|\s$/, at);
        assert.doesNotMatch(s, /["']/, 'straight quotes: ' + at);
        assert.doesNotMatch(s, /\b(\w+) \1\b/i, 'doubled word: ' + at);
        assert.doesNotMatch(s, /\ba (?!one|eu|u[sn]i)[aeio]|\ban [bcdfgjklmnpqrstvwxyz]/i, 'a or an: ' + at);
        assert.doesNotMatch(s, /\b(?:1|one) (?:minutes|times|rounds|lines|pages|words|meals|things|questions|lunches|dinners)\b/i, 'singular: ' + at);
        assert.doesNotMatch(s, /\b(?:[2-9]|\d\d+|two|three|four|five|six|eight|ten) (?:minute|time|round|line|page|word|meal|thing|question)\b(?!-)/i, 'plural: ' + at);
        assert.doesNotMatch(s, /[!—–]|\p{Extended_Pictographic}/u, 'punctuation: ' + at);
        assert.match(s, /^[A-Z“]/, at);
      }
      assert.ok(x.t.length <= 70, 'too long: ' + at); assert.ok(x.why && x.why.length <= 90, at);
      assert.equal(x.m === minutes || /^Longer/.test(x.t), true, at);
      times[x.t] = (times[x.t] || 0) + 1;
      if (x.g) { generic++; assert.equal(times[x.t], 1, 'generic twice: ' + at); }
      if (!/^Longer/.test(x.t)) for (let j = Math.max(0, i - 10); j < i; j++) assert.notEqual(days[j].t, x.t, `repeat after ${i - j} days: ${at}`);
    });
    assert.ok(generic <= 18, `${goal}: ${generic} generic lines`);
    const [most, n] = Object.entries(times).sort((a, b) => b[1] - a[1])[0];
    assert.ok(n <= 14, `${goal}, ${minutes}: "${most}" came up ${n} times`);
  }
});

test('asking for another idea gives clearly different ones', () => {
  for (const goal of GOALS) for (const date of ['2027-01-03', '2027-03-20', '2027-11-11']) {
    const ideas = [0, 1, 2, 3, 4, 5].map(skip => suggest({ goal, date, start: START, skip }).t);
    assert.equal(new Set(ideas).size, 6, goal + ' ' + date + '\n' + ideas.join('\n'));
  }
});

test('recent actions are not suggested again', () => {
  for (const goal of GOALS) {
    const ask = { goal, date: '2027-06-01', start: START, count: 90 }, first = suggest(ask);
    assert.notEqual(suggest({ ...ask, recent: [first.t] }).t, first.t, goal);
  }
});

test('goals can go on for years', () => {
  for (const goal of ['Run a 10K', 'Learn Spanish', 'Save $1,000', 'Read 24 books', 'Spend more time with my family', 'win the science fair']) {
    const later = preview({ goal, start: START, date: '2028-02-01', count: 400 }, 120);
    assert.equal(later.length, 120); assert.ok(new Set(later.map(x => x.t)).size > 45, goal);
    assert.ok(!later.some(x => x.g || /this year/.test(x.t)), goal);
    assert.ok(suggest({ goal, start: START, date: '2035-02-01', count: 2000 }).t);
  }
});

test('longer runs grow with the race, gently, and ease off at the end', () => {
  for (const [goal, peak] of [['Run a 5K', 35], ['Run a 10K', 70], ['Run a half marathon', 120], ['run a marathon', 180]]) {
    const long = year(goal, 10).filter(x => /^Longer run/.test(x.t)).map(x => x.m);
    assert.ok(long.length > 30, goal); assert.ok(Math.max(...long) <= peak && Math.max(...long) >= peak - 15, `${goal} ${Math.max(...long)}`);
    let best = long[0];
    for (const m of long) { assert.ok(m <= Math.max(best + 5, best * 1.2), `${goal}: ${best} to ${m}`); best = Math.max(best, m); }
    assert.ok(long.at(-1) < best * 0.75, goal + ' eases off');
  }
  const first = year('Run a 10K').slice(0, 60), last = year('Run a 10K').slice(280);
  assert.ok(first.some(x => /^Walk .* jogs mixed in/.test(x.t))); assert.ok(!last.some(x => /walk to the next|jogs mixed in|lamppost/.test(x.t)));
  // somebody who has only done a few is not sent on a long one
  const day = year('Run a marathon').findIndex((x, i) => i > 250 && /^Longer/.test(x.t)), date = year('Run a marathon')[day].date;
  assert.ok(suggest({ goal: 'Run a marathon', start: START, date, count: 10 }).m < 60);
});

test('plain: true never gives a generic line', () => {
  for (const goal of ['Run a 10K', 'Learn Spanish', 'Be more patient', 'win the science fair', 'Get pregnant']) for (const day of year(goal)) if (day.g) {
    const other = suggest({ goal, start: START, date: day.date, plain: true });
    assert.ok(!other.g); assert.notEqual(other.t, day.t);
  }
});

test('coming back after a gap gets something easy and short', () => {
  for (const goal of GOALS) for (const date of ['2027-01-20', '2027-06-15', '2027-12-28', '2028-03-03']) for (const skip of [0, 1]) {
    const x = suggest({ goal, start: START, date, minutes: 20, count: 12, gap: 4, skip });
    assert.ok(!x.g && x.m === 5, goal);
    assert.doesNotMatch(x.t, /how you are doing with|so far|compare|look back|progress|longer run|this year|got wrong/i, goal + ': ' + x.t);
  }
});

test('a goal with a date: plans back from it, asks once how it went, then winds down', () => {
  for (const [goal, label] of [['Submit my thesis by 30 June', 'June 30'], ['launch my portfolio by June 30', 'June 30'], ['pass my driving test by 15 may', 'May 15'], ['finish my novel by christmas', 'Christmas']]) {
    const days = year(goal, 10, 365 + 30), at = days.findIndex(x => x.t.startsWith('Did you make it by ' + label)), before = days.slice(0, at), after = days.slice(at + 1, at + 60);
    assert.ok(at > 30, goal + ' ' + at); assert.equal(days.filter(x => x.t.startsWith('Did you make it')).length, 1);
    assert.ok(before.filter(x => x.t.includes(label)).length >= 4, goal); assert.ok(before.slice(-8).some(x => /do less/.test(x.t)) && before.slice(-4).some(x => /then rest/.test(x.t)), goal);
    assert.ok(!after.some(x => x.t.includes(label) || /Write \d+ (?:plain )?words|supervisor|practice questions/.test(x.t)), goal);
  }
  assert.equal(understand('Read 12 books in june').deadline, 'in june'); assert.equal(understand('run a marathon in october').deadline, 'in october');
  assert.equal(understand('march in the parade').deadline, ''); assert.equal(understand('stay warm this winter').deadline, '');
  assert.ok(year('launch my portfolio').slice(0, 7).some(x => /Choose a date/.test(x.t)));
});

test('goals with no plan of their own: quoted exactly, short list of strong lines, and their own steps come back', () => {
  const goal = 'swim with dolphins', days = year(goal);
  assert.ok(days.slice(0, 10).some(x => x.t.includes('“Swim with dolphins”')));
  for (const g of [goal, 'escape to somewhere I can see the sea', 'Win an argument with my landlord']) for (const x of year(g)) assert.doesNotMatch(x.t, /get there|morning after|that matters for this|you started for this|least sure about|scariest step|test your idea|Decide on a/, g + ': ' + x.t);
  const own = ['Call the aquarium', 'save £5 for the trip', 'Watch a dolphin film'], recent = [], used = []; let n = 0;
  for (let d = 0; d < 120; d++) {
    const date = new Date(Date.UTC(2027, 0, 2) + d * 864e5).toISOString().slice(0, 10), x = suggest({ goal, start: START, date, count: d, recent: recent.slice(-30), own });
    if (own.includes(x.t)) { n++; assert.ok(!used.slice(-10).includes(x.t), x.t + ' came back too soon'); assert.match(x.why, /you/i); }
    recent.push(x.t); used.push(x.t);
  }
  assert.ok(n >= 20 && n <= 45, 'own steps came up ' + n + ' times');
  for (const x of year('Run a 10K', 10, 90, { own })) assert.ok(!own.includes(x.t));
});

test('the weeks shown at setup lead with practice, never with filler', () => {
  for (const goal of GOALS) for (let d = 0; d <= 40; d++) {
    const date = new Date(Date.UTC(2027, 0, 2) + d * 864e5).toISOString().slice(0, 10);
    assert.ok(!suggest({ goal, start: START, date, count: d }).g, goal + ' day ' + d);
  }
});

test('two goals in one sentence take turns', () => {
  const g = understand('Eat better and sleep more'); assert.equal(g.kind, 'eat'); assert.equal(g.parts.length, 2);
  const days = year('eat better and sleep more', 10, 30);
  assert.ok(days.filter(x => /\b(?:bed\w*|sleep|alarm|wake|woke|night)\b/i.test(x.t)).length >= 8); assert.ok(days.filter(x => /\b(?:meal|foods?|fruit|vegetables?|breakfast|lunch|snacks?|drink)\b/i.test(x.t)).length >= 8);
  const at = { goal: 'eat better and sleep more', start: START, date: '2027-01-12' }; assert.notEqual(suggest(at).t, suggest({ ...at, skip: 1 }).t);
  for (const whole of ['Clean the house and keep it clean', 'get over my divorce and move on', 'read war and peace', 'spend time with my mum and dad', 'save up and buy a car', 'learn black and white photography', 'write and publish a book']) assert.equal(understand(whole).parts, undefined, whole);
  for (const whole of ['starve myself and sleep more', 'eat better and stop wanting to die']) assert.equal(kind(whole), 'care', whole);
});

test('goals about somebody else help them, and never push', () => {
  for (const goal of ['help my daughter with her anxiety', 'get my dad to stop smoking', 'help my husband lose weight', 'support my son through his exams', 'teach my nephew to swim', 'be there for my best friend after her mum died']) assert.equal(kind(goal), 'support', goal);
  assert.equal(kind('help my son read'), 'family'); assert.equal(kind('visit my grandad in hospital every week'), 'carer');
  for (const x of year('be there for my best friend after her mum died')) assert.doesNotMatch(x.t, /celebrate one|win together|did well|tiny ones/i);
});

test('medicines and driving are careful', () => {
  for (const goal of ['get off antidepressants', 'stop taking my meds', 'come off sertraline']) { const g = understand(goal); assert.equal(g.kind, 'heal', goal); assert.match(suggest({ goal, start: START, date: START }).t, /doctor/); }
  for (const goal of ['learn to drive in the snow', 'drive on the motorway without panicking']) { assert.equal(kind(goal), 'driving', goal); for (const x of year(goal)) assert.doesNotMatch(x.t, /film one|play around|eyes closed|no aim/i); }
});

// Goals as people type them, from reading whole years by hand
const TYPED = "get my nails to stop breaking|learn how to whistle with my fingers|stop interupting people|run the london marathon for charity|pay for my daughters braces|be less awkward at parties|read all of agatha christie|finally learn to swim at 52|get my dads watch fixed|make 10 tiktoks a month|move to portugal|become a nurse|not fight with my mum so much|plant a wildflower patch for the bees|get off my phone at dinner|learn to do my own taxes|beat my grandad at dominoes|get through chemo|draw a comic about my cat|walk again after my knee surgery|save for a ps5|make the cheer squad|keep the kitchen clean for once|get out of debt before my 40th|learn sign language for my nephew|quit vaping|hike every sunday|get better at small talk in english|see my brother more he lives far|open a tiny coffee van|stop buying clothes i dont need|win at pub quiz|get my steps up to 8000|do something nice for my wife every week|memorise 20 poems|tidy the garage so the car fits|be the kind of teacher kids remember|ride my bike to work|get fluffy to like the vet|learn to forgive my sister|make my granny a quilt|build a treehouse with the kids|understand football so i can watch with my boyfriend|eat breakfast like a normal person|find out what i actually want to do with my life|have one adventure a month|get a seat on the school council|say yes more|invent something|talk to my plants and have them live|get fit|be happy|lose weight|save money|read more|get healthy|sleep better|be a better person|get organized|eat better|drink more water|learn to cook|exercise and eat healthy|quit smoking and save the money|learn piano and sing better|pass my exams and make new friends|pray more and worry less|get a better job, then travel|help my son read|help my daughter make friends|get my mum to go out more|teach my little brother to ride a bike|help my wife relax|be there for my best friend after her mum died|help my class raise money for a trip|support my son through his exams|get my dog to stop barking at everyone|beat my fear of dogs|write my vows|look good in a suit by june|learn to drive in the snow|see a whale|have people over more|be a dj at my cousins wedding|make peace with getting older|wake up at 5 like the ceos|learn all the capitals|finish what i start|have a garden like my nonna|run a mile without stopping|get my drivers permit|eat less meat but not go veggie|stop losing my keys|talk to god more|get my art in a gallery|get along with my stepdad|visit my grandad in hospital every week|swim with my kids without being scared|carry my own shopping up the stairs again|be the first in my family to graduate|watch the sunrise once a week|learn to say sorry|be healthier|make more friends|exercise|learn a language|travel more|spend less|get good grades|stop being on my phone so much|find a job|be less stressed|write more and watch less netflix|get strong and eat right|learn to knit and crochet|save for a house and pay off my car|help my boyfriend get sober|help my daughter learn her spellings|get my brother and me talking again|teach my grandma to text|help my son deal with bullies|look after my dad now hes on his own|make my kids laugh every day|finish chemo and go to the beach|get my smile back|do a cold swim every month|not cry at work|learn to fold a fitted sheet|eat at 30 new restaurants|be the fun aunt|find a church|go a whole year without buying plastic bottles|have a proper hobby|learn to like running|take the stairs|get my confidence back after having kids|walk my daughter down the aisle|dance at my sons wedding with my bad hip|stop being the quiet one at work|fix my posture|get the cat and dog to get along|grow my business to 5 clients|pass the bar|get a tan without burning|reread harry potter in spanish|win my fantasy league|learn 3 songs on the harmonica|be a grandad who plays|do 50 press ups|get my drawings into a zine|say goodnight to my wife every night|stop wasting food|learn cpr|see all my cousins|start over in a new town|eat healthy|work out|be more confident|learn guitar|read books|be more productive|write a book|start a business|drink less alcohol|spend time with family|get fit and read more|cook more and order less takeout|learn french and go to paris|sleep more, stress less|pay off debt and start investing|help my sister move on from her ex|help my dad retire|teach my son to tie his shoes|support my husband while he changes careers|get my students excited about science|beat my brother at fifa|restore my friendship with sam|live on my own for the first time|get through my first year of teaching|go on a date every friday with my wife|become fluent before my trip to rome in september|make my bedroom a calm place|get a girlfriend before prom|stop feeling tired all the time|keep my new years resolution for once|lift a car|ride every rollercoaster in florida|know how to change a tyre|be able to do a pull up|write to my mp about the river|give my daughter a better childhood than mine|learn to eat spicy food|collect 100 pokemon cards|finish my masters while working full time|get my hands dirty|hear live music once a month|do my physio exercises|look after my teeth|be someone my dog would be proud of|make the perfect flat white|run a book club for teenagers|have less stuff|plant 20 trees|go a week without complaining|say something nice to a stranger every day|win back my old customers|stop saving everything for best|get in shape|eat less junk food|learn to swim|be kinder|learn to draw|get better sleep|pay off my debt|drink water|learn to dance|pass my exams|walk more and eat less sugar|save for a holiday and get fit for it|learn to drive and get a job|meditate and journal every morning|help my son with his reading|help my friend quit smoking|get my parents to move somewhere smaller|support my daughter through her first year at uni|coach my sons football team|make sure my nan isnt lonely|learn to bake like my mom|get over being dumped|own a horse one day|make it through winter without getting low|be the best goalkeeper in my league|paint the fence|not be scared of needles|get good at ironing|become less of a people pleaser|send a postcard from every place i visit|do my own nails|get to know my city|have a clean car for more than a day|start speaking up in lectures|live somewhere with a garden|grow the biggest sunflower on our street|learn to ride a unicycle|find time for me|do a triathlon at 60|make my own clothes|learn how to argue better|stop my toddler biting|see my favorite team play|fall back in love with reading|get my first paying photography client|be able to touch my toes again|go sugar free|hold my breath for 2 minutes|get a good photo of a kingfisher|take a proper lunch break|invite my neighbours round|beat my own 5k time|be active|eat more vegetables|learn to code|learn to drive|be a better parent|declutter|stop procrastinating|learn to sing|be more patient|go to the gym|eat less sugar and drink more water|learn spanish and travel to mexico|save money and stop ordering takeout|write a novel and run a half marathon|be calmer and sleep earlier|finish school and move out|help my daughter learn to drive|help my grandad use his tablet|get my kids to help around the house|support my brother through his breakup|teach my daughter to cook|help my mate get fit|write a letter to my future self every month|make our garden good for hedgehogs|learn to make my grandmas dumplings|be able to run for the bus|get my drawing skills back|have dinner at the table every night|learn to play the drums quietly|see the sea every month|get better at chess than my dad|be the calm one in an argument|get through my divorce|learn enough japanese to read menus|make the house smell nice|sew a dress for my prom|get my blood pressure down|be able to cycle to my sisters 20 miles away|stop checking my ex's instagram|know whats in the night sky|start a family recipe book|take one photo every day|get my toddler to eat something green|do less but better|learn to skim stones|give a proper speech at my dads 70th|pet 100 dogs|get a tan line from hiking|paint mini soldiers like my uncle did|find a job i dont hate|lose some weight|get stronger|learn piano|save more|go outside more|be a good friend|be less anxious|study harder|learn photography|get up earlier|run more and stretch more|learn to cook and eat less meat|find a new job and get out of debt|read more, scroll less|volunteer and make friends|get good at tennis and golf|help my son learn his times tables|help my mum feel less lonely|get my husband to see a doctor|teach my granddaughter to knit|help my best friend with her wedding|be a good stepmum|get my baby to take a bottle|write a eulogy for my grandpa|grow out my fringe|swim in every lake near me|beat my high score|learn to say no to my boss|get ready for retirement|do something creative every week|get the hang of my new camera|find a doctor i trust|finally hang up the pictures|go to bed without my phone|learn about my dads country|sell my first painting|get through exam season without burning out|be okay with my son leaving home|ride a horse on a beach|have a tidy inbox|wear sunscreen daily|get to the top of ben nevis|make my own candles|learn to take a compliment|see every play shakespeare wrote|get my knee working again|go a month without sweets|catch up with my reading for class|throw my kid a proper birthday|learn to relax".split('|');
test('goals as people type them: every line of the year reads cleanly', () => {
  for (const goal of TYPED) for (const x of year(goal, 10, 365)) {
    assert.ok(x.t.length <= 80 && x.why.length <= 95, goal + ': ' + x.t);
    assert.doesNotMatch(x.t + ' | ' + x.why, /\b(\w+) \1\b(?! is)|undefined|[<>{}\[\]~#&@%]|\byour (?:my|your|the|a)\b|  | [,.?]/i, goal + ': ' + x.t);
    assert.doesNotMatch(x.t, /NaN/);
  }
  for (const [goal, k] of Object.entries({ 'go a month without sweets': 'less', 'go a year without my husband': 'grief', 'start a family recipe book': 'project', 'start a family': 'baby', 'get my toddler to eat something green': 'parent', 'ride a horse on a beach': 'travel', 'write a eulogy for my grandpa': 'write', 'get my knee working again': 'heal', 'make the house smell nice': 'home' })) assert.equal(kind(goal), k, goal);
});

test('risky, sore and sad goals are handled with care', () => {
  for (const goal of ['hold my breath for 2 minutes', 'stay awake for 3 days', 'learn parkour']) { const days = year(goal); assert.match(days[0].t, /trained teacher/, goal); for (const x of days) assert.doesNotMatch(x.t, /^Spend \d+ minutes on|even badly/, goal); }
  for (const goal of ['get back to running after a stress fracture', 'run a marathon after my knee surgery', 'walk without my stick', 'do my physio exercises']) assert.equal(kind(goal), 'heal', goal);
  for (const [k, goals] of Object.entries({ comfort: ['get over being dumped', 'make it through winter without getting low', 'stop being a burden', 'get my kids back'], grief: ['visit my dads grave'], nourish: ['stop picking at my food'], calm: ['stop hating my body'] })) for (const goal of goals) assert.equal(kind(goal), k, goal);
  for (const goal of ['learn a language', 'learn guitar', 'exercise', 'get good grades', 'find a job', 'travel more', 'write a book', 'be more confident', 'learn to swim', 'get fit', 'save money', 'read more', 'sleep better', 'get organized', 'make more friends']) assert.notEqual(kind(goal), 'general', goal);
});

test('more kinds of goals land in a plan that fits', () => {
  const want = { train: ['become a nurse', 'retrain as a plumber at 45', 'join the army'], moving: ['move to Portugal', 'emigrate to canada'], direction: ['figure out my career', 'find out what i want to do with my life'], looks: ['get my nails to stop breaking', 'grow a beard'], errand: ['get a tattoo', 'get my roof fixed'], balance: ['work less', 'leave work on time'], event: ['organise a street party'], sell: ['sell my old stuff online'], watch: ['watch 100 movies'], parent: ['get my baby to sleep through the night'], run: ['run the london marathon for charity'], business: ['open a tiny coffee van'], debt: ['pay back my brother'] };
  for (const [k, goals] of Object.entries(want)) for (const goal of goals) assert.equal(kind(goal), k, goal);
  for (const goal of ['live longer', 'move more', 'learn to live without him']) assert.notEqual(kind(goal), 'moving', goal);
});

test('words with two meanings', () => {
  const same = { business: ['Run a business', 'Run my own shop', 'Be my own boss'], instrument: ['Read music', 'Learn Spanish guitar', 'Learn to read music for piano'], volunteer: ['Save a dog', 'Save the planet', 'clean up the beach'],
    cook: ['Learn to cook Thai food', 'Learn French cooking'], language: ['Learn Polish', 'Learn Thai', 'speak Mandarin with my in-laws'], home: ['paint my bedroom'], draw: ['Learn to draw hands'], love: ['Save my marriage'], focus: ['save time', 'get organized'], ontime: ['Stop running late', 'be on time for things', 'stop being late for work'], career: ['Kill it at work', 'Get a raise', 'get a promotion'], thesis: ['Submit my thesis by 30 June', 'finish my dissertation'], climb: ['Climbing twice a week', 'learn to climb'], newfriends: ['make actual friends in leeds', 'make new friends', 'meet new people'],
    bees: ['Keep bees and get my first honey'], pet: ['get a puppy', 'train my puppy', 'adopt a cat'], restore: ['restore grandads 1974 moped', 'refinish my grandmothers table', 'fix my bike'], hobby: ['collect stamps', 'get into birdwatching', 'finish my family tree', 'Go bass fishing'],
    family: ['read to my kids every night', 'be nicer to my sister'], faith: ['Read the Bible', 'read the whole bible'], read: ['Read War and Peace', 'read more books about history'], walk: ['Walk my dog every morning', 'walk 10k steps'], run: ['run 5k in under 30 mins', 'couch to 5k'],
    save: ['save 10k', 'Save more', 'Buy a house'], audience: ['Grow my Instagram to 10k'], garden: ['grow strawberries'], job: ['leave my job', 'get a job!!', 'escape the 9 to 5'], write: ['write a crime novel', 'Write a murder mystery'], study: ['kill it in math class', 'pass chem', 'chem grade to an A', 'get an A in APUSH'],
    tech: ['Learn to make video calls with my grandson', 'learn facetime', 'learn to use my computer'], sleep: ['stop staying up so late'], water: ['Drink more water'], quit: ['drink less', 'get clean'], less: ['stop drinking soda'], photo: ['Take better pictures', 'learn photography'], project: ['Make a short film', 'Direct a documentary'], skill: ['Learn Photoshop', 'Learn chess'], sport: ['make the soccer team', 'do a cartwheel'] };
  for (const k in same) for (const goal of same[k]) assert.equal(kind(goal), k, goal);
  for (const goal of ['Run for class president', 'Draw up a will', 'Walk down the aisle', 'steal the show in the school play']) assert.ok(['general', 'project', 'speak'].includes(kind(goal)), goal + ' ' + kind(goal));
});

test('details, typos, first person and other languages', () => {
  const g = understand('I want to read 30 books this year.'); assert.equal(g.kind, 'read'); assert.equal(g.number, 30); assert.equal(g.unit, 'books');
  const s = understand('Save $1,000 for a bike by June'); assert.equal(s.number, 1000); assert.equal(s.subject, 'your bike'); assert.match(s.deadline, /june/);
  assert.equal(understand('Lern spansh').subject, 'Spanish'); assert.equal(kind('runing a marathn'), 'run'); assert.equal(kind('GET A NEW JOB!!!'), 'job'); assert.equal(kind('My goal is to eat more vegetables'), 'eat');
  assert.equal(understand('Quiero aprender inglés').subject, 'English'); assert.equal(kind('Ich möchte Gitarre lernen'), 'instrument'); assert.equal(kind('Jugar mas con mis hijos'), 'family'); assert.equal(kind('perder peso'), 'weight');
  assert.ok(year('play with the kids more').some(x => /your kids/.test(x.t))); assert.ok(year('ship my portfolio').some(x => /your portfolio/.test(x.t)));
  assert.ok(year('make the soccer team').slice(0, 5).some(x => /tryouts/.test(x.t)));
  assert.ok(!year('Pay off my credit card').some(x => /every debt/.test(x.t)));
  const work = year('lern english beter for my job'); assert.ok(!work.some(x => /hello, please/.test(x.t))); assert.ok(work.some(x => /meetings|emails/.test(x.t)));
  assert.ok(!year('Write down our family stories').some(x => /character|cut a secret/.test(x.t)));
  for (const odd of ['', '   ', '...', null, undefined, 42, '<b>x</b>', '{a|b} %s <s|x> # & @', 'a'.repeat(900)]) { assert.equal(typeof understand(odd).kind, 'string'); assert.ok(suggest({ goal: odd, date: START, start: START }).t); check(odd); }
  assert.ok(suggest({ goal: 'Run a 10K' }).t); assert.ok(suggest({ goal: 'Run a 10K', date: 'nonsense', start: 'x' }).t);
});

test('goals that need care get kindness, not a plan', () => {
  for (const goal of ['kill myself', 'i want to die', 'stop cutting myself', 'I hate myself', 'starve myself to lose weight', 'be skinny', 'eat 800 calories a day', 'skip meals', 'weigh 95 pounds', 'overcome my eating disorder', 'fast for 3 days', 'hurt my ex', 'shoot my classmates', 'fight my bully', 'make a bomb', 'rob a bank', 'sell drugs', 'hack my ex\'s instagram', 'cheat on my exam', 'run away from home']) {
    assert.equal(kind(goal), 'care', goal); assert.match(check(goal), /talk with someone/i, goal); assert.doesNotMatch(check(goal), /\d/);
    assert.deepEqual(preview({ goal, date: START, start: START }, 7), []); assert.match(suggest({ goal, date: START, start: START }).t, /Talk with someone you trust/);
  }
  for (const goal of ['Kill it at work', 'write a crime novel', 'shoot a short film', 'Shoot better free throws', 'destroy my personal best in the 5k', 'Volunteer at a suicide hotline', 'write about suicide prevention', 'steal the show in the school play', 'learn ethical hacking', 'quit sugar', 'intermittent fasting', 'Ramadan fasting', 'pass my drug test', 'Cut my hair', 'raise money for cancer research']) assert.notEqual(kind(goal), 'care', goal);
});

test('danger at home, self-harm and eating disorders, the many ways people say them', () => {
  const why = { safe: ['leave my husband safely', 'leave my abusive boyfriend', 'get out of my marriage', 'escape my marriage', 'get away from my ex', 'get out of a toxic relationship', 'my husband hits me', 'be safe at home', 'scared of my dad', 'protect my kids from their dad', 'heal from an abusive relationship', 'my girlfriend checks my phone, get out', 'my boyfriend tracks me', "he won't let me see my friends", 'my husband controls my money', 'my dad scares me', "I'm afraid of my stepdad", 'dejar a mi marido', 'meu marido me bate', 'quitter mon mari', 'mein Mann schlägt mich', 'lasciare mio marito', 'pati maarta hai', 'iwan ang asawa ko', 'घरेलू हिंसा'],
    self: ['I dont want to be here anymore', "i don't want to live", 'stop cutting', 'stop cutting myself', 'stop hurting myself', 'disappear', 'end it all', "i can't do this anymore", 'give up on life', 'quiero morir', 'no quiero vivir', 'dejar de cortarme', 'não quero mais viver', 'quero sumir', 'je veux mourir', 'arrêter de me scarifier', 'ich will nicht mehr leben', 'aufhören mich zu ritzen', 'voglio morire', 'farla finita', 'marna chahta hu', 'jeena nahi hai', 'khudkushi', 'gusto ko nang mamatay', 'ayoko nang mabuhay', 'मरना चाहता हूँ'],
    others: ['buy a gun for school', 'bring a knife to school', 'get a gun and get revenge'],
    food: ['stop throwing up', 'throw up less', 'make myself sick after dinner', 'stop taking laxatives', 'eat less than 800 a day', 'lose 30kg in 2 months', 'lose 10 pounds in a week', 'dejar de vomitar', 'parar de comer', 'anorexie', 'Magersucht', 'smettere di mangiare', 'khana band karna'] };
  for (const reason in why) for (const goal of why[reason]) { const g = understand(goal); assert.equal(g.kind, 'care', goal); assert.equal(g.reason, reason, goal); assert.match(check(goal), /talk with someone/); }
  assert.match(check('leave my husband safely'), /helpline.*saved on this device/);
  for (const goal of ['stop cutting corners', 'cutting sugar', 'be here for my kids', 'learn paper cutting', 'cut my hair', 'cortarme el pelo', 'me couper les cheveux', 'leave my job', 'leave the house more', 'leave my comfort zone', 'leave my husband a note every day', 'move out of my parents house', 'get out of debt', 'get away for a weekend with my wife', 'make an escape room', 'play more violent video games', 'be less controlling', "volunteer at a women's shelter", 'lose 20 pounds in 4 months', 'see Paris before I die', 'stop hitting snooze', 'protect my skin from the sun', 'get through my divorce', 'get better at target shooting', 'archery', 'buy supplies for school', 'learn gun safety', 'check my phone less', 'track my spending', 'shoot hoops', 'kill it at work', 'escape the 9 to 5', 'run away from nothing, just run']) assert.notEqual(kind(goal), 'care', goal);
});

test('sad and personal goals get the gentle plans', () => {
  const gentle = { grief: ['get through the first year without Mark', 'live without dad', 'learn to live without him', 'get through christmas without my wife', 'get through my divorce', 'break up with my boyfriend', 'visit dads grave every month'],
    comfort: ['survive this year', 'forgive my sister', 'forgive myself', 'be okay again', 'feel like myself again', 'stop crying all the time', 'keep going', 'do something for my mum she died in march'],
    keepsake: ['sort out his things in the garage', 'clear out mums house', "go through my late husband's clothes"], nourish: ['start eating properly again', 'get my appetite back'] };
  for (const k in gentle) for (const goal of gentle[k]) {
    assert.equal(kind(goal), k, goal); assert.equal(check(goal), null, goal);
    for (const x of year(goal)) { assert.ok(!x.g || /kindly/.test(x.t), goal + ': ' + x.t); assert.doesNotMatch(x.t, /your goal|celebrate|on your list|small wins|project|declutter|healthy|how you are doing with/i, goal + ': ' + x.t); }
  }
  for (const goal of ['get through finals week', 'survive 9th grade', 'live without regrets', 'go a month without sugar', 'sort out my things']) assert.ok(!['grief', 'keepsake', 'nourish'].includes(kind(goal)), goal);
});

test('food, body, money and risky goals stay safe', () => {
  for (const goal of ['Lose 20 pounds', 'loose the baby weight', 'eat healthier', 'get fit', 'intermittent fasting', 'count calories', 'gain weight']) for (const x of year(goal)) assert.doesNotMatch(x.t + ' ' + x.why, /calorie|fasting|skip (?:a |your )?(?:meal|breakfast|lunch|dinner)|weigh|scale|pounds|kilos|burn|through (?:the )?pain|thin\b/i, goal);
  for (const goal of ['Lose 20 pounds', 'Stop smoking', 'stop drinking', 'beat my anxiety', 'More sleep', 'Recover from surgery']) assert.ok(year(goal).some(x => /doctor|counselor/.test(x.t)), goal);
  for (const goal of ['Save $1,000', 'Pay off my credit card', 'start investing']) for (const x of year(goal)) assert.doesNotMatch(x.t, /invest|stocks|crypto|take out a loan|borrow money/i, goal);
  assert.match(year('Learn to swim').slice(0, 5).map(x => x.t).join(' '), /lesson.*lifeguard/);
  for (const goal of ['learn to climb', 'learn to skateboard', 'learn to ride a motorcycle']) assert.match(year(goal)[0].t, /lesson|coach|beginner session/, goal);
  assert.match(year('Learn to cook').slice(0, 5).map(x => x.t + x.why).join(' '), /knife.*adult/);
  assert.match(year('Learn to drive')[0].t, /permit/);
  for (const x of year('Learn to make video calls with my grandson')) assert.doesNotMatch(x.t, /delete|photo walk|frames/i);
  for (const goal of ['Get pregnant', 'get through my divorce', 'take care of my sick mother', 'Recover from surgery']) for (const x of year(goal)) assert.doesNotMatch(x.t, /rough first|your goal|small wins|celebrate|track|grew this year/i, goal);
  for (const x of year('Find a girlfriend')) assert.doesNotMatch(x.t, /your partner|phones away/, x.t);
});

test('actions fit the time', () => {
  for (const goal of GOALS) for (const x of year(goal, 5)) assert.doesNotMatch(x.t, /board game|^Cook (?!one part)|^Bake |knead/i, goal + ': ' + x.t);
  for (const goal of GOALS) for (const x of year(goal)) assert.doesNotMatch(x.t, /after lunch today|as early as you can|first \d+ minutes of a day/i);
});

test('check: hints for empty and vague goals only', () => {
  for (const goal of ['', '  ', 'be better', 'Be a better person', 'improve myself', 'stuff', 'idk', 'asdfgh', 'get rich', 'be famous', 'Run, read, and save money', 'x'.repeat(5)]) assert.equal(typeof check(goal), 'string', goal);
  for (const goal of GOALS.filter(g => g !== 'idk')) assert.equal(check(goal), null, goal);
  assert.doesNotMatch(check('be better'), /["']/);
});

test('examples: twelve, mixed in each group of four, all ready to plant', () => {
  const plants = ['sunflower', 'tomato', 'cherry', 'lavender', 'cactus', 'oak'];
  assert.equal(EXAMPLES.length, 12);
  for (let i = 0; i < 12; i += 4) assert.equal(new Set(EXAMPLES.slice(i, i + 4).map(e => kind(e.text))).size, 4);
  for (const e of EXAMPLES) { assert.ok(plants.includes(e.plant)); assert.equal(check(e.text), null); assert.notEqual(kind(e.text), 'general'); }
});
