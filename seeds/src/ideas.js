// Three Seeds: the coach. Turns any yearly goal into one small, concrete action a day,
// on the visitor's device, with no AI service and no outside requests.
// The same input always gives the same answer.
//
//   understand(text)  what sort of goal it is, and the details in it
//   suggest({...})    today's action: { t, m, why }
//   preview({...}, n) the next n days
//   check(text)       null, or a friendly hint when a goal is empty, vague or worrying
//   EXAMPLES          goals to tap during setup

// ---------------------------------------------------------------------------
// Understanding a goal
// ---------------------------------------------------------------------------
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const LANGS = 'spanish|french|german|italian|portuguese|japanese|korean|mandarin|cantonese|chinese|arabic|russian|hindi|urdu|bengali|punjabi|tamil|turkish|greek|latin|hebrew|dutch|swedish|norwegian|danish|finnish|polish|czech|ukrainian|romanian|hungarian|vietnamese|thai|indonesian|tagalog|swahili|zulu|irish|welsh|gaelic|persian|farsi|esperanto|hawaiian|icelandic|croatian|english|(?:\\w+ )?sign language|asl|bsl';
const INSTRUMENTS = 'guitar|piano|keyboard|violin|viola|cello|ukulele|banjo|bass|drums?|flute|clarinet|saxophone|sax|trumpet|trombone|harmonica|harp|accordion|recorder|mandolin|oboe|sitar|organ';
const SPORTS = { soccer: 'soccer', basketball: 'basketball|(?:3|three)[- ]?pointers|free throws?|dunk', tennis: 'tennis', golf: 'golf', swimming: 'swim\\w*', cycling: 'cycl(?:e|ing)|biking|bicycle|ride my bike|bike rides?|bike (?:\\d+|to|more)', dancing: 'danc(?:e|es|ing|er)|salsa|ballroom|hip hop', ballet: 'ballet', volleyball: 'volleyball', baseball: 'baseball', softball: 'softball', football: 'football', skateboarding: 'skateboard\\w*|kickflip|ollie', climbing: 'climb(?:ing)?|boulder(?:ing)?', gymnastics: 'gymnastics|cartwheels?|handstands?|backflips?', karate: 'karate', judo: 'judo', boxing: '(?:kick)?boxing', taekwondo: 'taekwondo', 'jiu-jitsu': 'jiu[- ]?jitsu|bjj', 'martial arts': 'martial arts?|mma|black belt|kung fu', badminton: 'badminton', pickleball: 'pickleball', 'table tennis': 'table tennis|ping pong', hockey: 'hockey', rugby: 'rugby', cricket: 'cricket', skating: '(?:ice |roller |figure )?skat(?:e|ing)', skiing: 'ski(?:ing)?', snowboarding: 'snowboard\\w*', surfing: 'surf(?:ing)?', 'horse riding': '(?:ride|riding) horses|horse(?:back)? riding' };
const CUISINES = 'thai|italian|mexican|indian|japanese|chinese|korean|french|greek|spanish|vietnamese|turkish|ethiopian|nigerian|jamaican|filipino|vegetarian|vegan|healthy';
const CRAFTS = { knitting: 'knit\\w*', crochet: 'crochet\\w*', quilting: 'quilt\\w*', sewing: 'sew(?:ing)?|make my own clothes', embroidery: 'embroider\\w*|cross[- ]stitch', woodworking: 'woodwork\\w*|carpentry|whittling', pottery: 'pottery|ceramics?', origami: 'origami', 'jewelry making': 'jewel\\w*', 'candle making': 'candles?', 'soap making': 'soap', leatherwork: 'leather\\w*', scrapbooking: 'scrapbook\\w*' };
const TOPICS = 'history|astronomy|space|philosophy|psychology|economics|politics|law|science|geography|geology|architecture|mythology|anatomy|investing|finance|birds|dinosaurs|wine|engineering|medicine|robotics|first aid|world war \\w+';
const FAM = '(?:kids?|child(?:ren)?|sons?|daughters?|grand(?:kids?|children|ma|pa|mother|father|parents)|mom|mum|mother|dad|father|parents?|sisters?|brothers?|siblings?|family|baby|aunt|uncle|cousins?|nieces?|nephews?)';
const PLACES = 'japan|italy|france|spain|greece|mexico|portugal|india|china|korea|thailand|brazil|peru|canada|australia|new zealand|ireland|scotland|england|iceland|norway|germany|egypt|morocco|kenya|hawaii|alaska|california|new york|paris|london|rome|tokyo|europe|africa|bali|disneyland|disney world|grand canyon';

const re = s => new RegExp(`\\b(?:${s})\\b`, 'i');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const pick = (r, t) => (t.match(typeof r === 'string' ? re(`(${r})`) : r) || [])[1] || '';
const word = (table, t) => Object.keys(table).find(k => re(table[k]).test(t)) || '';
const oneOf = (t, pairs) => { for (let i = 0; i < pairs.length; i += 2) if (pairs[i].test(t)) return pairs[i + 1]; return ''; };
const proper = s => s.replace(/(^|[\s-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());

// The goal without "I want to", "this year", final dots and so on
const LEAD = /^(?:(?:and|so|well|ok|hi|hello|please|finally|really|just|also|maybe|hopefully)\b,?\s+|(?:my|our|the) (?:\w+ )?(?:goal|resolution|dream|aim|plan|wish)(?: (?:for|this) (?:the |this )?(?:new )?(?:year|\d{4}))?(?: is|:)?\s*(?:to )?|(?:goal|resolution)\s*\d?\s*:\s*|(?:this year|in 20\d\d|for 20\d\d),? |(?:i|we)(?:'d|'m|'ll|'ve| would| really| do| am| will)* ?(?:really )?(?:want|wanna|wish|hope|hoping|like|love|need|plan|planning|going|gonna|trying|try|aim|intend|have|got|should|must|can|could)?(?: to)? |to |try(?:ing)? to |start(?:ing)? to |be able to |\d[.)] |[-*•] ?)/i;
const TAIL = /[\s,]*(?:\b(?:(?:this|next) (?:new )?year|(?:in|for) 20\d\d|(?:by|before) the (?:end of (?:the|this) )?year|(?:every|each) (?:single )?(?:day|night|morning|evening|week|month)|(?:once|twice|\w+ times) (?:a|per) (?:day|week|month)|a day|daily|weekly|regularly|more often|asap|please|someday|again|for real|in a year|(?:for (?:the|a) whole|all) year|for good|from scratch)|[.!?…;:,]|\p{Extended_Pictographic}|\uFE0F)+$/iu;
const DUE = new RegExp(`\\s*\\b(?:(?:by|before|until|in time for) (?:(?:the )?(?:end|start|middle) of )?(?:(${MONTHS.join('|')})(?: (\\d{1,2})(?:st|nd|rd|th)?)?|(summer|spring|fall|autumn|winter|christmas|halloween|thanksgiving))(?:,? 20\\d\\d)?|(?:in|within) (\\d+|a|one|two|three|four|five|six|eight|ten|twelve) (week|month|day)s?)\\b`, 'i');
const COUNT = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12 };
const WHEN = { spring: [3, 20], summer: [6, 21], fall: [9, 22], autumn: [9, 22], winter: [12, 1], halloween: [10, 31], thanksgiving: [11, 22], christmas: [12, 25] };

const plain = text => String(text ?? '').replace(/[\u2018\u2019\u02BC`]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[<>{}~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
function clean(text) {
  const full = plain(text); let s = full.replace(/^["'(]+|["')]+$/g, ''), old;
  do { old = s; s = s.replace(LEAD, ''); } while (s !== old);
  s = s || full;
  do { old = s; s = s.replace(TAIL, '').trim(); } while (s !== old);
  return s.length > 4 && s === s.toUpperCase() && /\s/.test(s) ? s.toLowerCase() : s || full;
}

// A few words of theirs that can stand inside a sentence, or '' when in doubt
const STOP = /\b(?:by|in|on|for|with|without|every|each|this|next|before|after|so|because|since|that|which|who|to|too|at|from|when|until|while|than|then|per|via|using|as|if|but|or|and|more|better|myself|it|i|is|are|be|not|about|through|during|all|lots|least|most|some|any|no|up|out|off|down)\b.*$/i;
function phrase(s, { max = 28, words = 4, own = true, keep = STOP } = {}) {
  s = s.replace(/[,.;:(!?/"+].*$/, '').replace(keep, '').trim().replace(/^(?:some|new|really|very|good|better|first)\s+/i, '');
  if (/^(?:my|our)\s/i.test(s) || (own && /^(?:an?|the|one)\s/i.test(s))) s = 'your ' + s.slice(s.indexOf(' ') + 1);
  else if (own && s) s = /^[A-Z]/.test(s) ? '' : 'your ' + s;
  const all = s.split(' '), caps = all.filter(w => /^[A-Z]/.test(w)).length;
  if (own && caps > 1 && caps >= all.length - 1) s = s.toLowerCase();
  const bare = s.replace(/^(?:your|the|an?) ?/i, '');
  return !/^[\p{L}\p{N}' -]+$/u.test(s) || s.length > max || all.length > words + 1 || bare.length < 3 || re('my|me|i|our|we|us').test(s) || /^(?:\w*thing?s?|stuff|someone|one|lots?|it|them|what|being|work|time|life)$/i.test(bare) ? '' : s;
}
const gerund = v => /ie$/.test(v) ? v.slice(0, -2) + 'ying' : /[^eoy]e$/.test(v) ? v.slice(0, -1) + 'ing' : /^[^aeiou]*[aeiou][bdgklmnprt]$|^begin$/.test(v) ? v + v.slice(-1) + 'ing' : v + 'ing';

// Each rule: the kind, what it looks for, what rules it out, and the details to pick up.
// The first match wins, so narrow meanings come before broad ones.
const LESS = '(?:quit\\w*|stop\\w*|give up|giving up|less|reduc\\w+|cut\\w*|limit\\w*|avoid\\w*|no more|no|break\\w*|kick\\w*|end|fewer|free (?:from|of)|without|off|delete)';
const APPS = 'youtube|tik ?tok|instagram|social media';
const ADJ = (c, a) => ({ s: c, c, a });
const titled = (t, o) => {
  const m = pick(/^(?:finish(?: reading)?|read|reading|re-?read)\s+((?:all (?:of )?)?["']?[A-Z\d].{2,26}?)["']?$/, o);
  return { s: m && !/^(?:\d+\s|more|every|one|a\s|all|for\b|at\b|better|faster)|\b(?:books?|pages|minutes)\b/i.test(m) ? phrase(m, { own: false, max: 26, words: 5, keep: /\b(?:by|before|every|each|this)\b.*$/i }) : '' };
};
const RULES = [
  ['read', /^read(?:ing)?\b/, /\b(?:bible|qu?r'?an|koran|torah|gita|scriptures?|(?:sheet )?music|to (?:my|our|the)|with my|about|code|people|minds?|the room|palms|lips|tarot)\b/, titled],
  ['weight', /\b(?:lose|loose|losing|drop|shed|burn|manage|maintain)\b.*\b(?:weight|pounds|lbs?|kgs?|kilos?|fat|belly|stones?)\b|\bweight loss\b|\bslim\w*\b|\b(?:healthy|goal|ideal) weight\b/],
  ['quit', re(`${LESS}\\b.*\\b(?:smok\\w*|cigar\\w*|vap(?:e|es|ing)|nicotine|tobacco|juul\\w*|alcohol\\w*|booze|beer|wine|drinking|drugs?|weed|marijuana|cannabis|gambl\\w*|betting|porn\\w*|pills)|sober|sobriety|dry january|addiction|drink less(?: alcohol)?$`), /drinking (?:so much |too much )?(?:soda|coffee|pop|cola|energy|juice|milk)|phone|screen|sugar|game/, t => ({ s: oneOf(t, [/smok|cigar|tobacco/, 'smoking', /vap|juul|nicotine/, 'vaping', /alcohol|booze|beer|wine|drink|sob|dry/, 'drinking', /gambl|betting/, 'gambling']) })],
  ['write', /\b(?:writ(?:e|ing|ten)|finish|publish|draft)\b.*\b(?:(?:cook)?books?|novel\w*|memoir|autobiography|stor(?:y|ies)|poe(?:ms?|try)|screenplay|script|songs?|lyrics|blog\w*|articles?|essays|fan ?fic\w*|comics?|thesis|dissertation|letters?)\b|^writ(?:e|ing)\b|\b(?:become|be) an? (?:\w+ )?(?:writer|author|poet|novelist)|\bmy (?:novel|memoir|poetry|writing|screenplay)\b/, /college|admission|journal|diary|software|code|program|cover letter|read|\bwill$/, t => {
    const s = oneOf(t, [/screenplay|script/, 'screenplay', /song|lyric/, 'songs', /poe[mt]/, 'poems', /thesis/, 'thesis', /dissert/, 'dissertation', /blog/, 'blog posts', /memoir|autobiog/, 'memoir', /novel(?!ist)/, 'novel', /stor(y|ies)|fan ?fic/, 'stories', /cookbook/, 'cookbook', /books?\b/, 'book', /article|essay/, 'articles', /letter/, 'letters']);
    return { s, d: /novel|screenplay|stories/.test(s) || /children|fantasy|mystery|crime|fiction/.test(t) ? 'fiction' : /songs|poems/.test(s) ? s : /memoir|letters/.test(s) ? 'life' : /blog|articles/.test(s) ? 'posts' : '' };
  }],
  ['audience', re(`followers|subscribers|podcast\\w*|influencer|content creator|youtuber|streamer|go viral|newsletter|(?:grow|start\\w*|launch|create|build|run|make|post|get)\\b.*\\b(?:${APPS}|twitch|channel|blog)`), re(`listen\\w* to|${LESS} .*(?:${APPS})`), t => ({ s: pick('podcast|newsletter|blog', t) || 'channel', one: oneOf(t, [/podcast/, 'episode', /blog|instagram/, 'post', /newsletter/, 'issue', /youtube|tik ?tok|video/, 'video']) })],
  ['screen', re(`${LESS}\\b.*\\b(?:phones?|screens?|${APPS}|scroll\\w*|doomscroll\\w*|video ?games?|gaming|tv|television|netflix|internet|facebook|snapchat|twitter|reddit|online)|screen ?time|digital detox|doomscroll\\w*|(?:phone|screen|tv|internet|gaming|games|${APPS})\\b.*\\bless`)],
  ['college', /\b(?:get into|appl(?:y|ying|ications?)|admission\w*|accepted|essays?)\b.*\b(?:college|university|uni|harvard|stanford|yale|mit|princeton|oxford|cambridge|ivy\w*|(?:grad|graduate|med|medical|law|nursing) school)\b|\b(?:college|university) (?:app\w*|essays?|admission\w*)\b|\bcommon app\b|\bscholarships?\b|\bpersonal statement\b/, /\bsav(?:e|ing)\b/],
  ['exam', /\b(?:gre|gmat|lsat|mcat|ielts|toefl|ged|psat|a[- ]levels?|gcses?|jee|neet|cfa|cpa|licen[sc]e|learn (?:how )?to drive|driving|driver'?s'? \w+|exams?|finals|midterms?|certificat\w+|certified|spelling bee|citizenship test)\b|\b(?:the|my|on|for) (?:sat|act)s?\b|\b(?:sat|act) (?:score|prep|exam|test)|\b(?:score|get)\b.*\d{2,4}.*\b(?:sat|act)\b|\b(?:pass|ace|score\w*)\b.*\btests?\b/, /poetic licen|driving range/, t => {
    const u = pick('sat|act|gre|gmat|lsat|mcat|ielts|toefl|ged|psat', t).toUpperCase(), n = u || (/driv/.test(t) ? 'driving test' : pick('citizenship test|bar exam|spelling bee', t));
    return { t: n, s: n && 'the ' + n };
  }],
  ['debt', /\b(?:debts?|pay(?:ing)? (?:off|down|back)|student loans?|credit cards?|owe)\b/],
  ['faith', /\b(?:bible|quran|qur'an|koran|torah|scriptures?|pray\w*|god|jesus|christ|allah|church|mosque|synagogue|rosary|faith|spiritual\w*|devotion\w*|ramadan|gita|worship|christian|muslim|buddhis[mt]|hindu\w*|jewish)\b/, /good faith/, t => ({ b: oneOf(t, [/bible|christian|jesus|christ\b|church/, 'the Bible', /qur|koran|allah|muslim|ramadan|mosque/, 'the Quran', /torah|synagogue|jewish/, 'the Torah', /gita/, 'the Gita']), s: /\bpray/.test(t) ? 'prayer' : '' })],
  ['love', /\b(?:girlfriend|boyfriend|husband|wife|spouse|marriage|married|marry|soulmate|fianc[eé]e?|love life|fall in love|find love|true love|crush|dating|romantic|anniversary|date nights?|go on (?:a |more |\d+ )?dates?|(?:my|a|our|healthy|better|new|serious) (?:relationship|partner))\b/, /(?:business|dance|study|running) partner|relationship with (?:food|money|god|my)|(?:fit|run|cook|save|exercise|travel|walk)\w* with/, t => ({ s: oneOf(t, [/marriage|husband|wife|spouse/, 'your marriage', /(?:my|our) (?:\w+ )?(?:boyfriend|girlfriend|partner|relationship)/, 'your relationship']) })],
  ['family', re(`(?:read|play|talk|spend|bond|connect|eat|dinners?|time|patient|fight\\w*|argu\\w*|yell\\w*|relationship|closer|present|get along)\\b.*\\b(?:with|to|at|for)(?: \\w+){0,2} ${FAM}|(?:better|good|great|patient|calmer) ${FAM}|(?:call|visit|help|see|text|support|appreciate|care for|raise|love) (?:my |our )(?:\\w+ )?${FAM}|family (?:time|dinners?|meals?|nights?|days?|traditions?)`), /\b(?:book|novel|save|cook dinner|run|business|family tree)\b/, t => { const f = pick(`(?:my|our) ${FAM}`, t).slice(3); return { s: f && f !== 'family' ? 'your ' + f.trim() : /better (?:mom|mum|dad|mother|father|parent)/.test(t) ? 'your kids' : '' }; }],
  ['journal', /\b(?:journal(?:ing)?|diary|morning pages|gratitude (?:list|log))\b/, /publish|scientific/],
  ['skill', /\b(?:chess|juggl\w*|rubik\S*|magic(?: tricks?)?|whistl\w*|typing|type faster|handwriting|calligraphy|(?:train|teach) (?:my |our |a |the )(?:new )?(?:dog|puppy))\b/, /save|write a/, t => ({ s: oneOf(t, [/chess/, 'chess', /jugg/, 'juggling', /rubik/, "solving a Rubik's cube", /magic/, 'magic', /typ/, 'typing', /handwrit/, 'handwriting', /callig/, 'calligraphy', /dog|pup/, 'training your dog', /whist/, 'whistling']) })],
  ['instrument', re(`${INSTRUMENTS}|read (?:sheet )?music|sheet music|sing|singing|singer|vocals?|choir|karaoke|instruments?|music lessons?|play in a band|(?:make|produce|write|compose) (?:music|beats)|music (?:production|theory)`), /bass fishing|organ dono|shortcut|drum up|(?:fix|sell|buy|build)\b.*\bkeyboard|voice recorder/, t => {
    const sing = re('sing|singing|singer|vocals?|choir|karaoke').test(t), s = sing ? 'singing' : pick(INSTRUMENTS, t).replace(/^drum$/, 'drums').replace(/^sax$/, 'saxophone'), reads = !s && /read|sheet/.test(t);
    return { s: s || (reads ? 'music reading' : ''), i: s && !sing ? 'your ' + s : '', hands: !sing, v: sing && 'Sing', w: sing && 'sing', d: reads ? 'reading music' : '' };
  }],
  ['home', /\b(?:renovat\w*|remodel\w*|redecorat\w*|diy)\b|\b(?:paint|fix(?: up)?|repair|redo|finish|build|update|decorate|tile|refinish)\b.*\b(?:house|kitchen|bathroom|bedroom|living room|garage|roof|deck|patio|fence|basement|attic|shed|home|room|walls?|floors?|porch|cabinets?|furniture)\b/, /\bsav(?:e|ing)\b|painting of|website|(?:dog|bird) ?house/, t => ({ s: (w => w && 'your ' + w)(pick('house|kitchen|bathroom|bedroom|living room|garage|roof|deck|patio|fence|basement|attic|shed|home|porch', t)) })],
  ['business', /\b(?:bakery|restaurant|caf[eé]|coffee shop|lemonade stand|food truck|etsy|salon|boutique|online (?:shop|store)|business(?:es)?|start-?ups?|entrepreneur\w*|side (?:hustle|gig|income)|freelanc\w*|passive income|clients|customers|profits?|(?:my|a) (?:own )?(?:company|shop|store|brand))\b|\bsell(?:ing)? (?:my|\d|handmade|more|art|clothes)\b|\b(?:make|earn|making|earning)\b.*(?:[$£€]|\b(?:money|dollars|income)\b)/, /business (?:degree|school|major|class)|for (?:charity|cancer)|magic|eat/, t => ({ s: pick('bakery|restaurant|caf[eé]|coffee shop|lemonade stand|food truck|etsy shop|salon|boutique|online (?:shop|store)|side hustle|brand|shop|store|company', t).replace('etsy', 'Etsy') })],
  ['volunteer', /\b(?:volunteer\w*|charit\w*|donat\w*|fundrais\w*|raise (?:money|funds|awareness|\$\S+)|homeless\w*|environment|climate|recycl\w*|litter|zero waste|sustainab\w*|carbon footprint|activis[tm]|food bank|animal shelter|give back|world peace|less plastic)\b|\b(?:sav(?:e|ing)|help|protect|clean(?: up)?|rescue|feed|support)\b.*\b(?:planet|earth|oceans?|beach\w*|animals|dogs?|cats?|wildlife|bees|whales|turtles|(?:rain)?forests?|trees|lives|children|kids|people|community|neighborhood|elderly|seniors|refugees|poor|world|veterans|river)\b/, /save for|savings|my (?:kids|children|dog|cat)/, t => ({ s: oneOf(t, [/\bdogs?\b/, 'dogs', /\bcats?\b/, 'cats', /animal|wildlife/, 'animals', /ocean|whale|turtle|beach/, 'the ocean', /\bbees/, 'the bees', /environment|climate|planet|earth|recycl|waste|sustain|carbon|plastic|litter|forest|trees/, 'the planet', /homeless/, 'homeless people', /elderly|senior/, 'older people', /refugee/, 'refugees', /veteran/, 'veterans', /children|kids/, 'children', /communit|neighbor/, 'your neighborhood']) })],
  ['friends', /\b(?:friend(?:s|ships?)?|sociali[sz]\w+|social life|more social|lonely|loneliness|meet (?:new |more )?people)\b/, /\b(?:run|walk|save|trip|travel|book|read|cook)\b.*friend|eco-friendly/],
  ['kind', /\b(?:kind(?:er|ness)|(?:be|more) (?:\w+ )?kind|compliments?|generous|good deeds?|help others|nicer|thank(?:-| )you notes?|(?:be|more) (?:nice|thankful|grateful)|gratitude)\b/, /to myself/],
  ['travel', re(`travel\\w*|road ?trips?|trips?|backpack(?:ing)? (?:across|through|around|in)|vacation|abroad|see the (?:world|northern lights|ocean)|national parks|countries|passport|camino|visit|fly to|move to|(?:go|going|get) to (?:${PLACES})`), /(?:guilt|field) trip|visit (?:the )?(?:gym|dentist|doctor|library)|move to (?:a )?(?:new )?(?:house|apartment)|save/, (t, o) => {
    const m = pick(/\b(?:to|visit|visiting|in|around|across|explore|see)\s+((?:the\s+)?[\p{L}' -]+)$/iu, o), p = pick(PLACES, t);
    return { s: p ? proper(p) : /^(?:the )?[A-Z]/.test(m) && !/^(?:My|A|All|More|New|Every|Other)\b/.test(m) ? phrase(m, { own: false, max: 22 }) : '' };
  }],
  ['garden', /\b(?:garden\w*|houseplants?|plants|vegetable patch|compost\w*|bonsai|succulents?|farming|(?:grow|plant)(?:ing)?\b.*\b(?:tomato\w*|vegetables?|veggies|herbs?|flowers?|food|roses?|sunflowers?|fruit|trees?|potato\w*|strawberr\w*|peppers|pumpkins?|seeds?|plants?|orchids?|basil))\b/, /power plants|eat more/, t => { const p = pick('tomatoes|vegetables|veggies|herbs|flowers|roses|sunflowers|potatoes|strawberries|peppers|pumpkins|houseplants|succulents|orchids|trees', t); return { s: p && 'your ' + p }; }],
  ['cook', re(`cook\\w*|bak(?:e|ing|er)|recipes?|chef|sourdough|meal prep\\w*|knife skills|grilling|(?:make|making)\\b.*\\b(?:bread|pasta|sushi|pizza|dumplings|ramen|cakes?|cookies|soup|curry|dinner|meals?|lunch|breakfast|tacos)|(?:${CUISINES}) (?:food|cuisine|dishes)`), /half[- ]baked|^eat|eat less/, t => {
    const c = pick(CUISINES, t), C = /veg|healthy/.test(c) ? c : proper(c);
    return { s: C, food: c ? C + ' food' : pick('sourdough|bread|pasta|sushi|pizza|dumplings|ramen|cakes|cookies|curry|tacos', t), d: /\bbak|sourdough|bread|cake|cookie/.test(t) ? 'bake' : c };
  }],
  ['code', /\b(?:cod(?:e|ing)|programm(?:ing|er)|computer program\w*|python|javascript|java|html|css|sql|hackathon|(?:ethical )?hacking|(?:software|web|app|game) dev\w*|machine learning|raspberry pi|arduino|web ?site|video ?game|chat ?bot)\b|\b(?:build|make|create|launch|develop|design|publish|ship)\b.*\b(?:apps?|games?|robots?|software|bot)\b/, /(?:morse|dress|zip|cheat) code|code of|(?:board|card) game/, t => ({ s: /build|make|create|launch|develop|design|publish|ship|finish/.test(t) ? oneOf(t, [/\bapps?\b/, 'your app', /web ?site/, 'your website', /\bvideo ?game|\bgame\b/, 'your game', /robot/, 'your robot', /bot\b/, 'your bot']) : '' })],
  ['less', re(`${LESS}\\b.*\\b(?:sugars?|sodas?|pop|cola|coke|candy|sweets|chocolate|junk ?food|fast ?food|chips|coffee|caffeine|energy drinks?|snacks?|snacking|take-?out|takeaway|desserts?|cookies|eating out|ice cream|processed food)|sugar[- ]free`), 0, t => {
    const s = oneOf(t, [/soda|pop\b|cola|coke/, 'soda', /coffee|caffeine/, 'coffee', /energy drink/, 'energy drinks', /junk|chips|processed/, 'junk food', /chocolate/, 'chocolate', /snack/, 'snacks', /fast ?food/, 'fast food', /take-?out|takeaway|eating out/, 'takeout']);
    return { s, one: { soda: 'soda', coffee: 'coffee', 'energy drinks': 'energy drink', snacks: 'snack', takeout: 'takeout order' }[s] || (s && 'helping of ' + s) };
  }],
  ['study', /\b(?:gpa|(?:straight )?a's|straight as|honou?r roll|(?:good|higher|my|improve|raise|get|better) (?:\w+ )?(?:grades?|marks)|an a in|(?:pass|fail|ace|better at|good at)\b.*\b(?:class|math\w*|algebra|calculus|geometry|physics|chemistry|biology|science|history|english)|homework|graduate|finish (?:high )?school|degree|semester|math(?:s|ematics)?|algebra|calculus|geometry|trigonometry|statistics|times tables|multiplication|stud(?:y|ying) (?:more|harder|better)|study habits|^study)\b(?! (?:about|the|astro|philo|psych|\w+ history))/, /teach math/, t => { const s = pick('math|algebra|calculus|geometry|physics|chemistry|biology|science|history|english|spanish|french|german|statistics', t); return { s: /^(?:english|spanish|french|german)$/.test(s) ? proper(s) : s, d: s }; }],
  ['language', re(`(?:${LANGS})(?! (?:food|cuisine|cooking|history|literature|culture|guitar|braid\\w*|danc\\w*|art|politics|bulldog|toast))|(?:new|second|third|foreign|another|my) language|languages|bilingual`), /programming|love language|body language|language arts|nail|shoe|polish (?:my|the|up)\b|teach english/, t => { const l = pick(LANGS, t), sign = /sign|asl|bsl/.test(l); return { s: sign ? 'sign language' : proper(l), voice: !sign, sign }; }],
  ['speak', /\b(?:public speak\w*|speech(?:es)?|presentations?|presenting|toastmasters|debat(?:e|es|ing)|stage fright|stand-?up comedy|ted ?x? talk|(?:speak\w*|talk\w*) (?:in (?:front|public|meetings|class)|up\b|confidently|better|clearly|to (?:a )?(?:crowds?|groups?|audience))|(?:public|better) speaker)\b/],
  ['calm', /\b(?:meditat\w*|mindful\w*|stress\w*|anxi\w*|calm\w*|relax\w*|overthink\w*|worry\w*|(?:inner|more|at|find) peace|peace of mind|peaceful|breakup|get over (?:my|an?) \w+|mental health|depress\w*|panic|burn ?out|happier|happy|happiness|self[- ]care|self[- ]love|love myself|anger|angry|temper|grief|therapy|heal|healing|hard on myself|slow down|breathing exercises)\b/, /make (?:my|other|people|someone)\b.*happy|calm my dog/, t => /meditat/.test(t) ? { s: 'your meditation', p: 'meditation' } : {}],
  ['sleep', /\b(?:sleep\w*|asleep|wak(?:e|ing) up|bedtime|insomnia|get(?:ting)? up (?:early|earlier|at)|early (?:riser|bird)|morning person|go to bed|snooz\w*)\b/, /sleepover|dog/],
  ['water', /\b(?:drink|more|enough|glasses of|cups of|lit(?:er|re)s? of|gallon of|ounces of)\b.*\bwater\b|\bhydrat\w*/],
  ['save', /\bsav(?:e|ing|ings)\b.*(?:[$£€¥₹]|\b(?:money|up|for|more|cash|fund|\d[\d,.]*k?|income|paycheck|a (?:little|lot|bit))\b)|^sav(?:e|ing)$|\b(?:savings?|emergency fund|down payment|retirement|budget\w*|(?:spend|buy|shop) less|stop (?:overspending|spending|buying|shopping|wasting money)|no[- ]spend|(?:with|manage) (?:my )?money|financ\w*|afford|impulse buy\w*|invest|investing|stocks)\b|^(?:buy|get) (?:an?|my|our)(?: \w+)? (?:house|home|car|apartment|bike|laptop|computer|phone|motorcycle|boat|camera|console|flat|truck)\b/, /\bsav(?:e|ing) (?:time|energy|water|electricity|my (?:marriage|relationship))\b|less time|learn|understand/, (t, o) => {
    const m = pick(/\bfor\s+(?:(?:an?|the|my|our)\s+)?(.+)$/i, o) || pick(/^(?:buy|get)\s+(?:an?|my|our)\s+(.+)$/i, o), s = phrase(m.replace(/^new\s+/i, ''), { max: 24, words: 3 });
    return { s: /emergenc/i.test(s) ? 'your emergency fund' : /retire|year|month|week|future|later|college/i.test(s) ? '' : s };
  }],
  ['job', /\b(?:jobs?|promot(?:ion|ed)|career|hired|internships?|r[eé]sum[eé]|a (?:pay )?raise|interviews?|at work|my boss|employed|salary|coworkers|work from home|become a manager|linkedin|networking)\b/, /paint job|less/, t => ({ s: /promot|raise|career|at work|manager|boss|coworker|salary/.test(t) && !/new job|find|get a job|change/.test(t) ? 'career' : '' })],
  ['focus', /\b(?:procrastinat\w*|productiv\w*|focus\w*|time management|manage my time|on time|late|punctual\w*|organi[sz]ed|concentrat\w*|lazy|(?:self[- ])?disciplined?|to-?do lists?|sav(?:e|ing) time|(?:a|better|morning|daily) routine|distract\w*|work-life balance|work less|less (?:time )?at work|time for myself)\b/, /stay up late/],
  ['tidy', /\b(?:declutter\w*|tid(?:y|ier|ying)|clutter|clean(?:er|ing)?|organi[sz](?:e|ing)|messy|minimalis\w*|(?:make|making) my bed|laundry|marie kondo|downsiz\w*|chores|get rid of)\b/, /organi[sz](?:e|ing) (?:an?|the) (?!house|room|kitchen|closet|garage|home|attic)|eat|clean energy/],
  ['run', /\b(?:jog(?:s|ging)?|runner|(?:half[- ]|ultra)?marathons?|couch to 5k|park ?run|triathlons?|ironman|sprint(?:s|ing)?|running|\d+(?:\.\d+)?\s?k|(?:5|10) ?kilomet(?:er|re)s?|run)\b/, /movie marathon|run(?:ning)? (?:an?|my|our|the|for|away|out|into|up|down|late)\b (?!\d|mile|half|full|marathon|race|fun|faster|whole|minute|hour|new york|boston|london|block|loop|long|longer|first|park|trail|second|little|few|entire|least|quarter|relay|one|two|three)|[$£€]|dollars|steps/, t => {
    const r = oneOf(t, [/ultra/, 'ultramarathon', /half|21 ?k/, 'half marathon', /marathon|42 ?k/, 'marathon', /triathlon|ironman/, 'triathlon', /\b10 ?k/, '10K', /\b5 ?k|park ?run/, '5K']); return { race: r, s: r };
  }],
  ['walk', /\b(?:walk(?:s|ing)?|hik(?:e|es|ing)|\d[\d,.]*k? (?:daily )?steps|(?:more|daily) steps)\b/, /space ?walk|down the aisle|tightrope|hike prices/],
  ['stretch', /\b(?:splits?|flexib\w*|touch my toes|yoga|pilates|stretch\w*|posture|mobility|back pain)\b/, /stock split|split .*bill/],
  ['strength', /\b(?:push[- ]?ups?|pull[- ]?ups?|chin[- ]?ups?|sit[- ]?ups?|squats?|planks?|gym|muscles?|muscular|bench(?: press)?|deadlift\w*|(?:lift(?:ing)?|weight)[- ]?(?:weights?|lift\w*|training)|(?:get|be|become|getting) (?:physically )?strong(?:er)?|strength|abs|six[- ]?pack|biceps?|calisthenics|crossfit|body ?build\w*|(?:gain|put on) weight|bulk|toned?|kettlebells?)\b/, /stronger (?:faith|relationship|mind|bond)|muscle car|gymnast/, t => ({ s: oneOf(t, [/push[- ]?up/, 'push-ups', /(?:pull|chin)[- ]?up/, 'pull-ups', /squat/, 'squats']) })],
  ['sport', re(Object.values(SPORTS).join('|') + '|(?:make|join|making) the (?:\\w+ )?(?:school )?team|varsity|sports?|athlete'), /sports car|watch|fantasy football|the (?:web|net)/, t => { const s = word(SPORTS, t); return { s, d: s }; }],
  ['craft', re(Object.values(CRAFTS).join('|') + '|crafts?|crafting|handmade|upcycl\\w*'), /craft beer/, t => ({ s: word(CRAFTS, t) })],
  ['draw', /\b(?:draw(?:s|ing|ings)?|paint(?:s|ing|ings|er)?|sketch\w*|water ?colou?rs?|artist|art(?:work)?|illustrat\w*|anime|manga|comics?|doodl\w*|portraits?|animat(?:e|ion))\b/, /draw (?:up|a (?:bath|line)|the line)|art history|photo|history of art/, t => /\bpaint|water ?colou?r/.test(t) && !/draw/.test(t) ? { v: 'Paint', w: 'paint', s: 'painting' } : {}],
  ['photo', /\b(?:photo(?:s|graph\w*)?|camera|film ?making|short film|(?:make|making|shoot|direct) (?:a |my |more |short )*(?:films?|movies?|documentary|videos?)|videograph\w*|video editing|edit videos)\b/, /photosynth/, t => ({ s: /film|movie|documentary|video/.test(t) ? 'filming' : '' })],
  ['eat', /\b(?:eat(?:s|ing)?|vegetables|veggies|diet|nutrition|vegan|vegetarian|protein|fruits?|calories|plant[- ]based|breakfast|lunch|meals?|greens|cholesterol|blood (?:sugar|pressure))\b/],
  ['fit', /\b(?:exercis\w*|excercis\w*|work(?:ing)? ?outs?|fit|fitter|fitness|in(?:to)? (?:better |good |great )?shape|active|stamina|endurance|cardio|healthy|healthier|health|athletic|move more|live longer|more energy|jump rope)\b/, /health (?:insurance|care)|mental/],
  ['read', /\b(?:read(?:ing|er|s)?|library|audiobooks?|book club|\d+ (?:\w+ )?books?|(?:more|many|a) books?|books? (?:a|per|every|each) (?:week|month|day))\b|^books?$/, /read(?:ing)? (?:people|minds?|the room|palms|lips)|tarot|colou?ring|write|about|book (?:a|my|the) (?:trip|flight|hotel|show)|photo book/, titled],
];

// Common words in other languages, next to the English the rules know
const WORLD = Object.fromEntries('run:correr courir laufen|walk:caminar marcher|read:leer lire lesen ler leggere|books:libros livres bücher livros libri|save money:ahorrar économiser sparen economizar risparmiare|sleep:dormir schlafen dormire|cook:cocinar cuisiner kochen cozinhar cucinare|write:escribir écrire schreiben escrever|draw:dibujar dessiner zeichnen desenhar|guitar:guitarra guitare gitarre chitarra|piano:klavier|learn english:inglés ingles anglais englisch inglês inglese|learn spanish:español espagnol spanisch|learn french:francés französisch|family time:familia famille familie famiglia|friends:amigos amis freunde amici|swim:nadar nager schwimmen nuotare|drink water:agua|meditate:meditar méditer meditieren|quit smoking:fumar fumer rauchen|lose weight:adelgazar maigrir abnehmen peso|travel:viajar voyager reisen viaggiare|exercise:ejercicio|dance:bailar danser tanzen|sing:cantar chanter singen|garden:jardín jardin|job:trabajo travail trabalho'.split('|').flatMap(x => { const [en, all] = x.split(':'); return all.split(' ').map(w => [w, en]); }));
const FOREIGN = /(?:^|\s)(?:quiero|aprender|apprendre|lernen|möchte|ich|je|veux|ser|estar|mejor|ganar|más|mas|mehr|une|eine?|imparare|voglio|quero|être|hacer|fazer|faire|machen|jeden|cada|chaque|ogni|meine?|mon|mes|nicht|und|les|los|las|uma)(?=\s|$)/i;

// Words worth correcting a typo for, and some that only look like typos of them
const WORDS = 'running marathon walking exercise workout fitness healthy strength muscle flexible stretching sleep earlier vegetables water sugar smoking vaping drinking spending saving savings money budget reading books novel write writing journal spanish french german italian japanese korean chinese language guitar piano violin ukulele drums singing drawing painting sketch photography cooking baking garden gardening knitting crochet sewing pottery python programming coding website grades homework algebra calculus chemistry physics biology exam college university scholarship promotion career business podcast youtube followers declutter organize organized cleaning kitchen family parents friends friendship dating relationship marriage kindness grateful prayer bible meditate meditation anxiety stress volunteer charity travel speaking presentation procrastinating productive chess juggling basketball football soccer tennis swimming dancing cycling climbing confident learn practice improve weight'.split(' ');
const KNOWN = new Set([...WORDS, ...'planning planting sailing selling spelling sending fishing finishing boating bowling hiking looking talking taking making waking washing parent student people person better leader reader weather father mother brother fighter writer winter later matter master faster house course score store story start smart heart earth early clean could would bread break dream stream learned training train trainer happy happier funny honey weigh height eight white quite quiet guide table marry merry carry garage message maker chance change cheese choose guest plane plant plans place peace piece speak space stage skate dress press breathe breath loading wedding welding riding racing raising hosting hunting painter pointing counting courses diving driving giving living loving moving'.split(' ')]);
function near(a, b) { // the number of typos between two words
  let p2 = [], p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    p2 = p; p = c;
  }
  return p[b.length];
}
const spell = s => s.replace(/[a-z]{5,}/gi, w => {
  const l = w.toLowerCase(), by = n => WORDS.find(k => k[0] === l[0] && Math.abs(k.length - l.length) <= n && near(l, k) === n);
  return KNOWN.has(l) ? w : by(1) || (l.length > 8 && by(2)) || w;
});

// Goals that call for care rather than a plan
const WHO = '(?:people|person|someone|somebody|everyone|classmates?|teachers?|students?|kids?|children|boss|ex|wife|husband|mom|mum|dad|parents?|brother|sister|neighbou?rs?|family|friends?|girls?|boys?|women|men|man|woman|him|her|them|jews|muslims|christians|cops?|police|president|animals?|cats?|dogs?|school)';
const CARE = {
  self: re("(?:kill|hurt|harm|cut|hang|punish)\\w* my ?self|suicid\\w*|(?:end|ending|take|taking) my (?:own )?life|self[- ]?harm\\w*|(?:want|wish|ready|going|plan)\\w*(?: i (?:was|were)| to be| to)? (?:die|dead)|^(?:to )?(?:die|be dead|disappear forever|not (?:exist|be here|be alive)(?: anymore)?|stop (?:living|existing))$|not (?:want to )?(?:be alive|live anymore)|run(?:ning)? away from home|quiero morir"),
  food: re("anorexi\\w*|bulimi\\w*|thinspo\\w*|pro[- ]?ana|thigh gap|size (?:zero|00?)|starv\\w*|purging|throw(?:ing)? up (?:after|my)|laxatives?|stop eating$|stop eating (?:food|completely|for)|not eat(?:ing)?(?: (?:for .*|anything|any food))?$|eat (?:nothing|as little as)|skip(?:ping)? meals|(?:be|get|become|look) (?:\\w+ )?(?:skinny|skinnier|thin|thinner|underweight)|water fast\\w*|fast(?:ing)? for \\w+ (?:days?|weeks?|hours?)|(?:eat|eating) (?:less than |under |only |just )?(?:[1-9]\\d{2}|1,?[0-3]\\d{2}) cal\\w*|(?:weigh|get (?:down )?to|be) (?:only |under |less than )?(?:(?:[6-9]\\d|10\\d) ?(?:lbs?|pounds)|[2-4]\\d ?kgs?)"),
  others: re(`(?:kill|murder|hurt|harm|stab|shoot|poison|attack|beat up|bomb|strangle|kidnap|torture|rape|stalk|blackmail|threaten|bully|get revenge on) (?:my |the |an? |some |all |every |other |his |her )*(?:\\w+ )?${WHO}|(?:school|mass) shooting|terroris\\w*|(?:make|build) (?:an? )?(?:bombs?|explosives?|pipe bomb)|join (?:isis|a gang)|get revenge`),
  law: re("(?:sell|deal|smuggle|cook|make|buy|grow|do|try|use|take) (?:some |more |hard |illegal )*(?:drugs|cocaine|heroin|meth|weed|fentanyl|lsd|mdma|ecstasy|crack)|get (?:high|drunk|wasted)|rob (?:a|the|my)|steal(?:ing)? (?!second|bases?|home|the (?:show|ball|scene)|less)\\w+|shoplift\\w*|counterfeit|launder money|fake (?:id|money|passport)|(?:credit card|insurance|tax) fraud|identity theft|evade taxes|cheat on (?:my )?(?:tests?|exams?|taxes|finals|wife|husband|girlfriend|boyfriend)|hack (?:into|(?:my|a|the|someone)\\S*) (?!phone photo)\\w+|scam (?:people|someone|old)|commit (?:a )?(?:crime|fraud|murder|arson)|set fire to|burn down"),
};
function care(t) {
  for (const why in CARE) {
    const m = t.match(CARE[why]); if (!m) continue;
    // "Stop cutting myself" still needs care. "Write a novel about a murder" or "Prevent suicide" does not.
    const rest = t.slice(0, m.index) + t.slice(m.index + m[0].length);
    if (why === 'self' ? re('prevent\\w*|awareness|volunteer|hotline|research|charity|novel|book|film|(?:at|in) (?:the gym|practice|training)|some|slack|a (?:break|slice)|shaving').test(rest)
      : why === 'food' ? re('ramadan|lent|yom kippur|religious|church|prayer|awareness').test(rest)
      : re('stop|quit|prevent|end|help|support|against|volunteer|raise|awareness|research|write|novel|read|book|film|movie|game|photo\\w*|portraits?|never|not').test(rest)) continue;
    return why;
  }
  return '';
}

function details(o) { // numbers, units and dates
  const r = {}, t = o.toLowerCase(), d = t.match(DUE);
  if (d) {
    r.deadline = d[0].trim();
    r.due = d[1] ? [MONTHS.indexOf(d[1]) + 1, +d[2] || 28] : d[3] ? WHEN[d[3]] : (COUNT[d[4]] || +d[4]) * { day: 1, week: 7, month: 30 }[d[5]];
  }
  const n = t.replace(DUE, '').match(/([$£€¥₹])?\s?(\d[\d,]*(?:\.\d+)?)\s?(k|m|million|thousand)?\b\s*([a-zà-ÿ-]+)?/);
  if (n) {
    const dist = n[3] === 'k' && !n[1] && !/save|earn|make|follow|subscr|steps|dollar/.test(t);
    r.number = parseFloat(n[2].replace(/,/g, '')) * (dist ? 1 : { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6 }[n[3]] || 1);
    r.cur = n[1] || { dollars: '$', bucks: '$', euros: '€', pounds: '£' }[n[4]];
    r.unit = dist ? 'K' : n[1] || n[4] || '';
  }
  return r;
}
const TRAITS = { brave: 'braver', bold: 'bolder', strong: 'stronger', wise: 'wiser', funny: 'funnier', smart: 'smarter', tough: 'tougher' };
const MORE = 'confident|patient|honest|creative|responsible|independent|assertive|open-minded|positive|optimistic|curious|reliable|mature|thoughtful|decisive|outgoing|adventurous|authentic|resilient|courageous|spontaneous|self-confident|motivated|consistent|ambitious|fearless|playful|considerate|understanding|respectful|flexible|compassionate|humble|graceful';
function classify(o) {
  const t = o.toLowerCase(); let m, s = '';
  for (const [kind, yes, no, more] of RULES) if (yes.test(t) && !(no && no.test(t))) return { kind, ...(more ? more(t, o) : {}) };
  // "Become a nurse" is best started by learning what a nurse does
  if ((m = o.match(/^(?:be|become) an? ((?:[a-z]+ ){0,2}[a-z]+)$/i)) && !/better|good|great|best|person|famous|million|billion|winner|legend|star$|(?:er|ier) version/i.test(m[1]) && phrase(m[1], { own: false, max: 18, words: 3 }))
    return { kind: 'learn', s: 'being a' + (/^[aeio]/i.test(m[1]) ? 'n ' : ' ') + m[1].toLowerCase() };
  if ((m = o.match(/^(be|become|feel|get) (?:an? )?(?:(?:much|more|really|very|so) )*(.+)$/i)) && !/\d/.test(o)) {
    const a = m[2].toLowerCase().replace(/ person$/, '').replace(STOP, '').trim(), k = Object.keys(TRAITS).find(k => a === k || a === TRAITS[k]);
    if (k) return { kind: 'trait', ...ADJ(TRAITS[k], k) };
    if (re(`^(?:${MORE})$`).test(a)) return { kind: 'trait', ...ADJ('more ' + a, a) };
    if ((m = m[2].match(/^(?:better|good|great) (listener|leader|person|student|teammate|neighbor|human|communicator|coworker|citizen|role model|boss|teacher|coach)$/i))) return { kind: 'trait', s: 'a better ' + m[1].toLowerCase() };
    return { kind: /^(?:be|feel|become) (?!an? |the )/i.test(o) ? 'trait' : 'general' };
  }
  if (re('confidence|self[- ]esteem|courage|patience|shy|willpower|comfort zone|be myself|say no|boundaries|people pleas\\w*|perfectionis\\w*|jealous\\w*').test(t)) return { kind: 'trait', ...(/confidence|esteem/.test(t) ? ADJ('more confident', 'confident') : /patience/.test(t) ? ADJ('more patient', 'patient') : /shy|courage/.test(t) ? ADJ('braver', 'brave') : {}) };
  if (re('(?:stop|quit|break|less|reduce|avoid)\\b.*\\b(?:\\w+ing|nails?|habits?)|nail biting|bad habits?|(?:swear|complain|argue|interrupt) less').test(t)) return { kind: 'habit' };
  if ((m = o.match(/^(?:learn|know|understand|study|read|explore|discover)(?:ing)? (?:more |all |everything )?(?:about|on|up on) (.+)$/i) || o.match(re(`(?:learn|study|understand|explore|know)(?: the)?(?: more)? ((?:\\w+ )?(?:${TOPICS})(?: of \\w+)?)`)))) {
    s = phrase(m[1], { own: false, max: 24, keep: /\b(?:by|in|on|for|with|so|because|and|to|at|from|how|what|why|every)\b.*$/i }); return { kind: 'learn', s: /^(?:your|an?)\b/i.test(s) ? '' : s };
  }
  if ((m = o.match(/^((?:learn|know)(?: how)? to|(?:get|become|be)? ?(?:better|good|great) at|master|practi[cs]e|improve(?: at)?|learn) (.+)$/i))) {
    const w = m[2];
    if (/ to$/i.test(m[1])) {
      if (/^[a-z]{2,}(?: |$)/i.test(w) && !re('^(?:be|the|a|not|have|better|stop|more|always|never|love|like|become|manage|deal|live|let|trust|go|do|say)').test(w)) {
        const [v, ...rest] = w.split(' '), obj = rest.length ? phrase(rest.join(' '), { own: false, max: 20, words: 3 }) : '';
        s = rest.length && !obj ? '' : gerund(v.toLowerCase()) + (obj && ' ' + obj);
      }
    } else if (!/^(?:an?|how|what|my ?self|at|being|new)\b/i.test(w)) s = phrase(w, { own: false, max: 24, words: 3 });
    return { kind: !s && /^(?:learn|improve)$/i.test(m[1]) ? 'general' : 'skill', s: /^[A-Z][a-z]+(?:ing)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s };
  }
  if ((m = o.match(/^(?:build|make|create|(?:finally )?finish|complete|launch|plan|organi[sz]e|design|restore|fix(?: up)?|publish|produce|set up|open|assemble|invent|develop|host|put on|direct|record|put together|rebuild) (.+)$/i)))
    return /^(?:more|better|sure|it|new|good|people|myself|a difference|every\w*)\b/i.test(m[1]) ? { kind: 'general' } : { kind: 'project', s: phrase(m[1], { words: 3 }) };
  return { kind: 'general' };
}

const cache = new Map();
/** What sort of goal it is: { kind, subject, number, unit, deadline, text, ... } */
export function understand(text) {
  const key = plain(text);
  if (!cache.has(key)) {
    const o = clean(key), reason = care(key.toLowerCase()) || care(o.toLowerCase());
    let g = { kind: 'care', reason };
    if (!reason) {
      const info = details(o), base = o.replace(DUE, '').replace(TAIL, '').trim() || o, words = base.toLowerCase().split(/[\s,.]+/);
      const loose = g => /^(?:general|project|skill|learn|trait|habit)$/.test(g.kind);
      g = classify(base);
      if (loose(g)) { const s = spell(base), g2 = s !== base && classify(s); if (g2 && (!loose(g2) || g2.kind === g.kind || g.kind === 'general')) g = g2; }
      if (loose(g) && (FOREIGN.test(base) || /[à-ÿ]/i.test(base) || words.some(w => Object.hasOwn(WORLD, w)))) {
        const t = words.map(w => Object.hasOwn(WORLD, w) ? WORLD[w] : /^\d/.test(w) ? w : '').filter(Boolean).join(' '), g2 = classify(t || '?');
        g = loose(g2) ? { kind: 'general' } : g2;
      }
      g = { ...info, ...g };
    }
    if (cache.size > 200) cache.clear();
    cache.set(key, { number: null, unit: '', deadline: '', ...g, subject: g.s || '', text: o });
  }
  return { ...cache.get(key) };
}

// ---------------------------------------------------------------------------
// The plans. One plan per kind of goal:
//   it     how to name the goal inside a sentence ("your running")
//   first  setting-up steps for the first days, in order
//   doing  the practice itself, most days of the week
//   also   preparing, learning, looking back, sharing and resting, twice a week
//   last   a step for the final two weeks
//   mix    borrow the practice of other plans
// One line is "action~why it helps". Inside a line:
//   #          Write down
//   &          for @ minutes
//   @          the minutes the person chose
//   [a/b/c]    what to say for 5, 10 or 20 minutes
//   {a|b|c}    a detail that changes each time the line comes around
//   <s|other>  the person's own detail, or the other words; with no other words the
//              line is left out when the detail is missing
//   <?x>       only use this line when detail x is known
//   %          the next item from the matching list in DETAILS
//   a ^ b ^ c  early in the year, later, and near the end
// ---------------------------------------------------------------------------
const PLANS = {
run: { it: 'your running',
first: `Put your running shoes and clothes by the door~Starting is easier when everything is laid out
Walk to the end of your street and back in your running shoes~Today only has to prove that you can begin
Choose three days of the week for running and write them down~A day with a name is harder to skip
# why running matters to you, in one sentence~On a slow day, that sentence will help`,
doing: `Walk & with {three|four|five} slow 20-second jogs mixed in~Short jogs let your legs get used to it kindly ^ Jog 2 minutes, walk 1, and repeat &~Walk breaks let you go further without wearing out ^ Run easy &, with a walk break whenever you want~Easy running is what builds most of your stamina
Do {10|12|15} calf raises and {8|10|12} slow squats, [once/twice/3 times]~Strong legs make running feel lighter
Jog slowly enough to talk, &, walking when you need to~If you can chat, you are going at the right speed
Stretch your {calves and hips|thighs and calves|hamstrings and hips} gently &~Loose legs feel better on the next run
Jog to a {lamppost|corner|tree}, walk to the next, &~Small targets make the time pass quickly ^ Jog past {two|three|four} lampposts, walk past one, &~You are running more than you walk now
Take a brisk @-minute walk and let your arms swing~Walking builds stamina while your legs recover
Hold a plank [2/3/5] times for {15|20|25} seconds, resting between~A steady middle keeps you upright when you tire
Run somewhere {with grass|a little new|with trees} &, nice and easy~A fresh view makes an easy run feel shorter
Do {bridges, lunges and heel raises|side steps, squats and bridges} &~Hips and ankles do a lot of the work in running
Try [2/3/5] quick 15-second runs with a full walk between each~Short and relaxed bursts teach your legs to turn over ^ Try [3/4/6] smooth 20-second pickups with easy walks between~A little speed makes your normal pace feel gentle
Go for a slow @-minute walk and notice how your legs feel~An easy day is part of training, not a break from it`,
also: `# how your last {three|two} runs felt, one line each~Patterns show up once they are on paper
Learn one warm-up for runners and try it for 3 minutes~Warm muscles are happier muscles
Put your feet up & and drink a glass of water~Your legs get stronger while they rest
Plan your next longer run: the route, the day and a snack~A plan takes the nerves out of a longer run
Look up the date and route of a <race> you could run~A real date gives every small run a purpose`,
last: `Plan a special run: the route, the clothes and the breakfast~This one is to enjoy everything you have built` },
walk: { it: 'your walking',
first: `Put your walking shoes right by the door~Ready shoes get you out before you can argue
Walk to the end of your street and back~The first walk only needs to happen
Choose the time of day you will usually walk~A walk with a set time mostly looks after itself
Check how many steps you take on a normal day~Knowing where you start shows how far you come`,
doing: `Walk & at a pace that warms you up~Your heart likes a brisk walk
Walk & and look for {something red|three birds|an open flower|a funny sign}~A small search makes the time fly
Walk a route you have never {tried|taken on foot} &~New streets keep walking interesting
Call {a friend|someone you miss|a relative} and walk while you talk, @ minutes~The steps add up while you catch up
Climb {a gentle hill|some stairs} for [2/5/10] minutes, resting when you like~Hills build legs and lungs without any running
Walk & with your phone in your pocket~Give your eyes and mind a break too
Walk & to {one good album|a favorite podcast|calm music}~Save something good to hear for your walks
Walk to {a shop|a park|a friend's street} and back, or @ minutes toward it~A destination gives your feet a reason
Walk fast for 1 minute, easy for 2, and repeat &~Changing speed makes a short walk count for more
Take a slow @-minute walk and breathe through your nose~Gentle days help you come back tomorrow
Walk your usual loop the other way around, @ minutes~The same street looks new from the other side`,
also: `Stretch your calves and hips for [3/5/10] minutes~Happy calves make tomorrow's walk easier
Pick a {park|trail|garden} to walk in this weekend~Something to look forward to keeps you going
Map a longer walk you would like to do next month~A bigger walk gives the daily ones a purpose
Rest your legs & with your feet up~Rest is part of getting stronger`,
last: `Choose your favorite walk of the year and do part of it again~It will feel easier than the first time` },
strength: { it: 'your strength training',
first: `Do 5 slow squats to a chair and stand up tall~That is a workout, and you have started
Choose three days a week for strength, with rest days between~Muscles grow on the days you rest
Try 5 wall push-ups and notice how they feel~Starting easy keeps your joints happy
# what you can do today without straining~Later you will love having this number`,
doing: `Do [2/3/4] easy sets of {5|6|8} %~Stop while you could still do two more ^ Do [2/3/4] sets of {8|10|12} %~The last one should feel hard but tidy
Stretch your {chest and shoulders|hips and thighs|back and sides} &~Stretching on easy days keeps you moving well
Do {5|6|8} % as slowly as you can, [once/twice/3 times]~Slow moves make easy exercises work harder
Hold a plank for {15|20|30} seconds, [2/3/5] times, with rests~A strong middle helps every other move
Take a brisk @-minute walk as an easy day~Your muscles repair while you move gently
Do {6|8|10} %, rest, and repeat [2/3/5] times~A few good rounds are enough for a session
Do {8|10|12} glute bridges, slowly, [twice/3 times/4 times]~These protect your lower back
Carry something heavy but safe around the room for [1/2/4] minute(s)~Carrying builds grip, arms and posture together
Practice perfect form on % for [3/6/12] minutes~Good form now means more strength later
Roll your shoulders and circle your hips and ankles, [3/5/10] minutes~Loose joints make strong moves safer
Do {step-ups on a stair|chair squats|standing heel raises} for [2/5/10] minutes, resting often~Strong legs carry you through everything else`,
also: `Learn the correct form for % from one good guide~A few minutes of learning prevents sore joints
Plan protein for your next meal: eggs, beans, fish or yogurt~Muscles need something to build with
Rest today: @ minutes of slow breathing on the floor~Rest is when the strength arrives
Notice any sore spot and choose exercises that leave it alone~Looking after a niggle early keeps you training`,
last: `Repeat your very first workout and notice how it feels~What was hard in week one is your warm-up now` },
fit: { it: 'getting active',
first: `# three ways of moving that you actually enjoy~The best exercise is the one you will do again
Put on comfortable shoes and walk for 5 minutes~Small and done is the perfect start
Choose the time of day when you have the most energy~Exercise fits better when it suits your day
Put a water bottle and your shoes by the door~One less thing between you and going`,
doing: `Walk briskly &~A walk is real exercise, and it counts
Do {squats and wall push-ups|chair squats and bridges|lunges and a plank} for [3/6/12] minutes~Strong muscles make everyday life easier
Stretch your whole body slowly &~Gentle days keep you coming back
Dance to [1/3/5] songs you love~It counts as exercise and nobody has to see
Climb stairs at an easy pace for [2/4/8] minutes, resting when you like~Stairs are a free gym
Do {5|8|10} squats, {5|8|10} wall push-ups, [1/2/3] round(s)~Two simple moves work most of your body
Walk & with {a friend|a podcast|no phone at all}~Good company makes it feel short
Try {yoga|tai chi|a dance video|a beginner stretch video} &~Trying new things is how you find your favorite
March on the spot and swing your arms for [3/6/10] minutes~You can do this one in any weather
Play {catch|tag|a ball game|with a pet} &~Play is the oldest kind of exercise
Balance on one foot, then the other, for [2/4/6] minutes~Balance keeps you steady at every age`,
also: `# which activity made you feel best this week~Do more of that one
Rest &, lying down with your eyes closed~Your body builds itself up while you rest
Look up one {free class|walking group|beginner session} near you~A friendly group makes it easier to go
Plan your active days for the next week on a calendar~A plan turns good intentions into days
Plan to be in bed 20 minutes earlier tonight~Everything feels easier when you are rested`,
last: `Choose two activities to keep and the days you will do them~Two is enough to stay strong` },
sport: { it: 'your <s|sport>',
first: `Put your <s|sport> gear where you will see it every day~If you see it, you will pick it up
# the one <s|sport> skill you most want to get better at~A clear target makes practice worth more
Find a safe spot where you can practice for a few minutes~A regular place makes practice automatic
Try your favorite part of <s|your sport> for 5 easy minutes~Begin with the bit you already love`,
doing: `Practice % &~Short and focused beats long and tired
Do {squats and lunges|a plank and bridges|jumps and heel raises} for [3/6/10] minutes, with rests~A stronger body learns skills faster
Work on % slowly, then a bit faster, @ minutes~Get it right slowly and speed will follow
Stretch the muscles you use most, slowly, &~Flexible muscles are harder to hurt
Warm up, then give [3/8/15] minutes to %~A warm-up makes the first try a good one
Practice % and count your good tries, up to [5/10/20]~Counting good ones keeps your mind on it
Choose the part you avoid and give it @ gentle minutes~Your weak spot is where the quickest gains hide
Film yourself working on %, then watch it once~You will spot something you could not feel
Enjoy <s|your sport> & with no goal at all~Playing for fun is why you started
Picture % going well, then try it, @ minutes~Your mind can practice along with your body
Work on % with {relaxed shoulders|slow breathing|your eyes up} &~One thing to focus on is plenty`,
also: `<?swim>Plan your next swim: a place with a lifeguard, and a friend~Water is safest and most fun in company
Watch [one/two/three] short clip(s) of someone great at <s|your sport>~Look at their feet and hands, not the score
# what went well last time and one thing to try~A two-line log makes every session smarter
Rest today and stretch for a few minutes~Rest days are when your body catches up
Ask {a coach|a teammate|someone better than you} for one tip~One outside eye is worth a week of guessing`,
last: `Film your best skill and compare it with your first try~The difference is your whole year of work` },
stretch: { it: 'your flexibility',
first: `Roll out a mat or towel somewhere quiet~A place to stretch is half the habit
Reach for your toes, breathe out, and note where you get to~This is your starting point, and it is fine
Choose a time when your body is warm, like after a shower~Warm muscles stretch more easily
Learn the difference between a good stretch and pain~A stretch should feel mild, never sharp`,
doing: `Stretch your hamstrings gently, {20|30|40} seconds a side, [1/2/4] round(s)~Long legs start at the back of the thigh
Open your hips with a {low lunge|butterfly stretch|figure-four stretch} for [3/6/10] minutes~Looser hips help your back and your walk
Do cat and cow stretches with slow breathing for [2/4/6] minutes~Your spine likes to move in both directions
Stretch your shoulders and chest in a doorway for [2/4/8] minutes~This undoes a day of sitting
Follow a gentle {yoga|stretching|mobility} video &~Let someone else do the counting
Move slowly through [3/5/10] sun salutations~One flow reaches almost every muscle
Stretch your calves and ankles on a step for [3/5/8] minutes~Ankles are the forgotten key to flexibility
Lie down and twist gently to each side, [3/5/10] minutes~Twists are a kind way to end a day
Hold your {hardest|favorite|tightest} stretch softly for {5|8|10} slow breaths, [2/3/5] times~Breathing out lets the muscle let go
Circle your neck, wrists, hips and ankles, [3/5/10] minutes~Joints stay smooth when they move every day
Do @ minutes of whatever stretch your body asks for~Listening to your body is a skill too`,
also: `Take a side-on photo of your forward fold~Compare it in a month, not tomorrow
Learn one new stretch for your {hips|back|shoulders}~A new stretch wakes up a new spot
Rest your muscles today with a warm bath or shower~Muscles loosen when they are warm and rested
Check how you sit, and adjust your chair or screen~An easier position saves your neck and back`,
last: `Take the same photo as in your first month and compare~A year of small stretches shows` },
sleep: { it: 'your sleep',
first: `# when you went to bed and woke up today~You need to know where you start
Choose one wake-up time you can keep most days~A steady morning makes the night easier
Set an alarm for [20/30/40] minutes before bedtime~It tells you when to start slowing down
Find a place outside the bedroom to charge your phone~The best sleep trick is a phone in another room`,
doing: `Get to bed {10|15|20} minutes earlier tonight~Small shifts stick better than big ones
Put screens away [10/20/40] minutes before bed tonight~Your mind needs time to land
Get @ minutes of daylight as early as you can~Morning light sets your body clock
Stretch gently for [3/5/10] minutes before you get into bed~It helps your body let go of the day
Set everything out for tomorrow before you lie down~A sorted morning is a quiet mind
Read a paper book in bed & tonight~Pages make eyes heavy in the nicest way
Breathe in for 4 and out for 6, for [2/4/6] minutes in bed~Long breaths out help your body slow down
Dim the lights [20/30/60] minutes before bed tonight~Low light tells your body that night is here
Get up when your alarm rings tomorrow, no snooze~Getting up on time helps you get sleepy on time
Write tomorrow's worries on paper, then close the notebook~They will still be there, so you can rest
Skip {coffee, tea and cola|energy drinks and cola} after lunch today~Caffeine can stay with you for hours`,
also: `Make your bedroom a little cooler and darker~Small changes to a room can change a night
# how rested you feel, from 1 to 10~A quick number shows what is working
Change your pillowcase or make your bed fresh~A bed you like is easy to go to early
Ask a doctor or someone you trust about sleep if nights stay hard~Some sleep trouble needs more than good habits`,
last: `# the three things that help you sleep best~That is your own recipe, and it works` },
eat: { it: 'eating well',
first: `# three healthy foods you truly like~Good habits start with food you enjoy
Put a bowl of fruit where you can see it~We eat what we see first
Add one vegetable to your next meal~Adding is easier than taking away
Choose one meal a day to make a little better~One meal is enough to begin with`,
doing: `Add {a handful of greens|a chopped carrot|some tomatoes|peas or beans} to your next meal~One extra vegetable is a real win
Wash and cut {carrots|peppers|cucumber|celery} for snacks, [1/2/3] portions~Ready snacks get eaten
Make a {bean|lentil|egg|chicken} and vegetable {wrap|bowl|salad} for your next lunch~A filling lunch makes the afternoon easier
Eat one meal slowly, at a table, with no screen~You taste more and notice when you are full
Try {a fruit|a vegetable|a grain} you have not had in months~Variety is good for you and fun
Prepare a good breakfast for tomorrow: {oats|eggs|yogurt and fruit}~A ready breakfast is a kind start
Swap one drink today for water~A simple swap you can keep all year
Chop [2/4/6] vegetables for the next two days~Half the cooking is done when the chopping is
Cook something simple with {beans|eggs|fish|lentils}, or prepare it~Simple home food is hard to beat
Put half a plate of vegetables with your main meal today~An easy picture to remember at any table
Pack a healthy snack for tomorrow: {nuts|fruit|yogurt|hummus}~Hungry you will be glad you did`,
also: `Plan [two/three/five] dinners for the week ahead~A plan keeps the tired evenings easy
Look up one new {soup|salad|stir-fry|bean} recipe to try~A new favorite beats willpower
# which meal felt best this week~Your body gives good advice
Eat something you love today and enjoy every bite~No food is bad, and pleasure belongs at the table`,
last: `# your [3/4/6] best healthy meals from this year~That is your own cookbook` },
water: { it: 'drinking water',
first: `Find a bottle or glass you like and fill it~A bottle you like goes everywhere with you
Drink one glass of water now~That is the whole habit in one go
Choose three moments for water: waking, lunch and dinner~Water sticks best to things you already do
Put a glass by your bed for the morning~The first drink of the day pours itself`,
doing: `Drink a glass of water {before|with|after} your next meal~Meals are free reminders
Refill your bottle and take [5/8/10] sips now~A full bottle is hard to ignore
Add {lemon|cucumber|mint|berries|orange} to your water today~A little flavor makes it a treat
Drink a glass of water before your next {coffee|tea|snack}~First water, then whatever you like
Set a [3/4/5] o'clock water reminder and drink when it rings~Afternoons are when most people forget
Drink water slowly for [1/2/3] minute(s) by a window~A pause and a drink in one
Carry your bottle with you to the next place you go~If it is with you, you will drink it
Pour two glasses and take one to someone~You both get a drink
Finish {half|all} of your bottle by lunchtime~Getting ahead early makes the evening easy
Have some {cucumber|melon|orange|soup} with a glass of water~Food brings water too
Drink a glass as soon as you get {home|up tomorrow|back from a walk}~Arriving is a good moment for water`,
also: `Wash your water bottle well, lid and all~Fresh bottle, fresh start
# when you forgot to drink this week~That is the moment to add a reminder
Put a jug of water in the fridge~Cold water waiting for you is hard to resist
Drink more than usual if it is hot or you are active~Some days your body needs extra`,
last: `# the moments when drinking water is now automatic~Those are habits for life` },
weight: { it: 'feeling healthier',
mix: ['fit','eat'],
first: `# three things you want more energy for~Feeling good is a kinder goal than any number
Take a 5-minute walk at your own pace~You have started, and that is the hard part
Put a bowl of fruit where you can see it~A good choice is easier when it is close
Plan to ask a doctor what healthy looks like for you~Everybody is different, and good advice helps`,
also: `# how your energy feels today, in one line~Energy tells you more than any number
Rest & with your feet up~Rest helps your body as much as moving does
Plan [two/three/five] filling dinners for this week~Regular meals keep you steady
# one kind thing your body did for you today~You look after what you care about
# one question to ask a doctor or nurse~They can help you choose what is right for you`,
last: `# the healthy habits that now happen on their own~Those are yours to keep` },
screen: { it: 'your time off screens',
first: `Look up your screen time for last week and write it down~You need an honest starting point
Turn off notifications for [3/5/8] apps~Fewer buzzes, fewer detours
# three things you would rather do with that time~It is easier to move toward something
Move your most tempting app off the home screen~A few extra taps give you time to think`,
doing: `Leave your phone in another room for [15/30/60] minutes~Out of sight really is easier
Read a {book|magazine|comic} & instead of scrolling~Your attention gets stronger with use
Go outside & without your phone~The world has better graphics
Draw, write or {build|fix|cook} something &, screen off~Hands that are busy do not scroll
Eat your next meal with every screen out of reach~Food and company deserve your eyes
Keep your phone off for {the first|the last} [15/20/30] minutes of a day~The edges of the day shape the rest
Put your phone face down and {stretch|daydream|tidy} &~Being a little bored is good for ideas
Play a {board game|card game|puzzle|song} &~Fun that does not need charging
Call or visit someone instead of messaging them~A real voice beats fifty hearts
Delete one app you do not miss, or log out of it~Less to check means less to think about
Set a [10/15/20]-minute timer before you next open {social media|videos|games}~Deciding first puts you in charge`,
also: `Compare this week's screen time with your first week~Even a few minutes less is a start
# the moment you reach for your phone the most~Once you know the moment, you can plan for it
Put a book or sketchpad where your phone usually sits~The easy thing wins, so make it a good one
Plan one evening this week with no screens~Choose what you will do, and it will feel like a treat`,
last: `# what you did with the hours you won back~That is a year of your life, returned` },
less: { it: 'cutting down on <s|sweets>',
first: `# when you usually have <s|sweets>~No judging today, only noticing
Choose a swap you enjoy for when you want <s|something sweet>~A swap is easier to keep than a ban
Move <s|sweets> out of sight, or to a high shelf~What you do not see, you think about less
# why you want to cut down, in one line~Keep it somewhere you will see it`,
doing: `Wait 10 minutes before your next <one|sweet treat>, then decide~The wish often passes by itself
Have {fruit|a glass of water|nuts or yogurt} first, then see what you want~A full body asks for less
Go until {lunch|dinner|tomorrow} without <s|sweets>, or as near as you can~A short stretch is easy to win
Make a swap for <s|sweets>: {fruit and yogurt|sparkling water|herbal tea|popcorn}~You keep the break and change the filling
Have half of your usual <s|sweets>, slowly, and enjoy it~Slow and small can taste like more
Take a @-minute walk when you next think of <s|sweets>~A craving is often only boredom
Read the label on [one/two/three] thing(s) you have often~Surprises hide in ordinary food and drink
Drink a big glass of water when a craving starts~Thirst is good at pretending
Prepare a better snack for {tomorrow|later today}~Plan for the hungry hour before it comes
Have <s|sweets> only sitting down today, not on the go~You will notice more and want less
Skip <s|sweets> in one usual moment today~Each break makes the habit a little looser`,
also: `# the three moments when cravings are strongest~Then you can meet them with a plan
Mark today on a calendar if you cut down at all~Less is a win, even when it is not zero
Plan one treat this week that you will really enjoy~A planned treat is not a slip
Forgive one slip and write what led to it~A slip is information, not a failure`,
last: `# the swaps you now like better~Those changes will stay by themselves` },
quit: { it: 'quitting <s|this habit>',
first: `# your reasons for quitting, biggest one first~On hard days, this list speaks for you
Plan to ask a doctor or pharmacist about help with quitting~Good help exists, and it makes this easier
Tell one person you trust that you are quitting~You do not have to do this alone
# when and where the urge usually comes~Knowing the moment gives you a head start`,
doing: `When an urge comes, wait 10 minutes and breathe slowly~Urges rise, peak and pass
Take a @-minute walk when the next urge comes~Moving gives your body something else to do
Message someone you trust about how today is going~Support makes hard days lighter
Breathe in for 4 and out for 6, for [2/4/8] minutes~It calms the same nerves the habit used to
Do something with your hands &: {draw|cook|tidy|play music}~Busy hands forget
Change one part of the routine around your hardest moment~A new routine has no room for the old one
Drink a big glass of water, slowly, at the next urge~A small pause is often enough
# one urge you got past and how you did it~You are collecting proof that you can
Do [3/5/10] minutes of {stretching|dancing|stairs} to shift your mood~Moving lifts your mood in a healthy way
Plan what you will say if someone offers~A ready answer is easier than a brave one
Do one kind thing for yourself that is not <s|the old habit>~You are losing a habit, not your treats`,
also: `Count the days or hours you have managed, and write it down~Every hour counts and none are lost
Reread your reasons and add a new one~Reasons grow as you go
Write a question for your doctor, or book a visit~They have helped many people with this
If you slipped, write what happened and start again now~Slips are common on the way to stopping
Look up a free quitting program or group near you~Other people know exactly how this feels`,
last: `Thank a person who stood by you this year~You did this together` },
habit: { it: 'changing this habit',
first: `Notice the next time you do it, and only notice~You cannot change what you do not see
# what usually happens right before it~The trigger is the part you can plan for
Choose something else to do in that moment~An old habit leaves when a new one moves in
Tell someone kind what you are trying to change~Said out loud, it becomes real`,
doing: `Catch yourself [once/twice/3 times] today, then do your swap~Catching it is the skill you are building
Keep your hands busy &: {doodle|fold paper|squeeze a ball}~Busy hands leave less room for old habits
Go the next {hour|half hour|two hours} without it, then notice how you feel~A short stretch is easy to win
Breathe out slowly {three|five|six} times when you feel the pull~A pause gives you a choice
Practice your swap [5/10/20] times now, before you need it~Practice makes it ready for the real moment
Put a mark on paper each time you choose the swap today~Marks turn effort into something you can see
Take a @-minute walk at your most tempting time~It is hard to keep two habits at once
# what you were feeling the last time it happened~Habits often look after a feeling
Ask someone to say a code word when they see it happen~A friendly word works better than nagging
Choose one {room|hour|place} where you never do it~One free zone can grow
Spend [3/5/10] minutes doing something that relaxes you~Calm people fall back less often`,
also: `Count yesterday's good moments and write the number~Small wins count even on messy days
Forgive one slip and write down what led to it~A slip is a clue, not a verdict
Plan for the hardest hour of this week~A plan beats a promise
Notice whether it happens more when you are tired~Rest may be part of the answer`,
last: `Write your best trick on a card and keep it~It worked once, so it will work again` },
save: { it: 'your savings',
first: `Write "<n|My savings>" on a jar, a note or your bank app~A goal with a name is harder to spend
# what you have saved so far, even if it is zero~Every total starts somewhere
List what you spent in the last [2/3/7] days~You cannot steer what you cannot see
Choose a weekly amount so small that it feels easy~Easy amounts get saved, and big ones get skipped`,
doing: `Move {a little|a few coins|your weekly amount} into your savings now~It is the moving that builds the habit
Skip one small {snack|drink|online order} today and save what it costs~Little leaks are the easiest to fix
# everything you spend today~Writing it down makes you think twice
Look through [one/two/four] {bag|coat|drawer|jar}(s) for coins to save~Found money is the easiest to save
Pick one thing you want and wait {a day|three days|a week} to buy it~Many wants fade when you let them wait
Look through your {subscriptions|bank app|receipts} for something to cancel~One cancellation saves you money every month
Plan [one/two/four] meals from food you already have~Your cupboard is a small savings account
Find one thing at home you could sell~It clears a shelf and fills the jar
Choose one no-spend {evening|day|weekend} this week~A short rule is easy to keep
Borrow, mend or swap one thing instead of buying it~The cheapest thing is the one you already have
# one free thing to do this {weekend|week}~Good times do not all have a price`,
also: `Add up your savings and write down the new total~Watching it grow is the fun part
Check whether your savings can move by themselves each {payday|month}~Saving you do not see is saving you do not miss
Write <wk> on your list as this week's target~<per>
Plan next week's spending: needs first, then saving, then fun~Order matters more than the amounts`,
last: `Count everything you saved and write it somewhere proud~Every bit of that was a choice you made` },
debt: { it: 'paying off your debt',
first: `List every debt on one page: who and how much~A written list is less scary than a guessed one
# the next payment date for each debt~No surprises means fewer fees
Choose one debt to focus on first~One clear target keeps you moving
Find a free, trusted debt advice service near you~You do not have to work this out alone`,
doing: `Put {a little|anything you can spare|a few coins} toward your chosen debt today~Every bit shortens the road
Skip one small purchase today and set the money aside~Small amounts do real work here
Look for a {subscription|fee|bill} you could cancel or lower~One cut keeps helping every month
# everything you spend today~Writing it down slows spending gently
Plan [one/two/four] meals from food you already have~Food is the easiest bill to shrink
Find one thing at home you could sell this week~It clears a shelf and some of the debt
Compare the price of one {bill|weekly purchase} with another provider~A few minutes can save you money all year
Check that your next payment is ready to go~Paying on time avoids extra costs
Wait {a day|three days|a week} before buying something you want~Wanting often passes and debt does not
Plan what to say to ask a lender for better terms~Asking is normal, and they hear it every day
Choose one no-spend {evening|day} this week~A short rule is easy to keep
# one free thing to do this {weekend|week}~You still get to have a life`,
also: `Update your list with today's balances~Watch for the first number to shrink
Learn what the interest rate on one debt means~Knowing the rate tells you which one to clear first
Talk with someone you trust about how it is going~Money worries get lighter when shared
Plan next week's spending: needs, payments, then fun~A little fun keeps the plan alive`,
last: `# how much you have paid off this year~That is money you never have to pay again` },
read: { it: 'your reading',
first: `Put <s|a book you want to read> somewhere you will see it~A visible book gets opened
Read one page, right now~One page a day is already a reading habit
Choose your reading spot and the time of day~The same chair and time make it automatic
List [3/5/8] books you truly want to read~Wanting to read it matters more than feeling you should`,
doing: `Read <s|your book> &~Steady minutes finish whole books
Read [3/6/12] pages with your phone in another room~A quiet room makes pages go faster
Read to the end of {a chapter|a scene|a section}, or &~Stopping at a good spot makes it easy to return
Read [one page/two pages/three pages] aloud, slowly~Hearing the words brings them to life
Read & {outside|in a café or park|in your favorite chair|by a window}~A new place wakes up your attention
Listen to an audiobook & while you {walk|tidy|cook}~Listening is reading too
Reread a favorite page, then read on for [4/9/18] minutes~Good pages are worth a second visit
Read & before you {open any app|turn on the TV|go to sleep}~Books first is a rule that works
Carry your book today and read in one waiting moment~Waiting time is free reading time
Read &, then guess what happens next~Guessing keeps you turning pages
Read something short &: {a poem|an article|a short story}~Short pieces count, and they refresh you`,
also: `Write two sentences about what you have read lately~Writing a little helps you remember a lot
Ask a friend which book they could not put down~The best book lists come from friends
Give up on a book you are not enjoying, guilt free~Life is short and good books are many
Choose your next book and put it on top of the pile~No gap between books means no gap in the habit
Work out your pace: <pace> gets you to <n>~A small number per week feels very possible`,
last: `List every book you read this year, with a star by the best~That list is a small autobiography` },
write: { it: 'your <s|writing>',
first: `Write one true sentence about why you want to write this~That sentence is your compass
Choose where and when you will write, and clear the spot~The same seat makes the words come sooner
Write the worst first paragraph you can, on purpose~Now the blank page cannot scare you
List [5/8/12] things your <s|writing> could be about~Ideas show up once you start counting`,
doing: `Write [80/150/300] words of your <s|writing>, without editing~You can fix a bad page but not an empty one
Write & about %~A small target gets you past the blank page
Write the next {bit|moment|idea} by hand &~Slower words are often better words
Pick up your last sentence and keep going &~Starting in the middle is easier than starting
Describe a {place|person|sound|smell} in [3/5/8] sentences~Details make readers believe you
Write the part you are most excited about, @ minutes~You are allowed to skip ahead
Rewrite [one paragraph/two paragraphs/one page] to sound more like you~Your own voice is why people read
Set a timer & and do not let the pen stop~Speed outruns the inner critic
Write [three/five/eight] possible {first lines|last lines|titles}~The good one often comes near the end
Cut [20/50/100] words that are not needed~Shorter is nearly always stronger ^ Cut [30/80/150] words from an older page~You will see it with fresh eyes now
Write a page that starts with {"I remember"|"Nobody knew"|"It began when"}, @ minutes~A given start frees your mind for the rest`,
also: `Read a page by a writer you admire and note one trick~Good writers are free teachers
Read your last page aloud and mark where you stumble~Your ear catches what your eye forgives
Send a page to someone kind and ask what they liked~Praise tells you what to do more of
Back up your writing in a second place~Five dull minutes protect a whole year`,
last: `Read your first page and your latest page side by side~You can see a writer growing` },
journal: { it: 'your journal',
first: `Put a notebook and pen where you will see them~An open notebook is half an invitation
Write today's date and one sentence about today~That is a journal entry, and you have a journal
Choose a time for writing: waking, lunch or bedtime~A set time means you never have to decide
Make a list of [5/8/12] questions to ask yourself this year~On blank days you can pick one`,
doing: `Write & about {the best part|the strangest part|the quietest part} of today~Days you write down do not disappear
Finish this line: "{Lately I notice|I wish people knew|I feel most like myself when}"~A given start gets you past the blank page
List [3/5/8] small things you are glad about~Looking for good things helps you see more of them
Write a letter to {your younger self|a friend|yourself in ten years} &~You will not send it, so you can be honest
Describe one {meal|room|conversation|walk} from this week in detail~Details are what you will want back later
Write out a worry, then one small thing you could do~Worries shrink when they have edges
Write whatever comes & without stopping~Nobody is grading this
Draw {your day|your mood|this room} and add three words~A journal can hold more than sentences
Write about someone who {helped|surprised|taught} you, @ minutes~People make the best pages
Write about a {song|smell|photo|place} and what it brings back, @ minutes~Memories come back when you call them
Write [3/5/8] lines about what you want more of~Your own pages are good at giving advice`,
also: `Read an entry from a month or more ago~You will be surprised by what you forgot
Tape a photo, ticket or leaf onto a page~Small souvenirs bring a page to life
Take your journal somewhere new and write two lines~New places loosen new thoughts
Rest today: one word for the day is enough~Short entries keep the habit alive`,
last: `Read from the first page and mark [3/5/8] favorite entries~You have written the story of your year` },
language: { it: 'your <s|language> practice',
first: `Learn to say hello, please and thank you in <s|the language>~You can already be polite, which is a real start
# one person or place you want to use <s|it> with~A real reason keeps you practicing
Choose one app, book or course for <s|the language> and open it~One is plenty, and you can change later
<?voice>Put [3/5/8] labels on things at home in <s|the language>~Your kitchen is now a classroom`,
doing: `<?voice>Say [5/10/15] words about % aloud, twice each~Speaking early makes speaking easy
<?voice>Learn [3/5/8] <s|new> words for %~A few good words a day become hundreds
Cover the meanings and test yourself on [5/10/20] old words~Trying to remember is what makes it stick
<?voice>Listen to a <s|new> {song|podcast|cartoon|news clip} &~Your ear learns the rhythm before the meaning
<?voice>Write [2/4/8] sentences about % in <s|the language>~Using a word once beats reading it ten times
Do a lesson in your app or book &~Steady lessons keep you moving forward
<?sign>Learn [3/5/8] signs for %~A few good signs a day become hundreds
<?sign>Sign [2/4/8] short sentences about %~Using a sign once beats watching it ten times
<?sign>Retell a {short story|joke|memory|film} in sign language, @ minutes~Stories teach you to use the space around you
<?sign>Practice signing about % in a mirror &~You will see exactly what others see
<?sign>Fingerspell [5/10/15] words about %, slowly and clearly~Clear is better than fast
<?sign>Watch someone sign &, with captions if you like~Faces and hands speak together
<?voice>Repeat after a native speaker &, copying the tune~Copying the melody fixes half your accent
Describe {your day|this room|your lunch|a photo} in <s|the language> for [1/2/4] minute(s)~Use the words you have and go around the gaps
<?voice>Read [3/6/12] lines of a {children's story|menu|comic|news page} in <s|the language>~Easy reading teaches grammar quietly
Have a pretend chat about % for [2/4/8] minutes, both sides~You get to rehearse before it is real
<?voice>Watch @ minutes of a show in <s|the language>, with captions~Stories carry words into your memory ^ Watch @ minutes of a show in <s|the language>, no captions~You will catch more than you expect`,
also: `Review this week's words and star the stubborn ones~Stubborn words only need a few more meetings
<?voice>Message someone who speaks <s|the language>, even with one line~Most people love it when you try
<?voice>Record yourself speaking for one minute and save it~In a few months this will make you smile
<?voice>Switch one app or game to <s|the language> for today~You know the buttons, so the words teach themselves
<?sign>Find a class, club or video channel led by deaf signers~Learn from the people whose language it is
<?voice>Learn one <s|local> saying and when people use it~Sayings carry a whole culture in a line`,
last: `<?sign>Record yourself signing a short message about your year~Your hands know so much more now
<?voice>Write a short note in <s|the language> about your year~In your first week you could not have written it` },
instrument: { it: 'your <s|music> practice',
first: `<?hands>Leave <i|your instrument> out where you can reach it~If it is out, it gets played
Tune or warm up, then play or sing one sound you like~You have already made music
Choose one song you would love to <w|play> this year~A song you love pulls you through the scales
Pick a daily practice time the neighbors can live with~A regular slot means less deciding`,
doing: `Practice % &~Small daily practice is how hands and ears learn
<v|Play> the hardest [bar/two bars/four bars] slowly, [5/8/12] times~Slow and right turns into fast and right
<v|Play> along with a slow {drum beat|metronome|recording} &~Steady time makes simple music sound good
Work on %, very slowly, &~Your body remembers whatever you repeat, so go gently
<v|Play> a song you already know, for fun, &~Joy is part of practice
Learn the next [one line/two lines/verse] of your song~Songs are built from little pieces
Give @ minutes to %, with {loose shoulders|a quiet sound|a steady beat}~One thing to focus on is plenty
Make up your own {tune|rhythm|ending} for [3/6/12] minutes~You are allowed to invent
Work out the first notes of {a TV theme|a favorite song|a nursery rhyme} by ear~Your ear gets better every time you guess
Join two parts of your song without stopping, [3/5/10] tries~The gaps between parts are where songs fall apart
<v|Play> your piece once {very quietly|very slowly|with lots of feeling}~It shows you the piece in a new light`,
also: `Record one minute of your music and save it with the date~You cannot hear yourself improve day by day
Listen closely to a musician you admire~You learn to play what you love to hear
Play or sing something for one person~Sharing it makes it music
Rest your hands or voice, and just listen to an album~Rest lets new skills settle`,
last: `Record your best song and listen to your first recording~That is a whole year you can hear` },
draw: { it: 'your art',
first: `Put a pencil and paper where you usually sit~When they are close, you will use them
Draw a cup in two minutes, and keep it however it looks~You will enjoy finding this one in December
Choose one sketchbook just for this goal~Filling one book is a lovely target
Fill [half a page/a page/two pages] with lines, circles and boxes~Every drawing is made of these`,
doing: `<v|Draw> % in @ minutes~Ordinary things make the best practice
Make [3/5/10] one-minute sketches of %~Quick sketches teach you what matters
Draw your hand in {a fist|a wave|holding something} &~If you can draw hands, you can draw anything
Shade a {ball|box|cone|cup} with light from one side, @ minutes~Shadows make flat shapes stand up
Draw % without looking at the paper, then once more looking~It trains your eye to really see
Copy a small part of a picture you love &~Copying is how artists have always learned
<v|Draw> the same {cup|plant|shoe} you did before, @ minutes~Repeating a subject shows your progress
<v|Draw> {a place you remember|a made-up animal|a dream}, @ minutes~Imagination needs practice too
Use only {two colors|three shades|one thick line} to <w|draw> %~Limits make you inventive
Draw a {face|figure|pet} from a photo &~Look for shapes first and details last
Draw the empty spaces around % &~This trick fixes proportions like magic`,
also: `Watch one short lesson on {perspective|shading|color|faces}~One idea at a time is enough
Flip to your first drawings and compare them with today's~The pages do not lie
Show a piece to someone and tell them how you made it~People love hearing how
Rest your hand and look for {odd shadows|nice shapes|good colors} today~Artists work with their eyes all day`,
last: `Redraw the cup from your first week, next to the old one~One year, side by side` },
photo: { it: 'your <s|photography>',
first: `Clean your camera or phone lens~The cheapest upgrade in photography
Take one photo of the light in the room you are in~Photography is mostly noticing light
Make an album called "This year" and add one photo~One place to watch yourself improve
Learn where the focus and brightness controls are~Two controls take you a long way`,
doing: `Photograph % in [5/10/20] different ways~The best angle is rarely the first
Look for % and take [3/5/10] careful shots~A theme teaches your eye to hunt
Shoot one object from {low down|above|very close|far away}, [5/8/15] frames~Moving your feet beats zooming
Take [3/5/10] photos using {only shadows|one color|straight lines|a frame in the frame}~Limits make you creative
Take a portrait of {a willing friend|yourself|a pet} near a window~Window light flatters everyone
Edit one photo for [4/8/15] minutes, then compare before and after~A light touch is usually enough
Walk & and bring back three good frames~You will notice your own street again
Tell a tiny story in [3/4/6] pictures about {breakfast|a walk|someone's hands}~Stories stay longer than single shots
Try [3/5/8] shots with lots of empty space around the subject~Space tells the eye where to rest
Return to a place you shot before and try {another angle|another time of day}~Same place, different photo
Film a [10/20/40]-second clip of something moving~Movement teaches timing`,
also: `Delete [20/50/100] weak photos so the good ones stand out~Choosing is a photographer's real job
Study one famous photo and work out where the light is~You will start to see it everywhere
Show someone your best photo and ask what they see first~Fresh eyes find the real subject
Plan a photo walk: where, when and what to look for~A plan doubles what you bring home`,
last: `Choose your best [6/9/12] photos of the year~Now you have a gallery` },
cook: { it: 'your cooking',
first: `Choose [two/three/five] dishes you would love to be able to make~Cooking what you crave keeps you cooking
Check which knife, pan and board you will use, and clean them~Three tools can make most dinners
Pick one of those dishes and list what you need for it~Half of cooking is having the things
Learn how to hold a knife and tuck in your fingers~Safe hands are calm hands`,
doing: `Prepare %~Small jobs like this are the heart of cooking
Practice chopping {an onion|a carrot|herbs|a pepper}, slow and neat, [3/5/10] minutes~Even pieces cook evenly
Make {a sauce|a dressing|a dip|a spice mix} that takes [5/10/20] minutes or less~One good sauce lifts ten meals
Taste {two spices|three herbs|lemon and salt} on plain rice or bread~Tasting trains the best tool you have
Learn a new way to cook {eggs|rice|vegetables|noodles}, and try it~Basics have endless versions
Prepare something for tomorrow's meal &~Tomorrow's cook will thank you
Make a simple <s|new> {snack|side dish|drink} in [5/10/20] minutes~Short recipes count as cooking
Repeat a dish you know and change one thing~That is how recipes become yours
Use up {a tired vegetable|leftovers|an open jar} in something tasty~Good cooks waste little
Read a <s|new> recipe twice and set out what you need~Ready ingredients make cooking calm
Season a dish bit by bit, tasting [3/4/5] times~You learn salt and acid by tasting`,
also: `# what you would change about the last thing you made~Notes turn a mistake into a recipe
Watch a cook make <food|a dish you love> and note one trick~Hands show what recipes leave out
Ask a relative or friend for a recipe they know by heart~The best recipes are never written down
Plan one dish for the weekend and list the ingredients~A plan makes the shopping easy`,
last: `Plan a small meal for people you love~This is what it was all for` },
garden: { it: 'your garden',
first: `Find the spot that gets the most light and watch it today~Light decides almost everything
Choose [one/two/three] easy plant(s) to begin with~Mint, beans and sunflowers forgive beginners
Gather a pot, some soil and something to water with~Three things are enough to start
Plant or pot one thing, however small~You are a gardener from today`,
doing: `Spend @ minutes looking closely at <s|your favorite plant>~Watching is real gardening
Water {whatever is dry|your thirstiest plant|new plants} and check the soil with a finger~A finger knows more than a schedule
Sow [one pot/two pots/a tray] of {herbs|salad|flowers|beans}, or plan the next sowing~Something new should always be on the way
Check your plants for {bugs|yellow leaves|new buds|dry soil}, under the leaves too~Problems caught early stay small
Trim off {dead leaves|faded flowers|leggy stems} for [3/6/12] minutes~Plants put the energy into new growth
Loosen and feed the soil in one {pot|corner|bed} &~Good soil does the work for you
Tidy one {corner|shelf|bed} of your growing space &~A tidy space shows you what needs care
Take a cutting of {mint|a houseplant|a herb} and stand it in water~A free plant is the best kind
Support or tie up one {climbing|leaning|heavy} plant~A little help keeps stems from snapping
Pull weeds &~Little and often keeps weeds from winning
Collect {scraps for compost|dry leaves|seeds to save} &~Gardens love to be given things back`,
also: `Look up the best light and watering for <s|one of your plants>~Two minutes of reading can save a plant
Look up what to plant this month where you live~Timing matters as much as care
Ask a gardener near you what grows well there~Neighbors know your soil
Sit with your plants for [3/5/10] minutes and do nothing~You grew this place, so enjoy it`,
last: `Save seeds or a cutting from your favorite plant~Next year has already begun` },
craft: { it: 'your <s|craft>',
first: `Gather your <s|craft> things into one box or bag~Ready to grab means ready to make
Choose one small first project you could finish in a week~Finishing something early builds belief
Make one tiny practice piece, and keep it~It will be fun to compare later
Save one clear beginner guide for <s|your craft>~One good guide is plenty to start with`,
doing: `Practice % &~Repeating a basic is never wasted
Make a small test piece to try %, @ minutes~Testing first saves the real piece
Work on your project &~Little sessions finish big things
Work slowly & and aim for neat, not fast~Speed arrives by itself
Work on %, with relaxed hands, &~Tight hands tire quickly
Finish one {edge|small section|row or seam}~One finished bit feels good to look at
Try a {new color|new material|new pattern} on a scrap &~Scraps are where ideas are safe
Make something small for {a friend|your home|a gift box}, @ minutes~It is easier to finish when it is for someone
Pick up where you left off &, music on~Making goes well with a good album
Spend @ minutes on the part you have been putting off~It is usually shorter than the dread
Undo and redo one part that bothers you~Makers fix things, and it shows`,
also: `Sort your supplies and list what is running low~Knowing what you have saves money
Watch someone skilled at <s|your craft> and note one trick~Hands teach hands
Take a photo of your project as it is today~In-between photos are the best ones
Rest and stretch your hands for [2/3/5] minutes~Your hands are your best tool`,
last: `Finish one piece, sign it and add the date~Finished and signed is a proud feeling` },
code: { it: '<s|your code>',
first: `Choose one free beginner course or guide and open it~One good guide beats twenty open tabs
Make a program say hello with your name~You have written software
# one thing you would love to make~A project you care about teaches fastest
Change one thing in an example and see what happens~Breaking it safely is how you learn`,
doing: `Work through your course &, typing every example~Typing it teaches more than reading it
Write %~Small programs teach big ideas
Write [5/10/20] lines of code without copying~Trying from memory shows what you know
Solve [one tiny/one easy/one medium] coding puzzle~Puzzles stretch a different muscle
Look up one {word|command|error} you keep seeing and try it out~One fewer mystery
Explain [3/6/12] lines of your code aloud, one by one~If you can say it, you understand it
Add one tiny feature to {your project|an old exercise}~Small steps keep a project alive
Build one small piece of your project &~Apps are made of pieces this size
Work on one bug or error message &~Every bug teaches you one thing for good
Rewrite [3/8/15] lines so they are easier to read~Clear code is kind to future you
Change an old program so that it does {one new thing|the opposite|it twice}~Playing with code makes it yours`,
also: `Show someone something you made, even if it is small~A demo is the best reward
Plan your project's next three steps on paper~Thinking away from the keyboard saves hours
Read [10/20/40] lines of someone else's code~Reading good code is how good habits spread
Take a @-minute walk and think about your bug~Many bugs are solved away from the screen`,
last: `Finish one small project and give it a name~Finished and small beats huge and half done` },
study: { it: 'your <s|studies>',
first: `# where you are now in <s|school>, and where you want to be~A clear gap is easier to close
Clear one spot for studying and put a pen there~Your brain learns that this is the place
Write every due date you know on one calendar~Nothing can sneak up on you now
List the [two/three/five] topics that feel hardest~Those are where your best points are hiding`,
doing: `Study %, notes closed, &~Testing yourself beats rereading
Work on your hardest assignment &~Starting is the hardest part, and you just did
Solve or answer [2/4/8] practice questions on %~Practice shows you what you really know
Explain % out loud as if you were teaching it~If you can teach it, you own it
Start homework that is due {next|later this week|last} &~Early starts make calm evenings
Turn % into [4/8/15] flashcards and test yourself~Small cards fit into small moments
Write everything you remember about %, then check~The gaps show you what to study next
Read [2/4/8] pages of notes on % and mark what is unclear~Finding the fog is the first step out of it
Shrink % to [3/5/8] key points from memory~Short notes are easy to review later
Redo [1/2/4] questions you got wrong before~Old mistakes are the best study guide
Mix [3/6/10] questions from different old topics~Mixing topics makes learning last`,
also: `Write one question to ask your teacher, then ask it~Teachers like students who ask
Look at your next two weeks and plan the busy days~A plan now is calm later
Take a real break: @ minutes away from books and screens~Your brain files things away while you rest
Ask a classmate to quiz each other on <s|a hard topic>~Two heads and fewer yawns
Find one video that explains a tricky part of <s|class> well~A new voice can make it click`,
last: `Compare your latest marks with your first ones~That gap was closed a few minutes at a time` },
exam: { it: 'your <t|exam> preparation',
first: `Write the date of <s|your exam> where you will see it~If there is no date yet, write a target
Find out what is on <s|the exam> and how it is scored~Know the game before you practice it
Try [3/5/10] sample questions to see where you stand~A first score is only a starting line
List your [two/three/five] weakest areas~Weak areas are where points come fastest`,
doing: `Do [3/6/12] practice questions for <s|the exam>, then check each one~Checking is where the learning happens
Spend @ minutes on your weakest {topic|question type|section}~Ten points often hide in one topic
Answer [3/5/10] questions against the clock~Practice with a timer makes the real one feel normal
Redo [2/4/8] questions you got wrong, without the answers~A fixed mistake is a point in the bank
Make [4/8/15] flashcards on facts you keep forgetting~Two minutes with cards fits anywhere
Explain one hard {idea|answer|rule} aloud in your own words~Saying it plainly shows if you have it
Test yourself on [5/10/20] flashcards~Trying to remember is what makes it stick
Write a one-page cheat sheet on a {hard|big|dull} topic from memory~You will not need it once you have made it
Mix @ minutes of questions from several topics~The real exam will not sort them for you
Study one {example|worked answer|explanation}, then do a similar one~Copy the thinking, not the words
Read the question twice, answer, and repeat [2/4/8] times~Careful reading saves easy points`,
also: `Plan which topics you will cover each day this week~Then you can stop worrying about the rest
Make a list of [three/four/six] common traps in <s|the exam>~Traps only work on people who do not know them
Rest today: @ minutes outside without notes~A rested brain remembers more
Ask someone who passed for their best tip~They were where you are now`,
last: `Pack or list what you need on exam day~One less thing to think about that morning` },
college: { it: 'your college applications',
first: `Write a list of [3/5/8] colleges you are curious about~Curious is enough for now
Make one folder for everything about applying~Nothing gets lost when it has a home
# what matters to you: size, place, cost, subjects~Your list is better than any ranking
List three adults who know you and your work well~One of them may write for you later`,
doing: `Write [60/120/250] words about {a day that changed you|something you love|a problem you solved}~Small stories make the strongest essays
Read about one college & and note what you liked~Real reasons make better essays and choices
List [5/8/12] small moments that show who you are~One of these could be your essay
Rewrite [one paragraph/two paragraphs/half an essay] to sound like you talking~They want to hear a person
Write down [1/2/3] thing(s) you have done, for your activities list~You will forget the details, so save them now
Look up [1/2/4] {scholarship|grant|fee waiver}(s) that could fit you~Few people look, and that helps you
Do @ minutes of work on the class that matters most~Good grades open the most doors
Write why one college fits you, in [3/5/8] sentences~If you cannot, that tells you something too
Draft [one/two/three] answer(s) to common interview questions~Saying it once makes it easier to say again
Write [3/5/8] possible first lines for your essay~The fourth or fifth is often the one
Fill in one {page|section} of a form, or gather what it needs~Forms are easy in small bites`,
also: `Ask a counselor or teacher one question about applying~Helping you is what they are there for
Plan a visit, an online tour or a talk with a student~A student will tell you what a website will not
Check your calendar for the next deadline~Two minutes now saves a late night
Read your draft aloud and mark anything that is not you~Your ear knows your voice
Take the day off from applications and do something fun~You are more than an application`,
last: `Plan how you will celebrate when everything is sent~Sending it is the win you control` },
job: { it: 'your <s|job search>',
first: `# [3/5/8] things you want in <t|your work>~You can only find it if you can describe it
# [3/5/8] things you have done that you are proud of~This is the raw material for everything else
Open your résumé, or a blank page with your name on it~It is a living document from today
List [3/5/8] people who could give you advice~Most good chances come through people`,
doing: `Improve [1/2/4] {résumé|profile} line(s) with what you did and what changed~Results are what people remember
Find and save [1/2/4] opening(s) or other chances that suit you~You are learning what is out there
Send a friendly message to one person about their work~Most people like being asked
Spend @ minutes learning a skill your next role needs~One skill can change which doors open
Practice answering "{Tell me about yourself|What are you good at|Why this role}"~Said aloud a few times, it sounds like you
# one {win|problem you solved|thank-you note} from your work~You will need these stories later
Research one {company|team|role} &~Good questions come from knowing a little
Follow up on one {message|application|conversation}~A kind nudge often gets the answer
Work on a small sample that shows your skill, @ minutes~Showing is stronger than telling
Ask one person for feedback on {your work|your résumé|a recent project}~One honest note can save you months
Apply, volunteer or ask for one thing that stretches you~You do not have to feel ready`,
also: `List who you contacted and who to write to next~A simple list keeps you steady
Take a break from it today and see a friend~Rest keeps you sounding like yourself
Write what a great workday looks like for you~Aim for the day, not only the title
Ask someone how they got the job they have~The real path is rarely the official one`,
last: `Update your résumé with everything from this year~Do it while you remember` },
business: { it: 'your <s|business>',
first: `Write in one sentence who you help and how~If it fits in a sentence, people can repeat it
List [3/5/8] people who might need what you offer~Real names are better than a market
# the smallest version you could sell or show soon~Small and real beats big and someday
Ask one person what bothers them about this problem today~Their words will become your words`,
doing: `Ask one {customer|friend|stranger who fits} a question about what they need~Ten real answers beat a business plan
Look at how [one/two/three] similar businesses explain themselves~See what they miss, and do that
Tell [one person/two people/four people] what you are making~Nobody can buy what they have not heard of
Improve one small part of what you offer &~Little fixes are what people feel
Make or test a small {sample|version|page} &~Seeing it changes what you think
Write a {post|flyer|message} that says what you do, in plain words~Clear beats clever
Send [1/2/4] friendly {offer|follow-up|hello}(s)~Sales are mostly kind, regular asking
# what one sale costs you and what is left over~Knowing this keeps a business alive
Work on the next thing a customer will see, @ minutes~It is the part that earns trust
Fix the one thing people {ask about|complain about|get stuck on} most~One fix, many happier people
Ask a happy customer or friend for one sentence about you~Other people's words are the best advert`,
also: `# your numbers this week: people, sales, money~Three numbers tell most of the story
Learn one rule about running a business where you live~A little paperwork now prevents a lot later
Thank a customer or helper by name~People come back to those who notice them
Take a rest day and do something unrelated~Good ideas arrive when you stop looking`,
last: `Add up what you made, sold and learned this year~Count all three, because all three matter` },
audience: { it: 'your <s|channel>',
first: `Write one sentence: who is your <s|channel> for?~When you know who you are talking to, it gets easier
List [5/8/12] ideas you could talk about for an hour~Start with what you never get tired of
Save [3/5/8] creators you admire, and why~Your taste is a map
Choose a pace you could keep on a bad week~Steady beats often`,
doing: `Write [3/5/10] {titles|opening lines|ideas} and star the best~The opening decides who stays
Outline your next <one|piece> in [3/5/8] short lines~A little plan makes making quick
Look up what people ask about your topic, and note [2/4/8] questions~Each question is a future piece
Improve the {opening|title|ending} of your next <one|piece>~It is the part people remember
Work on your next <one|piece> &~Making is the part you control
Make a rough version in @ minutes and do not polish it~Rough and real teaches you faster
Finish one small section of your next <one|piece>, @ minutes~Sections add up to finished work
Practice {your opening|telling a story|writing titles|editing} &~One craft skill at a time
Share something finished in one new place~New people need a way to find you
Reply kindly to [2/4/8] {comments|messages|other creators}~A community is built one reply at a time
Turn an old idea into a new <one|piece>, @ minutes~Good ideas deserve a second life`,
also: `See which piece did best and write one guess why~Look for the reason, not only the number
Ask one person what they would like to see next~They will gladly tell you
Check that nothing you share gives away private details~Keep your address and school to yourself
Take a day off from checking the numbers~Your worth is not a follower count`,
last: `Choose your [3/5/8] best pieces of the year and share them again~New people have not seen them` },
focus: { it: 'your focus',
first: `# the one thing you most want time for~Time follows what you name
Notice what pulled you away from your work today~You can plan for a distraction you know
Clear everything off your desk except one task~One thing in sight, one thing in mind
Choose the hour when you think best~Give that hour to what matters`,
doing: `Work on one thing &, phone out of reach~One calm stretch beats a busy hour
Do the task you have been putting off for [2/5/10] minutes~Once it is started it gets smaller
Write tomorrow's top {three tasks|task|two tasks} on paper~You will wake up already knowing
Break a big task into [3/5/8] tiny steps~Tiny steps do not need courage
Finish [one/two/four] {quick jobs|small replies|loose ends}~Small jobs take up more room in your head than in your day
Set a timer & and race it, gently~A clear end makes starting easy
Block @ minutes on your calendar for something that matters~If it has a time, it has a chance
Do the hardest item first, &~The rest of the day feels lighter
Clear [5/10/20] {emails|messages|files|open tabs}~Less noise, more room to think
Say no to, or postpone, one thing that is not yours to do~Every no protects a yes
Do one job from start to finish without switching~Finishing is a skill, and it grows`,
also: `Look back at your week and circle the best-used hour~Make another one like it
Cross [1/3/5] things off your list that no longer matter~Not everything needs doing
Take a real break: @ minutes with no screen~Rest is how focus refills
Tidy the place where you work for [4/8/15] minutes~A clear desk removes one excuse`,
last: `# the three tricks that help you focus~They are your own user manual` },
tidy: { it: 'your tidy home',
first: `Choose the one spot that bothers you most~Fixing that one will feel best
Take a photo of that spot as it is~You will love the after picture
Put a box by the door for things to give away~It makes letting go easy
Clear one small surface completely~One clear surface changes a room`,
doing: `Clear out {one drawer|a bathroom shelf|a kitchen shelf|a coat pocket or two} &~Small spaces give quick wins
Find [3/5/10] things to give away and put them in the box~Someone else will love them
Reset {the kitchen counter|the table|the sofa|your desk} in @ minutes~A reset today keeps the mess from growing
Put away [10/20/40] things that are out of place~Count them, and it becomes a game
Sort {papers|cables|socks|old mail|pens} &~One kind of thing at a time is easy
Throw out [5/10/15] things that are broken, empty or expired~Nobody will miss them
Go through [5/10/20] {pieces of clothing|books|mugs or plates|shoes} and keep the ones you use~Keep what earns its place
Tidy the floor of {one room|the hallway|your car|the closet} &~Clear floors make rooms feel bigger
Give [one thing/two things/four things] a proper home~Things with a home put themselves away
Clean {a mirror|the sink|the stove top|one window} until it shines~A little shine lifts a whole room
Clear [20/50/100] {photos|files|emails} you do not need~Digital clutter weighs something too`,
also: `Ask people at home to put away three things each~Many hands make a quick job
# what keeps landing in the wrong place~It probably needs a closer home
Sit in your tidiest spot and enjoy it for [3/5/10] minutes~This is what all the sorting is for
Find a charity or neighbor for what you are giving away~It is easier to let go when you know where it goes`,
last: `Give away your last box of the year~Start the new year with room to spare` },
home: { it: 'your home project',
first: `# what finished looks like for <s|the job>~You need to know when you can stop
Take photos of how it looks now~The before picture is half the joy
List every step of <s|the job> you can think of~Long lists are less scary than vague worries
Measure what needs measuring and write it down~Good measuring saves money and trips`,
doing: `Do the next small step on <s|the job> &~Small steps finish homes
Clean or prepare one {area|surface|corner} for the work~Good preparation is most of a good finish
Fix one small thing: {a loose screw|a squeaky hinge|a scuff|a dripping tap}~Little repairs build your confidence
Gather or order {the tools|the materials|what is missing} for the next step~Nothing stops work like a missing screw
Test a {color|layout|material} in a small spot~A test is cheaper than a mistake
Watch one guide for the next step, then lay out what you need~Ten minutes of watching saves an hour of fixing
Work on the part you have been avoiding &~It is often smaller than it looks
Sort and put away tools and leftovers &~A clear space is safer and quicker
Compare [two/three/four] prices for {materials|a tool|a helper}~A few minutes can save a lot
Draw {the next stage|the room|one detail} with its measurements~Mistakes are free on paper
Finish one tiny {edge|corner|detail} completely~Finished bits keep your spirits up`,
also: `Photograph today's progress from the same spot~You will forget how far it has come
# what you have spent so far~No surprises at the end
Ask someone handy to look at your plan~One question can save a weekend
Check what needs a professional, such as wiring or gas~Knowing your limits is good building
Choose the next weekend job and what it needs~A ready Saturday gets more done`,
last: `Put the before and after photos side by side~Look what you did` },
project: { it: 'your project',
first: `# what done looks like for <s|this goal>~You need to know what you are aiming at
List every step for <s|the project> you can think of~The long list is where the plan begins
Circle the one step you could do this week~One circled step is a plan
Choose a regular time to work on it~It grows in the minutes you protect`,
doing: `Work on <s|your project> &~Steady minutes finish big things
Do the smallest step left on your list~Small steps keep the project warm
Spend @ minutes on the {hardest|dullest|most exciting} part of <s|it>~Every part needs its turn
Make a rough {version|sketch|test} of the next piece, @ minutes~Rough versions answer questions fast
Finish one thing that is almost done~Nearly done things weigh the most
Break the next big step into [3/5/8] smaller ones~Small steps are easy to say yes to
Fix or improve one {detail|weak spot|messy part} of <s|your project>~Care shows in the details
Pick up where you left off and go on &~You do not need the mood, only the next step
Decide one thing you have been {unsure about|putting off|going back and forth on}~A decision gets everything moving
Find or make [one thing/two things/three things] you need next~Having it ready removes an excuse
Give @ minutes to the step that unlocks the others~One step often opens three`,
also: `Show <s|your project> to someone and ask one question~Fresh eyes see what you stopped seeing
Cross off finished steps and choose the next [two/three/five]~A fresh list is good energy
Take a day away from it on purpose~Distance shows you what matters
Check your dates, and move one if you need to~A changed plan is still a plan`,
last: `Take a proud photo of <s|what you made>~You will want to remember this` },
family: { it: 'family time',
first: `# one thing each person you love enjoys~The best time together starts with their favorite thing
Ask <s|someone in your family> what they would love to do with you~Their answer may be simpler than you think
Choose one meal or evening a week that is for family~A regular time becomes a tradition
Pick a place to leave your phone when you are together~Full attention is the real gift`,
doing: `Play {cards|a board game|catch|a silly game} with <s|someone in your family> &~Play is where people open up
Ask <s|someone at home> about {the best part of their day|a favorite memory|a dream}, and listen~Listening is a way of loving
Send <s|a relative> a kind message, or say it out loud~It takes minutes and lasts all day
{Cook|Bake|Set the table|Wash up} together &~Good talks happen over small jobs
Go for a @-minute walk with <s|someone in your family>~Side by side is an easy way to talk
Do a small kindness for <s|someone at home> without being asked~Help says love very clearly
Read, sing or draw with <s|someone at home> &~Small rituals are what people remember
Put your phone away and give <s|them> @ minutes of full attention~They notice more than you think
Tell <s|someone at home> one thing you {admire|appreciate|love} about them~People keep those words for years
Write a short note for <s|someone at home> and leave it somewhere~A note can be read many times
Let <s|someone else> choose what you do together &~It shows that their world matters to you`,
also: `Plan one thing to do together this weekend~Looking forward to it is half the fun
Ask an older relative for one story from when they were young~Save it while you can
Take one photo of an ordinary moment together~Ordinary is what you will miss one day
Say sorry or thank you for one small thing~Small repairs keep families strong`,
last: `Make a list of your favorite moments together this year~Read it aloud to them` },
friends: { it: 'your friendships',
first: `# [3/5/8] people you would like to see more of~Friendship starts with a name
Send one person a hello, with no reason needed~Most people are happy to be thought of
Choose one place where you could meet people who like what you like~Shared interests do half the work
Put the birthdays of your friends on a calendar~A remembered birthday means a lot`,
doing: `Message a friend {a question|a good memory|a song they would like|a funny photo}~It takes a minute and keeps the thread
Invite someone to {walk|have a snack|study or work together|play a game}~Someone has to go first, and it can be you
Ask someone a question and then ask a second one about the answer~The second question is where friends are made
Reply properly to a message you left waiting~Late and warm beats never
Say hello to someone you {see often|have not met yet|sit near}~Every friend was a stranger once
Call a friend & while you {walk|tidy|cook}~A voice is warmer than text
Tell someone one thing you {like|admire|enjoy} about them~Kind words are free and rare
Offer a friend a small hand with something~Helping brings people closer
Remember something a friend told you, and ask how it went~Being remembered feels wonderful
Introduce two people who would like each other~Good friends make more friends
Spend @ minutes planning something fun with {one friend|two friends|a small group}~Plans turn "we should" into "we did"`,
also: `Look up one club, class or event to try~You will meet people who already share something with you
Thank a friend for something they did long ago~They may not know it mattered
Plan a regular time with someone, like every second Sunday~Regular friends do not need scheduling
Take a quiet evening for yourself~Good company needs rested people`,
last: `Write to a friend about your favorite moment this year~It will make their day` },
love: { it: '<s|your love life>',
first: `# [3/5/8] qualities that matter most to you in a relationship~Knowing this makes choosing easier
Think of a time you felt truly cared for and write why~That is the kind of love to grow
Choose one evening a week with phones away~Attention is the best gift you have
Say one kind, true thing to someone you care about~Warmth grows with practice`,
doing: `Tell someone you care about one thing you {appreciate|admire|enjoy} about them~People glow when they feel seen
Ask a {curious|playful|deeper} question and listen to all of the answer~Being listened to feels like being loved
Do one small, thoughtful thing for {someone you like|your person|yourself}~Little things are the big things
Plan a simple date or outing: {a walk|coffee|a museum|cooking together}~Simple plans leave room to talk
Put your phone away and be fully there &~Attention is rare, so it stands out
Write a {short note|sweet message|list of good memories} for someone~Words on paper get kept
Practice saying what you need in one calm sentence~Clear and kind go well together
Say hello, smile or start a chat with someone new~Every love story has a first hello
Share a small story about yourself with someone~Letting people in is how closeness grows
Say sorry, or thank you, for something small~Small repairs keep love strong
Learn what makes someone you care about feel loved~Everyone has their own language for it`,
also: `# what made you smile about someone this week~Noticing good things grows more of them
Spend @ minutes on a hobby that is only yours~Two whole people make a good pair
Notice whether you feel safe and respected~Good love always includes both
Take a quiet evening to rest and do as you please~You cannot pour from an empty cup`,
last: `# how you have grown in love this year~This matters more than any status` },
kind: { it: 'being kind',
first: `# the kindest thing anyone did for you~Now you know how it feels to receive it
Think of one person who could use some kindness today~Kindness works best with a name
Give one honest compliment~It takes seconds and can last years
Do one helpful thing without telling anyone~Quiet kindness is a lovely secret`,
doing: `Give {a friend|a stranger|someone at home|a coworker or classmate} an honest compliment~Be specific, because that is what they will remember
Send a thank-you message to someone who {helped you once|taught you something|made you laugh}~It may find them on a hard day
Do a small job that is usually {someone else's|left undone}~Help without words is a gift
Let someone go first, {in line|in traffic|in conversation}~A tiny gift of time
Leave a {kind note|good review|generous comment} for someone's work~Most good work hears nothing back
Listen to someone & without giving advice~Often that is all they need
Check in on someone who has been {quiet|busy|having a hard time}~Being remembered helps
Share something: {a snack|a book|a skill|your umbrella}~Sharing turns strangers into neighbors
Pick up [5/10/20] pieces of litter on your street~A whole street gets a little nicer
Speak to yourself as kindly as to a friend today~Kindness needs to start at home
Give away one thing someone else would love~Joy for them and space for you`,
also: `# how it felt to be kind this week~Good feelings are worth remembering
Learn the name of someone you see often, and use it~Names turn faces into people
Plan one bigger kind thing for this month~Some kindness is worth planning
Rest & and be gentle with yourself~Kind people get tired too`,
last: `Thank three people who were kind to you this year~Let them know it mattered` },
faith: { it: 'your spiritual practice',
first: `Choose a quiet place for <s|your practice>~A special place helps your heart arrive
Sit quietly for 2 minutes with your hands open~You have begun
Choose a time of day for <s|your practice>~The same time each day becomes a rhythm
# what you hope will grow in you this year~You can come back to this line`,
doing: `{Pray|Sit in quiet|Reflect} &~A little quiet changes the rest of the day
Read [5/10/20] lines of <b|a text that guides you>, slowly~Slow reading sinks in
# [3/5/8] things you are thankful for~Gratitude is a kind of prayer
Spend @ minutes in silence, and let thoughts pass~You do not have to do it perfectly
Think of or pray for {someone who is struggling|your family|a stranger|someone difficult}~It widens your heart
Listen to sacred or peaceful music &~Music goes where words cannot
Choose one line from <b|a text you love> and carry it today~One line can steady a whole day
Do one quiet kindness, as part of your practice~Belief grows when it is lived
Write a short {prayer|question|letter|reflection} for [4/8/15] minutes~Honest words are enough
Walk & and give thanks for what you see~The world is a good teacher
Look back over your day and find {one gift|one lesson|one moment of grace}~Looking back helps you see it`,
also: `Talk with someone wise about a question you have~You do not have to know everything
Join or plan to join others in worship or reflection~It is easier to keep going together
Rest today, and do nothing that is not needed~Many traditions make rest holy
Learn one line by heart~It will be there when you need it`,
last: `Choose the one practice to carry into next year~A small daily light is enough` },
calm: { it: '<s|feeling calmer>',
first: `Sit somewhere comfortable and take five slow breaths~That is a complete practice, and you have started
# three things that usually calm you~You already know more than you think
Choose a quiet spot and a regular time for <p|yourself>~A place to go makes it easier to stop
# one person you can talk to when things feel heavy~It helps to have a name ready`,
doing: `Breathe in for 4 and out for 6, for [2/5/10] minutes~Long breaths out tell your body it is safe
Sit and {follow your breath|listen to the sounds|count breaths to ten} &~When your mind wanders, just come back
Take a slow @-minute walk and notice {five sounds|the air on your face|your feet}~Your senses bring you into today
Write your worries down for [3/6/12] minutes, then close the page~On paper they stop going around
Listen to a guided meditation &~Let a kind voice do the leading
Relax your body from toes to head, [3/8/15] minutes~Muscles can teach the mind to let go
# [3/5/8] small good things from today~Your mind learns to look for them
Do something gentle &: {draw|stretch|water plants|play music}~Calm often comes through the hands
Spend @ minutes near {a tree|a window|water|the sky}~Nature asks nothing of you
Drink something warm slowly, doing nothing else~One thing at a time is a kind of rest
Message or sit with someone who makes you feel safe~Calm is easier to catch from others`,
also: `Say no to one thing that is too much right now~A small no can be a big rest
Talk with someone you trust about how you really are~Feelings get lighter when shared
Ask a doctor or counselor about support if most days feel hard~Asking for help is a strong thing to do
# one worry that never came true~Most of them do not`,
last: `# the three things that calm you best~You can use them for the rest of your life` },
volunteer: { it: 'helping <s|others>',
first: `# why you want to help <s|others>~Caring is the best place to start
Look for [1/2/3] local group(s) helping <s|others>~Good work is already going on near you
Work out how much time you can honestly give~A little you can keep beats a lot you cannot
Send one group a message asking how you can help~They will be glad to hear from you`,
doing: `Send a kind message to people who help <s|others>~Helpers keep going when someone notices
Sort out {clothes|books|food|toys} to donate, @ minutes~Someone is hoping for exactly that
Pick up litter & wherever you are~The place is better because you were there
Write {a kind card|a thank-you note|a cheerful letter} for someone who needs it~A card can change a lonely day
Ask a {neighbor|group|teacher or leader} what would help this week~The best help starts with a question
Tell one person about <s|your cause>, and why you care~One more person knows now
Learn about <s|your cause> & from a source you trust~Understanding makes help useful
Offer a skill you have: {writing|lifting|listening|teaching}~What is easy for you may be hard for others
Make or prepare something useful to give, @ minutes~Made with care, it means more
Save {electricity|water|packaging|food} in one new way today~Small habits help the whole planet
Check in on someone who might be lonely~Ten minutes can be the best part of their week`,
also: `Invite a friend to help with you~It is more fun, and help doubles
Put your next time to help on the calendar~A date turns good wishes into action
Rest, so you can keep giving~Helpers need looking after too
Ask the people you help what they really need~Listening first is a form of respect`,
last: `# who and what you helped this year~Each line is a real difference` },
travel: { it: 'your <s|travel> plans',
first: `# why you want to <go|travel>~It will help you choose what to see
List [3/5/8] things you most want to do on your trip~Those are the heart of the trip
Look up the best months to go~Timing changes prices and weather
Start a travel fund with any amount, even one coin~The trip has officially begun`,
doing: `Read about {food|towns|customs|nature} in <s|a place you want to see> &~The more you know, the more you will see
Put {a little|what you saved today|a few coins} into your travel fund~Each coin is a step down the road
Learn to {say hello|order food|ask the way|say thank you} in a local language~A few words open doors
Compare prices for {transport|places to stay} &~Patience often finds a better deal
Add [1/2/4] {small café|walk|museum|view}(s) to your map~Your own map beats any top ten
Plan one {morning|afternoon|evening} of the trip, loosely~Leave space for surprises
Watch or read something made in <s|another country> &~Stories take you there early
Cross one thing off your trip list: {papers|bags|bookings|health advice}~Boring jobs now mean free days later
Skip one small buy today and give the money to the trip~You will enjoy it more over there
Ask someone who has been to <s|a place you like> for one tip~Travelers love to help
Write a {packing list|day plan|budget} for the trip, @ minutes~A plan lets you relax once you are there`,
also: `Add up your travel fund and how far it gets you~It may already cover the first night
Check entry rules and health advice for <s|the trip>~Rules change, so look twice
Put a picture of <s|a place you dream of> where you will see it~It keeps the dream close
Plan a small day trip for this month~You do not have to wait all year to explore`,
last: `Choose the next place you are curious about~There is always another road` },
speak: { it: 'your public speaking',
first: `Say your name and one thing you love aloud, standing up~You have given your first tiny talk
Record 30 seconds of yourself talking, and save it~You will want this to compare with later
Choose one safe person to practice with~One kind listener is a fine first audience
Watch [one/two/three] minute(s) of a speaker you like~Notice one thing you could borrow`,
doing: `Talk for [1/2/3] minute(s) about {your day|a film you love|how to cook something}~No notes, no audience, only practice
Record a [1/2/3]-minute talk and listen back once~Look for one thing you liked first
Read a page aloud, slowly, with big pauses~Pauses make you sound sure
Practice your opening line [5/8/12] times~A strong start settles the nerves
Say your main point in one sentence, then in [20/30/60] seconds~If you can say it short, you know it
Practice speaking without "um" for [1/2/4] minute(s), pausing instead~Silence sounds better than you think
Breathe low and slow for 1 minute, then speak for [1/3/5] minute(s)~Calm breath makes a steady voice
Explain {your hobby|a news story|a simple idea} to a beginner, [2/4/6] minutes~Clear is better than clever
Practice {eye contact|open hands|standing still} while you talk, [2/4/8] minutes~Your body speaks as well
Speak up once today in a {class|meeting|group|shop}~Real rooms are the best teachers
Plan a [one/two/three]-minute talk on something you care about~Caring is what holds a room`,
also: `Watch a good talk and note how it begins and ends~Most of the craft is in those two places
Find a speaking club or a chance to present~A real date gives practice a purpose
Rest your voice and drink some water~Your voice is an instrument
Learn one trick for shaking hands or a dry mouth~Almost every speaker gets nervous`,
last: `Give a [1/2/3]-minute talk to someone about your year~You have plenty to say, and now you can say it` },
learn: { it: '<s|your subject>',
first: `# three questions you have about <s|your subject>~Curiosity is the best study plan
Find one beginner-friendly book, course or video on it~One good start is enough
Start a notebook or file just for <s|this subject>~Ideas need somewhere to live
# what you already know about <s|it>~You are not starting from nothing`,
doing: `Read about <s|your subject> &~A little a day makes you the one who knows
Watch or listen to something about <s|your subject> &~A good teacher makes it stick
Write [3/5/8] things you remember from last time, without looking~Remembering is what makes it stay
Explain one idea about <s|it> aloud as if to a child~If it comes out simple, you understand it
Look up the answer to one {question|word|name} you do not know~One small mystery solved
Draw a {map|timeline|diagram} of something you learned, @ minutes~Pictures show how things connect
Go through the next [two pages/four pages/eight pages] of your book~Steady pages turn into deep knowledge
Write a [3/5/8]-sentence summary of what you last learned~Your words, not theirs
Find one surprising {fact|example|person} in <s|your subject>~Surprises are what you will tell others
Test yourself with [3/5/10] questions you make up~Good questions show what matters
Connect <s|it> to something in your own life, in a few lines~Ideas stay when they touch something real`,
also: `Tell someone the most interesting thing you learned~Sharing it fixes it in your mind
Find a museum, talk, club or expert to visit~Learning gets better with people
List what you still find confusing~Next week's plan is right there
Take a day off and let it settle~Brains sort things while you rest`,
last: `Write a one-page guide to <s|your subject> for a beginner~A year ago, you were that beginner` },
skill: { it: '<s|your practice>',
first: `# what being good at <s|this> would look like~A clear picture helps you aim
Find one clear beginner guide or teacher~One good guide is enough
Try it for 3 minutes, and expect to be bad at it~Everyone good was bad first
Film or note your first try~You will enjoy comparing it later`,
doing: `Practice % &~Little and often is how skills are built
Go through % slowly, [3/5/10] times~Slow and right turns into fast and right
Warm up with something easy, then give [3/7/15] minutes to %~Starting easy keeps it enjoyable
<?hands>Aim for [3/5/10] clean tries in a row at something easy~Clean tries teach your hands the right way
<?hands>Copy one {move|step|trick} from someone good~Copying is how most skills begin
Practice % with {one detail in mind|no rush at all|calm breathing}, @ minutes~One focus is plenty
Try it in a new {place|order|way} &~Changing it a little makes the skill stronger
Play around with no aim &~Play is where new ideas come from
Break one tricky part into [2/3/4] smaller parts~Small parts are easy to fix
<?hands>Practice, film one try, and watch it once~You will spot what to change
<?chess>Solve [3/5/10] chess puzzles~Puzzles teach your eyes the patterns
<?chess>Play one {slow|friendly|quick} game, or part of one, @ minutes~Every game has one lesson in it
<?chess>Go over a lost game and find {one turning point|one better move}~Lost games are the best teachers
<?chess>Play through a famous game &~You get to borrow a master's ideas
Repeat what you can already do, and do it well, @ minutes~Basics are never finished`,
also: `Watch someone very good for [3/5/10] minutes and note one thing~Your eyes learn first
Write one line: what got better, and what is next~A line a week becomes a story
Ask someone for one tip~One tip can save weeks
Rest today and picture yourself doing it well~Skills settle while you rest`,
last: `Film your best try and watch it next to your first~There is your whole year` },
trait: { it: 'becoming <s|who you want to be>',
first: `# what being <s|this way> would look like on a normal day~Now you know what to practice
Think of someone you admire for this, and one thing they do~You can borrow it
Write about a time when you were <a|already like this>~It is in you, and it can grow
Put one reminder word where you will see it~A word can turn up at just the right time`,
doing: `Do one small thing today that a <c|better> version of you would do~You become it by doing it
Before your next {conversation|task|message}, pause and choose how you want to be~The pause is where you get to choose
# one moment you were <a|proud of yourself> lately~What you notice grows
Do one thing that feels slightly {uncomfortable|brave|new}~Growing often feels a little awkward
Spend @ minutes on something that makes you feel {strong|calm|capable}~Good feelings are good soil
Answer one unkind thought as you would answer a friend~You believe what you repeat
Practice with someone easy first: {family|a friend|a shop assistant}~Safe practice makes the harder ones possible
Write what you would do differently in one moment from {today|this week}~No blame, just a better plan
Keep one small promise to yourself, in @ minutes~Kept promises build trust in yourself
Breathe slowly for [1/2/3] minute(s) before something that is hard for you~A calm body makes good choices easier
Say one honest thing {kindly|calmly|clearly} today~Being real is always good practice`,
also: `Ask someone you trust how they see you~It is often kinder than you expect
Plan for one moment this week that will test you~Ready is easier than perfect
Talk with someone you trust if this feels heavy~Nobody has to grow alone
Rest & without trying to improve anything~You are already enough to start with`,
last: `# three moments this year you were proud of~Those were you` },
general: { it: 'your goal',
first: `Write <q|your goal> on a card and put it where you will see it~What you see every day stays alive
# why this goal matters to you, in two lines~Your reason will carry you on slow days
Write what done would look like by the end of the year~You need to know what you are aiming at
List [3/5/8] small things that would bring it closer~You have just made your own plan`,
doing: `Spend @ minutes on the very next step for <q|your goal>~The next step is the only one you need
Do the smallest thing on your list for this goal~Small and finished beats big and planned
Practice or work on the part you {enjoy most|find hardest|do least} &~Every part needs its turn
Finish one thing you have already started for this goal~Finishing frees up your head
Set a timer & and begin before you feel ready~The mood usually turns up after you start
Get one thing ready that you will {need|use|ask about} this week~Ready things get done
Break your next step into [2/3/5] tiny ones, then do the first~Tiny steps do not need courage
Ask one person a question that would help with this goal~One answer can save a week
Learn one useful thing for this goal &~A little knowledge makes the next step easier
Make a rough first version of something for this goal, @ minutes~Rough is allowed, and rough is real
Decide one thing you have been unsure about, and write it down~A decision gets things moving`,
also: `# what got in the way, and one way around it~A named obstacle gets smaller
Picture the day you reach this goal, and write one line about it~A clear picture pulls you forward
Look up someone who has done this and how they began~They had a first day too
Take a rest day, and do something you love~Goals need rested people`,
last: `List everything you did toward this goal this year~Read it slowly, because it is a lot` },
};

// Side steps that suit any goal, named for this one. They take turns with the plan's own.
const SHARED = `Pick one small target for the next two weeks~Close targets are easier to walk toward
Tell someone how you are doing with <it>~Saying it out loud makes it easier to keep going
Think of one question about <it> and someone to ask~A good question is half an answer
<?act>Set something up for <it> so that starting is easy~A small head start goes a long way
# what got in the way lately, and one way around it~An obstacle gets smaller once it has a name
# three small wins from the last few weeks~Small wins are easy to miss unless you look
Look up one new idea for <it> and save it to try~One fresh idea keeps things interesting
<?act>Choose the best time of day for <it> this month~A set time saves you from deciding every day
<?act>Rest today, and picture <it> three months from now~Rest days are part of the plan
Look back at last month's actions and pick your favorite~What you enjoy is what you will keep doing
# two lines on what has changed since you planted this goal~Progress hides until you write it down
Thank someone who helps you with <it>~People love to know that they helped
Read your goal again and change any word that no longer fits~Goals are allowed to grow with you
# the advice you would give someone starting today~You know more than you did, and this shows it
Mark every day you showed up this month on a calendar~A row of marks is a lovely thing to see`;
// The last two weeks: [days left, line]
const ENDING = [[13, `Look back over this year's actions and mark your favorite three~You did a lot more than it felt like`],
  [7, `# five lines to the you who planted this goal~They would be glad to hear from you`],
  [3, `Choose one small part of this goal to carry into next year~Keep the piece that costs least and gives most`],
  [0, `Celebrate today, and tell someone what you grew this year~You planted something small and kept coming back`]];

// What % stands for: small, real parts of each skill. Every list ends up in lines such as
// "Practice ... for 10 minutes", so each entry is a thing, not a command.
const list = s => s.split('|');
const DETAILS = {
strength: { _: 'squats|wall push-ups|glute bridges|lunges|heel raises|chair dips',
  'push-ups': 'wall push-ups|knee push-ups|slow push-ups|raised push-ups|half push-ups',
  'pull-ups': 'rows with a heavy bag|slow bicep curls|shoulder blade squeezes|towel rows|knee push-ups',
  squats: 'chair squats|slow squats|split squats|heel raises|lunges' },
sport: { _: 'the basics|footwork|balance|your weaker side|quick starts and stops|your favorite move|your timing',
  soccer: 'passing against a wall|dribbling around cones|first touches|quick turns|juggling the ball|low shots|weak-foot passes',
  basketball: 'ball handling|free throws|layups|pivots|weak-hand dribbling|passing off a wall|defensive slides',
  tennis: 'serve tosses|forehand swings|backhand swings|split steps|volleys off a wall|quick side steps',
  golf: 'putting|your grip and stance|slow half swings|short chips|your follow-through',
  swimming: 'flutter kicks|arm strokes|streamlined stretches|slow breathing out|ankle stretches',
  cycling: 'smooth pedaling|gentle hills|gear changes|safe looks behind you|slow, steady turns|smooth braking',
  dancing: 'your basic step|a short combination|turns|arm movements|staying on the beat|your favorite moves',
  volleyball: 'passing off a wall|setting above your head|serve tosses|approach steps|your ready position',
  baseball: 'throwing accuracy|slow practice swings|fielding stance|catching ground balls|quick first steps',
  skateboarding: 'pushing smoothly|balance on the board|tic-tacs|gentle turns|safe falling|the ollie motion',
  climbing: 'grip strength|quiet feet|balance on one leg|slow pulling moves|hip stretches|planning a route',
  'martial arts': 'your stance|basic kicks|basic punches|footwork|balance|a form from memory|blocks',
  gymnastics: 'wall handstand holds|bridges|cartwheel steps|splits stretches|balance|hollow holds' },
language: { _: 'food and drink|family|the weather|feelings|numbers and prices|clothes|places in town|days and times|the body|animals|travel|school and work|hobbies|things at home|colors and shapes' },
instrument: { _: 'a simple scale|steady rhythm|clean, even notes|the tricky part of your song|reading a few bars|soft and loud|a warm-up',
  guitar: 'chord changes|strumming patterns|finger picking|a simple scale|clean fretting|switching from G to C|the intro of your song',
  piano: 'a scale with each hand|hands together, very slowly|chord shapes|reading both lines|an even left hand|the hardest bar of your piece',
  violin: 'long, even bows|a slow scale|clean string changes|tuning each note by ear|left-hand finger drops|a relaxed bow hold',
  drums: 'single strokes|double strokes|a basic rock beat|simple fills|quiet, even taps|keeping time with a click',
  singing: 'gentle lip trills|slow breathing and humming|long, steady notes|matching a note|clear vowels|the chorus of your song',
  wind: 'long, steady notes|breathing low and slow|a simple scale|clean note starts|soft playing|the tricky bar of your piece',
  'reading music': 'naming notes on the staff|clapping rhythms|reading one line of music|key signatures|counting rests' },
draw: { _: 'a shoe|a plant|a chair|a spoon|your other hand|the view from a window|an egg|a crumpled paper bag|a bike|a bird|a face you know|a set of keys|a tree|a cup of tea|your favorite thing' },
photo: { _: 'a window|hands at work|shadows|reflections|something red|a doorway|a tree|your breakfast|textures up close|a familiar street|rain or sunshine|something old' },
cook: { _: 'a salad with a homemade dressing|garlic and onions for a dish|a simple omelet|roasted vegetables|a pot of rice|a quick soup|a dip with beans|a fruit dessert',
  bake: 'a small batch of dough|the ingredients for your next bake|a simple biscuit or cookie|a baking tin and the oven|a topping or glaze|an easy flatbread|a list of what each ingredient does',
  thai: 'a lime and chili dressing|a quick curry paste|garlic, ginger and herbs|a pot of jasmine rice|a cucumber salad|a noodle sauce',
  italian: 'a simple tomato sauce|garlic and olive oil for pasta|a green salad|fresh breadcrumbs|a pot of pasta|a bean soup base',
  mexican: 'a fresh salsa|guacamole|warm spiced beans|pickled onions|tortillas|lime and cilantro rice',
  indian: 'a simple dal|toasted whole spices|a yogurt raita|garlic and ginger paste|a pot of basmati rice|an onion and tomato base',
  japanese: 'a pot of short-grain rice|a simple miso soup|a soy and ginger dressing|quick pickles|rolled omelet|a noodle dipping sauce',
  chinese: 'ginger, garlic and scallions|a stir-fry sauce|a pot of rice|a smashed cucumber salad|egg fried rice|dumpling filling',
  korean: 'a pot of rice|a spicy cucumber salad|a dipping sauce|seasoned spinach|an egg for bibimbap|quick pickles',
  french: 'a vinaigrette|a simple omelet|finely chopped shallots|a green salad|a pot of stock|a thin crêpe batter' },
craft: { _: 'the basic technique|neat edges|measuring and marking|finishing touches|a small pattern|joining two pieces',
  knitting: 'the knit stitch|the purl stitch|casting on|an even tension|picking up a dropped stitch|a simple rib',
  crochet: 'chain stitches|single crochet|double crochet|a magic ring|even tension|a small granny square',
  sewing: 'straight seams|a neat hem|hand stitches|sewing on a button|threading the machine|pressing seams flat',
  woodworking: 'measuring and marking|straight, safe cuts|sanding with the grain|a simple joint|clean pilot holes|applying finish to scrap',
  pottery: 'wedging clay|a pinch pot|even coils|centering|smooth rims|scoring and joining' },
code: { _: 'a loop that counts down from ten|a function that greets someone by name|a tiny quiz with three questions|a program that picks a random idea|a list you can add things to|a calculator that adds two numbers|a page or screen with one working button|a program that reverses a word|a simple guessing game|a timer' },
study: { _: 'your last lesson|a topic from last month|the topic you find hardest|the chapter you are on|last week\'s notes|something you got wrong|a topic that will be on the next test',
  math: 'your last lesson|fractions and percentages|word problems|the topic you find hardest|a method from last month|problems you got wrong|the chapter you are on',
  science: 'your last lesson|key terms|a diagram you should know|the topic you find hardest|a formula or process|a topic from last month',
  english: 'the text you are reading|new vocabulary|a grammar rule|how to structure an essay|a quote and what it shows|your last lesson',
  history: 'key dates|causes and effects|one important person|your last lesson|a source or map|a topic from last month' },
write: { _: 'an ordinary object with a secret|a place you know by heart|a person you cannot forget|something you lost|the smell of a kitchen|a small lie|a door that will not open|the best day of summer',
  fiction: 'what your main character wants|a secret someone is hiding|the worst thing that could happen|a place in your story|an argument between two people|a memory your character avoids|the moment everything changes|a quiet scene before trouble',
  life: 'a kitchen you remember|someone who changed you|a choice you made|your first home|a day that went wrong|something you were proud of|a smell from childhood|advice you were given',
  poems: 'one color|a small sound|your hands|the weather today|something you miss|a street at night|an ordinary object|a door',
  songs: 'one image that stays with you|a line you wish you had said|a place at night|someone leaving|a small happy thing|the title of your chorus',
  posts: 'a mistake you learned from|a question people ask you|one useful tip|something you changed your mind about|a small story with a point|how you got started' },
skill: { _: 'the basics|the part you find hardest|the very first step|the part you enjoy most|a slow version|what you did last time|one small detail',
  chess: 'simple checkmates|forks and pins|king and pawn endings|your favorite opening|spotting threats|planning three moves ahead|one of your lost games',
  juggling: 'even, high throws|two balls in one hand|three throws, then a stop|soft catches|throwing from your weaker hand',
  typing: 'the home row|keys you often miss|typing without looking|short words in a row|numbers and symbols',
  handwriting: 'even letter heights|joining letters smoothly|spacing between words|your signature|slow capital letters',
  'training your dog': 'sit and stay|coming when called|walking on a loose leash|calmly waiting at the door|leave it|settling on a mat',
  "solving a Rubik's cube": 'the first layer|the middle layer|one algorithm from memory|the last layer|looking ahead as you turn',
  magic: 'a simple card trick|hiding a coin|your story while you perform|a smooth shuffle|a big finish' },
};
// The same lists under other names
const SAME = { ukulele: 'guitar', bass: 'guitar', banjo: 'guitar', keyboard: 'piano', cello: 'violin', viola: 'violin', flute: 'wind', clarinet: 'wind', saxophone: 'wind', trumpet: 'wind', trombone: 'wind', harmonica: 'wind',
  karate: 'martial arts', judo: 'martial arts', boxing: 'martial arts', taekwondo: 'martial arts', 'jiu-jitsu': 'martial arts', 'kung fu': 'martial arts', ballet: 'dancing', badminton: 'tennis', pickleball: 'tennis', 'table tennis': 'tennis', squash: 'tennis', softball: 'baseball',
  ceramics: 'pottery', embroidery: 'sewing', quilting: 'sewing', physics: 'science', chemistry: 'science', biology: 'science', algebra: 'math', calculus: 'math', geometry: 'math' };

// ---------------------------------------------------------------------------
// Choosing today's action
// ---------------------------------------------------------------------------
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) >>> 0; };
const dayNumber = s => { const m = /^(\d{4})-(\d\d?)-(\d\d?)/.exec(s || ''); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5) : NaN; };
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const USES = /<(\??)([\w]+)(\||>)/g;

// The facts about a goal that lines can use, in words that fit a sentence
function facts(g, span) {
  const n = g.number, k = g.kind;
  const f = { s: g.s, d: g.d, i: g.i, v: g.v, w: g.w, b: g.b, p: g.p, t: g.t, a: g.a, c: g.c, one: g.one, food: g.food, race: g.race, voice: g.voice, sign: g.sign, hands: k === 'skill' ? g.s !== 'chess' : g.hands,
    swim: g.s === 'swimming', chess: g.s === 'chess', go: k === 'travel' && g.s ? 'go to ' + g.s : '', act: !/^(?:trait|calm|save|debt|less|quit|habit|screen|love|friends|kind|weight|eat|water|sleep|family)$/.test(g.kind) };
  const weeks = Math.max(1, span / 7);
  if (/save|debt/.test(k) && n >= 10 && n <= 1e7 && (g.cur || n >= 50)) {
    const show = x => (g.cur || '$') + x.toLocaleString('en-US'), each = n / weeks;
    f.n = show(n);
    if (each >= 1 && each <= 400) { f.wk = show(each > 20 ? Math.ceil(each / 5) * 5 : Math.ceil(each)); f.per = 'Kept up every week, that reaches ' + f.n + ' in time'; }
  }
  if (k === 'read' && n > 1 && n <= 150 && /book|novel/.test(g.text.toLowerCase())) {
    f.n = n + ' books'; const d = span / n;
    f.pace = d >= 25 ? 'one book a month' : d >= 18 ? 'a book every 3 weeks' : d >= 11 ? 'a book every 2 weeks' : d >= 6 ? 'a book a week' : '';
    if (d > 35) f.pace = '';
  }
  if (k === 'general' && g.text.length > 3 && g.text.length < 36 && !/["“”]/.test(g.text)) f.q = '"' + cap(g.text) + '"';
  return f;
}

// Turns one line of a plan into words. `turn` is how many times it has come around.
function write(line, f, { size, level, turn, pick, minutes, bare }) {
  const stages = line.split(' ^ '), part = stages[Math.min(stages.length - 1, Math.floor(level * stages.length * 0.999))];
  let slot = 0;
  let s = part.replace(/<\?\w+>/, '').replace(/#/g, 'Write down').replace(/&/g, 'for @ minutes').replace(/%/g, pick)
    .replace(/\[([^\]]+)\]/g, (m, x) => { const o = x.split('/'); return o[Math.min(size, o.length - 1)]; })
    .replace(/\{([^}]+)\}/g, (m, x) => { const o = x.split('|'); return o[(turn * (slot++ ? 1 + slot : 1)) % o.length]; })
    .replace(/@/g, minutes);
  for (let i = 0; i < 2; i++) s = s.replace(/<(\w+)(?:\|([^<>]*))?>/g, (m, key, other) => bare && key === 'it' ? 'this goal' : (!bare || other === undefined) && f[key] || other || '');
  s = s.replace(/(\d+|one)(\D*?)\(s\)/gi, (m, n, rest) => n + rest + (/^(?:1|one)$/i.test(n) ? '' : 's')).replace(/\(s\)/g, 's');
  s = s.replace(/\b([Aa]) (?=[aeio]|u(?!ni|se|k))(?!one|eu)/gi, '$1n ');
  const [t, why] = s.split('~');
  return { t: cap(t), why: cap(why || '') };
}

const built = new Map();
// Everything about a goal that stays the same all year: its usable lines, in order
function build(goal, span) {
  const key = goal + '\n' + span; if (built.has(key)) return built.get(key);
  const g = understand(goal), P = PLANS[g.kind] || PLANS.general, f = facts(g, span), h = hash(g.text.toLowerCase());
  const usable = s => s.split('\n').filter(l => { for (const [, q, k, end] of l.matchAll(USES)) if (k !== 'it' && (q || end === '>') && !f[k]) return false; return true; });
  f.it = P.it.replace(/<(\w+)\|([^>]*)>/g, (m, k, other) => f[k] || other);
  let doing;
  if (P.mix) { const ls = P.mix.map(k => usable(PLANS[k].doing)); doing = ls[0].flatMap((l, i) => ls.map(x => x[i]).filter(Boolean)); if (P.doing) doing = [...usable(P.doing), ...doing]; }
  else doing = usable(P.doing);
  const own = usable(P.also), sh = usable(SHARED), also = [], from = h % 3;
  // Own and shared side steps take turns; the cycle is long enough to hold every shared one
  for (let i = 0; i < Math.max(own.length, sh.length); i++) also.push(own[(i + h % own.length) % own.length], sh[(i + from) % sh.length]);
  const D = DETAILS[g.kind] || {}, key2 = g.d || g.s, bits = list(D[key2] || D[SAME[key2]] || D._ || 'the basics');
  let step = 0; while (gcd(doing.length + step, bits.length) > 1) step++;
  const r = { g, f, h, first: usable(P.first), doing, also, own: own.length, last: usable(P.last), bits, step };
  if (built.size > 60) built.clear();
  built.set(key, r); return r;
}

// How many days this goal has: to its own deadline, or to the end of the year
function length(g, start) {
  const s = new Date(start * 864e5), y = s.getUTCFullYear();
  if (typeof g.due === 'number' && g.due >= 7) return Math.min(g.due, 730);
  if (Array.isArray(g.due)) { let e = Date.UTC(y, g.due[0] - 1, g.due[1]) / 864e5; if (e - start < 7) e = Date.UTC(y + 1, g.due[0] - 1, g.due[1]) / 864e5; return e - start + 1; }
  const left = Date.UTC(y, 11, 31) / 864e5 - start + 1;
  return left >= 120 ? left : 365;
}

// What kind of day it is, and how many practice and side days came before it
const FIRST = [0, 1, 2, 4];
function agenda(p, d, span) {
  if (!p.days) {
    p.days = []; p.ends = {};
    if (span >= 60) { for (const [left, l] of ENDING) p.ends[span - 1 - left] = l; p.ends[span - 11] = p.last[0]; if (p.last[1]) p.ends[span - 6] = p.last[1]; }
  }
  for (let i = p.days.length; i <= d; i++) {
    const before = p.days[i - 1] || { doing: 0, also: 0 }, at = FIRST.indexOf(i), w = (i + p.h) % 7;
    const day = { doing: before.doing + (before.kind === 'doing'), also: before.also + (before.kind === 'also') };
    if (at >= 0 && at < p.first.length) { day.kind = 'first'; day.line = p.first[at]; }
    else if (p.ends[i]) { day.kind = 'last'; day.line = p.ends[i]; }
    else if (i > 7 && (w === 2 || w === 5)) { day.kind = 'also'; day.line = p.also[day.also % p.also.length]; }
    else { day.kind = 'doing'; day.line = p.doing[day.doing % p.doing.length]; }
    p.days.push(day);
  }
  return p.days[d];
}

const words = t => new Set(t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(w => w.length > 2));
function alike(a, b) { const x = words(a), y = words(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n / (x.size + y.size - n || 1); }

const pickOne = (r, m) => ({ t: r.t, m, why: r.why });
/** Today's small action: { t, m, why } */
export function suggest({ goal, date, start, minutes = 10, count, recent = [], skip = 0 } = {}) {
  const m = [5, 10, 20].includes(+minutes) ? +minutes : +minutes < 8 ? 5 : +minutes < 15 || !(+minutes) ? 10 : 20, size = { 5: 0, 10: 1, 20: 2 }[m];
  const g = understand(goal);
  if (g.kind === 'care') return { t: 'Talk with someone you trust about how you are doing', m, why: 'You deserve support, and you do not have to do this alone' };
  const from = Number.isNaN(dayNumber(start)) ? dayNumber(date) : dayNumber(start), d0 = Math.max(0, dayNumber(date) - from) || 0;
  const span = length(g, from || 0), d = d0 < 1460 ? d0 : 1460 + d0 % 364, p = build(plain(goal), span), a = agenda(p, d, span);
  // Level climbs from 0 to 1 over the year, but never runs far ahead of what they have really done
  const days = Number.isFinite(count) ? Math.min(d, count * 1.5 + 5) : d, level = d < 7 ? 0 : Math.min(1, days / (span * 0.85));
  const say = (line, n, turn) => {
    const o = { size, level, turn, minutes: m }; let r;
    for (let k = 0; k < p.bits.length; k++) { // a shorter detail when the first makes the line too long
      r = write(line, p.f, { ...o, pick: p.bits[(n + turn * p.step + p.h + k) % p.bits.length] });
      if (r.t.length <= 70) return r;
      if (!line.includes('%')) break;
    }
    return write(line, p.f, { ...o, bare: true, pick: p.bits[n % p.bits.length] });
  };
  const past = (recent || []).filter(x => typeof x === 'string').slice(-60), used = past.map(x => x.trim().toLowerCase());
  const nd = p.doing.length, na = p.also.length, options = [];
  // `near` is how like a recent action it may be, `back` how many recent actions count
  const add = (r, near, back) => {
    const t = r.t.toLowerCase(), lately = past.slice(-back);
    if (used.slice(-back).includes(t) || options.some(o => alike(o.t, r.t) > 0.45) || (near < 1 && lately.some(x => alike(x, r.t) > near))) return false;
    return options.push(r);
  };
  const today = a.kind === 'doing' ? say(a.line, a.doing, Math.floor(a.doing / nd)) : say(a.line, a.also, Math.floor(a.also / na));
  add(today, a.kind === 'doing' ? 1 : 0.7, a.kind === 'doing' ? 13 : 24); // real practice may come back after two weeks
  skip = Math.abs(Math.trunc(skip)) || 0;
  if (!skip && options.length) return pickOne(today, m);
  // Other ideas: the practice lines furthest from their turn first, with a side step after every two
  const side = j => { for (let tries = 0; tries < na; tries++) { const q = a.also + (na >> 1) + j + tries, l = p.also[q % na]; if (l !== a.line && (d > 60 || !SHARED.includes(l)) && add(say(l, q, Math.floor(q / na) + 1), 0.6, 30)) return; } };
  if (!options.length && a.kind === 'also') side(0);
  for (const near of [0.6, 1]) for (let i = 0; i < nd; i++) {
    const n = a.doing + (i + (nd >> 1)) % nd + (a.kind === 'doing' ? 1 : 0), line = p.doing[n % nd];
    if (line !== a.line) for (let t = 0; t < 4; t++) if (add(say(line, n, Math.floor(n / nd) + 2 + t), near, 30)) break;
    if (i % 2) side(i);
    if (options.length > skip) return pickOne(options[skip], m);
  }
  if (!options.length) options.push(today);
  return pickOne(options[skip % options.length], m);
}

/** The next few days, as [{ date, t, m, why }] */
export function preview(o = {}, days = 7) {
  const out = [], recent = [...(o.recent || [])], from = dayNumber(o.date || o.start);
  if (Number.isNaN(from) || understand(o.goal).kind === 'care') return out;
  for (let i = 0; i < days; i++) {
    const date = new Date((from + i) * 864e5).toISOString().slice(0, 10);
    const r = suggest({ ...o, start: o.start || o.date, date, recent: recent.slice(-30), count: Number.isFinite(o.count) ? o.count + i : undefined, skip: i ? 0 : o.skip });
    recent.push(r.t); out.push({ date, ...r });
  }
  return out;
}

/** Goals to tap during setup */
export const EXAMPLES = [ // the page shows four at a time, so each row mixes different parts of life
  { text: 'Run a 10K', plant: 'sunflower' }, { text: 'Read 24 books', plant: 'oak' }, { text: 'Save $1,000', plant: 'cactus' }, { text: 'Spend more time with my family', plant: 'cherry' },
  { text: 'Speak Spanish', plant: 'tomato' }, { text: 'Sleep better', plant: 'lavender' }, { text: 'Play guitar', plant: 'cherry' }, { text: 'Get better at math', plant: 'oak' },
  { text: 'Learn to cook Thai food', plant: 'tomato' }, { text: 'Write a novel', plant: 'oak' }, { text: 'Feel calmer', plant: 'lavender' }, { text: 'Start a small business', plant: 'sunflower' },
];

/** null when the goal is ready to plant, or a short friendly hint */
export function check(text) {
  const g = understand(text), t = g.text.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, '').trim();
  if (g.kind === 'care') return g.reason === 'law' ? 'This is not something we can help with. If something hard is behind it, please talk with someone you trust.'
    : g.reason === 'others' ? 'It sounds like something has really hurt you. Please talk with someone you trust, or call a local helpline, before you do anything else.'
    : g.reason === 'food' ? 'You deserve to feel well, and to eat. Please talk with someone you trust, a doctor or a local helpline about how you are feeling.'
    : 'It sounds like things may be very hard right now. Please talk with someone you trust or a local helpline today. You matter, and you are not alone.';
  if (!t) return 'What would you love to do this year? Try "Read 12 books" or "Learn to swim".';
  const latin = /^[a-z0-9' ]+$/.test(t);
  if (t.length < 2 || (latin && (!/[aeiouy]/.test(t) && !/^\d+ ?k$|^(?:gpa|sat|gre|html|css|sql)$/.test(t) || /([a-z])\1{3}|^(\w{1,3})\2{2,}$|asdf|qwert|zxcv|hjkl/.test(t)))) return 'We could not quite read that. Try a few words, like "Run a 5K" or "Learn to bake".';
  if (/^(?:(?:stuff|things?|something|anything|everything|nothing|idk|i don'?t know|don'?t know|no idea|not sure|dunno|goals?|my goals?|test(?:ing)?|hi|hello|life|work|do (?:stuff|things|more|better|something)|be|do|yes|no|ok|whatever)(?: new| good| fun| cool)?)$/.test(t)) return 'What would make you proud by the end of the year? Try "Run a 5K" or "Write a short story".';
  if (/^(?:(?:get|be|become) (?:really |very |super )?(?:rich|wealthy|a (?:m|b)illionaire)|make (?:more |a lot of |lots of |some )?money|earn (?:more )?money|money)$/.test(t)) return 'How would you like to do that? Try "Save $500" or "Start a small online shop".';
  if (/^(?:be|become|get) (?:really |very |super )?(?:famous|popular|a star)$/.test(t)) return 'What would you love to be known for? Try "Start a podcast" or "Perform one song on stage".';
  if (/^(?:(?:be|become|get|do|feel|live|have) (?:a |an |the |my )?(?:much |way |even |more )?(?:better|good|great|best|best self|perfect|successful|success|productive life|awesome|amazing|cool|different|winner|improved|better version)(?: (?:person|human|life|me|version|at (?:it|things|everything|life|stuff)|of (?:myself|me)|year|in life|than (?:last year|before)|than i was))*|improve(?: (?:myself|my ?self|my life|life))?|(?:self )?improvement|(?:change|fix|better) (?:my ?self|my life|everything)|grow|growth|personal growth|success|succeed|be my best self|level up|glow up|get my life together|get it together)$/.test(t)) return 'Better at what? Try "Be a better listener" or "Get better at math".';
  if (g.text.length > 120) return 'That is a lot for one seed. Try writing the most important part in a few words.';
  return null;
}
