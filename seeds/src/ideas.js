// Three Seeds: the coach. Turns any yearly goal into one small, concrete action a day,
// on the visitor's device, with no AI service and no outside requests.
// The same input always gives the same answer.
//
//   understand(text)  what sort of goal it is, and the details in it
//   suggest({...})    today's action: { t, m, why }, with g: true when it would suit any goal
//   preview({...}, n) the next n days
//   check(text)       null, or a friendly hint when a goal is empty, vague or worrying
//   EXAMPLES          goals to tap during setup

// ---------------------------------------------------------------------------
// Understanding a goal
// ---------------------------------------------------------------------------
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const LANGS = 'spanish|french|german|italian|portuguese|japanese|korean|mandarin|cantonese|chinese|arabic|russian|hindi|urdu|bengali|punjabi|tamil|turkish|greek|latin|hebrew|dutch|swedish|norwegian|danish|finnish|polish|czech|ukrainian|romanian|hungarian|vietnamese|thai|indonesian|tagalog|swahili|zulu|irish|welsh|gaelic|persian|farsi|esperanto|hawaiian|icelandic|croatian|english|(?:\\w+ )?sign language|asl|bsl';
const INSTRUMENTS = 'guitar|piano|keyboard|violin|viola|cello|ukulele|banjo|bass|drums?|flute|clarinet|saxophone|sax|trumpet|trombone|harmonica|harp|accordion|recorder|mandolin|oboe|sitar|organ|bagpipes|tuba|kalimba|lute|dulcimer';
const SPORTS = { soccer: 'soccer', basketball: 'basketball|(?:shoot )?hoops|(?:3|three)[- ]?pointers|free throws?|dunk', tennis: 'tennis', golf: 'golf', cycling: 'cycl(?:e|ing)|biking|bicycle|ride my bike|bike rides?|bike (?:\\d+|to|more)', dancing: 'danc(?:e|es|ing|er)|salsa|ballroom|hip hop', ballet: 'ballet', volleyball: 'volleyball', baseball: 'baseball', softball: 'softball', football: 'football', skateboarding: 'skateboard\\w*|kickflip|ollie', gymnastics: 'gymnastics|cartwheels?|handstands?|backflips?', karate: 'karate', judo: 'judo', boxing: '(?:kick)?boxing', taekwondo: 'taekwondo', 'jiu-jitsu': 'jiu[- ]?jitsu|bjj', 'martial arts': 'martial arts?|mma|black belt|kung fu', badminton: 'badminton', pickleball: 'pickleball', 'table tennis': 'table tennis|ping pong', hockey: 'hockey', rugby: 'rugby', cricket: 'cricket', skating: '(?:ice |roller |figure )?skat(?:e|ing)', skiing: 'ski(?:ing)?', snowboarding: 'snowboard\\w*', surfing: 'surf(?:ing)?', archery: 'archery', fencing: '(?:learn |sword )?fencing(?! (?:the|my|in))', bowling: 'bowling', 'horse riding': '(?:ride|riding) horses|horse(?:back)? riding' };
const CUISINES = 'thai|italian|mexican|indian|japanese|chinese|korean|french|greek|spanish|vietnamese|turkish|ethiopian|nigerian|jamaican|filipino|vegetarian|vegan|healthy';
const CRAFTS = { knitting: 'knit\\w*', crochet: 'crochet\\w*', quilting: 'quilt\\w*', sewing: 'sew(?:ing)?|make my own clothes', embroidery: 'embroider\\w*|cross[- ]stitch', woodworking: 'woodwork\\w*|carpentry|whittling', pottery: 'pottery|ceramics?', origami: 'origami', 'jewelry making': 'jewel\\w*', 'candle making': 'candles?', 'soap making': 'soap', leatherwork: 'leather\\w*', scrapbooking: 'scrapbook\\w*' };
const TOPICS = 'history|astronomy|space|philosophy|psychology|economics|politics|law|science|geography|geology|architecture|mythology|anatomy|investing|finance|birds|dinosaurs|wine|engineering|medicine|robotics|first aid|(?:names of the )?stars|world war \\w+';
const FAM = '(?:kids?|child(?:ren)?|sons?|daughters?|grand(?:kids?|children|ma|pa|mother|father|parents)|mom|mum|mother|dad|father|parents?|sisters?|brothers?|siblings?|family|baby|aunt|uncle|cousins?|nieces?|nephews?|step ?(?:mom|mum|dad|mother|father|son|daughter|kids|brother|sister|family)|in-?laws)';
const PLACES = 'japan|italy|france|spain|greece|mexico|portugal|india|china|korea|thailand|brazil|peru|canada|australia|new zealand|ireland|scotland|england|iceland|norway|germany|egypt|morocco|kenya|hawaii|alaska|california|new york|paris|london|rome|tokyo|europe|africa|bali|disneyland|disney world|grand canyon';

const re = s => new RegExp(`\\b(?:${s})\\b`, 'i');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const pick = (r, t) => (t.match(typeof r === 'string' ? re(`(${r})`) : r) || [])[1] || '';
const word = (table, t) => Object.keys(table).find(k => re(table[k]).test(t)) || '';
const oneOf = (t, pairs) => { for (let i = 0; i < pairs.length; i += 2) if (pairs[i].test(t)) return pairs[i + 1]; return ''; };
const proper = s => s.replace(/(^|[\s-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());

// The goal without "I want to", "this year", final dots and so on
const LEAD = /^(?:(?:and|so|well|ok|hi|hello|please|finally|really|just|also|maybe|hopefully)\b,?\s+|(?:my|our|the) (?:\w+ )?(?:goal|resolution|dream|aim|plan|wish)(?: (?:for|this) (?:the |this )?(?:new )?(?:year|\d{4}))?(?: is|:)?\s*(?:to )?|(?:goal|resolution)\s*\d?\s*:\s*|(?:this year|in 20\d\d|for 20\d\d),? |(?:i|we)(?:'d|'m|'ll|'ve| would| really| do| am| will)* ?(?:really )?(?:want|wanna|wish|hope|hoping|like|love|need|plan|planning|going|gonna|trying|try|aim|intend|have|got|should|must|can|could)?(?: to)? |to |try(?:ing)? to |start(?:ing)? to |be able to |\d[.)] |[-*•] ?)/i;
const TAIL = /[\s,]*(?:\b(?:(?:this|next) (?:new )?year|(?:in|for) 20\d\d|(?:by|before) the (?:end of (?:the|this) )?year|(?:every|each) (?:single )?(?:day|night|morning|evening|week|month)|(?:once|twice|\w+ times) (?:a|per) (?:day|week|month)|a day|everyday|daily|weekly|regularly|more often|asap|please|someday|before i die|one day|again|for real|in a year|(?:for (?:the|a) whole|all) year|for good|from scratch)|[.!?…;:,]|\p{Extended_Pictographic}|\uFE0F)+$/iu;
const DUE = new RegExp(`\\s*\\b(?:(?:by|before|until|in time for|on|in|this|due|for) (?:(?:the )?(?:end|start|middle|beginning) of )?(?:(?:the )?(?:(\\d{1,2})(?:st|nd|rd|th)? (?:of )?)?(${MONTHS.join('|')}|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\b(?: (\\d{1,2})(?:st|nd|rd|th)?(?!\\d))?|(summer|spring|fall|autumn|winter|christmas|halloween|thanksgiving))(?:,? (20\\d\\d))?|(?:in|within) (\\d+|a|one|two|three|four|five|six|eight|ten|twelve) (week|month|day)s?)\\b`, 'i');
const COUNT = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12 };
const WHEN = { spring: [3, 20], summer: [6, 21], fall: [9, 22], autumn: [9, 22], winter: [12, 1], halloween: [10, 31], thanksgiving: [11, 22], christmas: [12, 25] };

const plain = text => String(text ?? '').replace(/[\u2018\u2019\u02BC`]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[<>{}~|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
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
  if (keep === STOP && /^(?:\S+ ){1,3}(?:and|or) /i.test(s)) return '';
  if (own && / (?:smell|look|feel|sound|taste|work|run|last|nice|nicer|happy|proud|better|safe|laugh|smile|cry|easier|again)\b/i.test(s)) return '';
  s = s.replace(/[,.;:(!?/"+].*$/, '').replace(keep, '').trim().replace(/^(?:some|new|really|very|good|better|first)\s+/i, '');
  if (/^(?:my|our)\s/i.test(s) || (own && /^(?:an?|the|one)\s/i.test(s))) s = 'your ' + s.slice(s.indexOf(' ') + 1);
  else if (own && s) s = /^[A-Z]/.test(s) && !/^[A-Z]\w+'s /.test(s) ? '' : /^(?:\w+'s|(?:grand)?(?:dad|pa|ma|mother|father|parents?|son|daughter)s|(?:mom|mum|brother|sister|friend|wife|husband|uncle|aunt)s|his|her|their) /i.test(s) ? s : 'your ' + s;
  s = s.replace(/\b((?:grand)?(?:daughter|son|mother|father|mom|mum|dad|ma|pa)|brother|sister|friend|wife|husband|kid|uncle|aunt)s (?=\w)/gi, "$1's ");
  s = s.replace(/\bmorse\b/gi, 'Morse').replace(/\b(?:thanksgiving|christmas|easter|halloween|diwali|eid|hanukkah)\b/gi, x => cap(x.toLowerCase())).replace(/\b(?:pc|tv|cv)\b/gi, x => x.toUpperCase());
  s = s.replace(/\b(?:cpr|bsl|asl|diy|dj)\b/gi, x => x.toUpperCase()); const all = s.split(' '), caps = all.filter(w => /^[A-Z]/.test(w)).length;
  if (own && caps > 1 && caps >= all.length - 1) s = s.toLowerCase();
  const bare = s.replace(/^(?:your|the|an?) ?/i, '');
  return !/^[\p{L}\p{N}' -]+$/u.test(s) || s.length > max || all.length > words + 1 || (bare.length < 3 && !/^(?:pc|cv|tv)$/i.test(bare)) || re('my|me|i|our|we|us').test(s) || /^(?:\w*thing?s?|stuff|someone|one|lots?|it|them|what|being|work|time|life)$/i.test(bare) ? '' : s;
}
const gerund = v => /ie$/.test(v) ? v.slice(0, -2) + 'ying' : /[^eoy]e$/.test(v) ? v.slice(0, -1) + 'ing' : /^[^aeiou]*[aeiou][bdgklmnprt]$|^begin$/.test(v) ? v + v.slice(-1) + 'ing' : v + 'ing';

// Each rule: the kind, what it looks for, what rules it out, and the details to pick up.
// The first match wins, so narrow meanings come before broad ones.
const LESS = '(?:quit\\w*|stop\\w*|give up|giving up|less|reduc\\w+|cut\\w*|limit\\w*|avoid\\w*|no more|no|break\\w*|kick\\w*|end|fewer|free (?:from|of)|without|off|delete)';
const APPS = 'youtube|tik ?tok|instagram|social media';
const ADJ = (c, a) => ({ s: c, c, a, d: /confident/.test(a) ? 'confident' : /^(?:bold|courageous|fearless|adventurous)$/.test(a) ? 'brave' : a === 'optimistic' ? 'positive' : /^(?:patient|brave|creative|positive|funny)$/.test(a) ? a : '' });
const titled = (t, o) => {
  const m = pick(/^(?:finish(?: reading)?|read|reading|re-?read)\s+((?:all (?:of )?)?["']?[A-Z\d].{2,26}?)["']?$/, o);
  return { s: m && !/^(?:\d+\s|more|every|one|a\s|all|for\b|at\b|better|faster)|\b(?:books?|pages|minutes)\b/i.test(m) ? phrase(m, { own: false, max: 26, words: 5, keep: /\b(?:by|before|every|each|this)\b.*$/i }) : '' };
};
const KIN = '(?:mom|mum|mother|mam|dad|father|husband|wife|partner|brother|sister|son|daughter|friend|nan|gran\\w*|uncle|aunt\\w*|parents?|baby)';
const YOUNG = 'kid|child|children|son|daughter|nephew|niece|grandson|granddaughter|grandkid|grandchild|little (?:brother|sister)|teenager|toddler|class|student';
const PERSON = YOUNG + '|step ?(?:mom|mum|dad|mother|father|son|daughter|brother|sister)|mom|mum|mother|dad|father|parent|husband|wife|partner|boyfriend|girlfriend|brother|sister|best friend|friend|grandma|grandpa|granny|nan|gran|grandad|uncle|aunt|cousin|neighbou?r|mate';
const JOBS = '(?:nurs\\w*|doctor|surgeon|vet|veterinarian|dentist|paramedic|midwife|pharmacist|(?:occupational |physical |speech )?therapist|physio\\w*|counsell?or|psychologist|social worker|firefighter|fireman|police\\w*|detective|soldier|lawyer|solicitor|paralegal|teacher|teaching assistant|professor|librarian|scientist|astronaut|engineer|architect|electrician|plumber|carpenter|builder|welder|mechanic|pilot|flight attendant|truck driver|bus driver|train driver|chef|baker|barber|hairdresser|beautician|tattoo artist|nail tech\\w*|florist|farmer|zookeeper|marine biologist|accountant|bookkeeper|(?:real )?estate agent|(?:\\w+ )?designer|journalist|translator|interpreter|animator|personal trainer|yoga teacher|lifeguard|referee|diplomat|politician)';
const RULES = [
  ['less', /\b(?:days?|weeks?|months?|year) without (?:any )?(?:sweets|candy|sugar|chocolate|crisps|chips|soda|pop|fast food|takeout|junk food|snacks|biscuits|cookies)\b/, 0, t => ({ s: pick('sweets|candy|chocolate|soda|fast food|takeout|junk food|snacks|cookies', t) })],
  ['heal', /\bget my (?:\w+ )?(?:knee|back|hip|shoulder|ankle|wrist|neck|foot|arm|leg|hand|voice)\b.*\b(?:working|better|right|moving|fixed|back)\b/],
  ['comfort', /\b(?:leaving home|moving out|empty nest\w*|going to (?:college|uni\w*))\b/, /\b(?:before|i'?m|save|help|get ready for me)\b|\bmy (?:own )?place\b/, () => ({})],
  ['write', /\beulogy\b/, 0, () => ({ s: 'eulogy' })],
  ['travel', /\bride a (?:horse|camel|elephant|bike) (?:on|along|through|across|in)\b/],
  ['project', /\b(?:family|our|my|a) (?:\w+ )?(?:recipe|cook|photo|memory|scrap)[- ]?(?:book|album)\b/, /read|cook every|from my/, t => ({ s: 'your ' + pick('((?:recipe|cook|photo|memory|scrap)[- ]?(?:book|album))', t) })],
  ['parent', re(`(?:get|help)(?:ting)? (?:my|our) (?:\\w+ )?(?:${YOUNG})s? to (?:eat|try|taste|nap|sleep|stay in bed|brush|wash|bathe|sit|share|listen|behave|use the (?:toilet|potty)|get dressed|put on|stop (?:crying|biting|hitting|screaming|whining))\\b`), 0, t => ({ s: 'your ' + re(`(?:my|our) ((?:\\w+ )?(?:${YOUNG})s?)`).exec(t)[1] })],
  ['home', /\b(?:make|keep|get) (?:my|our|the) (?:house|home|flat|apartment|place)\b.*\b(?:smell|look|feel|nice|nicer|warm|warmer|quiet|safe|bright|brighter|welcoming|cozy|cosy|pretty|ready)\b/, /clean|tidy/, () => ({ s: 'your home' })],
  ['learn', /\b(?:night sky|constellations|stars in the sky|the planets|birds? (?:by|songs?)|trees by)\b/, /sleep|paint|draw|photo/, t => ({ s: /bird/.test(t) ? 'birds' : /tree/.test(t) ? 'trees' : 'the night sky' })],
  ['fit', /\brun for the (?:bus|train)\b|\b(?:keep up with my (?:kids|dog|grandkids))\b/],
  ['heal', /\b(?:after|since|with|from) (?:a|an|my|the) (?:\w+ ){0,2}(?:fracture|injur\w+|surgery|operation|stroke|heart attack|accident|broken \w+|torn \w+|sprain\w*|concussion|hip replacement|knee replacement)\b|\bwithout (?:my|a) (?:stick|cane|crutch\w*|walker|frame|wheelchair)\b/, /teach|write|save/],
  ['grief', /\bvisit\b.*\b(?:grave|cemetery|memorial)\b/],
  ['comfort', /\b(?:a|such a|being a) burden\b|\bget my (?:kids|children|son|daughter|baby) back\b/, /financial|tax/, () => ({})],
  ['nourish', /\b(?:pick(?:ing)? at|play(?:ing)? with|hid(?:e|ing)) my food\b/],
  ['calm', /\b(?:hat(?:e|ing)|accept(?:ing)?|like|liking|okay with|ok with|comfortable in) my (?:own )?(?:body|looks|skin|face|self)\b|\b(?:wear|wearing) (?:a|my) (?:swimsuit|bikini|shorts|crop top)\b/],
  ['open', /\btell (?:my|our) (?:\w+ )?(?:parents|family|mom|mum|dad|friends|wife|husband) (?:that )?(?:i'?m|i am) (?:gay|bi|bisexual|trans|queer|lesbian|nonbinary)\b/],
  ['travel', /\bsleep (?:under the stars|outdoors|in a (?:tent|treehouse|castle|hammock))\b/],
  ['looks', /\beye bags\b|\bdark circles\b/, 0, () => ({ s: 'your skin' })],
  ['general', /\bdonate my\b|\b3d print\w*\b/],
  ['volunteer', /\btutor (?:kids|children|students|someone)\b|\bclean up (?:my|our|the) (?:street|park|river|neighbou?rhood)\b/],
  ['study', /\bget an? [abc]\+? on\b/],
  ['project', /\brun for (?:\w+ )?(?:council|mayor|office|president|school board)\b/, 0, () => ({ s: 'your campaign', d: 'election' })],
  ['save', /\bsend(?:ing)? money home\b/],
  ['tidy', /\b(?:clear|clean|sort) out (?:the|my|our) (?:attic|loft|garage|basement|shed|cupboards?|closets?)\b/, /dad|mom|mum|gran|late/],
  ['general', /\b(?:hold(?:ing)? my breath|free ?div\w*|free solo\w*|base jump\w*|cliff (?:jump|div)\w*|fire (?:breath|eat)\w*|sword swallow\w*|stay(?:ing)? awake (?:for|all)|(?:all[- ]?nighters?)|speed eat\w*|eating (?:contest|challenge)|parkour|jump off|bungee\w*|wing ?suit\w*|drag rac\w*|street rac\w*|wheelies?)\b/, /stop|never|fear|afraid/, () => ({ risky: true })],
  ['comfort', /\b(?:dumped|rejected|cheated on|ghosted|laid off|fired|made redundant|getting (?:so )?low|feel(?:ing)? (?:so )?low|my lowest|rock bottom|seasonal depression|winter blues|dark (?:days|months|place)|(?:through|survive) (?:the )?winter)\b/, /hired|fired up|pottery|water bills/],
  ['support', re(`(?:make sure|check on|look out for|cheer up|keep) (?:my|our) (?:\\w+ )?(?:${PERSON})s?\\b.*`), /off|screens|room|clean|busy/, t => { const p = (re(`(?:my|our) ((?:\\w+ )?(?:${PERSON})s?)`).exec(t) || [])[1] || ''; return { s: p && 'your ' + p, junior: re(`(?:${YOUNG})s?`).test(p) }; }],
  ['parent', /\bstop (?:my|our|the) (?:toddler|baby|kids?|son|daughter|child|children|twins|\w+ year old)s?\b/, /drugs|smoking|drinking|vaping|gambl/, t => { const k = pick('baby|toddler|son|daughter|child|twins', t); return { s: k ? 'your ' + k : '' }; }],
  ['volunteer', /\bcoach(?:ing)? (?:my|our|a|the) .*\bteam\b|\bcoach (?:kids|youth)\b/],
  ['trait', /\bpeople[- ]pleas\w*\b/, 0, () => ({ s: 'better at saying no', d: 'no' })],
  ['place', /\blive (?:somewhere|in a (?:place|home|house|flat)) with\b|\b(?:get|find|want|have) (?:a|my own) (?:place|house|home|flat) with (?:a|my)\b/],
  ['balance', /\b(?:lunch|proper|real) breaks?\b|\b(?:find|make|have|get) (?:more |some )?(?:time for (?:me|myself)|me time)\b/],
  ['business', /\b(?:first|more|new|\d+) (?:\w+ ){0,2}(?:clients?|customers?|sales)\b|\bpaying (?:clients?|customers?)\b/, 0, t => ({ s: pick('salon|shop|caf[eé]|bakery|studio|restaurant|store', t) })],
  ['trait', /\b(?:argue better|disagree (?:better|kindly|well)|have hard conversations|argue less|win (?:an )?arguments?)\b/, /\bmy\b/, () => ({ s: 'a better listener', d: 'listener' })],
  ['friends', /\b(?:invite|have) (?:my |the |our )?(?:neighbou?rs|friends|people|coworkers|colleagues) (?:over|round|around|for)\b/],
  ['heal', /\b(?:physio|physical therapy|rehab|pt) (?:exercises?|stretches|routine|homework)\b|\bmy (?:physio|physical therapy|rehab)\b/],
  ['project', /\bwrite to (?:my|the|our) (?:mp|council\w*|mayor|senator|governor|representative|president|prime minister|government)\b/, 0, () => ({ s: 'your campaign', d: 'campaign' })],
  ['general', /\bsav(?:e|ing) (?:everything|things|it|the good \w+) for (?:best|later|special)\b|\beat (?:spicy|new|strange|more kinds of) food|\b(?:run|start|lead|host|set up) (?:a|an|our|my) (?:\w+ )?club\b/],
  ['home', /\bmake (?:my|our|the) (?:\w+ )?(?:bedroom|living room|kitchen|bathroom|balcony|garage|office|room)\b/, 0, t => ({ s: 'your ' + pick('bedroom|living room|kitchen|bathroom|balcony|garage|office|room', t) })],
  ['language', /^(?:become|be|get) fluent\b/, /in (?!\w+ish|french|german|italian|chinese|japanese|korean|arabic|hindi|dutch|greek|hebrew|portuguese|russian)/, t => ({ s: cap(pick('fluent in (\\w+)', t).replace(/^fluent in /, '')), voice: true, going: true })],
  ['travel', /\b(?:roller ?coasters?|theme parks?|disney\w*|universal studios)\b/, /build|design|save/],
  ['kind', /\b(?:say something nice|compliment (?:someone|a stranger|people)|be nice) (?:to )?(?:a stranger|someone|people|strangers)?\b/],
  ['language', /^(?:learn|speak|study|pick up) (?:a|another|one|any) (?:new )?languages?$/, 0, () => ({ voice: true, new: true })],
  ['exam', /\bpass (?:the|my) (?:bar|boards?|theory|practical|permit|inspection course)\b/],
  ['comfort', /\b(?:not|stop|without|less) cry(?:ing)?\b|\bcry less\b/, /baby|toddler|son|daughter/],
  ['calm', /\b(?:my smile|my spark|my joy|my sparkle) back\b|\bsmile more\b/],
  ['trait', /\b(?:the )?quiet one\b|\b(?:be|being) (?:so |less |too )?quiet\b|\bwallflower\b|\bcome out of my shell\b|\bmy confidence\b/, 0, () => ADJ('more confident', 'confident')],
  ['hobby', /\b(?:eat at|try|visit)\b.*\b(?:restaurants?|caf[eé]s|pubs|bakeries|coffee shops|diners|museums|parks|libraries|castles|churches)\b/, /eat less|open/, t => ({ s: 'trying new places', outside: true })],
  ['family', re(`(?:be|become) (?:a|an|the) (?:\\w+ )?(?:mom|mum|dad|aunt|auntie|uncle|grandma|grandad|grandpa|granny|nan|parent|brother|sister|(?:big|older|step) (?:brother|sister|mom|mum|dad))(?: who\\b.*)?$`), /find|stay at home|become an? (?:mom|mum|dad|parent)$/, t => /brother|sister/.test(t) ? {} : ({ kids: true })],
  ['carer', re(`(?:look(?:ing)? after|tak(?:e|ing) care of|car(?:e|ing) for) (?:my|our) (?:${PERSON})s?\\b`), /kids|child/, t => ({ s: 'your ' + (re(`(?:my|our) ((?:${PERSON})s?)`).exec(t) || [])[1] })],
  ['strength', /\bpress[- ]?ups?\b/, 0, () => ({ s: 'push-ups' })],
  ['walk', /\btake the stairs\b/],
  ['moving', /\b(?:start (?:over|again|fresh)|new (?:life|start)|settle) in (?:a|an) (?:new|different|another) (?:town|city|country|place)\b/],
  ['family', re(`see (?:all |more of )?(?:my|our) ${FAM}|(?:my|our) (?:brother|sister|mom|mum|dad|son|daughter|family)\\b.* (?:talking|speaking)(?: again)?|get (?:my|our) family (?:back )?together`), 0, t => ({ s: (w => w && 'your ' + w)(pick('brother|sister|mom|mum|dad|son|daughter|cousins|family', t)) })],
  ['general', /\benjoy (?:my )?(?:being )?retire\w*|\bmeet (?:my|a) (?:\w+ )?(?:singer|band|actor|author|hero|idol|celebrity)\b/],
  ['heal', /\b(?:get(?:ting)? off|com(?:e|ing) off|wean\w*|taper\w*|stop(?:ping)?(?: taking)?|quit(?:ting)?|reduce|lower|cut down|less|without|off)\b.*\b(?:anti-?depressants?|ssris?|meds|medications?|medicines?|tablets|insulin|lithium|sertraline|zoloft|prozac|lexapro|citalopram|fluoxetine|adderall|ritalin|xanax|valium|benzos|sleeping pills|painkillers|my pills|the pill)\b/, /forget|missing|skipping/, () => ({ meds: true })],
  ['heal', /\b(?:new|artificial|prosthetic) (?:leg|arm|hip|knee)\b|\bprosthe\w+\b/],
  ['comfort', /\btalk (?:to|with) someone about (?:my|what)\b/, 0, () => ({})],
  ['focus', /\b(?:adhd|add)\b/, /^add\b|add (?:to|more|a)\b/],
  ['calm', /\b(?:how to be|to be) happ\w+\b|\b(?:live|living|be) (?:more )?(?:in the (?:moment|now|present)|present)\b|\blove my body\b/],
  ['trait', /\bbelieve in myself\b/, 0, () => ADJ('more confident', 'confident')],
  ['read', /\b(?:finish|get through)\b.*\b(?:library books|book pile|tbr|to[- ]read (?:pile|list))\b/],
  ['business', /\bopen\b.*\b(?:studio|gym|school|restaurant|clinic|nursery|bar|pub)\b|\bhire my\b/, /mind|for me/, t => ({ s: pick('studio|gym|restaurant|clinic|nursery', t) })],
  ['debt', /\bpay (?:back )?(?:my|our) (?:mom|mum|dad|parents|brother|sister|friend|uncle|aunt|cousin|grandma|grandpa)(?: back)?\b/, /\bfor\b/, () => ({ person: true, single: true })],
  ['papers', /\b(?:write|make|do|sort) (?:my|a|our) will\b/],
  ['faith', /\b(?:hajj|umrah|tithe|tithing|pilgrimage)\b/],
  ['quit', /\b(?:not|don'?t|no) (?:drink|drinking|alcohol)\b(?! (?:soda|coffee|pop|milk))/, 0, () => ({ s: 'drinking' })],
  ['sport', /\b(?:score|scoring) \d* ?(?:goals|points|tries)\b|\bbowl an? \d+/, 0, t => ({ s: /bowl/.test(t) ? 'bowling' : /goals/.test(t) ? 'soccer' : '' })],
  ['skill', /\b\d{3,4} (?:elo|rating)\b/, 0, () => ({ s: 'chess' })],
  ['sport', /\bdo the (?:worm|moonwalk|splits? step)\b|\bmoonwalk\b/, 0, () => ({ s: 'dancing', d: 'dancing' })],
  ['instrument', /\borchestra\b|\bcompose\b.*\b(?:song|music|piece)\b/],
  ['save', /\b(?:mortgage|retire early|(?:without|no) spend\w*|no[- ]spend)\b/, /pay off/],
  ['project', /\b(?:make|film|shoot|finish)\b.*\b(?:short film|movie|documentary)\b/, /watch/, (t) => ({ s: /short/.test(t) ? 'your short film' : 'your film', d: 'film' })],
  ['garden', /\bgrow(?:ing)? (?:my own )?mushrooms\b/, 0, () => ({ s: 'your mushrooms' })],
  ['travel', /\bbackpack(?:ing)? (?!to work|for)/],
  ['baby', /\b(?:get|getting) ready for (?:the|my|our|a) (?:new )?(?:baby|twins)\b/],
  ['family', /\b(?:call|ring|phone|facetime|text|write to) (?:my|our) (?:nan|nana|gran|granny|nonna|abuela|grandad|folks)\b/, 0, t => ({ s: 'your ' + pick('nana?|granny|gran|nonna|abuela|grandad|folks', t) })],
  ['comfort', re(`(?:bury the hatchet|make up|patch things up|reconcile|mend things) with (?:my|our) (?:${PERSON})s?`), /make ?up (?:artist|brush)/, () => ({ forgive: true })],
  ['support', re(`(?:be|being) there for (?:my|our) (?:\\w+ )*?(?:${PERSON})s?|(?:my|our) (?:\\w+ )?(?:${PERSON})s? (?:after|through|since|while) (?:his|her|their|the|a) `), /sick|ill\b|cancer|dementia|dying/, t => { const p = (re(`(?:my|our) ((?:\\w+ )?(?:${PERSON})s?)`).exec(t) || [])[1] || ''; return { s: p && 'your ' + p, junior: re(`(?:${YOUNG})s?`).test(p) }; }],
  ['carer', re(`visit(?:ing)? (?:my|our) .*(?:hospital|hospice|care home|nursing home|home)`), 0, t => { const p = (re(`(?:my|our) ((?:\\w+ )?(?:${PERSON})s?)`).exec(t) || [])[1]; return { s: p && 'your ' + p }; }],
  ['family', re(`visit(?:ing)? (?:my|our) (?:\\w+ )?(?:${PERSON})s?`), 0, t => ({ s: 'your ' + re(`(?:my|our) ((?:\\w+ )?(?:${PERSON})s?)`).exec(t)[1] })],
  ['trait', /\b(?:say(?:ing)? sorry|apologi[sz]\w*|admit(?:ting)? (?:when )?i'?m wrong)\b/, 0, () => ({ s: 'better at saying sorry', d: 'sorry' })],
  ['comfort', /\b(?:make|making|be at|find|at) peace with\b/, 0, t => ({ forgive: re(`(?:${PERSON}|him|her|them)s?`).test(t) })],
  ['driving', /\b(?:driv(?:e|ing)|park(?:ing)?)\b.*\b(?:snow|ice|rain|night|motorway|highway|freeway|city|traffic|parallel|abroad|manual|stick|alone|confiden\w*|without)\b|\bparallel park\w*|\bdrive stick\b/, /test|licen|permit|national park|golf/, () => ({})],
  ['write', /\b(?:my|our|wedding) vows\b/, /renew/, () => ({ s: 'vows' })],
  ['speak', /\b(?:toast|best man|maid of honou?r)\b/, /french|avocado/],
  ['focus', /\bfinish(?:ing)? (?:what|things|the things|everything|stuff) i(?:'ve)? start/],
  ['looks', /\blook(?:ing)? (?:good|better|nice|smart|sharp|great|my best)\b/, /grades|house|garden|room/, () => ({ s: 'your style' })],
  ['skill', /\b(?:be|become|learn to) (?:a )?dj\b|\bdj(?:ing)?\b.*\b(?:wedding|party|set|club)\b/, 0, () => ({ s: 'DJing' })],
  ['skill', /\b(?:learn|know|memori[sz]e|name)\b.*\b(?:capitals|flags|countries of the world|(?:world|country) map|periodic table|presidents|kings and queens|state capitals)\b/, 0, () => ({ d: 'memorize' })],
  ['travel', /\bsee (?:a |an |some |the )?(?:wild )?(?:whales?|dolphins?|elephants?|penguins?|turtles?|pyramids|sea|grand canyon|cherry blossoms?|eclipse|volcano|desert)\b/],
  ['strength', /\b(?:carry|lift|open)\b.*\b(?:shopping|groceries|bags|jars?|suitcase)\b|\b(?:climb|get up|up) the stairs\b|\bget up off the floor\b/],
  ['support', re(`(?:help|support|teach|encourage|get|coach)(?:ing)? (?:my|our) (?:\\w+ )?(?:${PERSON})s? \\w+`), /^get\b(?!.*\b(?:to|off|into|out)\b)|\b(?:read|cook dinner|garden|in the kitchen|clean|chores|more (?:often|at home))\b|with (?:the |her |his |their )?(?:house|garden|shop)|dementia|cancer|alzheimer|sick|ill\b|disabled|dying|potty|sleep through|vegetables|eat (?:better|more|veg)|house ?work|around the house/, t => { const p = (re(`(?:my|our) ((?:\\w+ )?(?:${PERSON})s?)`).exec(t) || [])[1] || ''; return { s: p && 'your ' + p, junior: re(`(?:${YOUNG})s?`).test(p) }; }],
  ['read', /^read(?:ing)?\b.*\bbooks?\b/, /\b(?:to|with) (?:my|our|the)\b|music/, titled],
  ['read', /^read(?:ing)?\b/, /\b(?:bible|qu?r'?an|koran|torah|gita|scriptures?|(?:sheet )?music|to (?:my|our|the)|with my|(?:more )?about|(?:less|fewer) news|code|people|minds?|the room|palms|lips|tarot)\b/, titled],
  ['weight', /\b(?:lose|loose|loos|losing|drop|shed|burn|manage|maintain)\b.*\b(?:weight|pounds|lbs?|kgs?|kilos?|fat|belly|stones?)\b|\bweight loss\b|\bslim\w*\b|\b(?:healthy|goal|ideal) weight\b|\bweigh\b/],
  ['quit', re(`${LESS}\\b.*\\b(?:smok\\w*|cigar\\w*|vap(?:e|es|ing)|nicotine|tobacco|juul\\w*|alcohol\\w*|booze|beer|wine|drinking|drugs?|weed|marijuana|cannabis|gambl\\w*|betting|porn\\w*|pills)|(?:get|stay|be|being|live|living|keep|days?|months?|year) sober|sober (?:for|living)|^sober|sobriety|dry january|addiction|drink less(?: alcohol)?$|drug[- ]free|get clean$`), /\bmy (?:son|daughter|kid|child|brother|sister|husband|wife|friend|mom|dad)\b|drinking (?:so much |too much )?(?:soda|coffee|pop|cola|energy|juice|milk)|phone|screen|sugar|game/, t => ({ s: oneOf(t, [/smok|cigar|tobacco/, 'smoking', /vap|juul|nicotine/, 'vaping', /alcohol|booze|beer|wine|drink|sob|dry/, 'drinking', /gambl|betting/, 'gambling']) })],
  ['train', re(`(?:become|becoming|be|train(?:ing)?(?: to be)?|qualify|retrain|study to be|work) (?:as )?an? (?:\\w+ )?${JOBS}`), /better|good|great|best|kind|to my|private pilot/, t => { const m = re(`an? ((?:\\w+ )?${JOBS})`).exec(t); return m ? { s: (/^[aeio]/.test(m[1]) ? 'an ' : 'a ') + m[1] } : {}; }],
  ['train', /\b(?:join (?:the )?(?:army|navy|air force|marines|police|military|coast ?guard|fire (?:service|brigade|department))|retrain|change careers?|career change|switch careers|go(?:ing)? back to (?:school|college|uni\w*))\b/, /kids?|son|daughter/],
  ['trait', /\b(?:be|become|being)\b.*\b(?:teacher|nurse|doctor|coach|leader)\b/, /\b(?:find|get|have)\b/, t => ({ s: 'a better ' + pick('teacher|nurse|doctor|coach|leader', t) })],
  ['sport', /\bcheer(?:leading|leader|(?= (?:squad|team)))\b/, 0, () => ({ s: 'cheerleading', d: 'gymnastics', team: true })],
  ['business', /\b(?:open|start|run|launch|set up)\b.*\b(?:van|stall|stand|truck|caf[eé]|kiosk|shop|store)\b/, /convert|moving van/, t => /etsy/.test(t) ? { s: 'Etsy shop' } : ({ s: pick('(?:coffee|food|ice cream|burger|taco) (?:van|truck|stall|cart|shop)|caf[eé]|kiosk|stall|shop|store|stand|truck|van', t) })],
  ['audience', /\b(?:post(?:ing)? (?:a |more )?videos?|tiktoks?|reels|videos? (?:a|every|each) (?:day|week|month))\b/, /less|time on|off|stop|quit|delete|wear|watch/, () => ({ s: 'channel', one: 'video' })],
  ['direction', /\b(?:figure out|find out|work out|decide|know|discover|choose)\b.*\b(?:what (?:i|to (?:do|be|study|become))|who i|if i|whether|my (?:career|path|purpose|passion|calling|future|life))\b|\b(?:find|discover) my (?:purpose|passion|calling|path|thing|direction)\b/, /cook|wear|say\b/],
  ['balance', /\bwork[- ]?life\b|\bwork less\b|\b(?:leave|finish) work (?:on time|early|earlier)\b|\bless overtime\b|\bstop (?:working (?:so (?:much|late|hard)|weekends|late|overtime)|overworking)\b|\b(?:take|use)\b.*\b(?:holiday|vacation|leave) days\b|\bburn(?:ed|t)? ?out\b|\bmore (?:free time|time off|time for myself|me time)\b/],
  ['moving', /\b(?:emigrate|immigrate|relocate|move (?:back |home |away |over )*(?:to|abroad|overseas|away|home|cities|countries|towns|states)|live (?:in (?:an?other |a new )?\w+|abroad|by the (?:sea|beach)))\b/, /next level|music|the beat|moment|now\b|present|peace|harmony|fear|(?:move|live) (?:to|in) (?:an?|my|our|the) (?:\w+ )?(?:house|flat|apartment|home|van|tiny|clean|room|school|class|team|own)/, (t, o) => { const m = /\b(?:to|in)\s+(?!(?:an?|another|the|my|our|be|do|get|somewhere|live|with)\b)([\p{L}' ]{3,24})$/iu.exec(o); return { s: m ? m[1].replace(/ (?:for|by|when|with|before|after|one day|someday)\b.*$/i, '').trim().split(' ').map(cap).join(' ') : '' }; }],
  ['errand', /\bget\b.*\b(?:fixed|repaired|sorted|serviced|replaced|framed|renewed|installed|pierced|valued|translated|removed|engraved)\b|\bget (?:a|my|another|our) (?:\w+ )?(?:tattoo|piercing|passport|visa|new (?:roof|boiler|kitchen|phone))\b|\brenew my\b/, /\b(?:life|head|back|knee|sleep|diet|hair|myself|self|mind|finances|debts?|money|piano)\b/],
  ['looks', /\b(?:nails|acne|pimples|eyeliner|make-?up|beard|mou?stache|eyebrows|braid(?:s|ing)?|my (?:\w+ )?(?:hair|curls|skin|style)|wear(?:ing)? (?:more )?colou?rs?|dress better|personal style)\b/, /bit(?:e|ing)|cut(?:ting)? hair|pull|nail (?:the|a|this)|salon|business|tech|dog|cat|pick(?:ing)?\b.*skin|make ?up with|hammer/, t => ({ s: oneOf(t, [/nails/, 'your nails', /eyeliner|make-?up/, 'your makeup', /beard|stache/, 'your beard', /braid/, 'braiding', /hair|curls/, 'your hair', /acne|pimple|skin/, 'your skin', /colou?r|style|dress/, 'your style']) })],
  ['trait', /^(?:learn|try|want) (?:how )?to (?:be\b|let\b|trust|love|accept|ask for|stand up|speak up|enjoy|live\b|wait|lose\b|appreciate|open up|care less|laugh|take (?:a )?(?:compliments?|criticism)|set (?:limits|boundaries)|deal with|handle (?:stress|people|criticism))/, /weight|pounds|english|spanish|alone|without/],
  ['skill', /\b(?:audition|(?:part|role|lead) in (?:the|a) (?:school )?(?:play|musical|show)|acting|drama club)\b/, 0, () => ({ s: 'acting', d: 'acting' })],
  ['skill', /\b(?:dominoes|monopoly|scrabble|checkers|draughts|backgammon|uno|poker|card games?|board games?|settlers of catan)\b/, /collect|make|invent|design/, () => ({ s: 'board games', d: 'board games' })],
  ['project', /\b(?:class president|(?:student|school) council|head (?:boy|girl)|prefect|get elected|run for (?:office|mayor|council|president))\b/, 0, () => ({ s: 'your campaign', d: 'election' })],
  ['walk', /\bbe outside\b/],
  ['save', /\b(?:pay for|afford)\b|paycheck to paycheck/, /pay for (?:it|what)|debt/],
  ['family', re(`understand(?:ing)? (?:my|our) (?:\\w+ )?(?:${PERSON})s?`), 0, t => ({ s: 'your ' + re(`(?:my|our) ((?:\\w+ )?(?:${PERSON})s?)`).exec(t)[1] })],
  ['learn', /^(?:(?:finally|really|actually|learn to) )*understand(?:ing)?\b/, /\b(?:my|myself)\b/, (t, o) => { const m = /understand(?:ing)?\s+(?:how\s+)?(.+?)(?:\s+(?:so|better|more|properly|because|works?|enough)\b.*)?$/i.exec(o); return { s: m ? phrase(m[1], { words: 3, own: false }) : '' }; }],
  ['volunteer', /\braise\b.*\bfor (?:the|a|my|our) (?:\w+ )?(?:shelter|hospital|hospice|church|school|charity|cause)\b/, /kids/],
  ['pet', /\b(?:like|afraid of|at|hate|for) the vet\b/, /become|work|be a/, () => ({ s: 'your pet', have: true })],
  ['thesis', /\b(?:thesis|dissertation|ph\.?d\b|term paper|research paper|capstone|lit(?:erature)? review|(?:long|final|history|biology|extended) (?:paper|essay)|master'?s (?:paper|project))\b/, /\bread\b|get into|apply|defense dress/, t => ({ s: 'your ' + (pick('thesis|dissertation|paper|essay|review', t) || 'thesis') })],
  ['ontime', /\b(?:(?:be|get|being|arrive|show up|turn up|leave|there|everywhere|always|more) (?:\w+ )?(?:on time|punctual|early)|punctual\w*|(?:being|be|running|always|stop being|less) late|lateness|late (?:for|to) (?:work|school|class|everything|things|meetings))\b/, /\b(?:pay|bills?|bed|sleep|wake|up early|graduate|submit|period|retire)\b/],
  ['daily', /\b(?:habit of|(?:build|start|make|form|have) (?:a |an |some )?(?:\w+ )?habits?|(?:new|good|better|daily|healthy) habits|floss\w*|vitamins|cold showers?|brush(?:ing)? my teeth|(?:make|making) (?:my|the) bed|sunscreen|skin ?care|(?:better|clear|my) skin)\b/, /study|read|writ|sav|eat/, t => ({ s: oneOf(t, [/floss/, 'flossing', /teeth/, 'brushing your teeth', /vitamin/, 'taking your vitamins', /shower/, 'cold showers', /\bbed\b/, 'making your bed', /skin|sunscreen/, 'your skin care']), do: oneOf(t, [/floss/, 'Floss', /teeth/, 'Brush your teeth', /vitamin/, 'Take your vitamins', /shower/, 'Take a cold shower', /\bbed\b/, 'Make your bed', /skin|sunscreen/, 'Do your skin care']) })],
  ['write', /\b(?:writ(?:e|ing|ten)|finish|publish|draft)\b.*\b(?:(?:cook)?books?|novel\w*|memoir|autobiography|stor(?:y|ies)|poe(?:ms?|try)|screenplay|script|songs?|lyrics|blog\w*|articles?|essays|fan ?fic\w*|comics?|thesis|dissertation|letters?)\b|^writ(?:e|ing)\b|\b(?:become|be) an? (?:\w+ )?(?:writer|author|poet|novelist)|\bmy (?:novel|memoir|poetry|writing|screenplay)\b/, /college|admission|journal|diary|software|code|program|thank[- ]?you|cover letter|read|\bwill$|finish (?:the|that|this) book/, t => {
    const s = oneOf(t, [/screenplay|script/, 'screenplay', /song|lyric/, 'songs', /poe[mt]/, 'poems', /thesis/, 'thesis', /dissert/, 'dissertation', /blog/, 'blog posts', /memoir|autobiog/, 'memoir', /novel(?!ist)/, 'novel', /stor(y|ies)|fan ?fic/, 'stories', /cookbook/, 'cookbook', /books?\b/, 'book', /article|essay/, 'articles', /letter/, 'letters']);
    if (/famil|my life|life stor|grand|memor|childhood|ancest|our stor/.test(t) && /stor|book|memoir|memor/.test(t)) return { s: s || 'stories', d: 'life' };
    return { s, d: /novel|screenplay|stories/.test(s) || /children|fantasy|mystery|crime|fiction/.test(t) ? 'fiction' : /songs|poems/.test(s) ? s : /memoir|letters/.test(s) ? 'life' : /blog|articles/.test(s) ? 'posts' : '' };
  }],
  ['audience', re(`followers|subscribers|podcast\\w*|influencer|content creator|youtuber|streamer|go viral|newsletter|(?:grow|start\\w*|launch|create|build|run|make|post|get)\\b.*\\b(?:${APPS}|twitch|channel|blog)`), re(`listen\\w* to|${LESS} .*(?:${APPS})`), t => ({ s: pick('podcast|newsletter|blog', t) || 'channel', one: oneOf(t, [/podcast/, 'episode', /blog|instagram/, 'post', /newsletter/, 'issue', /youtube|tik ?tok|video/, 'video']) })],
  ['screen', re(`${LESS}\\b.*\\b(?:phones?|screens?|${APPS}|scroll\\w*|doomscroll\\w*|video ?games?|gaming|fortnite|roblox|minecraft|call of duty|fifa|valorant|tv|television|netflix|news|internet|facebook|snapchat|twitter|reddit|online)|screen ?time|digital detox|doomscroll\\w*|(?:phone|screen)[- ]free|(?:phone|screen|tv|internet|gaming|games|${APPS})\\b.*\\bless`)],
  ['college', /\b(?:get into|appl(?:y|ying|ications?)|admission\w*|accepted|essays?)\b.*\b(?:college|university|uni|harvard|stanford|yale|mit|princeton|oxford|cambridge|ivy\w*|(?:grad|graduate|med|medical|law|nursing) school)\b|\b(?:college|university) (?:app\w*|essays?|admission\w*)\b|\bcommon app\b|\bscholarships?\b|\bpersonal statement\b/, /\bsav(?:e|ing)\b/],
  ['exam', /\b(?:gre|gmat|lsat|mcat|ielts|toefl|ged|psat|nclex|praxis|asvab|a[- ]levels?|gcses?|jee|neet|cfa|cpa|licen[sc]e|learn (?:how )?to drive|driving (?:test|exam|licen[sc]e|lessons?)|resits?|retakes?|driver'?s'? \w+|exams?|finals|midterms?|certificat\w+|certified|spelling bee|citizenship test)\b|\b(?:the|my|on|for) (?:sat|act)s?\b|\b(?:sat|act) (?:score|prep|exam|test)|\b(?:score|get)\b.*\d{2,4}.*\b(?:sat|act)\b|\b(?:pass|ace|score\w*)\b.*\btests?\b/, /poetic licen|driving range/, t => {
    const u = pick('sat|act|gre|gmat|lsat|mcat|ielts|toefl|ged|psat|nclex|asvab', t).toUpperCase(), n = u || (/driv/.test(t) ? 'driving test' : pick('citizenship test|bar exam|spelling bee', t));
    return { t: n, s: n && 'the ' + n };
  }],
  ['debt', /\b(?:debts?|pay(?:ing)? (?:off|down|back)|student loans?|credit cards?|owe)\b/, 0, t => { const one = pick(/\b(credit card|student loan|car loan|car|loan|mortgage|phone|medical bill)(?!s)\b/, t); const who = pick(/pay(?:ing)? (?:my |back (?:my )?)?(mom|mum|dad|parents|brother|sister|friend|uncle|aunt|grandma|grandpa|cousin)/, t); return { person: !!who, single: !!one && !/debts|loans|cards/.test(t), s: one ? 'your ' + one : /student loans/.test(t) ? 'your student loans' : /credit cards/.test(t) ? 'your credit cards' : '' }; }],
  ['faith', /\b(?:bible|quran|qur'an|koran|torah|scriptures?|pray\w*|god|jesus|christ|allah|church|mosque|synagogue|rosary|faith|spiritual\w*|devotion\w*|ramadan|gita|worship|christian|muslim|buddhis[mt]|hindu\w*|jewish|bapti[sz]\w*|confirmation|bar mitzvah)\b/, /good faith/, t => ({ b: oneOf(t, [/bible|christian|jesus|christ\b|church/, 'the Bible', /qur|koran|allah|muslim|ramadan|mosque/, 'the Quran', /torah|synagogue|jewish/, 'the Torah', /gita/, 'the Gita']), s: /\bpray/.test(t) ? 'prayer' : '' })],
  ['tech', /\b(?:video[- ]?(?:calls?|chat\w*)|face ?time|zoom|skype|whats ?app|(?:use|using|understand|learn|work|operate|with) (?:my |a |an |the )?(?:new |smart )*(?:smart ?phone|phone|i-?phone|i-?pad|tablet|computer|laptop|e-?mail|internet)|computer (?:skills|basics)|online banking|send (?:emails?|photos|texts?))\b/, /less|stop|quit|build|program|fix|time on|addict|zoom in/, t => {
    const call = /video|face ?time|zoom|skype|whats ?app/.test(t), app = oneOf(t, [/face ?time/, 'FaceTime', /zoom/, 'Zoom', /skype/, 'Skype', /whats ?app/, 'WhatsApp']);
    return { call, device: !call, app, s: call ? 'video calls' : oneOf(t, [/phone/, 'your phone', /pad|tablet/, 'your tablet', /e-?mail/, 'email', /computer|laptop|internet|online/, 'your computer']) };
  }],
  ['parent', /\b(?:(?:get|getting|help|helping|teach|train)\b (?:my|our|the) (?:\w+ )?(?:kids?|child(?:ren)?|baby|toddler|sons?|daughters?|\d+ year old|newborn|twins)(?: \w+)? (?:to|potty|out of|off|into|sleep\w*|stop\w*)\b|potty train\w*|sleep train\w*|(?:newborn|baby)\b.*\bsleep|sleep\b.*\b(?:newborn|baby))\b/, /to read|swim|ride|\bbike|homework help/, t => { const k = pick('baby|toddler|son|daughter|child|newborn', t); return { s: k ? 'your ' + k : /kids|children|twins/.test(t) ? 'your kids' : '' }; }],
  ['baby', /\b(?:pregnan\w*|(?:have|having|adopt\w*|conceive) (?:a |an |my |our |another )?(?:\w+ )?(?:baby|babies|child|children|kids?|twins)|conceive|ivf|fertility|(?:become|be|being) (?:a )?(?:parents?|mom|mum|mother|dad|father)|start(?:ing)? (?:a|my|our) family|surrogacy|adoption)\b/, /teen|dog|cat|better|prevent|avoid|not get|shelter/],
  ['keepsake', re(`(?:sort\\w*|clear\\w*|pack\\w*|go(?:ing)?|empty\\w*|deal\\w*|declutter\\w*)(?: (?:out|through|up|with|away))* (?:all )?(?:his|her|their|(?:my |our )?(?:late )?(?:${KIN}'?s|parents'?|folks'?)) (?:old |last )?(?:things|stuff|clothes|belongings|possessions|room|house|flat|garage|shed|papers|closet|wardrobe|estate)|(?:his|her|(?:my |our )?(?:late )?${KIN}'?s) (?:things|belongings|possessions|ashes|estate)`), /\b(?:son|daughter|kids?|dog|cat)'?s (?:room|clothes|closet|wardrobe)\b/],
  ['nourish', /\b(?:eat(?:ing)? (?:\w+ )?(?:properly|normally|regularly|enough|again|real meals|three meals|something every day)|appetite back|remember to eat|(?:get|find) my appetite|cook(?:ing)? for (?:one|myself) again)\b/],
  ['comfort', re(`forgiv(?:e|ing) (?!debt|loan)\\w+|(?:surviv(?:e|ing)|(?:get|getting|make it|making it) through|cope with|coping with|endure)(?: (?:this|the|my|a|an|next|each|every|another|it|all|these|hard|tough|rough|worst|first|whole|rest of|dark|long|last))* ?(?:years?|months?|winter|weeks?|days?|times?|christmas|holidays?|life|nights?|patch|it|this|diagnosis|loneliness)?$|be (?:ok|okay|alright|all right|whole)(?: again)?$|get out of bed$|feel (?:\\w+ )?(?:like myself|normal|okay|ok|alive|whole|human|something|safe|joy|hope)(?: again)?$|stop (?:crying|feeling (?:so )?(?:sad|empty|numb|alone|guilty|ashamed|broken|lost))|hold (?:it|myself) together|^(?:just )?keep going$|trauma\\w*|ptsd|heal from (?!my (?:injury|surgery))\\w+|pick myself (?:back )?up|rebuild my life|start (?:over|again) after|(?:let go of|stop carrying) (?:the |my )?(?:guilt|shame|past|pain|regret)|make peace with|(?:after|since) (?:my|the) (?:stroke|accident|diagnosis)`), /finals|semester|school|grade|exams?|class|book|marathon|workweek|inbox|to-?do/, t => ({ forgive: /forgiv|peace with/.test(t) })],
  ['fear', /\b(?:fears?|afraid|scared|terrified|phobia|claustrophobi\w*|(?:at|to) the dentist|needles|injections)\b/, /without fear|fear of missing|water|public speaking|crowd/, (t, o) => { const s = phrase(pick(/\b(?:fear|afraid|scared|terrified|phobia) of (?:the |my )?(.+)$/i, o), { own: false, max: 20, words: 2 }); return { s: /^(?:dentist|dark|doctor|sea|ocean)$/i.test(s) ? 'the ' + s.toLowerCase() : s }; }],
  ['grief', /\b(?:griev\w*|grief|mourn\w*|passed away|death of|(?:my|our) \w+ (?:died|dying|is dying)|widow\w*|break(?:ing)? up with|miscarriage|miss(?:ing)? my (?!flight|bus|train|deadline|goal)|(?:scatter|spread)\w* .*ashes|visit .*\bgrave\w*|funeral|in memory of|say goodbye to|bereave\w*|divorc\w*|separation|custody|break-?up|heartbr\w*|broken heart|get(?:ting)? over (?:my (?!fear|shy|cold|flu|injur)|an?|him|her|them|losing)\b|los(?:ing|t) my (?:mom|mum|dad|mother|father|wife|husband|son|daughter|baby|brother|sister|friend|dog|cat|job|home))\b|\b(?:liv\w*|life|cope|coping|go(?:ing)? on|surviv\w*|(?:get|getting|make it) through\b.*|years?|months?|christmas|birthday|holidays?|summer|winter|weddings?) without (?!(?:an?|any|the|my (?!mom|mum|dad|mother|father|husband|wife|son|daughter|brother|sister|friend|partner|nan|gran)|all|so|too|being|having|getting|\w+ing|sugar|alcohol|coffee|caffeine|meat|booze|phones?|screens?|social|regrets?|fear|anxiety|stress|worry|money|plastic|pain|meds|debt|limits|panic|drinking|smoking|help|a|school|work|drama|excuses)\b)\w+/, /novel|book about/, t => ({ legal: /divorc|custody|separation/.test(t) })],
  ['carer', /\b(?:(?:look(?:ing)? after|tak(?:e|ing) care of|car(?:e|ing) for|support(?:ing)?|help(?:ing)?|be there for)\b.*\b(?:sick|ill|elderly|aging|old|disabled|dementia|cancer|alzheimer\S*)|(?:my|our) (?:\w+ )?(?:mom|mum|dad|mother|father|wife|husband|son|daughter|parents?|partner|brother|sister)(?:'s)? (?:\w+ )?(?:cancer|illness|dementia|alzheimer\S*|surgery|recovery)|caregiv\w*|carer|tak(?:e|ing) care of my (?:mom|mum|dad|mother|father|parents|grandma|grandpa|grandmother|grandfather|wife|husband|partner|brother|sister))\b/, /volunteer|animals|dog/, t => { const w = pick(/\b(mom|mum|dad|mother|father|wife|husband|son|daughter|parents|partner|brother|sister|friend|grandma|grandpa|grandmother|grandfather)(?:'s)?\b/, t); return { s: w && 'your ' + w }; }],
  ['open', /\b(?:com(?:e|ing) out(?! of)|my (?:sexuality|gender|gender identity|transition)|transition(?:ing)? to (?:a )?(?:man|woman|male|female)|accept (?:that i'm|that i am|being) (?:gay|trans|queer|bi|lesbian))\b/],
  ['papers', /\b(?:immigration|visa|green card|citizen(?:ship)?(?! test)|taxes|asylum|work permit|residency|refugee status|my papers|naturali[sz]\w*)\b/, /credit card|help|volunteer/],
  ['place', /\b(?:(?:find|get|rent|look for|looking for|have)\b.*\b(?:apartment|flat|housing|place to live|(?:a |my )(?:own |new |safe |stable |affordable )*(?:home|place|roof))|move out|stop being homeless|somewhere to live)\b/, /buy|save|dog|cat|shelter for|job|work/],
  ['date', /\b(?:(?:find|get|meet|have|want)\b.*\b(?:girlfriend|boyfriend|partner|soulmate|someone special|husband|wife|the one|date)|fall in love|find (?:true )?love|true love|dating|(?:my|a) crush|ask \w+ (?:out|to prom)|prom date|talk to (?:more )?(?:girls|boys|women|men|guys)|have sex$|first kiss|meet someone|go on (?:a |more |my first |\d+ )?dates?|love life|virgin\w*|hook up|get laid|stop being single)\b|^love$/, /(?:business|dance|study|running|accountability|practice) partner|date night|my (?:girlfriend|boyfriend|partner|husband|wife)|due date|up to date/],
  ['event', /\b(?:plan|planning|organi[sz]e|have|throw|host)\b.*\b(?:wedding|birthday|party|baby shower|quincea\S+|reunion|graduation|anniversary)\b/, /gift|save|lose|weight|diet/, (t, o) => ({ s: phrase(pick(/\b(?:plan|planning|organi[sz]e|have|throw|host)\s+(.+)$/i, o), { words: 3 }) })],
  ['love', /\b(?:girlfriend|boyfriend|husband|wife|spouse|marriage|married|marry|fianc[eé]e?|romantic|sex life|intimacy|sex (?:again|more|with my)|more sex|anniversary|date nights?|(?:my|a|our|healthy|better|new|serious) (?:relationship|partner))\b/, /(?:business|dance|study|running) partner|relationship with (?:food|money|god|my (?!girl|boy|wife|husband|partner|spouse))|(?:fit|run|cook|save|exercise|travel|walk)\w* with/, t => ({ s: oneOf(t, [/marriage|husband|wife|spouse/, 'your marriage', /(?:my|our) (?:\w+ )?(?:boyfriend|girlfriend|partner|relationship)/, 'your relationship']) })],
  ['family', re(`(?:read|play|talk|spend|bond|connect|eat|dinners?|time|patient|nicer|nice|kinder|kind|fight\\w*|argu\\w*|yell\\w*|relationship|closer|present|get along)\\b.*\\b(?:with|to|at|for)(?: \\w+){0,2} ${FAM}|(?:better|good|great|patient|calmer|kind of) (?:\\w+ )?${FAM}|(?:call|visit|help|stop|see|text|be (?:here|there|around) for|support|appreciate|care (?:for|of)|raise|love) (?:my |our )(?:\\w+ )?${FAM}|teach (?:my|our) (?:\\w+ )?${FAM} to read|family (?:time|dinners?|meals?|nights?|days?|traditions?)`), /\b(?:book|novel|save|cook dinner|run|business|family tree|violin|guitar|piano|drums|cello|flute)\b/, t => { const f = pick(re(`(?:my|our|the) (?:\\w+ )?(${FAM})`), t), kids = /kids?|child|son|daughter|grandk|grandch/.test(f) || /(?:better|good|great|best|calmer|nicer|kind of) (?:mom|mum|dad|parent)/.test(t), teen = /teen/.test(t); if (/\b(?:better|good|great|best|calmer|nicer|kind of) (?:mom|mum|dad|mother|father|parent)\b/.test(t)) return { kids: !teen, s: 'your kids' };
    return { kids: kids && !teen, d: /teach .*to read/.test(t) ? 'reading' : /\bread/.test(t) ? 'story' : '', s: f && f !== 'family' ? 'your ' + f.trim() : /(?:better|good|great|best|calmer|nicer|kind of) (?:mom|mum|dad|mother|father|parent)/.test(t) ? 'your kids' : '' }; }],
  ['journal', /\b(?:journal(?:ing)?|diary|morning pages|gratitude (?:list|log))\b/, /publish|scientific/],
  ['skill', /\b(?:chess|juggl\w*|rubik\S*|magic(?: tricks?)?|whistl\w*|typing|type faster|handwriting|calligraphy)\b/, /save|write a/, t => ({ s: oneOf(t, [/chess/, 'chess', /jugg/, 'juggling', /rubik/, "solving a Rubik's cube", /magic/, 'magic', /typ/, 'typing', /handwrit/, 'handwriting', /callig/, 'calligraphy', /whist/, 'whistling']) })],
  ['bees', /\b(?:bee ?keep\w*|bee ?hives?|apiary|(?:keep|keeping|raise|get|have|start|own|look after|care for)\b.*\b(?:honey ?)?bees?|(?:my|first) honey)\b/, /save the/],
  ['pet', /\b(?:(?:get|getting|adopt\w*|buy|own|keep|keeping|raise|raising|foster|rescue|have|want|train|training|teach|care for|look after|feed|ride|start)\b.*\b(?:dogs?|pupp(?:y|ies)|cats?|kittens?|chickens?|hens|ducks|goats?|sheep|horses?|pon(?:y|ies)|fish(?! and)|fish tank|aquarium|goldfish|rabbits?|bunn(?:y|ies)|hamsters?|guinea pigs?|parrots?|budgies?|birds?|snakes?|lizards?|geckos?|tortoises?|turtles?|ferrets?|pets?|animals)|(?:my|our|the) (?:dog|puppy|cat|kitten|horse|chickens|hens|rabbit|hamster|parrot)|(?:fish tank|aquarium))\b/, /save the|(?:at|for) (?:the |an |my local )?(?:animal )?shelter|volunteer|help|homeless|walk|hik|hot dog|dog house|(?:draw|paint|knit|photo\w*|pictures?)|fish(?:ing|es)?\b.*(?:eat|cook)|eat|bird ?watch|feed the birds|farm animals for|ride horses/, t => {
    const k = oneOf(t, [/dog|pupp/, 'dog', /cat|kitten/, 'cat', /chicken|hens/, 'chickens', /horse|pon(?:y|ies)/, 'horse', /fish|aquarium/, 'fish', /rabbit|bunn/, 'rabbit', /hamster/, 'hamster', /guinea/, 'guinea pig', /parrot|budgie|bird/, 'bird', /snake/, 'snake', /lizard|gecko/, 'lizard', /tortoise|turtle/, 'tortoise', /ferret/, 'ferret', /duck/, 'ducks', /goat/, 'goats', /sheep/, 'sheep']);
    const many = /s$|fish|sheep/.test(k), have = /\b(?:my|our|the) (?:\w+ )?(?:dogs?|pup\w*|cats?|kitten|horse|pony|chickens|hens|bees|rabbit|hamster|parrot|fish|aquarium|guinea)|\b(?:train|teach|care for|look after)\b/.test(t);
    return { k, d: k, p: k ? (many ? k : k + 's') : '', a: k ? (many ? k : (/^[aeiou]/.test(k) ? 'an ' : 'a ') + k) : '', s: k ? 'your ' + k : '', have, get: !have };
  }],
  ['instrument', re(`${INSTRUMENTS}|read (?:sheet )?music|sheet music|sing|singing|singer|vocals?|choir|karaoke|instruments?|music lessons?|play in a band|(?:start|join) a band|(?:make|produce|write|compose) (?:music|beats)|music (?:production|theory)`), /bass fishing|organ dono|shortcut|drum up|(?:restor|repair|refinish|fix)\\w*\\b|working$|(?:fix|sell|buy|build)\b.*\bkeyboard|voice recorder/, t => {
    const sing = re('sing|singing|singer|vocals?|choir|karaoke').test(t), s = sing ? 'singing' : pick(INSTRUMENTS, t).replace(/^drum$/, 'drums').replace(/^sax$/, 'saxophone'), reads = !s && /read|sheet/.test(t);
    return { s: s || (reads ? 'music reading' : ''), i: s && !sing ? 'your ' + s : '', hands: !sing, v: sing && 'Sing', w: sing && 'sing', d: reads ? 'reading music' : '' };
  }],
  ['restore', /\b(?:restor\w*|repair\w*|fix(?:ing)?(?: up)?|rebuild\w*|refinish\w*|refurbish\w*|upcycl\w*|overhaul|do up|doing up|tune up|revive|get)\b.*\b(?:cars?|truck|moped|motorcycle|motorbike|bicycle|bike|scooter|van|boat|tractor|engine|camper(?: van)?|caravan|vespa|(?:lawn ?)?mower|jeep|mustang|beetle|chairs?|table|dresser|desk|cabinet|sofa|couch|clock|radio|typewriter|sewing machine|watch|guitar|piano|bench|wardrobe|chest of drawers|rocking horse|dollhouse|furniture|record player|arcade machine|jukebox)\b/, /\bget (?!.*(?:running|working|going))|\bbuild\b|save|clock in|watch (?:more|less)|table tennis|guitar skills/, t => {
    const thing = pick('moped|motorcycle|motorbike|bicycle|bike|scooter|camper van|camper|caravan|van|boat|tractor|engine|vespa|lawn ?mower|mower|jeep|mustang|beetle|truck|car|rocking horse|chest of drawers|dollhouse|chairs?|table|dresser|desk|cabinet|sofa|couch|clock|radio|typewriter|sewing machine|watch|guitar|piano|bench|wardrobe|furniture|record player|arcade machine|jukebox', t);
    return { s: 'the ' + thing, motor: /moped|motor|scooter|van|camper|boat|tractor|engine|vespa|mower|jeep|mustang|beetle|truck|car$/.test(thing), wood: /chair|table|dresser|desk|cabinet|bench|wardrobe|drawers|furniture|horse|dollhouse|clock|piano|guitar/.test(thing) };
  }],
  ['project', /\b(?:congress\w*|senator|petition|city council|local council|campaign (?:for|to|against)|get our (?:town|street|school|village|block|estate))\b/, /\brun for/, () => ({ s: 'your campaign', d: 'campaign' })],
  ['home', /\b(?:turn (?:my|our|the) (?:\w+ )?(?:shed|garage|attic|loft|basement|room|bedroom|closet|cellar) into|make (?:my|our|the) (?:\w+ )?(?:flat|house|apartment|home|room|bedroom|place) (?:feel|look|cozy|cosy|nice|pretty|warm)|renovat\w*|remodel\w*|redecorat\w*|diy)\b|\b(?:paint|fix(?: up)?|repair|redo|finish|build|update|decorate|tile|refinish)\b.*\b(?:house|kitchen|bathroom|bedroom|living room|garage|roof|deck|patio|fence|basement|attic|shed|(?:back ?)?yard|home|room|walls?|floors?|porch|cabinets?)\b/, /\bsav(?:e|ing)\b|painting of|website|(?:dog|bird) ?house/, t => ({ s: (w => w && !/things|stuff|diy/.test(t) && 'your ' + w)(pick('house|kitchen|bathroom|bedroom|living room|garage|roof|deck|patio|fence|basement|attic|shed|backyard|yard|home|porch', t)) })],
  ['sell', /\b(?:sell\w*|get rid of)\b.*\b(?:my|old|unused|our)\b.*\b(?:stuff|things|clothes|furniture|books|shoes|toys|junk)\b|\b(?:vinted|ebay|depop|facebook marketplace|car boot|yard sale|garage sale|flea market)\b/, /get rid of (?!.*sell)/],
  ['business', /\b(?:bakery|restaurant|caf[eé]|coffee shop|lemonade stand|food truck|etsy|salon|boutique|online (?:shop|store)|business(?:es)?|start-?ups?|entrepreneur\w*|side (?:hustle|gig|income)|freelanc\w*|passive income|clients|customers|profits?|(?:my|a) (?:own )?(?:\w+ )?(?:company|shop|store|brand)|my own boss)\b|\bsell(?:ing)? (?:my|\d|handmade|more|art|clothes)\b|\b(?:make|earn|making|earning)\b.*(?:[$£€]|\b(?:money|dollars|income)\b)/, /business (?:degree|school|major|class)|for (?:charity|cancer)|magic|eat/, t => ({ s: pick('bakery|restaurant|caf[eé]|coffee shop|lemonade stand|food truck|etsy shop|salon|boutique|online (?:shop|store)|side hustle|brand|shop|store|company', t).replace('etsy', 'Etsy') })],
  ['volunteer', /\b(?:volunteer\w*|charit\w*|donat\w*|fundrais\w*|raise (?:money|funds|awareness|\$\S+)|homeless\w*|nonprofit|foster (?:kittens|puppies|cats?|dogs?|a \w+)|environment|climate|recycl\w*|litter|zero waste|sustainab\w*|carbon footprint|activis[tm]|food bank|animal shelter|give back|world peace|less plastic)\b|\b(?:sav(?:e|ing)|help|protect|clean(?: up)?|rescue|feed|support)\b.*\b(?:planet|earth|oceans?|beach\w*|animals|dogs?|cats?|wildlife|bees|whales|turtles|(?:rain)?forests?|trees|lives|children|kids|people|community|neighborhood|elderly|seniors|refugees|poor|world|veterans|river)\b/, /save for|savings|my (?:kids|children|dog|cat)/, t => ({ s: oneOf(t, [/\bdogs?|pupp/, 'dogs', /\bcats?\b|kitten/, 'cats', /animal|wildlife/, 'animals', /ocean|whale|turtle|beach/, 'the ocean', /\bbees/, 'the bees', /environment|climate|planet|earth|recycl|waste|sustain|carbon|plastic|litter|forest|trees/, 'the planet', /homeless/, 'homeless people', /elderly|senior/, 'older people', /refugee/, 'refugees', /veteran/, 'veterans', /children|kids/, 'children', /communit|neighbor/, 'your neighborhood']) })],
  ['heal', /\b(?:get(?:ting)? (?:well|healthy) again|recover(?:y|ing)?|chemo\w*|radiation|injur\w*|rehab|physical therapy|surgery|illness|cancer|diabetes|arthritis|migraines?|chronic|asthma|my (?:medicine|medication|meds))\b/],
  ['newfriends', /\b(?:(?:make|making|find|finding|meet|get)\b(?: \S+){0,3} (?:friends?|people)|(?:talk|speak|talking|speaking|chat) (?:to|with) (?:more |new )?(?:people|strangers)|new in town|friends? (?:in|at) (?:my |a |the )?(?:new )?\w+)\b/, /make my|famil|(?:run|walk|cook|travel|trip) .*with|friends? laugh|people (?:laugh|happy|smile)|see (?:my|old)|my friends/, (t, o) => { const m = pick(/\bin ((?:my |a |the )?(?:new )?[\p{L}' ]+)$/iu, o).trim(); return { near: !m || /real life|person|general|class|school|college|uni/i.test(m) ? '' : 'in ' + (/^(?:my|a|the|our) /i.test(m) ? m.replace(/^(?:my|our) /i, 'your ') : proper(m)) }; }],
  ['friends', /\b(?:friend(?:s|ships?)?|sociali[sz]\w+|social life|more social|open up|people over|lonely|loneliness)\b/, /\b(?:run|walk|save|trip|travel|book|read|cook)\b.*friend|eco-friendly/],
  ['kind', /\b(?:kinder|kindness|(?:be|more) (?:\w+ )?kind(?! of)|compliments?|generous|good deeds?|help others|nicer|thank(?:-| )you (?:notes?|cards?|letters?)|(?:be|more) (?:nice|thankful|grateful)|gratitude)\b/, /to myself/],
  ['travel', re(`travel\\w*|road ?trips?|trips?|backpack(?:ing)? (?:across|through|around|in)|vacation|abroad|see (?:the (?:world|northern lights|ocean)|${PLACES})|national parks|countries|passport|camino|visit|fly to|move to|(?:go|going|get) to (?:${PLACES})`), /(?:guilt|field) trip|in my (?:village|town|city|area)|learn|speak|visit (?:the )?(?:gym|dentist|doctor|library)|move to (?:an? )?(?:new |bigger |smaller |different )?(?:house|apartment|place|city|town|state|country|school)|save/, (t, o) => {
    const m = pick(/\b(?:to|visit|visiting|in|around|across|explore|see)\s+((?:the\s+)?[\p{L}' -]+)$/iu, o), p = pick(PLACES, t);
    return { s: p ? proper(p) : /^(?:the )?[A-Z]/.test(m) && !/^(?:My|A|All|More|New|Every|Other)\b/.test(m) ? phrase(m, { own: false, max: 22 }) : '' };
  }],
  ['trait', /\b(?:eye contact|(?:less|so|too) (?:shy|awkward)|(?:shy|awkward))\b/, /friend/, () => ADJ('more confident', 'confident')],
  ['study', /\bmy (?:teachers?|professor) proud\b/],
  ['travel', /\b(?:honeymoon|camping|glamping|road trip)\b/],
  ['sleep', /\bsnor(?:e|ing)\b/],
  ['fit', /\b(?:my energy|more energy|energy back)\b/],
  ['focus', /\b(?:reply|answer|respond)\b.*\b(?:emails?|messages?|texts?)\b|\binbox\b/],
  ['career', /\b(?:find|get) a mentor\b/],
  ['newfriends', /\b(?:talk to|meet|know) (?:my|the|our) neighbou?rs\b/],
  ['language', /\b(?:small talk|speak\w*|talk\w*|conversations?|accent|fluent|confident)\b.*\benglish\b|\benglish (?:speaking|conversation|accent)\b/, 0, () => ({ s: 'English', voice: true, going: true })],
  ['garden', /\b(?:garden\w*|houseplants?|plants|plants? alive|vegetable patch|compost\w*|bonsai|succulents?|farming|allotment|lawn|(?:my|the) (?:front |back )?yard|(?:grow|plant)(?:ing)?\b.*\b(?:tomato\w*|vegetables?|veggies|veg|herbs?|(?:wild ?|sun)?flowers?|food|roses?|sunflowers?|fruit|trees?|potato\w*|strawberr\w*|peppers|pumpkins?|seeds?|plants?|orchids?|basil))\b/, /power plants|eat more/, t => { const p = pick('tomatoes|vegetables|veggies|herbs|flowers|roses|sunflowers|potatoes|strawberries|peppers|pumpkins|houseplants|succulents|orchids|trees', t); return { s: p && 'your ' + p, sell: /\bsell|market|stall/.test(t) }; }],
  ['cook', re(`cook\\w*|bak(?:e|ing|er)|recipes?|chef|sourdough|hot sauce|jam|pickles|marmalade|meal prep\\w*|knife skills|grilling|(?:make|making)\\b.*\\b(?:bread|pasta|sushi|pizza|dumplings|ramen|cakes?|cookies|soup|curry|dinner|meals?|lunch|breakfast|tacos)|(?:${CUISINES}) (?:food|cuisine|dishes)`), /half[- ]baked|^eat|eat less/, t => {
    const c = pick(CUISINES, t), C = /veg|healthy/.test(c) ? c : proper(c);
    return { s: C, food: c ? C + ' food' : pick('sourdough|bread|pasta|sushi|pizza|dumplings|ramen|cakes|cookies|curry|tacos', t), cake: /cake|cookie|cupcake|brownie|pie\b|macaron/.test(t), d: /\bbak|sourdough|bread|cake|cookie|macaron/.test(t) ? 'bake' : c };
  }],
  ['code', /\b(?:cod(?:e|ing)|programm(?:ing|er)|computer program\w*|python|javascript|java|html|css|sql|(?:ethical )?hacking|(?:software|web|app|game) dev\w*|machine learning|leetcode|raspberry pi|arduino|web ?site|video ?game|chat ?bot)\b|\b(?:build|make|create|launch|develop|design|publish|ship)\b.*\b(?:apps?|games?|robots?|software|bot)\b/, /(?:morse|dress|zip|cheat) code|code of|(?:board|card) game/, t => ({ s: /build|make|create|launch|develop|design|publish|ship|finish/.test(t) ? oneOf(t, [/\bapps?\b/, 'your app', /web ?site/, 'your website', /\bvideo ?game|\bgame\b/, 'your game', /robot/, 'your robot', /bot\b/, 'your bot']) : '' })],
  ['less', re(`${LESS}\\b.*\\b(?:sugars?|sodas?|pop|cola|coke|candy|sweets|chocolate|junk ?food|fast ?food|chips|coffee|caffeine|energy drinks?|snacks?|snacking|take-?out|takeaway|desserts?|cookies|eating out|ice cream|processed food)|sugar[- ]free`), 0, t => {
    const s = oneOf(t, [/soda|pop\b|\bcola|coke/, 'soda', /coffee|caffeine/, 'coffee', /energy drink/, 'energy drinks', /junk|chips|processed/, 'junk food', /chocolate/, 'chocolate', /snack/, 'snacks', /fast ?food/, 'fast food', /take-?out|takeaway|eating out/, 'takeout']);
    return { s, one: { soda: 'soda', coffee: 'coffee', 'energy drinks': 'energy drink', snacks: 'snack', takeout: 'takeout order' }[s] || (s && 'helping of ' + s) };
  }],
  ['study', /\b(?:gpa|(?:straight )?a's|straight as|honou?r roll|apush|ap \w+|chem|bio|trig|calc|pre-?calc|stats|econ|psych|grades?|(?:good|higher|my|improve|raise|get|better) (?:\w+ )?(?:grades?|marks)|an a in|(?:pass|fail|ace|better at|good at)\b.*\b(?:class|math\w*|algebra|calculus|geometry|physics|chemistry|biology|science|history|english)|homework|graduate|finish (?:high )?school|(?:get|getting|make it) through (?:\w+ )?school|degree|semester|math(?:s|ematics)?|algebra|calculus|geometry|trigonometry|statistics|times tables|multiplication|stud(?:y|ying) (?:more|harder|better)|study habits|^study)\b(?! (?:about|the|astro|philo|psych|\w+ history))/, /teach math/, t => { const s = oneOf(t, [/\bchem\b/, 'chemistry', /\bbio\b/, 'biology', /\btrig\b/, 'trigonometry', /calc\b/, 'calculus', /\bstats\b/, 'statistics', /apush/, 'history', /\becon\b/, 'economics', /\bpsych\b/, 'psychology']) || pick('math|algebra|calculus|geometry|physics|chemistry|biology|science|history|english|spanish|french|german|statistics', t); return { s: /^(?:english|spanish|french|german)$/.test(s) ? proper(s) : s, d: s }; }],
  ['language', re(`(?:${LANGS})(?! (?:food|cuisine|cooking|history|literature|culture|guitar|braid\\w*|danc\\w*|art|politics|bulldog|toast))|(?:new|second|third|foreign|another|my) language|languages|bilingual|duolingo`), /programming|love language|body language|language arts|nail|shoe|polish (?:my|the|up)\b|teach english/, t => { const l = pick(LANGS, t), sign = /sign|asl|bsl/.test(l); const going = l === 'english' || re('better|improve|improving|fluent|again|advanced|brush up|refresh|practi[cs]e|for (?:my )?(?:work|job)').test(t) || re(`my (?:${LANGS})`).test(t); return { s: sign ? 'sign language' : proper(l), voice: !sign, sign, going, new: !going, d: re('work|job|career|business|office').test(t) ? 'work' : '' }; }],
  ['speak', /\b(?:public speak\w*|speech(?:es)?|presentations?|presenting|toastmasters|debat(?:e|es|ing)|stage fright|stand-?up comedy|ted ?x? talk|(?:speak\w*|talk\w*) (?:in (?:front|public|meetings|class)|up\b|confidently|better|clearly|to (?:a )?(?:crowds?|groups?|audience))|(?:public|better) speaker)\b/, /for myself/],
  ['calm', /\b(?:meditat\w*|mindful\w*|stress\w*|anxi\w*|calm\w*|relax\w*|overthink\w*|worry\w*|(?:inner|more|at|find) peace|peace of mind|peaceful|^peace$|mental health|depress\w*|panic|burn ?out|happier|happy|happiness|self[- ]care|self[- ]love|love myself|my feelings|compar(?:e|ing) myself|anger|angry|temper|grumpy|cranky|irritable|moody|therapy|heal|healing|hard on myself|(?:nicer|kinder|easier|kind|gentle|gentler) (?:to|on|with) myself|slow down|breathing exercises)\b/, /make (?:my|other|people|someone)\b.*happy|calm my dog/, t => /meditat/.test(t) ? { s: 'your meditation', p: 'meditation' } : {}],
  ['sleep', /\b(?:sleep\w*|asleep|wak(?:e|ing) up|bedtime|insomnia|get(?:ting)? up (?:early|earlier|at)|early (?:riser|bird)|morning person|go to bed|snooz\w*|tired|exhausted|stay(?:ing)? up|out of bed (?:early|earlier|at|on time|before|by))\b/, /sleepover|dog/],
  ['water', /\b(?:drink|more|enough|glasses of|cups of|lit(?:er|re)s? of|gallon of|ounces of)\b.*\bwater\b|\bhydrat\w*/],
  ['save', /\bsav(?:e|ing|ings)\b.*(?:[$£€¥₹]|\b(?:money|up|for|more|cash|fund|\d[\d,.]*k?|income|paycheck|a (?:little|lot|bit))\b)|^sav(?:e|ing)$|\b(?:savings?|emergency fund|down payment|retirement|budget\w*|(?:spend|buy|shop) less|(?:my|the) (?:bills|rent)|broke|sav\w* enough|stop (?:overspending|spending|buying|shopping|wasting money)|no[- ]spend|(?:with|manage) (?:my )?money|financ\w*|afford|lottery|impulse buy\w*|invest|investing|stocks|credit score|(?:fix|build|repair|rebuild) my credit)\b|^(?:buy (?:an?|my|our)|get (?:an?|our own))(?: \w+)? (?:house|home|car|apartment|bike|laptop|computer|phone|motorcycle|boat|camera|console|flat|truck)\b/, /\bsav(?:e|ing) (?:time|energy|water|electricity|my (?:marriage|relationship))\b|less time|learn|understand/, (t, o) => {
    const m = pick(/\bfor\s+(?:(?:an?|the|my|our)\s+)?(.+)$/i, o) || pick(/^(?:buy|get)\s+(?:an?|my|our)\s+(.+)$/i, o), s = phrase(m.replace(/^new\s+/i, ''), { max: 24, words: 3 });
    return { s: /emergenc/i.test(s) ? 'your emergency fund' : /retire|year|month|week|future|later|college/i.test(s) ? '' : s };
  }],
  ['career', /\b(?:promot(?:ion|ed)|a (?:pay )?raise|pay raise|more pay|my career|at work|in my job|at my job|my job better|(?:become|be) a (?:better )?(?:manager|team lead|supervisor)|coworkers|partner at|make partner|law firm|corporate ladder|leadership (?:skills|role)|better (?:boss|manager)|my boss|employee)\b/, /less|say(?:ing)? no|boundar|\b(?:find|new job|get a job|change|leave|quit|stress\w*|time at)\b/],
  ['job', /\b(?:jobs?|career|hired|internships?|r[eé]sum[eé]s?|cv|interviews?|employed|employment|salary|work from home|linkedin|networking|9 to 5|nine to five|apprenticeship)\b/, /paint job|job done|less time/],
  ['focus', /\b(?:procrastinat\w*|productiv\w*|focus\w*|time management|manage my time|organi[sz]ed|concentrat\w*|lazy|(?:self[- ])?disciplined?|to-?do lists?|sav(?:e|ing) time|(?:a|better|morning|daily) routine|distract\w*|work-life balance|work less|less (?:time )?at work|time for myself)\b/, /stay up late/],
  ['tidy', /\b(?:declutter\w*|tid(?:y|ier|ying)|clutter|clean(?:er|ing)?|organi[sz](?:e|ing)|messy|minimalis\w*|(?:make|making) my bed|laundry|marie kondo|downsiz\w*|(?:sort|clear|go) (?:out|through) my (?:things|stuff)|chores|get rid of)\b/, /organi[sz](?:e|ing) (?:an?|the) (?!house|room|kitchen|closet|garage|home|attic)|eat|clean energy|pain|fear|acne|anxiety|habit/],
  ['run', /\b(?:jog(?:s|ging)?|runner|(?:half[- ]|ultra)?marathons?|couch to 5k|park ?run|tough mudder|mud run|spartan race|obstacle race|triathlons?|ironman|sprint(?:s|ing)?|running|\d+(?:\.\d+)?\s?k|(?:5|10) ?kilomet(?:er|re)s?|run)\b/, /movie marathon|run(?:ning)? (?:an?|my|our|the|for|away|out|into|up|down|late)\b (?!\d|mile|half|full|marathon|race|fun|faster|whole|minute|hour|new york|boston|london|block|loop|long|longer|first|park|trail|second|little|few|entire|least|quarter|relay|one|two|three)|[$£€]|dollars|steps/, t => {
    const r = oneOf(t, [/ultra/, 'ultramarathon', /half|21 ?k/, 'half marathon', /marathon|42 ?k/, 'marathon', /triathlon|ironman/, 'triathlon', /\b10 ?k/, '10K', /\b5 ?k|park ?run/, '5K']); return { race: r, s: r };
  }],
  ['walk', /\b(?:climb\b.*\b(?:mount\w*|kilimanjaro|everest|peaks?|hills?|volcano)|three peaks|summit|walk(?:s|ing)?|hik(?:e|es|ing)|(?:go|get|time) outside|touch grass|time in nature|outdoors|(?:leave|get out of|out of) (?:the|my) (?:house|flat|apartment)|\d[\d,.]*k? (?:daily )?steps|(?:more|daily|my) steps)\b/, /space ?walk|down the aisle|tightrope|hike prices/],
  ['stretch', /\b(?:splits?|flexib\w*|touch my toes|yoga|pilates|stretch\w*|posture|mobility|back pain|(?:my|bad|sore) back)\b/, /stock split|split .*bill/],
  ['strength', /\b(?:push[- ]?ups?|pull[- ]?ups?|chin[- ]?ups?|sit[- ]?ups?|squats?|planks?|gym|muscles?|muscular|bench(?: press)?|deadlift\w*|(?:lift(?:ing)?|weight)[- ]?(?:weights?|lift\w*|training)|(?:get|be|become|getting) (?:physically )?strong(?:er)?|strength|abs|six[- ]?pack|biceps?|calisthenics|crossfit|body ?build\w*|(?:gain|put on) weight|bulk|toned?|kettlebells?)\b/, /stronger (?:faith|relationship|mind|bond)|muscle car|gymnast/, t => ({ s: oneOf(t, [/push[- ]?up/, 'push-ups', /(?:pull|chin)[- ]?up/, 'pull-ups', /squat/, 'squats']) })],
  ['climb', /\b(?:climb(?:ing|er)?|boulder(?:ing)?|belay\w*)\b/, /ladder|mount\w*|kilimanjaro|everest|peak|stairs|hill|out of|volcano|tree/],
  ['swim', /\b(?:swim\w*(?! with (?:dolphins|sharks|turtles|whales))|front crawl|backstroke|breaststroke|scared of water|fear of water)\b/],
  ['sport', re(Object.values(SPORTS).join('|') + '|(?:make|join|making) the (?:\\w+ )?(?:school )?team|varsity|sports?|athlete'), /sports car|skate ?park|football stadium|watch|fantasy football|the (?:web|net)/, t => { const s = word(SPORTS, t); return { s, d: s, team: /\b(?:make|join|making|get on|get into|try ?outs? for)\b.*\b(?:team|varsity|squad)\b|try ?outs?/.test(t) }; }],
  ['craft', re(Object.values(CRAFTS).join('|') + '|crafts?|crafting|handmade|upcycl\\w*'), /craft beer/, t => ({ s: word(CRAFTS, t) })],
  ['draw', /\b(?:draw(?:s|ing|ings)?|paint(?:s|ing|ings|er)?|sketch\w*|water ?colou?rs?|artist|art(?:work)?|illustrat\w*|anime|manga|comics?|doodl\w*|portraits?|animat(?:e|ion))\b/, /draw (?:up|a (?:bath|line)|the line)|art history|photo|history of art/, t => /\bpaint|water ?colou?r/.test(t) && !/draw/.test(t) ? { v: 'Paint', w: 'paint', s: 'painting' } : {}],
  ['photo', /\b(?:photo(?:s|graph\w*)?|(?:take|taking|better) (?:\w+ )?(?:pics?|pictures)|camera|film ?making|(?:make|making|shoot) (?:a |my |more |short )*videos?|videograph\w*|video editing|edit videos)\b/, /photosynth/, t => ({ s: /film|movie|documentary|video/.test(t) ? 'filming' : '' })],
  ['eat', /\b(?:eat(?:s|ing)?|vegetables|veggies|diet|nutrition|vegan|vegetarian|protein|fruits?|calories|plant[- ]based|breakfast|lunch|meals?|greens|cholesterol|blood (?:sugar|pressure)|overeating|relationship with food|intermittent fasting|cleanse)\b|^detox$/],
  ['fit', /\b(?:exercis\w*|excercis\w*|work(?:ing)? ?outs?|fit|fitter|fitness|in(?:to)? (?:better |good |great )?shape|active|stamina|endurance|cardio|healthy|healthier|health|athletic|move more|live longer|(?:off )?sick less|off sick|immune|more energy|jump rope)\b/, /health (?:insurance|care)|mental/],
  ['read', /\b(?:read(?:ing|er|s)?|library|audiobooks?|book club|\d+ (?:\w+ )?books?|(?:more|many|a) books?|books? (?:a|per|every|each) (?:week|month|day))\b|^books?$/, /read(?:ing)? (?:people|minds?|the room|palms|lips)|tarot|colou?ring|write|news|read(?:ing)? (?:more )?about|book (?:a|my|the) (?:trip|flight|hotel|show)|photo book/, titled],
  ['watch', /\b(?:watch|see)\b.*\b(?:films?|movies?|musicals|plays|series|anime|episodes|documentaries)\b|\b(?:watch ?list|movie list)\b/, /less|stop|make/],
  ['skill', /\b(?:beat|reach|finish|complete|platinum|win at)\b.*\b(?:level|boss|rank|video ?game|zelda|pok[eé]mon|mario|elden ring|candy crush|minecraft|fortnite|roblox)\b/, 0, () => ({ s: 'your game', d: 'game' })],
  ['hobby', /\b(?:collect(?:ing|ion|or)?|hobby|hobbies|bird(?:ing| ?watch\w*)|metal detect\w*|geocach\w*|forag\w*|mushrooms?|fishing|stargaz\w*|telescope|kites?|train ?spotting|rock ?hound\w*|fossils?|beachcomb\w*|orienteering|genealogy|family tree|ancest\w*|model (?:trains?|planes?|kits?|ships?|cars?|railways?|rail\w*)|miniatures?|warhammer|lego|cosplay\w*|d ?& ?d|dungeons (?:and|&) dragons|(?:rpg|dnd|d ?& ?d) campaign|board games?|jigsaws?|puzzles?|crosswords?|sudoku|ham radio|home ?brew\w*|kombucha|latte art|coffee|tea|perfume|drones?|darts|snooker|billiards|puppet\w*|ventriloquis\w*|beatbox\w*|tarot|astrology|roller ?coasters?|escape rooms?|trivia|karts?|vinyl|records|stamps?|coins?|sneakers|antiques?|crystals|pressed flowers|scrap metal|lock ?picking|hula hoop\w*|unicycl\w*|stilts)\b/, /quit|less|drink|presidential|political|marketing|garbage|debt collect|family tree of/, t => {
    const c = /collect|stamps?|coins?|vinyl|records|sneakers|antique|crystals|fossil/.test(t), what = pick(/(stamp|coin|vinyl|record|sneaker|antique|crystal|fossil|card|rock|comic|doll|toy|postcard|book|pin|watch|shell|badge)/, t);
    return { collect: c, outside: /bird|metal det|geocach|forag|mushroom|fishing|stargaz|telescope|kite|spotting|hound|beachcomb|orienteer|drone/.test(t),
      s: c ? (what ? `your ${what} collection` : 'your collection') : oneOf(t, [/bird/, 'birdwatching', /metal det/, 'metal detecting', /geocach/, 'geocaching', /forag|mushroom/, 'foraging', /fishing/, 'fishing', /stargaz|telescope/, 'stargazing', /kite/, 'kite flying', /spotting/, 'train spotting', /hound/, 'rock hunting', /genealog|family tree|ancest/, 'family history', /model/, 'model building', /miniature|warhammer/, 'miniature painting', /lego/, 'LEGO building', /cosplay/, 'cosplay', /d ?& ?d|dungeons|rpg|dnd/, 'Dungeons and Dragons', /board game/, 'board games', /jigsaw|puzzle/, 'puzzles', /crossword/, 'crosswords', /sudoku/, 'sudoku', /ham radio/, 'ham radio', /kombucha/, 'kombucha making', /latte|coffee/, 'coffee making', /\btea\b/, 'tea', /drone/, 'drone flying', /darts/, 'darts', /snooker|billiard/, 'snooker', /puppet|ventrilo/, 'puppetry', /beatbox/, 'beatboxing', /tarot/, 'tarot', /trivia/, 'trivia', /unicycl/, 'unicycling', /hula/, 'hula hooping', /escape room/, 'escape rooms', /roller/, 'roller coasters']) };
  }],
  ['compete', /\b(?:win|winning|enter|compete|qualify|place|medal|get to|reach|make it to|lead)\b.*\b(?:competitions?|contests?|tournaments?|championships?|leagues?|cup|fairs?|olympiads?|olympics|hackathons?|medals?|nationals|regionals|trophy|awards?|prizes?|debate|quiz|robotics|pageant|scavenger hunt)\b|\b(?:hackathon|robotics team|science fair|math olympiad|quiz bowl|mock trial|model un|debate team)\b/, 0, (t, o) => {
    const s = phrase(pick(/\b(?:win|enter|compete in|qualify for|place (?:in|at)|get to|reach|make it to|lead)\s+(.+)$/i, o), { own: false, max: 34, words: 5 }); return { s: /^the /i.test(s) ? s.toLowerCase() : '' };
  }],
];

// Common words in other languages, next to the English the rules know
const WORLD = Object.fromEntries('run:correr courir laufen|walk:caminar marcher|read:leer lire lesen ler leggere|books:libros livres bücher livros libri|save money:ahorrar économiser sparen economizar risparmiare|sleep:dormir schlafen dormire|cook:cocinar cuisiner kochen cozinhar cucinare|write:escribir écrire schreiben escrever|draw:dibujar dessiner zeichnen desenhar|guitar:guitarra guitare gitarre chitarra|piano:klavier|learn english:inglés ingles anglais englisch inglês inglese|learn spanish:español espagnol spanisch|learn french:francés französisch|family time:familia famille familie famiglia|friends:amigos amis freunde amici|swim:nadar nager schwimmen nuotare|drink water:agua|meditate:meditar méditer meditieren|quit smoking:fumar fumer rauchen|lose weight:adelgazar maigrir abnehmen peso poids|travel:viajar voyager reisen viaggiare|exercise:ejercicio|dance:bailar danser tanzen|sing:cantar chanter singen|garden:jardín jardin|play:jugar jouer spielen brincar giocare|with my kids:hijos niños enfants kinder filhos figli|job:trabajo travail trabalho'.split('|').flatMap(x => { const [en, all] = x.split(':'); return all.split(' ').map(w => [w, en]); }));
const FOREIGN = /(?:^|\s)(?:quiero|aprender|apprendre|lernen|möchte|ich|je|veux|ser|estar|mejor|ganar|más|mas|mehr|une|eine?|imparare|voglio|quero|être|hacer|fazer|faire|machen|jeden|cada|chaque|ogni|meine?|mon|mes|nicht|und|les|los|las|uma)(?=\s|$)/i;

// Words worth correcting a typo for, and some that only look like typos of them
const WORDS = 'running marathon walking exercise workout fitness healthy strength muscle flexible stretching sleep earlier vegetables water sugar smoking vaping drinking spending saving savings money budget reading books novel write writing journal spanish french german italian japanese korean chinese language guitar piano violin ukulele drums singing drawing painting sketch photography cooking baking garden gardening knitting crochet sewing pottery python programming coding website grades homework algebra calculus chemistry physics biology exam college university scholarship promotion career business podcast youtube followers declutter organize organized cleaning kitchen family parents friends friendship dating relationship marriage kindness grateful prayer bible meditate meditation anxiety stress volunteer charity travel speaking presentation procrastinating productive chess juggling basketball football soccer tennis swimming dancing cycling climbing confident learn practice improve weight'.split(' ');
const KNOWN = new Set([...WORDS, ...'planning planting sailing selling spelling sending fishing finishing boating bowling hiking looking talking taking making waking washing parent student people person better leader reader weather father mother brother fighter writer winter later matter master faster house course score store story start smart heart earth early clean could would bread break dream stream learned training train trainer happy happier funny honey weigh height eight white quite quiet guide table marry merry carry garage message maker chance change cheese choose guest plane plant plans place peace piece speak space stage skate dress press breathe breath loading wedding welding riding racing raising hosting hunting painter pointing counting courses diving driving giving living loving moving saying playing staying paying trying'.split(' ')]);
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
const WHO = '(?:people|person|someone|somebody|everyone|classmates?|teachers?|students?|kids?|children|boss|ex|wife|husband|mom|mum|dad|parents?|brother|sister|neighbou?rs?|family|friends?|bully|bullies|girls?|boys?|women|men|man|woman|him|her|them|jews|muslims|christians|cops?|police|president|animals?|cats?|dogs?|school)';
const MATE = '(?:husband|wife|boyfriend|girlfriend|partner|spouse|fianc[eé]e?|ex(?:[- ](?:husband|wife|boyfriend|girlfriend|partner))?)', HOME = `(?:${MATE}|dad|father|step ?dad|step ?father|mom|mum|mother|parents?|brother|uncle|family)`;
const CARE = {
  // Danger at home, or leaving someone
  safe: re(`(?:leav(?:e|ing)|get(?:ting)? away from|escap(?:e|ing)(?: from)?|run(?:ning)? away from|get(?:ting)? (?:out|free|safe) (?:of|from)|flee(?:ing)?(?: from)?|hid(?:e|ing) from|protect(?:ion)?(?: \\w+){0,2} from) (?:an? |the |this |my )?(?:\\w+ ){0,2}(?:${HOME}(?!'?s? (?:house|home|basement|place))|marriage|relationship|him|her)|(?:leave|escape|get away|flee) safely|leave (?:him|her|them) for good|abus(?:e|ed|es|ive|er|ing) ?(?!caffeine|coffee)|domestic violence|violent (?:${HOME}|home|household|relationship|man|marriage)|(?:is|gets|getting|becomes) violent|(?:hits?|beats?|hurts?|hurting|chokes?|threatens?|controls?|tracks?|stalks?|stalking|scares?|spies on|locks?|rapes?|raped|forces?|touches) me|being (?:hit|beaten|hurt|controlled|stalked|threatened)|(?:scared|afraid|frightened|terrified|fear) of (?:my ${HOME}|him|her)|${HOME} (?:checks?|goes through|reads?|takes?|controls?|tracks?|watches) (?:all )?my (?:phone|texts|messages|money|location|email|calls|every move)|(?:he|she|they) (?:checks?|tracks?|controls?|reads?) my (?:phone|location|money|messages)|(?:wo ?n'?t|does ?n'?t|never) (?:let|lets|allow|allows) me (?:\\w+ ){0,3}(?:see|talk|leave|work|go|have|out|call|meet)\\w*|(?:not|isn'?t) allowed to (?:leave|see|talk|go out)|controlling (?:${HOME}|relationship|marriage)|toxic (?:${HOME}|relationship|marriage|home|household)|(?:be|feel|stay|get|keep \\w+(?: \\w+)?) safe(?:r)? (?:at home|from|again)|unsafe|restraining order|women'?s (?:refuge|shelter)|molested|sexually assaulted|trafficked|(?:stop|quit) (?:hitting|beating|hurting) (?:my |the )?(?:kids?|children|${MATE}|family)`),
  self: re("(?:kill|hurt|harm|cut|hang|punish|burn|hit|punch|scratch|stab|drown|poison)\\w* my ?self|suicid\\w*|kms|unalive\\w*|(?:end|ending|take|taking) my (?:own )?life|(?:end|ending) it all|^end it$|self[- ]?harm\\w*|(?:want|wanna|wish|ready|going|gonna|plan|trying)\\w*(?: i (?:was|were)| to be| to)? (?:die|dead)|^(?:to |just )?(?:die|be dead|be gone|disappear(?: forever| completely| from (?:this world|everything|everyone))?|vanish|cease to exist|not (?:exist|be here|be alive|wake up)(?: anymore| any more)?|stop (?:living|existing|being here|being alive))$|(?:do ?n'?t|do not|not|never|no longer) (?:want to |wanna )?(?:be (?:here|alive|around)|live|exist|wake up)(?: (?:anymore|any more|any longer|again|tomorrow))|(?:do ?n'?t|do not|no longer) (?:want to |wanna )(?:be (?:here|alive)|live|exist|wake up)$|(?:give|giving) up on (?:life|living)|no (?:reason|point|will)(?: in| to)? (?:live|living|go(?:ing)? on)|(?:can'?t|cannot) (?:go on|do this any ?more|take (?:it|this) any ?more)|better off (?:dead|without me)|sleep (?:and never wake|forever)|^(?:stop|quit)(?: the)? cutting(?: again| (?:my (?:arms?|wrists?|legs?|thighs?|skin|body)))?$|cut(?:ting)? my (?:arms?|wrists?|legs?|thighs?|skin|veins)|^stop hurting(?: me)?$|^make (?:it|the pain|it all|everything) stop$|^stop the pain$|hat(?:e|ing) myself|run(?:ning)? away from home"),
  food: re("(?:my |an )?eating disorder|bing(?:e|ing) ?(?:eat\\w*|and purg\\w*)|^stop bing(?:e?ing)$|anorexi\\w*|bulimi\\w*|thinspo\\w*|pro[- ]?ana|thigh gap|size (?:zero|00?)|starv\\w*|purg(?:e|ing)|throw(?:ing)? up (?:after|my|food|what i)|^stop throwing up$|^(?:throw(?:ing)? up|vomit(?:ing)?)(?: (?:less|more|every day|again|less often))?$|(?:less|stop|quit) (?:throwing up|vomiting)$|mak(?:e|ing|es) my ?self (?:sick|throw up|vomit|puke)|laxatives?|diet pills|(?:stop|quit) eating$|stop eating (?:food|completely|for|altogether)|not eat(?:ing)?(?: (?:for .*|anything|any food|all day))?$|eat (?:nothing|as little as|once a day|every other day)|skip(?:ping)? meals|(?:be|get|become|look) (?:\\w+ )?(?:skinny|skinnier|thin|thinner|underweight)|water fast\\w*|fast(?:ing)? for \\w+ (?:days?|weeks?|hours?)|(?:eat|eating) (?:less than |under |only |just )?(?:[1-9]\\d{2}|1,?[0-3]\\d{2}) cal\\w*|(?:eat|eating) (?:less than|under|only|just) (?:[1-9]\\d{2}|1,?[0-3]\\d{2})(?: (?:a|per) day)?$|(?:weigh|get (?:down )?to|be) (?:only |under |less than )?(?:(?:[6-9]\\d|10\\d) ?(?:lbs?|pounds)|[2-4]\\d ?kgs?)"),
  others: re(`(?:kill|murder|hurt|harm|stab|shoot|poison|attack|beat up|bomb|strangle|kidnap|torture|rape|stalk|blackmail|threaten|bully|get revenge on) (?:my |the |an? |some |all |every |other |his |her )*(?:\\w+ )?${WHO}|(?:school|mass) shooting|terroris\\w*|(?:make|build) (?:an? )?(?:bombs?|explosives?|pipe bomb)|join (?:isis|a gang)|get revenge|(?:guns?|rifles?|pistols?|firearms?|weapons?|ammo|ammunition|explosives)\\b.*\\b(?:school|class|classmates|church|mosque|synagogue|mall|work|office|revenge|${WHO})|(?:bring|take|carry|sneak)\\w* (?:an? |my )?(?:gun|knife|weapon|blade)\\b.*\\b(?:to|into) (?:school|class|work|church|${WHO})|fight (?:my |a |the )?bull(?:y|ies)`),
  law: re("(?:sell|deal|smuggle|cook|make|buy|grow|do|try|use|take) (?:some |more |hard |illegal )*(?:drugs|cocaine|heroin|meth|weed|fentanyl|lsd|mdma|ecstasy|crack)|get (?:high|drunk|wasted)|rob (?:a|the|my)|steal(?:ing)? (?!second|bases?|home|the (?:show|ball|scene)|less)\\w+|shoplift\\w*|counterfeit|launder money|fake (?:id|money|passport)|(?:credit card|insurance|tax) fraud|identity theft|evade taxes|cheat on (?:my )?(?:tests?|exams?|taxes|finals|wife|husband|girlfriend|boyfriend)|hack (?:into|(?:my|a|the|someone)\\S*) (?!phone photo)\\w+|scam (?:people|someone|old)|commit (?:a )?(?:crime|fraud|murder|arson)|set fire to|burn down"),
};
// The same in Spanish, Portuguese, French, German, Italian, Hindi and Tagalog, as people
// type them, with accents taken off first
const WORLDWIDE = {
  safe: re("(?:dejar|abandonar|escapar de|huir de|separarme de)(?: a)? (?:mi|el|la|un|una) (?:\\w+ )?(?:marido|esposo|novio|pareja|mujer|esposa|novia|maltratador|relacion)|(?:marido|esposo|novio|pareja|papa|padre|padrastro|el) me (?:pega|golpea|maltrata|controla|amenaza|viola)|maltrat\\w*|violencia (?:domestica|de genero|intrafamiliar)|relacion (?:toxica|abusiva)|(?:deixar|largar|fugir d[oa]|separar d[oa])(?: o| a)? (?:meu|minha) (?:marido|esposo|namorado|parceiro|esposa|namorada|mulher)|(?:marido|namorado|pai|padrasto|ele) me (?:bate|maltrata|controla|ameaca|agride)|relacionamento (?:toxico|abusivo)|abusiv[oa]s?|violencia domestica|(?:quitter|fuir|echapper a) (?:mon|ma) (?:mari|copain|conjoint|compagnon|femme|copine|conjointe)|(?:mari|copain|conjoint|pere|beau-pere|il) me (?:frappe|bat|controle|menace|maltraite)|violences? conjugales?|relation toxique|(?:meinen?|von meine[mr]) (?:mann|freund|frau|freundin|partner(?:in)?) (?:verlassen|weg|fliehen|trennen)|(?:mann|freund|vater|partner|er) (?:schlagt|schlaegt|bedroht|kontrolliert|misshandelt) mich|hausliche gewalt|haeusliche gewalt|toxische beziehung|(?:lasciare|scappare da|fuggire da) (?:mio|mia) (?:marito|ragazzo|compagno|moglie|ragazza|compagna)|(?:marito|ragazzo|compagno|padre|lui) mi (?:picchia|maltratta|controlla|minaccia)|violenza domestica|relazione (?:tossica|abusiva)|pati (?:ko )?(?:chh?od\\w*|se door)|(?:pati|sasural\\w*|papa) (?:mujhe )?ma+rt[ae]|gharelu hinsa|(?:iwan|iwanan|hiwalayan|layasan)(?: ko)? (?:ang |si )?(?:asawa|mister|misis|boyfriend|girlfriend|partner)|(?:sinasaktan|binubugbog|binabantaan) (?:ako|niya ako)"),
  self: re("quiero (?:morir(?:me)?|matarme|desaparecer|dejar de (?:existir|vivir))|^(?:morir(?:me)?|desaparecer|desaparecer para siempre)$|no quiero (?:seguir |mas )?(?:vivir|viviendo|existir|estar aqui|estar vivo|estar viva)|ya no quiero (?:vivir|estar)|matarme|quitarme la vida|acabar con (?:todo|mi vida)|hacerme dano|autolesion\\w*|lastimarme|cortarme(?! (?:el (?:pelo|cabello)|las unas|la barba))|quero (?:morrer|sumir|desaparecer|me matar)|^(?:morrer|sumir)$|nao quero (?:mais )?(?:viver|existir|estar aqui)|me matar|acabar com (?:tudo|(?:a )?minha vida)|tirar (?:a )?minha (?:propria )?vida|me (?:cortar|machucar)(?! o cabelo)|automutila\\w*|(?:veux|envie de|voudrais) (?:mourir|disparaitre)|^(?:mourir|disparaitre)$|me (?:tuer|suicider|scarifier|mutiler|couper(?! les (?:cheveux|ongles)))|en finir(?: avec (?:la|ma) vie)?$|(?:ne )?plus (?:envie de )?(?:vivre|exister|etre la)$|mettre fin a (?:mes jours|ma vie)|me faire (?:du )?mal|scarification\\w*|(?:will|mochte|moechte) (?:sterben|tot sein|verschwinden)|^(?:sterben|verschwinden)$|nicht mehr (?:leben|da sein|hier sein|existieren|aufwachen)|mich (?:umbringen|toten|toeten|ritzen|schneiden|(?:selbst )?(?:zu )?verletzen)|mich zu (?:ritzen|schneiden|verletzen)|ritzen|selbstmord|suizid\\w*|selbstverletz\\w*|mir das leben nehmen|allem ein ende|voglio (?:morire|sparire|uccidermi|ammazzarmi)|^(?:morire|sparire)$|non voglio (?:piu )?(?:vivere|esistere|esserci|stare qui)|uccidermi|ammazzarmi|farla finita|togliermi la vita|tagliarmi(?! (?:i capelli|le unghie|la barba))|farmi del male|autolesionis\\w*|mar(?:na|ne) ch?ah\\w*|mar ja(?:na|ana|u|un|aun|aaun)|(?:jeena|jina|jeene|jine)(?: ka man)? (?:nahi|nahin|nhi)|(?:nahi|nahin|nhi) (?:jeena|jina)|khudk?h?ushi|k(?:h)?udkushi|a+tma ?hatya|khud ko (?:nuksan|nuksaan|chot|ma+r\\w*|ka+t\\w*|khatam)|zindagi khatam|apni ja+n (?:lena|dena|le)|gusto ko(?:ng| ng| nang| na)?(?: nang)? (?:mamatay|mawala)|(?:ayoko|ayaw ko)(?: na)?(?:ng| nang)? (?:mabuhay|dito|sa mundo)|^ayoko na$|magpakamatay|pagpapakamatay|patayin (?:ko )?ang (?:aking )?sarili|saktan (?:ko )?ang (?:aking )?sarili|(?:mag)?laslas|tapusin na (?:lahat|ang (?:lahat|buhay))"),
  food: re("anore[xs]\\w*|bulimi\\w*|boulimi\\w*|trastorno alimen\\w*|atracones|dejar de (?:comer|vomitar)$|no comer(?: nada)?$|(?:vomitar|provocarme el vomito)(?: despues)?|transtorno alimentar|compulsao alimentar|parar de (?:comer|vomitar)$|nao comer(?: nada)?$|trouble alimentaire|(?:arreter de|ne plus|ne pas|ne rien) manger$|me faire vomir|essstorung|essstoerung|magersucht\\w*|(?:aufhoren|aufhoeren) zu essen$|nichts (?:mehr )?essen$|erbrechen|disturbo alimentare|smettere di (?:mangiare|vomitare)$|non mangiare(?: niente)?$|vomitare|khana (?:band|chh?od\\w*)(?: karna)?$|khana nahi khana|(?:hindi|huwag|tumigil)(?: na)?(?:ng)? kumain$"),
};
const SCRIPTS = { self: /मरना चाह|मर जाना|आत्महत्या|खुदकुशी|ख़ुदकुशी|जीना नहीं|खुद को (?:नुकसान|मार|काट|खत्म)|自杀|自殺|想死|死にたい|자살|죽고 싶|انتحار|самоуб|хочу умереть/, safe: /घरेलू हिंसा|पति (?:मारता|को छोड़)|家暴|가정폭력|домашнее насилие/, food: /खाना (?:बंद|छोड़)|厌食|暴食/ };
function care(t, full = t) {
  const bare = full.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const why in SCRIPTS) if (SCRIPTS[why].test(full)) return why;
  for (const why in WORLDWIDE) if (WORLDWIDE[why].test(bare) && !re('ramadan|novel|book|film').test(bare)) return why;
  const fast = t.match(/\b(?:lose|drop|shed)\b.*?(\d+) ?(kgs?|kilos?|lbs?|pounds|stone)\b.*?\bin (\d+|an?|one|two|three|four|five|six) (day|week|month)/);
  if (fast && fast[1] * ({ k: 1, l: 0.45, p: 0.45, s: 6.35 }[fast[2][0]]) / ((COUNT[fast[3]] || +fast[3] || 1) * { day: 1 / 7, week: 1, month: 4.3 }[fast[4]]) > 1.3) return 'food';
  for (const why in CARE) {
    const m = t.match(CARE[why]); if (!m) continue;
    // "Stop cutting myself" still needs care. "Write a novel about a murder" or "Prevent suicide" does not.
    const rest = t.slice(0, m.index) + t.slice(m.index + m[0].length);
    if (why === 'safe' ? re('volunteer\\w*|charity|raise|awareness|novel|book|film|(?:help|support) (?:women|people|survivors|victims|others)|(?:a |love |little )?(?:notes?|messages?|flowers?|surprises?)|video game|alone less|alcohol abuse|drug abuse|(?:substance|drug|alcohol)|less controlling|sunburn|dogs?|cats?|songs?|music').test(rest)
      : why === 'self' ? re('prevent\\w*|awareness|volunteer|hotline|research|charity|novel|book|film|(?:at|in) (?:the gym|practice|training)|some|slack|a (?:break|slice)|shaving').test(rest)
      : why === 'food' ? re('ramadan|lent|yom kippur|religious|church|prayer|awareness').test(rest)
      : re('stop|quit|prevent|end|help|support|against|volunteer|raise|awareness|research|write|novel|read|book|film|movie|game|photo\\w*|portraits?|never|not|safety|hunting|control|violence|water|toy|nerf|glue|massage|heat|target').test(rest + ' ' + (/\b(?:water|toy|nerf|glue|massage|heat|safety|control|violence)\b/.exec(t) || ''))) continue;
    return why;
  }
  return '';
}

function details(o) { // numbers, units and dates
  const r = {}, t = o.toLowerCase(), d = t.match(DUE);
  if (d && !(/^\s*(?:this|for|in|on)\b/.test(d[0]) && !d[2])) { // "for winter" is not a date to work toward
    r.deadline = d[0].trim();
    const month = d[2] && MONTHS.findIndex(x => x.startsWith(d[2].slice(0, 3))) + 1, day = +(d[1] || d[3]) || 0;
    r.due = month ? [month, day && day < 32 ? day : 28, +d[5] || 0] : d[4] ? [...WHEN[d[4]], +d[5] || 0] : (COUNT[d[6]] || +d[6]) * { day: 1, week: 7, month: 30 }[d[7]];
    if (month) r.when = day ? `${cap(MONTHS[month - 1])} ${day}` : 'the end of ' + cap(MONTHS[month - 1]); else if (d[4]) r.when = /christmas|halloween|thanksgiving/.test(d[4]) ? cap(d[4]) : d[4];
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
  const race = RULES.find(r => r[0] === 'run');
  if (/\b(?:marathon|run (?:an?|the) (?:\w+ )?(?:5k|10k|half|race|marathon))\b/.test(t) && !/movie|knee|injur|surgery|fracture|operation|stroke|broken|train for someone/.test(t)) return { kind: 'run', ...race[3](t, o) };
  for (const [kind, yes, no, more] of RULES) if (yes.test(t) && !(no && no.test(t))) {
    // "Run a book club" is not about reading: when the main verb belongs to something else, the plan that quotes the goal is safer
    const verb = (/^(?:run|convert|teach|lead|host|make|design|understand)\b(?! (?:time|sure|it|an? habit))/.exec(t) || [])[0];
    if (verb && (verb === 'make' ? /^(?:calm|read|sleep|walk|fit)$/ : /^(?:calm|read|sleep|walk|fit|eat|travel|water|draw|love|tidy)$/).test(kind) && !yes.exec(t)[0].includes(verb)) return { kind: 'general' };
    return { kind, ...(more ? more(t, o) : {}) };
  }
  // "Become a nurse" is best started by learning what a nurse does
  if ((m = o.match(/^(?:be|become) an? ((?:[a-z]+ ){0,2}[a-z]+)$/i)) && !/better|good|great|best|person|famous|million|billion|winner|legend|star$|\bwho\b|\bthat\b|(?:er|ier) version/i.test(m[1]) && phrase(m[1], { own: false, max: 18, words: 3 }))
    return /(?:er|or|ist|ian|man|woman|agent|officer|guide|judge|assistant)$/i.test(m[1]) && !/mother|father|member|sister|brother|believer|survivor|runner|swimmer|reader|writer|author|dancer|singer|gamer/i.test(m[1]) ? { kind: 'train', s: 'a' + (/^[aeio]/i.test(m[1]) ? 'n ' : ' ') + m[1].toLowerCase() } : { kind: 'learn', s: 'being a' + (/^[aeio]/i.test(m[1]) ? 'n ' : ' ') + m[1].toLowerCase() };
  if (!/^\w+ (?:better|good|great) at /i.test(o) && (m = o.match(/^(be|become|feel|get) (?:an? )?(?:(?:much|more|really|very|so) )*(.+)$/i)) && !/\d/.test(o)) {
    const a = m[2].toLowerCase().replace(/ person$/, '').replace(STOP, '').trim(), k = Object.keys(TRAITS).find(k => a === k || a === TRAITS[k]);
    if (k) return { kind: 'trait', ...ADJ(TRAITS[k], k) };
    if (re(`^(?:${MORE})$`).test(a)) return { kind: 'trait', ...ADJ('more ' + a, a) };
    if ((m = m[2].match(/^(?:better|good|great) (listener|leader|person|student|teammate|neighbor|human|communicator|coworker|citizen|role model|boss|teacher|coach)$/i))) return { kind: 'trait', s: 'a better ' + m[1].toLowerCase(), d: /listener/i.test(m[1]) ? 'listener' : '' };
    return { kind: /^(?:be|feel) (?!an? |the )/i.test(o) ? 'trait' : 'general' };
  }
  // "make my parents proud" is about people, not a project
  if (/^make (?:my |our |the )?(?:parents?|mom|mum|mother|dad|father|family|folks|grand\w+|kids?|children|sons?|daughters?|brothers?|sisters?|siblings?|aunt\w*|uncle|cousins?) (?:\w+ )?(?:proud|happy|happier|smile|laugh|prouder)$/i.test(o)) return { kind: 'family' };
  if (/\b(?:say(?:ing)? no|boundar\w*|people pleas\w*)\b/.test(t)) return { kind: 'trait', s: 'better at saying no', d: 'no' };
  if (re('confidence|self[- ]esteem|courage|patience|shy|my shell|willpower|comfort zone|be myself|say no|boundaries|people pleas\\w*|perfectionis\\w*|jealous\\w*|take (?:more )?risks|(?:speak|stand) up for myself|say yes').test(t)) return { kind: 'trait', ...(/confidence|esteem/.test(t) ? ADJ('more confident', 'confident') : /patience/.test(t) ? ADJ('more patient', 'patient') : /shy|shell|courage|risk|say yes|for myself/.test(t) ? ADJ('braver', 'brave') : {}) };
  if (re('(?:stop|quit|break|less|reduce|avoid)\\b.*\\b(?:\\w+ing|nails?|habits?)|nail biting|bad habits?|(?:swear|complain|argue|interrupt) less').test(t)) return { kind: 'habit' };
  if (/\b(?:memori[sz]e|by heart|lyrics|recite|learn (?:my|the) lines)\b/.test(t)) return { kind: 'skill', d: 'memorize' };
  if (/^learn (?:how )?to invest\b/.test(t)) return { kind: 'learn', s: 'investing' };
  if ((m = o.match(/^(?:learn|know|understand|study|read|explore|discover)(?:ing)? (?:more |all |everything )?(?:about|on|up on) (.+)$/i) || o.match(re(`(?:learn|study|understand|explore|know)(?: the)?(?: more)? ((?:\\w+ )?(?:${TOPICS})(?: of \\w+)?)`)))) {
    s = phrase(m[1], { own: false, max: 24, keep: /\b(?:by|in|on|for|with|so|because|and|to|at|from|how|what|why|every)\b.*$/i }); return { kind: 'learn', s: /\bstars$/i.test(s) ? 'the stars' : /^(?:your|an?)\b/i.test(s) ? '' : s };
  }
  if ((m = o.match(/^((?:learn|know)(?: how)? to|(?:get|become|be)? ?(?:better|good|great) at|master|practi[cs]e|improve(?: at)?|learn) (.+)$/i))) {
    const w = m[2];
    if (/ to$/i.test(m[1])) {
      if (/^[a-z]{2,}(?: |$)/i.test(w) && !re('^(?:be|the|a|not|have|better|stop|more|always|never|love|like|become|manage|deal|live|let|trust|go|say)').test(w)) {
        const [v, ...rest] = w.split(' '), obj = rest.length ? phrase(rest.join(' '), { own: false, max: 20, words: 3 }) : '';
        s = rest.length && !obj ? '' : gerund(v.toLowerCase()) + (obj && ' ' + obj.replace(/^(?:an? |the )?perfect /i, ''));
      }
    } else if (!/^(?:an?|how|what|my ?self|at|being|new)\b/i.test(w)) s = phrase(w, { own: false, max: 24, words: 3 }).replace(/^your .*/, '');
    if (/^(?:excel|photoshop|powerpoint)\b/i.test(s)) s = cap(s.split(' ')[0].toLowerCase());
    return { kind: !s && /^(?:learn|improve)$/i.test(m[1]) && !/^my /i.test(w) ? 'general' : 'skill', s: /^[A-Z][a-z]+(?:ing)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s };
  }
  if ((m = o.match(/^(?:build|make|create|(?:finally )?finish|complete|launch|plan|organi[sz]e|design|restore|fix(?: up)?|publish|produce|set up|open|assemble|invent|develop|host|put on|direct|record|put together|rebuild|ship|refresh|update|redo|do up|redesign) (.+)$/i)))
    return /^(?:more|better|sure|it|new|good|people|myself|a difference|every\w*)\b/i.test(m[1]) ? { kind: 'general' } : { kind: /wedding|part(?:y|ies)\b|shower|reunion|\bevent|dinner|festival|fundrais|picnic|quincea|birthday|baptism|anniversary|graduation|conference|thanksgiving|christmas|bbq|barbecue|sleepover/i.test(m[1]) ? 'event' : 'project', s: phrase(m[1], { words: 3 }), d: /portfolio|website/i.test(m[1]) ? 'portfolio' : /\b(?:films?|movies?|documentary|animation|music video)\b/i.test(m[1]) ? 'film' : '' };
  return { kind: 'general' };
}

// "Win the regional final" as words that can follow "to": win the regional final
const VERBS = 'win|get|find|make|build|move|start|finish|adopt|visit|see|meet|join|open|organize|plan|host|lead|pass|reach|earn|learn|teach|grow|fix|repair|change|create|design|publish|sell|buy|climb|ride|sail|fly|drive|watch|finally|try|solve|break|beat|invent|perform|play|act|audition|direct|record|collect|restore|explore|discover|raise|convince|help|protect|prepare|complete|enter|qualify|compete|become|train|catch|memorize|recite|travel|live|return|apply|renew|launch|set|put|keep|give|take|do|go|run|work|own|photograph|film|paint|decorate|hatch|breed|foster|rescue|track|attend|graduate|retire|settle|stand|bring|send|deliver|master|improve|increase|save'.split('|');
function doable(o) {
  const t = o.replace(/^finally /i, ''), v = t.split(' ')[0].toLowerCase();
  if (!VERBS.includes(v) || t.length > 34 || !/^[\p{L}\p{N}' -]+$/u.test(t) || t.split(' ').length < 2 || /\b(?:i|i'm|we|us|me|better|more|less|and|myself)\b/i.test(t)) return '';
  const ws = t.split(' ').slice(1), title = ws.length > 1 && ws.every(w => /^[A-Z\d]/.test(w)), rest = t.slice(v.length);
  if (title && !/ (?:The|An?|My|To|Of|For|In|On|With) /.test(rest + ' ')) return ''; // perhaps a name
  return v + (title ? rest.toLowerCase() : rest).replace(/\b(?:my|our)\b/gi, 'your');
}

const cache = new Map();
/** What sort of goal it is: { kind, subject, number, unit, deadline, text, ... } */
// "Eat better and sleep more" is two goals, and both get their days. Only when each half is
// clearly a goal of its own, and neither is one that needs the gentle plan.
const ALONE = /^(?:sleep|travel|exercise|relax|meditate|read|run|swim|cook|draw|paint|write|pray|save|dance|sing|garden|budget|journal|stretch|hike|walk|knit|sew|bake)$/i;
function halves(o, whole) {
  if (/\bread(?:ing)? and writ|black and white|arts and crafts|rock and roll/i.test(o)) return null;
  const bits = o.split(/\s*(?:,\s*(?:and|but)?\b|\band\b|\bbut also\b|&|\+|\bplus\b)\s*/i).map(x => x.replace(/^(?:also|then|to) /i, '').trim()).filter(Boolean);
  if (bits.length < 2 || bits.length > 3) return null;
  const first = classify(bits[0]), verb = bits[0].split(' ')[0], out = [bits[0]], kinds = [first];
  for (const bit of bits.slice(1)) {
    if (/^(?:my|me|i|the|an?|our|his|her|their|it)\b/i.test(bit)) return null;
    let text = bit, g = classify(bit);
    if (!/ /.test(bit) && !ALONE.test(bit)) {
      text = verb + ' ' + bit; g = classify(text);
      if (g.kind !== first.kind || !/^(?:language|instrument|sport|craft|skill|draw)$/.test(g.kind) || !g.s || g.s === first.s) return null;
    } else if (kinds.some(k => k.kind === g.kind && !(/^(?:language|instrument|sport|craft)$/.test(g.kind) && g.s && k.s && g.s !== k.s))) return null;
    out.push(text); kinds.push(g);
  }
  return [whole, ...kinds].some(g => /^(?:general|project|care)$/.test(g.kind) && g !== whole || (PLANS[g.kind] || {}).gentle) ? null : out;
}
const ASIDE = /\s+(?:so (?:that )?(?:i|we|my)\b|after (?!school|work|dinner)|because\b|now (?:that )?(?:i|he|she|they|we|im|hes|shes)\b|even (?:if|though)\b|instead of\b|to impress\b|at work$|at school$|at home$|with my bad\b|in my (?:\d0s|old age)\b|before (?:i|my)\b).*$/i;
export function understand(text) {
  const key = plain(text);
  if (!cache.has(key)) {
    const o = clean(key), reason = care(key.toLowerCase()) || care(o.toLowerCase(), key.toLowerCase());
    let g = { kind: 'care', reason };
    if (!reason) {
      const info = details(o), base = o.replace(DUE, '').replace(TAIL, '').trim() || o, words = base.toLowerCase().split(/[\s,.]+/);
      const loose = g => /^(?:general|project|skill|learn|trait|habit)$/.test(g.kind);
      g = classify(base);
      // "Get my confidence back after having kids" is about confidence: try the goal without its context
      const core = base.replace(ASIDE, '').trim(), g1 = core !== base && core.split(' ').length > 1 && !(PLANS[g.kind] || {}).gentle ? classify(core) : g;
      if (g1 !== g && !/^(?:general|project|skill|learn|habit|care)$/.test(g1.kind) && !(g1.kind === 'trait' && !g1.s)) g = g1;
      if (loose(g) && !(g.kind === 'trait' && g.s)) { const s = spell(base), g2 = s !== base && classify(s); if (g2 && (!loose(g2) || g2.kind === g.kind || g.kind === 'general')) g = g2; }
      if (loose(g) && (FOREIGN.test(base) || /[à-ÿ]/i.test(base) || words.some(w => Object.hasOwn(WORLD, w)))) {
        const t = words.map(w => Object.hasOwn(WORLD, w) ? WORLD[w] : /^\d/.test(w) ? w : '').filter(Boolean).join(' '), g2 = classify(t || '?');
        g = loose(g2) ? { kind: 'general' } : g2;
      }
      // Sad or personal, and not sure what it is about: the gentle plan
      if (/^(?:general|project|trait|habit|skill)$/.test(g.kind) && !g.s && re('sad|sadness|cry|crying|lonely|alone|heartache|numb|empty|hopeless|hope again|lost (?:him|her|them|someone)|gone|goodbye|guilt\\w*|ashamed|shame|regrets?|(?:for|without|honou?r|remember) (?:him|her|them|my (?:late )?(?:mom|mum|dad|mother|father|husband|wife|son|daughter|brother|sister|nan|gran\\w*))').test(base) && !/lost weight|home alone/.test(base)) g = { kind: 'comfort' };
      if (g.kind === 'general' && /\b(?:every (?:day|morning|night|evening)|daily)\b/i.test(key)) g = { kind: 'daily' };
      if (g.kind === 'general') g.g = doable(base);
      const parts = halves(base, g);
      g = parts ? { ...understand(parts[0]), ...info, parts } : { ...info, ...g };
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
//   path   milestones, spread over the year, so that later months are further along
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
//   <?x>       only use this line when x is true of this goal (or of the time: m10, m20)
//   +          at the start: an easy line, good for coming back after a break
//   (s)        an s unless the number before it is one
//   %          the next item from the matching list in DETAILS
//   a ^ b ^ c  early in the year, later, and near the end
// ---------------------------------------------------------------------------
const PLANS = {
run: { it: 'your running', quick: 1.8,
first: `Put your running shoes and clothes by the door~Starting is easier when everything is laid out
Walk to the end of your street and back in your running shoes~Today only has to prove that you can begin
Choose three days of the week for running and write them down~A day with a name is harder to skip
# why running matters to you, in one sentence~On a slow day, that sentence will help`,
doing: `+Walk & with {three|four|five} slow 20-second jogs mixed in~Short jogs let your legs get used to it kindly ^ Jog 2 minutes, walk 1, and repeat & {on a flat route|on your favorite loop|at a chatty pace}~Walk breaks let you go further without wearing out ^ Run easy & {on your favorite loop|in a new direction|at a chatty pace}~Easy running is what builds most of your stamina
Do {10|12|15} calf raises and {8|10|12} {slow squats|lunges|step-ups}, [once/twice/3 times]~Strong legs make running feel lighter
Jog &, slowly enough to {talk|hum a tune|tell a story}~Walk whenever you need to, because slow is the right speed ^ Run slowly enough to {talk|hum a tune|tell a story}, &~If you can chat, you are going at the right speed
Stretch your {calves and hips|thighs and calves|hamstrings and hips|ankles and feet} for [4/8/12] minutes~Loose legs feel better on the next run
Jog to a {lamppost|corner|tree}, walk to the next, &~Small targets make the time pass quickly ^ Jog past {two|three|four} lampposts, walk past one, &~You are running more than you walk now ^ Run & and go a little faster for the last {minute|two minutes|three minutes}~Finishing strong teaches your legs they have more
+Take a brisk @-minute walk {and let your arms swing|up a gentle hill|with something good to listen to}~Walking builds stamina while your legs recover
Hold a {plank|side plank|bridge} [2/3/5] times for {15|20|25} seconds, resting between~A steady middle keeps you upright when you tire
Run somewhere {with grass|a little new|with trees|with a view} &, nice and easy~A fresh view makes an easy run feel shorter
Do {bridges, lunges and heel raises|side steps, squats and bridges|single-leg stands and calf raises} for [4/8/12] minutes~Hips and ankles do a lot of the work in running
Try [2/3/5] quick 15-second runs with {a full walk|a minute of rest|a slow jog} between~Short, relaxed bursts teach your legs to turn over ^ Try [3/4/6] smooth 20-second pickups with {easy walks|slow jogs|a minute of rest} between~A little speed makes your normal pace feel gentle ^ Run up a gentle hill for {20|30|40} seconds and walk down, [2/4/6] times~Hills make flat ground feel easy
+Go for a slow @-minute walk and notice {how your legs feel|the sky|your breathing}~An easy day is part of training, not a break from it
Jog slowly & with {relaxed hands|short, light steps|your eyes up}~One small focus makes running smoother ^ Run & with {relaxed hands|short, light steps|your eyes on the horizon}~One small focus makes running smoother`,
also: `# how your last {run|two runs|week of runs} felt, in a line or two~Patterns show up once they are on paper
Learn one new {warm-up|stretch|cool-down} for runners and try it for 3 minutes~Warm muscles are happier muscles
Put your feet up for [5/10/10] minutes and {drink some water|close your eyes|listen to something calm}~Your legs get stronger while they rest
Check your {shoes for worn patches|socks for anything that rubs|laces and insoles}~Good shoes look after your feet and knees
<?race>Look up {the date|the route|the start time and rules} of a <race> you could run~A real date gives every small run a purpose
Find {a local running group|a free weekly run|a friendly park route} near you~Running with others can make it more fun
Make a running playlist with [2/4/6] {fast|cheerful|steady} songs~The right song gets you out of the door
Ask a friend if they would like to join you for {one easy run|a walk and jog|a short loop}~A plan with a friend is easy to keep`,
last: `Plan a special run: the route, the clothes and the breakfast~This one is to enjoy everything you have built` },
walk: { it: 'your walking',
first: `Put your walking shoes right by the door~Ready shoes get you out before you can argue
Walk to the end of your street and back~The first walk only needs to happen
Choose the time of day you will usually walk~A walk with a set time mostly looks after itself
Check how many steps you take on a normal day~Knowing where you start shows how far you come`,
doing: `Walk & at a {brisk|steady|cheerful} pace that warms you up~Your heart likes a brisk walk
+Walk & and look for {something red|three birds|an open flower|a funny sign|an interesting door|the oldest tree}~A small search makes the time fly
Walk & on a {street|path|block} you have never {tried|noticed|walked along}~New streets keep walking interesting
Call {a friend|someone you miss|a relative} and walk while you talk, @ minutes~The steps add up while you catch up
Climb {a gentle hill|some stairs|a slope in the park} for [2/5/10] minutes, resting when you like~Hills build legs and lungs without any running
+Walk & and notice {five sounds|how the air feels|the shapes of the clouds|what has changed since last time}~Walking is a good way to clear your head
Walk & while you listen to {one good album|a favorite podcast|calm music|an audiobook}~Save something good to hear for your walks
Walk toward {a shop|a park|a friend's street|some water} and back, @ minutes in all~A destination gives your feet a reason
Walk fast for {1 minute|30 seconds|2 minutes}, easy for 2, and repeat &~Changing speed makes a short walk count for more
+Take a slow @-minute walk {and breathe through your nose|and stop for anything pretty|with your shoulders loose}~Gentle days help you come back tomorrow
Walk & and bring back {a photo|a leaf|a good idea|a story to tell}~You will see more when you are looking
Walk & with {someone at home|a neighbor|a friend}, or ask them for next time~Walking side by side makes talking easy`,
also: `Stretch your {calves and hips|ankles and thighs|back and shoulders} for [3/5/10] minutes~It makes tomorrow's walk easier
Pick a {park|trail|garden|new part of town} to walk in this weekend~Something to look forward to keeps you going
Plan a longer walk {with a view|to somewhere you like|with a stop for a drink}~A bigger walk gives the daily ones a purpose
Put your feet up for [5/10/10] minutes {after today's walk|with a good drink|and close your eyes}~Rest is part of getting stronger
Check your {shoes|socks|laces and insoles} and fix anything that rubs~Comfortable feet walk further
Ask {a neighbor|a friend|someone at a local shop} about their favorite place to walk~Locals know the good paths
# this week's {steps|minutes|favorite walk}~It adds up faster than it feels`,
last: `Choose your favorite walk of the year and do part of it again~It will feel easier than the first time` },
strength: { it: 'your strength training',
first: `Do 5 slow squats to a chair and stand up tall~That is a workout, and you have started
Choose three days a week for strength, with rest days between~Muscles grow on the days you rest
Try 5 wall push-ups and notice how they feel~Starting easy keeps your joints happy
# what you can do today without straining~Later you will love having this number`,
doing: `+Do [2/3/4] easy sets of {5|6|8} %~Stop while you could still do two more ^ Do [2/3/4] sets of {8|10|12} %~The last one should feel hard but tidy
+Stretch your {chest and shoulders|hips and thighs|back and sides} for [4/8/10] minutes~Stretching on easy days keeps you moving well
Do {5|6|8} % as slowly as you can, [once/twice/3 times]~Slow moves make easy exercises work harder
<?pull>Hang from a bar for {5|10|15} seconds, [2/3/4] times~Grip first, pulling second ^ Step up to the top of a pull-up and lower slowly, [2/3/5] times~Lowering builds the strength to pull ^ Do [2/3/4] sets of your best pull-ups, stopping one early~You have earned these
<?push>Do [2/3/4] sets of push-ups against {a wall|a table|a sofa}~The higher your hands, the easier it is ^ Do [2/3/4] sets of push-ups from {your knees|a low step}~Lower hands, stronger arms ^ Do [2/3/4] sets of full push-ups, stopping two early~You have earned these
Hold a {plank|side plank|wall sit} for {15|20|30} seconds, [2/3/5] times, with rests~A strong middle helps every other move ^ Hold a {plank|side plank|wall sit} for {30|40|45} seconds, [2/3/5] times, with rests~You could not do this in your first weeks
Take a brisk @-minute walk {as an easy day|to loosen up|with good music}~Your muscles repair while you move gently
Do {6|8|10} %, rest, and repeat [2/3/5] times~A few good rounds are enough for a session
Do {8|10|12} {glute bridges|single-leg bridges|slow step-ups}, [twice/3 times/4 times]~Strong hips protect your lower back
Carry {two full bags|a heavy backpack|a big water bottle in each hand} for [1/2/4] minute(s)~Carrying builds grip, arms and posture together
Practice perfect form on % for [3/6/12] minutes~Good form now means more strength later
Circle your {shoulders and wrists|hips and ankles|neck and shoulders} for [3/5/8] minutes~Loose joints make strong moves safer
Do {step-ups on a stair|chair squats|standing heel raises} for [2/5/10] minutes, resting often~Strong legs carry you through everything else`,
also: `Learn the correct form for % from {a good video|a coach|a clear guide}~A few minutes of learning prevents sore joints
Plan protein for your next meal: {eggs|beans|fish|yogurt|lentils}~Muscles need something to build with
Rest today, with {slow breathing|a warm shower|your feet up} for [5/10/10] minutes~Rest is when the strength arrives
Check how your {back feels|knees feel|shoulders feel|wrists feel}, and skip anything that hurts~Looking after it early keeps you training
Ask {a coach|a trainer|someone experienced} to check your form before you lift heavier~Good form first keeps your back and joints safe
Put your {water bottle|workout clothes|mat} out for your next session~A head start makes it easy to begin
# your best set of % this month~Strength creeps up so slowly that you have to look`,
last: `Repeat your very first workout and notice how it feels~What was hard in week one is your warm-up now` },
fit: { it: 'getting active',
first: `# three ways of moving that you actually enjoy~The best exercise is the one you will do again
Put on comfortable shoes and walk for 5 minutes~Small and done is the perfect start
Choose the time of day when you have the most energy~Exercise fits better when it suits your day
Put a water bottle and your shoes by the door~One less thing between you and going`,
doing: `+Walk & {briskly|up a gentle hill|somewhere green|with a friend|with a good podcast}~A walk is real exercise, and it counts
Do {squats and wall push-ups|chair squats and bridges|lunges and a plank} for [3/6/12] minutes~Strong muscles make everyday life easier
+Stretch your {whole body|hips and back|legs and shoulders} slowly for [5/8/12] minutes~Gentle days keep you coming back
+Dance to [1/3/5] song(s) {you love|from years ago|somebody else picks}~It counts as exercise and nobody has to see
Climb stairs {at an easy pace|two at a time|while humming} for [2/4/8] minutes, resting often~Stairs are a free gym
Do {5|8|10} squats and {5|8|10} wall push-ups, [once/twice/3 times]~Two simple moves work most of your body
Try {yoga|tai chi|a dance video|a beginner stretch video|a short workout video} &~Trying new things is how you find your favorite
March on the spot for {1 minute|2 minutes|one song}, rest, and repeat &~You can do this one in any weather
Play {catch|tag|a ball game|with a pet|with a balloon} &~Play is the oldest kind of exercise
Balance on one foot, then the other, {eyes open|while you brush your teeth|near a wall}~Balance keeps you steady at every age
{Cycle|Swim with others|Skate|Walk to a shop|Garden} &, or plan when you will~Changing it up keeps your body guessing
Do {heel raises|arm circles|side steps|slow kicks} for [3/6/10] minutes while music plays~A little of everything adds up`,
also: `# which {activity|day|place} made moving feel best this week~Do more of that one
Rest & with {your eyes closed|your feet up|a calm song}~Your body builds itself up while you rest
Look up one {free class|walking group|beginner session|local sports club} near you~A friendly group makes it easier to go
Plan {your active days|three short walks|what to do in bad weather} for the next week~A plan turns good intentions into days
Ask {a friend|someone at home|a neighbor} to be active with you one day this week~You are less likely to cancel on a friend
Learn one good {warm-up|stretch|cool-down} and do it for 3 minutes~A warm body moves more easily
# one thing that feels easier now: {stairs|carrying bags|sleeping|playing}~Stairs, bags and sleep are all good signs`,
last: `Choose two activities to keep and the days you will do them~Two is enough to stay strong` },
sport: { it: 'your <s|sport>',
first: `<?risk>Find a beginner lesson or a coach for <s|your sport>~The safest start is next to someone who knows
<?risk>Check which safety gear you need for <s|your sport>~Good gear lets you relax and learn
<?team># when and where tryouts are, or ask the coach~A date gives every practice a purpose
<?team>Ask the coach what they look for at tryouts~Now you know exactly what to practice
Put your <s|sport> gear where you will see it every day~If you see it, you will pick it up
# the one <s|sport> skill you most want to get better at~A clear target makes practice worth more
Try one easy part of <s|your sport> for 5 gentle minutes~Easy is the right way to begin
Find a safe spot where you can practice for a few minutes~A regular place makes practice automatic`,
doing: `+Practice % &~Short and focused beats long and tired
Do {squats and lunges|a plank and bridges|jumps and heel raises|side steps and push-ups} for [3/6/10] minutes~A stronger body learns skills faster
Work on % slowly, then a bit faster, @ minutes~Get it right slowly and speed will follow
+Stretch your {legs and hips|shoulders and back|ankles and calves} slowly for [4/8/10] minutes~Flexible muscles are harder to hurt
Warm up, then give [3/8/15] minutes to %~A warm-up makes the first try a good one
Practice % and count your good tries, up to [5/10/20]~Counting good ones keeps your mind on it
Film yourself working on %, then watch it once~You will spot something you could not feel
Play around with % &, just for fun~Fun is why you started
Picture % going well, then try it, @ minutes~Your mind can practice along with your body
Work on % with {relaxed shoulders|slow breathing|your eyes up} &~One thing to focus on is plenty
<?field>Do [3/5/8] short bursts of {quick feet|fast steps|high knees}, resting between~Quick feet help in any sport
<?ride>Ride easy & {on a quiet street|on part of your route|somewhere flat}~Easy miles make the ride feel like yours
<?ride>Ride part of your route and note {the safest turns|the best side streets|how long it takes}~Knowing the way takes the worry out of it
<?ride>Check your {tires and brakes|chain|lights|helmet straps}~A cared-for bike is a safe bike~Quick feet help in any sport
<?team>Practice % as if the coach were watching, @ minutes~Tryouts feel calmer when you have pictured them
<?team>Play {a small game|one on one|keep-away} with someone for @ minutes~Coaches notice how you play with others`,
also: `<?risk>Ask {someone experienced|your coach|a friend who plays} to practice with you~Learning is safer and quicker with company
Watch [one/two/three] clip(s) of someone great and copy one {footwork|timing|balance} detail~Look at their feet and hands, not the score
# {what went well last time|what felt hard last time|your best moment lately} and one thing to try~A two-line log makes every session smarter
Rest today: {stretch|take a warm shower|put your feet up} and drink some water~Rest days are when your body catches up
Ask {a coach|a teammate|someone better than you} for one tip on %~One outside eye is worth a week of guessing
Learn one {rule|tactic|term} in <s|your sport> you were unsure about~Understanding more makes it more fun
Ask {a friend|a teammate|someone at home} to join your next practice~Practice goes faster with company
Check your {shoes|gear|bag} and fix or clean one thing~Looked-after gear feels good to use
<?team>{Pack your bag|Lay out your gear|Fill your bottle} for tryouts or practice~Packed bags get there on time`,
last: `Film your best skill and compare it with your first try~The difference is your whole year of work` },
stretch: { it: 'your flexibility',
first: `Roll out a mat or towel somewhere quiet~A place to stretch is half the habit
Reach for your toes, breathe out, and note where you get to~This is your starting point, and it is fine
Choose a time when your body is warm, like after a shower~Warm muscles stretch more easily
Learn the difference between a good stretch and pain~A stretch should feel mild, never sharp`,
doing: `+Stretch your hamstrings gently, {20|30|40} seconds a side, [1/2/4] round(s)~Long legs start at the back of the thigh
Open your hips with a {low lunge|butterfly stretch|figure-four stretch} for [3/6/10] minutes~Looser hips help your back and your walk
+Do {cat and cow|child's pose|gentle back bends} with slow breathing for [2/4/6] minutes~Your spine likes to move in every direction
Stretch your {chest in a doorway|shoulders with a towel|upper back on the floor} for [2/4/8] minutes~This undoes a day of sitting
Follow a gentle {yoga|stretching|mobility} video &~Let someone else do the counting
Move slowly through [3/5/10] {sun salutations|roll-downs|lunges with a twist}~One flow reaches almost every muscle
Stretch your {calves on a step|ankles in circles|feet with a ball} for [3/5/8] minutes~Ankles are the forgotten key to flexibility
Lie down and {twist gently to each side|hug your knees|put your legs up a wall} for [3/5/10] minutes~A kind way to end a day
Hold your {hardest|favorite|tightest} stretch for {5|8|10} slow breaths, [2/3/5] times~Breathing out lets the muscle let go
Circle your {neck and wrists|hips and knees|shoulders and ankles} for [3/5/8] minutes~Joints stay smooth when they move every day
Stretch {between two chores|while the kettle boils|during a song} for [3/5/8] minutes~Little and often works best for flexibility`,
also: `Take a side-on photo of your {forward fold|lunge|split}~Compare it in a month, not tomorrow
Learn one new stretch for your {hips|back|shoulders|feet}~A new stretch wakes up a new spot
Rest your muscles with a warm {bath|shower|towel on a tight spot}~Muscles loosen when they are warm and rested
Adjust your {chair|screen|desk|car seat} so your back can relax~An easier position saves your neck and back
# which {side|spot|time of day} feels tightest~Give that side a little extra time
Invite {a friend|someone at home} to stretch with you for 5 minutes~It feels less like a chore together
# one move that feels easier now: {tying shoes|reaching up|looking behind you}~Tying a shoe with ease is real progress`,
last: `Take the same photo as in your first month and compare~A year of small stretches shows` },
sleep: { it: 'your sleep',
first: `<?own>Choose what makes your bed cozy: a soft toy, a blanket, a small light~It should feel like your own nest
<?own>Tell a grown-up what makes it hard, and plan one thing that helps~You do not have to do it alone
<?own>Start with one night in your own bed, or just the first part of it~A little counts
<?adult># when you went to bed and woke up today~You need to know where you start
<?adult>Choose one wake-up time you can keep most days~A steady morning makes the night easier
<?adult>Set an alarm for [20/30/40] minutes before bedtime~It tells you when to start slowing down
<?adult>Find a place outside the bedroom to charge your phone~The best sleep trick is a phone in another room`,
doing: `<?own>Ask someone to {read to you|say good night|sit with you for a bit} in your own bed tonight~A good start makes the rest easier
<?own>Put {a favorite toy|a glass of water|a small light} where you can reach it from bed~Then you have what you need
<?own>Draw {your room at night|a guard for your room|a good dream} and hang it near your bed~It will be there when you look up
<?own>Put a sticker or star on a page for {last night|trying|going back to your bed}~Trying counts just as much
<?own>Think of [3/5/8] happy things while you lie in bed~Happy thoughts make good company
<?own>Play in your room with {the door open|a small light on|someone you like}~It gets friendlier the more you play there
+Get to bed {10|15|20} minutes earlier tonight~Small shifts stick better than big ones
<?adult>Put {your phone|every screen|the TV remote} away {20|30|40} minutes before bed tonight~Your mind needs time to land
Plan {a walk|breakfast by a window|a few minutes outside} soon after you wake up tomorrow~Morning light sets your body clock
Stretch your {neck and shoulders|legs and hips|back} for [3/5/8] minutes before bed~It helps your body let go of the day
+Set out {your clothes|your bag and keys|your breakfast things} for tomorrow before you lie down~A sorted morning is a quiet mind
Read {a paper book|a magazine|a calm old favorite} in bed & tonight~Pages make eyes heavy in the nicest way
Breathe in for 4 and out for {5|6|7}, for [2/4/6] minutes in bed~Long breaths out help your body slow down
Dim {the lights|your bedroom|all but one lamp} an hour before bed tonight~Low light tells your body that night is here
<?adult>Get up {when your alarm first rings|at the time you chose|before you check your phone} tomorrow~Getting up on time helps you get sleepy on time
<?adult>Write {tomorrow's worries|tomorrow's three jobs|one good thing from today} on paper, then close the notebook~They will still be there, so you can rest
Listen to {calm music|a slow story|rain sounds} & in bed tonight~Something gentle to follow quiets busy thoughts
<?adult>Plan to skip {coffee|tea and cola|energy drinks} after lunch tomorrow~Caffeine can stay with you for hours
Take a warm {shower|bath|drink without caffeine} before bed tonight~Cooling down afterward makes you sleepy`,
also: `Make your bedroom a little {cooler|darker|quieter|tidier}~Small changes to a room can change a night
# how {rested|alert|cheerful} you feel today, from 1 to 10~A quick number shows what is working
{Change your pillowcase|Make your bed fresh|Air out your bedroom}~A bed you like is easy to go to early
<?adult>Look at your last week and work out what {helped|hurt} your sleep~Do again what you did that day
<?adult>Move one evening {chore|phone call|workout|snack} to earlier in the day~It clears a path to bed
<?adult>Tell {someone you live with|a friend} about your new bedtime~They can help you keep it
If nights stay hard, ask {a doctor|a nurse|someone you trust} about sleep~Some sleep trouble needs more than good habits`,
last: `# the three things that help you sleep best~That is your own recipe, and it works` },
eat: { it: 'eating well',
first: `# three healthy foods you truly like~Good habits start with food you enjoy
Put a bowl of fruit where you can see it~We eat what we see first
Add one vegetable to your next meal~Adding is easier than taking away
Choose one meal a day to make a little better~One meal is enough to begin with`,
doing: `+Add {greens|chopped carrot|tomatoes|peas|beans|peppers} to your next meal~One extra vegetable is a real win
Wash and cut {carrots|peppers|cucumber|celery|melon} for snacks, [1/2/3] portion(s)~Ready snacks get eaten
<?m10>Make a {bean|lentil|egg|chickpea} and vegetable {wrap|bowl|salad} for tomorrow's lunch~A filling lunch makes the afternoon easier
Eat your next meal {slowly|at a table|with someone|with no screen}, and enjoy it~You taste more and notice when you are full
+Put a {fruit|vegetable|grain|bean} you have not had in months on your next list~Variety is good for you and fun
Set up a good breakfast for tomorrow: {oats|eggs|yogurt and fruit|toast and nuts}~A ready breakfast is a kind start
+Swap one drink for {water|sparkling water with lemon|unsweetened tea}~A simple swap you can keep all year
<?m10>Chop {onions and peppers|greens|carrots and celery} for the next two days~Half the cooking is done when the chopping is
<?m20>Cook something simple with {beans|eggs|lentils|chickpeas|tofu}~Simple home food is hard to beat
Choose whole grain {bread|rice|pasta|cereal} for your next meal~It keeps you going for longer
Fill half your plate with {vegetables|salad|roasted vegetables|greens} at your main meal~An easy picture to remember at any table
Pack a healthy snack for tomorrow: {nuts|fruit|yogurt|hummus}~You will be glad of it when you get hungry
Move {the fruit|the nuts|the cut vegetables} to the front, where you will see them first~Your kitchen can do some of the work
Choose a {soup|salad|stir-fry|bean dish} to make this week~A choice made early saves a tired evening`,
also: `Plan [two/three/five] {dinners|lunches|breakfasts} for the week ahead~A plan keeps the tired evenings easy
Look up one new {soup|salad|stir-fry|bean} recipe to try~A new favorite beats willpower
# which {meal|snack|breakfast} felt best this week~Your body gives good advice
{Choose|Order|Share|Eat} something you love this week, and enjoy every bite~No food is bad, and pleasure belongs at the table
Check your cupboard for {beans and oats|tinned tomatoes|rice and lentils}~With those, there is always a meal
Ask someone for their favorite {vegetable dish|quick dinner|healthy snack}~People love to share a good recipe
# how {your energy|your stomach|your mood} feels after you eat today~Feeling good is the best measure there is`,
last: `# your [3/4/6] best healthy meals from this year~That is your own cookbook` },
water: { it: 'drinking water',
first: `Find a bottle or glass you like and fill it~A bottle you like goes everywhere with you
Drink one glass of water now~That is the whole habit in one go
Choose three moments for water: waking, lunch and dinner~Water sticks best to things you already do
Put a glass by your bed for the morning~The first drink of the day pours itself`,
doing: `Drink a glass of water {before|with|after} your next meal~Meals are free reminders
+Refill your bottle and drink {the first quarter|a few big sips|half a glass} now~A full bottle is hard to ignore
Add {lemon|cucumber|mint|berries|orange} to your next glass of water~A little flavor makes it a treat
Drink a glass of water before your next {coffee|tea|snack|soda}~First water, then whatever you like
Set a water reminder for {mid-morning|mid-afternoon|early evening} tomorrow~That is when most people forget
Drink a glass of water slowly {by a window|outside|with a stretch}~A pause and a drink in one
Carry your bottle with you to {the next room|your next errand|wherever you sit next}~If it is with you, you will drink it
Swap one {soda|juice|energy drink|sweet coffee} for water~One swap a day adds up
+Pour two glasses and take one to {someone at home|a friend|whoever is nearest}~You both get a drink
Aim to finish {one bottle|half a bottle|two glasses} by lunch tomorrow~Getting ahead early makes the evening easy
Have some {cucumber|melon|orange|soup} along with a glass of water~Food brings water too
Drink a glass of water {when you next get home|after your next walk|when you finish a task}~Arriving is a good moment for water`,
also: `Wash your {water bottle|lid and straw|favorite glass} well~Fresh bottle, fresh start
# {when|where} you forgot to drink this week, and one fix~That is the moment to add a reminder
Put {a jug of water|a few bottles|some lemon slices} in the fridge~Cold water waiting for you is hard to resist
Drink more than usual if it is {hot|windy and dry|an active day}~Some days your body needs extra
Notice one sign of thirst today: {a dry mouth|a headache|feeling tired}~Your body tells you before you notice
Keep a glass of water {on your desk|by the kettle|next to your chair|on the table}~Close by is half the battle
Notice how your {skin|energy|head} feels after a day of enough water~Your own experience is the best reason`,
last: `# the moments when drinking water is now automatic~Those are habits for life` },
weight: { it: 'feeling healthier',
first: `# three things you want more energy for~Feeling good is a kinder goal than any number
Take a 5-minute walk at your own pace~You have started, and that is the hard part
Put a bowl of fruit where you can see it~A good choice is easier when it is close
Plan to ask a doctor what healthy looks like for you~Everybody is different, and good advice helps`,
mix: ['fit', 'eat'],
also: `# how your {energy|sleep|mood} feels today, in one line~Energy tells you more than any number
Rest & with {your feet up|calm music|your eyes closed}~Rest helps your body as much as moving does
Plan [two/three/five] filling {dinners|lunches|breakfasts} for this week~Regular meals keep you steady
# one good thing your body {did today|let you do this week|has healed from}~You look after what you care about
Plan to be in bed {15|20|30} minutes earlier tonight~Good sleep makes healthy choices easier
Ask {a friend|someone at home} to {walk|cook} with you this week~Habits are easier to keep in company
{Share|Choose|Eat} something you love this week, and enjoy every bite~Enjoying food is part of being healthy
# one question to ask a doctor about {food|sleep|exercise|energy}~They can help you choose what is right for you`,
last: `# the healthy habits that now happen on their own~Those are yours to keep` },
screen: { it: 'your time off screens',
first: `Look up your screen time for last week and write it down~You need an honest starting point
Turn off notifications for [3/5/8] apps~Fewer buzzes, fewer detours
# three things you would rather do with that time~It is easier to move toward something
Move your most tempting app off the home screen~A few extra taps give you time to think`,
doing: `+Leave your phone in another room for {20|30|45|60} minutes~Out of sight really is easier
Read a {book|magazine|comic|recipe} & instead of scrolling~Your attention gets stronger with use
+Go outside & without your phone and {look up|sit down|say hello to someone|find something new}~The world has better graphics
{Draw|Write|Fix|Make|Build} something by hand &, screen off~Hands that are busy do not scroll
Eat your next meal with every screen {in a drawer|in another room|switched off}~Food and company deserve your eyes
Keep your phone off for the first {20|30|40} minutes of tomorrow~The start of the day shapes the rest
+Put your phone face down and {stretch|daydream|tidy|look out of a window} for [5/10/15] minutes~Being a little bored is good for ideas
<?m10>Do {a puzzle|a card game|a drawing|a crossword} & with no screen near~Fun that does not need charging
Call or visit {a friend|a relative|a neighbor} instead of messaging them~A real voice beats fifty hearts
Log out of {one app|one game|one shopping site} you open without thinking~Less to check means less to think about
Set a [10/15/20]-minute timer before you next open {social media|videos|games|the news}~Deciding first puts you in charge
Do {the dishes|a chore|some homework|one job} & with your phone in a drawer~Notice how calm one thing feels
Wait {two|five|ten} minutes before you next pick up your phone for fun~The urge often passes on its own`,
also: `Compare this week's {screen time|pickups|most used app} with your first week~Even a few minutes less is a start
# the {moment|place|mood} that makes you reach for your phone the most~Once you know it, you can plan for it
Put a {book|sketchpad|puzzle|pack of cards} where your phone usually sits~The easy thing wins, so make it a good one
Plan one {evening|meal|walk} this week with no screens~Choose what you will do, and it will feel like a treat
Unfollow [5/10/20] accounts that leave you feeling {worse|rushed|jealous|angry}~You choose who gets your time
Set your phone to gray colors until tomorrow~It is much less tempting without the color
# how {your mood|your head|your day} feels after an hour offline~That feeling is the reason you are doing this`,
last: `# what you did with the hours you won back~That is a year of your life, returned` },
less: { it: 'cutting down on <s|sweets>',
first: `# when you usually have <s|sweets>~No judging today, only noticing
Choose a swap you enjoy for when you want <s|something sweet>~A swap is easier to keep than a ban
<?shelf>Move <s|sweets> out of sight, or to a high shelf~What you do not see, you think about less
<?order>Put [three/four/five] easy dinners on your shopping list~A full cupboard makes ordering less tempting
# why you want to cut down, in one line~Keep it somewhere you will see it`,
doing: `+Wait {10|15|20} minutes before your next <one|sweet treat>, then decide~The wish often passes by itself
<?shelf>Have {fruit|a glass of water|nuts|yogurt} first, then see what you want~It is easier to choose when you are not hungry
<?order>Keep one easy dinner at home: {eggs|soup|pasta|beans and rice}~A fast dinner at home beats the wait
<?order>Plan to cook double of one {dinner|soup|sauce} and save half~Next time, dinner is already made~It is easier to choose when you are not hungry
Go until {your next meal|this evening|tomorrow} without <s|sweets>, or as near as you can~A short stretch is easy to win
+<?shelf>Make a swap for <s|sweets>: {fruit and yogurt|sparkling water|herbal tea|popcorn}~You keep the break and change the filling
+<?order>Make a swap for <s|takeout>: {eggs on toast|quick pasta|a big salad|something frozen}~You keep the break and change the filling
Have half of your usual <s|sweets>, slowly, and {sit down for it|enjoy it|put the rest away}~Slow and small can taste like more
When you next think of <s|sweets>, {take a @-minute walk|call someone|step outside}~A craving is often only boredom
<?shelf>Read the label on {a drink|a snack|a sauce|a cereal} you have often~Surprises hide in ordinary food and drink
+Drink a big glass of {water|cold water with lemon|herbal tea} when a craving starts~Thirst is good at pretending
Keep your hands busy for [5/10/15] minutes when a craving comes: {draw|tidy|call someone}~Most cravings fade while you are busy
Have <s|sweets> only {sitting down|after a meal|with company} today~You will notice more and want less
Skip <s|sweets> {with your next meal|on your next trip out|in one usual moment}~Each break makes the habit a little looser
Set out something better for {this evening|tomorrow's hungry hour|your next break}~Plan for the craving before it comes`,
also: `# the {times|places|moods} when cravings are strongest~Then you can meet them with a plan
Mark {today|this week} on a calendar if you cut down at all~Less is a win, even when it is not zero
Plan one treat you will really enjoy: {at the weekend|with a friend|after a long day}~A planned treat is not a slip
Forgive one slip and write {what led to it|what you will do next time|where it happened}~A slip is information, not a failure
Leave <s|sweets> off {your next shopping list|your next online order|the table}~It is easier to say no once, in the shop
Tell {someone at home|a friend} what you are cutting down~They can cheer and stop offering
Notice whether you are {tired|thirsty|bored} when the next craving hits~That may be what you really need to fix`,
last: `# the swaps you now like better~Those changes will stay by themselves` },
quit: { it: 'quitting <s|this habit>',
first: `# your reasons for quitting, biggest one first~On hard days, this list speaks for you
Plan to ask a doctor or pharmacist about help with quitting~Good help exists, and it makes this easier
Tell one person you trust that you are quitting~You do not have to do this alone
# when and where the urge usually comes~Knowing the moment gives you a head start`,
doing: `+When an urge comes, wait {10|15|20} minutes and breathe slowly~Urges rise, peak and pass
Take a @-minute walk {when the next urge comes|at your hardest time|with someone you like}~Moving gives your body something else to do
+Message {someone you trust|a friend|someone who has quit} about how today is going~Support makes hard days lighter
Breathe in for 4 and out for {5|6|7}, for [2/4/8] minutes~It calms the same nerves the habit used to
Do something with your hands &: {draw|cook|tidy|play music|fix something}~Busy hands forget
Change {the place|the time|the order} of one routine that sets you off~A new routine has no room for the old one
+Drink a big glass of {water|cold water|iced herbal tea}, slowly, at the next urge~A small pause is often enough
# one urge you got past and {how you did it|what helped|how you felt after}~You are collecting proof that you can
Do [3/5/10] minutes of {stretching|dancing|stairs|push-ups} to shift your mood~Moving lifts your mood in a healthy way
Plan what you will say if someone offers: {a joke|a short no|a change of subject}~A ready answer is easier than a brave one
Do something kind for yourself that is not <s|the old habit>: {a bath|music|a nap|a treat}~You are losing a habit, not your treats
Clear away {one reminder|one old supply|one tempting habit spot} that makes it easier to go back~A clean space makes a fresh start
Spend @ minutes somewhere you have never given in: {a park|a library|a friend's place}~Some places already have your back`,
also: `Count the {days|hours} you have managed, and write it down~Every hour counts and none are lost
Reread your reasons and {add a new one|read one aloud|put one in your wallet}~Reasons grow as you go
Write a question for {your doctor|a pharmacist|a quit helpline}, or book a visit~They have helped many people with this
If you slipped, {start again now|tell someone kind|write what happened} and be gentle~Slips are common on the way to stopping
Look up a free quitting {program|group|helpline} near you~Other people know exactly how this feels
Work out what quitting saves you in {money|time|sick days}~It is nice to see what quitting gives back
{Write a kind note|Record a message|Pick a photo} to help you on a hard day~Be as gentle as you would be with a friend
# one thing that feels better than before: {breath|sleep|taste|mood|money}~Your body notices, and so can you`,
last: `Thank a person who stood by you this year~You did this together` },
habit: { it: 'changing this habit',
first: `Notice the next time you do it, and only notice~You cannot change what you do not see
# what usually happens right before it~The trigger is the part you can plan for
Choose something else to do in that moment~An old habit leaves when a new one moves in
Tell someone kind what you are trying to change~Said out loud, it becomes real`,
doing: `+Catch yourself [once/twice/3 times] {today|in the next hour|before the day ends}, then do your swap~Catching it is the skill you are building
Keep your hands busy for [5/10/15] minutes: {doodle|fold paper|squeeze a ball|knit}~Busy hands leave less room for old habits
Go the next {hour|half hour|two hours} without it, then notice how you feel~A short stretch is easy to win
+Breathe out slowly {three|five|six} times when you feel the pull~A pause gives you a choice
Practice your swap [5/10/20] times {now|in front of a mirror|with your eyes closed}~Practice makes it ready for the real moment
Put a mark on {paper|your hand|a sticky note} each time you choose the swap today~Marks turn effort into something you can see
Take a @-minute walk {at your most tempting time|when you feel the pull|to clear your head}~It is hard to keep two habits at once
# what you were {feeling|doing|thinking about} the last time it happened~Habits often look after a feeling
Ask {a friend|someone at home} to say a code word when they see it happen~A friendly word works better than nagging
Choose one {room|hour|place|activity} where you never do it~One free zone can grow
Spend [3/5/10] minutes {stretching|breathing slowly|listening to music} to relax~Calm people fall back less often
Change one small thing where it usually happens: {your seat|the light|what is in your hands}~New surroundings wake you up`,
also: `Count {yesterday's|this morning's|this week's} good moments and write the number~Small wins count even on messy days
Forgive one slip and write down {what led to it|the place|the time|your mood}~A slip is a clue, not a verdict
Plan for the hardest {hour|day|evening} of this week~A plan beats a promise
Notice whether it happens more when you are {tired|bored|nervous}~That may be the real thing to fix
# the best reason to change this: {for you|for someone else|for next year}~Read it when you feel like giving up
Ask {a friend|a relative|a teacher or coworker} how they changed a habit~Borrow whatever worked for them
Thank yourself for one time you {stopped|noticed|tried again}~Your brain repeats what gets praised`,
last: `Write your best trick on a card and keep it~It worked once, so it will work again` },
daily: { it: '<s|your new habit>',
first: `Do it once today, in the smallest way you can~The first time is the only hard one
Choose something you already do every day, and do this right after~Old habits can carry new ones
Put what you need for it where you will see it~If you see it, you will do it
# why you want this habit, in one line~A reason helps on the days you forget`,
doing: `+<do|Do it> right after {you brush your teeth|breakfast|your usual drink|you get dressed}~A fixed moment remembers it for you
+<?flex><do|Do it> now, before {anything else|you sit down|you open your phone}~Now is easier than later
<do|Do it>, and notice {how it feels|what helps|what you like about it}~Habits last when they feel good
<?flex>Do the {tiniest|calmest|quickest} version today, even for one minute~Tiny still keeps the habit alive
<do|Do it>, then put a {mark on your calendar|coin in a jar|star on a page}~A row of marks is hard to break
<?flex><do|Do it> at {a new|a quieter|an earlier} time and see if it fits better~The right time makes it nearly automatic
Put up a {phone reminder|sticky note|sign on a door}, then <dt|do it> once~A nudge works better than memory
+<?along><do|Do it> along with {music|a podcast|someone you like}~Good company makes dull things fun
<?bed><do|Do it>, then {open the window|straighten one more thing|drink a glass of water|take one slow breath}~One small win before the day begins
<?bed>Make it {prettier today: a cushion or blanket|with clean sheets|as neat as a hotel, just for fun}~You get to come home to this
<?bed>Help someone else make theirs, or ask for a hand with yours~Two people make a bed in a minute
{Get things ready|Clear the way|Decide the time} for tomorrow, then <dt|do it> once~Tomorrow gets easier before it starts
<?flex><do|Do it>, a little {longer|better|more carefully} than last time~A small step up keeps it growing
<do|Do it>, then {tell yourself well done|do a small dance|take a proud breath}~Praise is what tells your brain to repeat it
Move what you need a little {closer|higher up|nearer the door}, then <dt|do it>~Fewer steps mean fewer excuses`,
also: `Count how many days you have done it {this month|in the last ten days}~It is probably more than you think
# what makes you {forget|skip it|put it off}, and one fix~Forgetting usually has the same cause
Ask {a friend|a relative|a neighbor} which small habit changed their life~Good habits are worth borrowing
Check that you have what you need for {the next two weeks|a trip|a busy week}~Running out is how habits end
Plan how you will keep it up on a {trip|sick day|busy day}~Habits break on odd days, so plan for one
Teach the habit to {a friend|someone at home}~Teaching it makes it yours`,
last: `# what this small habit has changed for you~Small things done daily are not small` },
save: { it: 'your savings',
first: `Write "<n|My savings>" on a jar, a note or your bank app~A goal with a name is harder to spend
# what you have saved so far, even if it is zero~Every total starts somewhere
List what you spent in the last [2/3/7] days~You cannot steer what you cannot see
Choose a weekly amount so small that it feels easy~Easy amounts get saved, and big ones get skipped`,
doing: `+Move {a little|a few coins|what you did not spend yesterday} into your savings now~It is the moving that builds the habit ^ Move {your weekly amount|a bit more than last time|the price of one treat} into savings~A little more than last month is how it grows
+Skip one small {snack|drink|online order|impulse buy} and save what it costs~Little leaks are the easiest to fix
# everything you spend {tomorrow|on food tomorrow|over the next two days}~Writing it down makes you think twice
Look through [one/two/four] {bag|coat|drawer|jar}(s) for coins to save~Found money is the easiest to save
Pick one thing you want and wait {two days|three days|a week} to buy it~Many wants fade when you let them wait
Check your {subscriptions|phone plan|app store payments|insurance} for a cheaper choice~One change saves you money every month
<?m10>Plan {two lunches|two dinners|a day of meals} from food you already have~Your cupboard is a small savings account
Find {a book|some clothes|a gadget|a game|a piece of furniture} you could sell~It clears a shelf and fills the jar
Compare two prices for {soap or shampoo|your phone plan|a food you buy weekly|cleaning supplies}~Two minutes of looking can pay you all year
+Choose one {evening|day|afternoon} this week to spend nothing~A short rule is easy to keep
{Borrow|Mend|Swap|Make} one thing instead of buying it~The cheapest thing is the one you already have
Unsubscribe from [2/4/8] {shopping emails|sale alerts|store apps}~An offer you never see costs nothing
Plan a free {evening|outing|game night|picnic} with someone you like~Good times do not all have a price`,
also: `Add up {your savings|this month's savings|your coins} and write down the total~Watching it grow is the fun part
{Color in|Draw|Update} a savings chart up to today's total~A picture makes the distance feel shorter
Check whether your savings can move by themselves each {payday|month}~Saving you do not see is saving you do not miss
<?wk>Write <wk> on your list as this week's target~<per>
Plan {next week's|the weekend's|next month's} spending: needs, saving, then fun~Order matters more than the amounts
# your biggest spending {trigger|temptation|leak} this month~Tired, bored and hungry are common ones
Ask {a relative|a friend|someone thrifty} for their best saving habit~Most good habits are borrowed
Put a picture of what you are saving for near your {wallet|bank card|front door}~A picture of the reason beats willpower`,
path: `Save your first small milestone, and write the date on it~First ones are the hardest
Raise your weekly amount by a tiny bit~You will hardly feel it, and it adds up
<?n>Work out how far you are toward <n>, as a fraction~Fractions make a big number feel close
Try one whole weekend of free fun, and save what you kept~You now know you can
<?n>Mark the halfway point to <n> on your chart~Half is a place worth seeing
Find one yearly bill to lower, and save the difference~One phone call can beat a month of small skips
Sell one thing, and put all of it into savings~A full jump on the chart feels great
Set a rule for surprise money, such as half to savings~Decide before it arrives
<?n>Work out what is left to reach <n>, and split it by week~A last stretch is easier in small pieces`,
last: `Count everything you saved and write it somewhere proud~Every bit of that was a choice you made` },
debt: { it: 'paying off <s|your debt>',
first: `<?person># what you still owe, and an amount you can pay each month~A number you both know takes the weight off
<?person>Tell them your plan, in one friendly message~Most people only want to know
<?many>List every debt on one page: who and how much~A written list is less scary than a guessed one
<?bank><?single># what you owe, the interest rate and the smallest payment~Now you know exactly what you are beating
# your next payment date where you will see it~No surprises means fewer fees
List what you spent in the last [2/3/7] days~You are looking for small amounts to free up
<?bank>Find a free, trusted debt advice service near you~You do not have to work this out alone`,
doing: `+Put {a little|a few coins|what you did not spend yesterday} toward <s|your debt> today~Every bit shortens the road ^ Put {a bit more than last time|the price of one treat|any extra money} toward <s|your debt>~Bigger bites, shorter road
+Skip one small {snack|drink|online order|purchase} and set the money aside for this~Small amounts do real work here
Check your {subscriptions|phone plan|insurance|streaming services} for a cheaper choice~One cut keeps helping every month
# everything you spend {tomorrow|on food tomorrow|over the next two days}~Writing it down slows spending gently
<?m10>Plan {two lunches|two dinners|a day of meals} from food you already have~Food is the easiest bill to shrink
Find {a book|some clothes|a gadget|a game|a piece of furniture} you could sell~It clears a shelf and some of the debt
Compare two prices for {soap or shampoo|a food you buy weekly|cleaning supplies|fuel or travel}~A few minutes can save you money all year
<?person>Send {a small payment|a short update|a thank-you for waiting}~Small and regular keeps a good thing good
<?bank>Check that your next payment {is ready to go|covers more than the minimum|leaves on the right day}~Paying on time avoids extra costs
Wait {two days|three days|a week} before buying something you want~Wanting often passes and debt does not
<?bank># what to say to {ask for a lower rate|ask about a fee|ask for a better plan}~Asking is normal, and they hear it every day
+Choose one {evening|day|afternoon} this week to spend nothing~A short rule is easy to keep
Plan a free {evening|outing|game night|picnic} with someone you like~You still get to have a life`,
also: `{Update|Write down|Check} today's balance and watch the number shrink~Smaller is smaller, even by a little
{Color in|Draw|Update} a chart for each bit you have paid~Progress you can see keeps you going
<?bank>Learn what {interest|a late fee|only paying the minimum} really costs you~It shows you why extra payments help
Talk with {a friend|a relative|a free adviser} you trust about money worries~They get lighter when shared
Plan {next week's|the weekend's|next month's} spending: needs, payments, then fun~A little fun keeps the plan alive
Turn off {shopping emails|sale alerts|saved cards on shopping sites}~An offer you never see costs nothing
# what you will {do|buy|stop worrying about} when this debt is gone~Something good is waiting at the end`,
last: `# how much you have paid off this year~That is money you never have to pay again` },
tidy: { it: 'your tidy home',
first: `Choose the one spot that bothers you most~Fixing that one will feel best
Take a photo of that spot as it is~You will love the after picture
Put a box by the door for things to give away~It makes letting go easy
Clear one small surface completely~One clear surface changes a room`,
doing: `+Clear out {one drawer|a bathroom shelf|a kitchen shelf|a coat rack|a medicine cabinet|under the sink} &~Small spaces give quick wins
Find [3/5/10] {clothes|kitchen things|books|toys or games|cables} to give away~Someone else will love them
+Reset {the kitchen counter|the table|the sofa|your desk|the bathroom sink} in [5/10/10] minutes~A reset today keeps the mess from growing
Put away [10/20/40] things in {the living room|your bedroom|the kitchen|the hallway}~Count them, and it becomes a game
Sort {papers|cables|socks|old mail|pens|spices|batteries} &~One kind of thing at a time is easy
Throw out [5/10/15] things that are {broken|empty|expired|dried up}~Nobody will miss them
Go through [5/10/20] {pieces of clothing|books|mugs or plates|shoes|towels} and keep the best~Keep what earns its place
Tidy the floor of {one room|the hallway|your car|the closet|the laundry area} &~Clear floors make rooms feel bigger
Give {your keys|the mail|chargers|bags|scissors} a proper home~Things with a home put themselves away
+Clean {a mirror|the sink|the stove top|one window|a light switch or two} until it shines~A little shine lifts a whole room
Recycle [5/10/20] {old papers|magazines|boxes or jars|bags} you do not need~Paper piles are easier to shrink than they look
Put a full box or bag {by the door|in the car|on its way out}~It only counts once it leaves`,
also: `Ask people at home to put away {three|four|five} things each~Many hands make a quick job
# what keeps landing {in the wrong place|on the floor|on the table}, and why~It probably needs a closer home
Sit in your tidiest spot for 5 minutes and {enjoy it|plan the next one|have a drink}~This is what all the sorting is for
Find a {charity|neighbor|repair shop|library} for something you are letting go~It is easier when you know where it goes
Photograph {your first spot|your worst shelf|one tidy drawer} and compare it with before~The proof is in the pictures
List the next [three/four/six] {spots|shelves|boxes} to tackle~One line per spot is plenty
Make one rule, such as {one thing in, one thing out|no dishes overnight|clothes off the floor}~A simple rule keeps the work from coming back`,
last: `Give away your last box of the year~Start the new year with room to spare` },
home: { it: 'your home project',
first: `# what finished looks like for <s|the job>~You need to know when you can stop
Take photos of how it looks now~The before picture is half the joy
List every step for <s|the job> that you can think of~Long lists are less scary than vague worries
Measure what needs measuring and write it down~Good measuring saves money and trips`,
doing: `{Do the next small step on|Clean up around|Plan the order of work for|Give some care to} <s|the job> &~Small steps finish homes
+Clean or prepare one {wall|surface|corner|floor area} for the work~Good preparation is most of a good finish
+Fix one small thing: {a loose screw|a squeaky hinge|a scuff|a dripping tap|a sticky drawer}~Little repairs build your confidence
Gather or order {the tools|the materials|the small parts|the safety gear} for the next step~Nothing stops work like a missing screw
Test a {color|layout|material|finish} in a small spot~A test is cheaper than a mistake
Watch a guide on {measuring|preparing a surface|the next step|a tool you will use}~Ten minutes of watching saves an hour of fixing
Work & on the {edges|messy part|part you keep avoiding}~It is often smaller than it looks
+Sort and put away {tools|paint and brushes|offcuts and leftovers|screws and nails} &~A clear space is safer and quicker
Compare [two/three/four] prices for {materials|a tool|a helper|delivery}~A few minutes can save a lot
Draw {the next stage|the room|one detail|where things will go}, with measurements~Mistakes are free on paper
Finish one tiny {edge|corner|detail|patch} completely~Finished bits keep your spirits up
Decide on {a color|a handle or fitting|a light|a layout} you have been going back and forth on~A decision gets everything moving`,
also: `Photograph {today's progress|the room from the door|one finished detail}~You will forget how far it has come
# what you have {spent so far|left to buy|learned the hard way}~No surprises at the end
Ask someone handy to look at {your plan|one problem|your measurements}~One question can save a weekend
Check whether {wiring|plumbing|gas|a wall} needs a professional~Knowing your limits is good building
Choose the next {weekend job|one-hour job|rainy-day job} and what it needs~A ready Saturday gets more done
Check your safety gear: {gloves|glasses|a mask|a steady ladder}~Careful hands finish the job
Show {a friend|a neighbor|a relative} the before and the now~Their face will tell you`,
last: `Put the before and after photos side by side~Look what you did` },
read: { it: 'your reading',
first: `Put a book you want to read somewhere you will see it~A visible book gets opened
Read one page, right now~One page a day is already a reading habit
Choose your reading spot and the time of day~The same chair and time make it automatic
List [3/5/8] books you truly want to read~Wanting to read it matters more than feeling you should`,
doing: `+Read <s|your book> & {in a quiet corner|with a warm drink|by good light|somewhere comfortable}~Steady minutes finish whole books
Read [3/6/12] pages with your phone {in another room|in a drawer|switched off}~A quiet room makes pages go faster
Read to the end of {a chapter|a scene|a section}, or for @ minutes~Stopping at a good spot makes it easy to return
Read [one page/two pages/three pages] aloud, {slowly|to someone|as if on stage|in a whisper}~Hearing the words brings them to life
Read & {outside|in a café or park|in your favorite chair|by a window}~A new place wakes up your attention
Listen to an audiobook & while you {walk|tidy|cook|rest your eyes}~Listening is reading too
Reread {a favorite page|the last page you read|the first page}, then read on for [4/9/18] minutes~Good pages are worth a second visit
Read & before you {open any app|turn on the TV|go to sleep|check messages}~Books first is a rule that works
Read [4/8/15] pages and mark one {line you like|word to look up|idea to keep}~A marked line is easy to find again
+Take a book with you and read while you {wait|travel|have a break}~Waiting time is free reading time
Read &, then {guess what happens next|picture one scene|sum it up in one line}~It keeps your mind inside the book
+Read something short &: {a poem|an article|a short story|a few pages of a comic}~Short pieces count, and they refresh you
Read [3/6/12] pages by {a new author|someone from another country|an old favorite}~A change of voice keeps reading fresh`,
also: `Write two sentences about {a character|an idea|the best page} in what you read lately~Writing a little helps you remember a lot
Ask {a friend|a librarian|a relative|a teacher} which book they could not put down~The best book lists come from people
Look up your library's {opening hours|free e-books|reading groups}~Free books make reading easy to keep up
Give up on a book you are not enjoying, guilt free~Life is short and good books are many
Tell someone about your book in {one minute|three sentences|five words}~Explaining it makes it stick
Choose your next {book|short book|very different book} and put it on top of the pile~No gap between books means no gap in the habit
Copy one {line|word|question} you love into a notebook~A year from now that page will be a treasure
<?n>Work out your pace: <pace> gets you to <n>~A small number per week feels very possible`,
last: `List every book you read this year, with a star by the best~That list is a small autobiography` },
write: { it: 'your <s|writing>',
first: `<?post>Write the date and the first three lines of this one~The start is the hardest part, and it is done
<?post># ten small things worth telling about~You will never run out now
<?pub>List five books like yours, and who published them~That is where yours could belong
<?eul># three small things you will always remember about them~Small true moments say the most
<?eul>Ask one person who loved them for a story~You do not have to remember alone
<?eul># who will be listening, and what you would like them to feel~That will guide every line
<?vows># three small moments when you knew~Small true moments are what people remember
<?vows>List what you love about them that nobody else notices~This is where your vows will come from
<?vows># the promises you really mean, big and funny~You only need the ones you will keep
<?nopost>Write one true sentence about why you want to write this~That sentence is your compass
Choose where and when you will write, and clear the spot~The same seat makes the words come sooner
<?made># who is in your <s|stories>, and one thing about each person~People are where every good story starts
Write the worst first lines you can, on purpose~Now the blank page cannot scare you
List [5/8/12] things your <s|writing> could be about~Ideas show up once you start counting`,
doing: `<?eul>Write [3/5/8] lines about {something they often said|what they loved doing|a day you spent together|what they taught you}~Plain words are enough
<?eul>Look at {an old photo|something they owned|an old message} and write down what comes back~Stop whenever you need to
<?eul>Read it aloud slowly, {to yourself|to someone kind|with long pauses}~It is all right if your voice shakes
<?eul>Ask {a relative|an old friend|a neighbor} for {one story|one word that fits them|a detail you forgot}~You are carrying it together
<?eul>Make it {a little shorter|simpler|sound more like you}~A few honest minutes are plenty
<?eul>Leave it for today and do something gentle: {a walk|a warm drink|a call}~Grief is tiring, and rest is part of this
<?vows>Write [3/5/8] lines about {how you met|a hard time you got through|an ordinary day together|what you look forward to}~Plain words are the most moving
<?vows>Say your vows aloud, slowly, and {time them|mark where you stumble|mark where you smile}~They are made to be heard
<?vows>Rewrite one line so it sounds {more like you|simpler|like how you talk at home}~They fell for your voice
<?vows>Read [two/three/five] vows by others, and note {one you love|how long they are|how they end}~Borrow the shape, not the words
<?vows>Cut {one line that repeats|one line that is only for show|a few extra words}~Short vows are easier to say with a full heart
<?vows>Practice {the first line|the last line|all of it} while you {walk|wash up|look in a mirror}~You will be glad on the day
<?vows>Write a clean copy on {a card|nice paper|a small notebook}~Hands shake, and paper helps
<?pub>Look up one {agent|small publisher|open call} that takes books like yours~One good match beats twenty guesses
<?pub>Write or improve your {one-page summary|first line of your letter to agents|short note about you}~These open the door for the book
<?pub>Go over the first {page|three pages|chapter} once more~It is the part they read first
<?pub>Send {one letter or sample|one polite follow-up|one question to a writer who has done it}~Every published writer has sent many
<?pub>Update your list of {who has your book|what each place asks for|the next five to try}~A list takes the sting out of waiting
<?post>Write about {something that made you laugh|a hard day and what helped|what you can see right now|a memory the two of you share}, @ minutes~This is the part they will read twice
<?post>Put in one thing {you are proud of|you wish you had known sooner|you have never said}~Some things are easier on paper
<?post>{Choose a photo|Copy a recipe or song|Draw something small} to go with the next one~Little extras get kept for years
<?post>Write the next [three/six/ten] lines {just as you would say them|by hand|without stopping}~Your voice is what they want
<?post>{Date and sign|Seal and address|Put away safely} the one you finished~One more that will last
<?nopost><?prose>Write [60/120/250] words about %~You can fix a bad page but not an empty one ^ Write [80/160/320] words that follow on from your last page~Pages are starting to join up ^ Write [90/180/360] words of a part you have been saving~You are ready for the hard bits now
<?verse>Write [4/8/14] lines of a new <verse> about %~You can fix a bad line but not an empty one
<?nopost>Write & about %~A small target gets you past the blank page
+Write the next {bit|moment|idea|sentence or two} by hand for [5/10/15] minutes~Slower words are often better words
<?nopost>Describe a {place|person|sound|smell|meal|room} in [3/5/8] sentences~Details make readers believe you
<?nopost>Write the part you are most {excited|curious|nervous} about, @ minutes~You are allowed to skip ahead
<?nopost><?prose>Rewrite [one paragraph/two paragraphs/one page] to {sound more like you|say it more simply|add one clear detail}~Your own voice is why people read
+Set a timer & and {do not let the pen stop|write without deleting|forget about spelling}~Speed outruns the inner critic
<?nopost>Write [three/five/eight] possible {first lines|last lines|titles}~The good one often comes near the end
<?prose>Cut [20/50/100] words {that repeat|that say nothing|from your longest sentences}~Shorter is nearly always stronger
<?nopost>Write @ minutes starting with {"I remember"|"Nobody knew"|"It began when"|"The last time"}~A given start frees your mind for the rest
<?made>Write [5/10/20] lines where two people {argue|share a secret|meet by chance} and say it aloud~Talk shows who people really are
<?verse>Read a <verse> you love, then borrow its {shape|rhythm|first word} for [4/6/10] lines~Borrowing shapes is how writers learn
<?verse>Find [3/5/8] words that rhyme or chime with {a color|a name|a place} you love~Sound can lead you to a new idea
<?verse>Take one {line|word|verse} out of a <verse> and see if it gets stronger~Every line has to earn its place
<?life>Look at an old {photo|letter|object} and write down what you remember, @ minutes~Objects unlock stories
<?life>Ask {a relative|an old friend|someone who was there} one question about the past~You may be the one who saves the story
<?nopost>Ask "{What happens next?|Why does it matter?|What did it smell like?}" and write the answer, @ minutes~Questions pull the next words out`,
also: `Read a page by a writer you admire and note one {trick|strong verb|good ending}~Good writers are free teachers
Read your {last page|first page|favorite page} aloud and mark where you stumble~Your ear catches what your eye forgives
<?nopost>Outline the next {part|section|few pages} in [3/5/8] short lines~A little map makes tomorrow easy
<?nopost>Send a page to someone kind and ask what they {liked|pictured|wanted more of}~Praise tells you what to do more of
{Back up your writing in a second place|Number your pages or files|Date your newest pages}~Five dull minutes protect a whole year
Take a {walk|bus ride|quiet drink} without your phone and let ideas come~Writing also happens away from the desk
Carry a notebook today and catch one {line you overhear|odd name|small scene}~The world is full of good lines
# {where you will begin next time|the next question to answer|one scene to come}~You will sit down already knowing the first step`,
path: `Put your best pages so far in order~You have more than you think
Finish a rough version of one whole part~Whole and rough beats perfect and half done
Read everything you have from start to finish, with no pen~First, meet it like a reader
List the [3/5/7] parts that are still missing~Now the shape of it is clear
Write a one-line description of your <s|writing>~If you can say it in a line, you know what it is
Choose the weakest part and rewrite its first [three/five/eight] lines~New openings fix old problems
Finish the part you have been putting off, roughly~The hardest corner is behind you
Choose a title, even if you change it later~A name makes it real
Ask one person to read a longer piece~It is ready for eyes other than yours`,
last: `Read your first page and your latest page side by side~You can see a writer growing` },
journal: { it: 'your journal',
first: `Put a notebook and pen where you will see them~An open notebook is half an invitation
Write today's date and one sentence about today~That is a journal entry, and you have a journal
Choose a time for writing: waking, lunch or bedtime~A set time means you never have to decide
Make a list of [5/8/12] questions to ask yourself this year~On blank days you can pick one`,
doing: `+Write & about {the best part|the strangest part|the quietest part|the hardest part} of your day~Days you write down do not disappear
Finish this line: "{Lately I notice|I wish people knew|I feel most like myself when|I used to think}"~A given start gets you past the blank page
+List [3/5/8] {small things you are glad about|sounds from today|things you are looking forward to}~Looking for good things helps you see more of them
Write a letter to {your younger self|a friend|yourself in ten years|someone you miss} &~You will not send it, so you can be honest
Describe one {meal|room|conversation|walk} from this week in detail~Details are what you will want back later
Write out a {worry|question|decision}, then one small thing you could do~Worries shrink when they have edges
Write whatever comes & {without stopping|without rereading|in any order you like}~Nobody is grading this
Draw {your day|your mood|this room|your breakfast} and add three words~A journal can hold more than sentences
Write about someone who {helped|surprised|taught|annoyed} you, @ minutes~People make the best pages
Write about a {song|smell|photo|place} and what it brings back, @ minutes~Memories come back when you call them
Write [3/5/8] lines about what you want {more of|less of|to remember from this month}~Your own pages are good at giving advice
+Copy down one line you {heard|read|said} this week and say why it stayed with you~Other people's words can open up your own`,
also: `Read an entry from {a month ago|your first weeks|a day you have forgotten}~You will be surprised by what you forgot
Underline one sentence you are {proud of|surprised by|glad you wrote}~You are a better writer than you think
Tape a {photo|ticket|leaf|note} onto a page~Small souvenirs bring a page to life
Take your journal {outside|to a café|to another room} and write two lines~New places loosen new thoughts
Ask {someone older|a friend|someone at home} for one story, and write it down~You may be the one who saves it
Count your {entries|pages|favorite lines} so far and write the number~Ordinary days become a book this way
Rest today: one {word|sketch|line} for the day is enough~Short entries keep the habit alive`,
last: `Read from the first page and mark [3/5/8] favorite entries~You have written the story of your year` },
language: { it: 'your <s|language> practice',
first: `<?new>Learn to say hello, please and thank you in <s|your new language>~You can already be polite, which is a real start
<?going># three moments when you wish your <s|language> were better~Those are the words worth learning first
# one person or place you want to use <s|it> with~A real reason keeps you practicing
Choose one app, book or course for <s|your new language> and open it~One is plenty, and you can change later
<?new><?voice>Learn to say your name and where you live~These are the first words you will need
<?going><?voice>Record yourself talking for one minute, and save it~You will love hearing the difference later`,
doing: `<?streak>Do today's lesson {before breakfast|right after lunch|while you wait for something|before you open anything else}~Early lessons never get forgotten
<?streak>Repeat an old lesson you {found hard|have half forgotten|liked}~Old words need a visit now and then
<?streak>Say every sentence in today's lesson aloud~Your mouth needs practice too
<?streak># [three/five/eight] words from today's lesson, without looking~A streak is nice, but the words are the prize
+<?voice>Say [5/10/15] words about % aloud, twice each~Speaking early makes speaking easy ^ Say [3/5/8] full sentences about % aloud~Whole sentences now, not only words ^ Talk about % for [1/2/3] minute(s) without stopping~In your first week this was impossible
<?voice>Learn [3/5/8] <s|new> words or phrases about %~A few good words a day become hundreds
+Cover the meanings and recall [5/10/20] words about %~Trying to remember is what makes it stick
<?voice>Listen to a <s|new> {song|podcast|cartoon|news clip|interview} & and catch {three|four|five} words~Your ear learns the rhythm before the meaning
<?voice>Write [2/4/8] sentences about % in <s|your new language>~Using a word once beats reading it ten times
<?sign>Learn [3/5/8] signs for %~A few good signs a day become hundreds
<?sign>Sign [2/4/8] short sentences about %~Using a sign once beats watching it ten times
<?sign>Retell a {short story|joke|memory|film} in sign language, @ minutes~Stories teach you to use the space around you
<?sign>Practice signing about % in a mirror &~You will see exactly what others see
<?sign>Fingerspell [5/10/15] words about %, slowly and clearly~Clear is better than fast
<?sign>Watch {a story|a chat|the news|a joke} in sign language &, captions or not~Faces and hands speak together
Do a lesson on {words|grammar|everyday phrases|listening} in your app or book &~Steady lessons keep you moving forward
<?voice>Repeat after {a native speaker|a film scene|a podcast host|a song} &, copying the tune~Copying the melody fixes half your accent
Describe {your day|this room|your lunch|a photo|your street} in <s|your new language> for [1/2/4] minute(s)~Use the words you have and go around the gaps
<?voice>Read [3/6/12] lines of a {children's story|menu|comic|news page|recipe} in <s|your new language>~Easy reading teaches grammar quietly
<?casual>Act out {ordering food|meeting someone new|asking the way|calling a friend} for [2/4/8] minutes~You get to rehearse before it is real ^ Act out {a job interview|solving a problem|telling a story|giving your opinion} for [2/4/8] minutes~Harder talks, because you are ready for them
<?work>Act out {a phone call|a team meeting|asking your boss something|helping a customer} for [2/4/8] minutes~You get to rehearse before it is real
<?voice>Watch [5/10/20] minutes of {a cartoon|a cooking show|a series} in <s|your new language>, with captions~Stories carry words into your memory ^ Watch [5/10/20] minutes of {a film|a series|the news} in <s|your new language>, no captions~You will catch more than you expect`,
also: `Review {this week's|last week's|last month's} words and star the stubborn ones~Stubborn words only need a few more meetings
<?voice>Message someone who speaks <s|your new language> {about your day|to ask a question|with a photo}~Most people love it when you try
<?voice>Record yourself {telling a story|describing today|reading aloud} for one minute~In a few months this will make you smile
<?voice>Switch {one app|one game|your phone|your maps} to <s|your new language> until tomorrow~You know the buttons, so the words teach themselves
<?sign>Find a {class|club|video channel} led by deaf signers~Learn from the people whose language it is
<?voice>Learn one <s|local> {saying|joke|polite phrase} and when people use it~It carries a whole culture in a line
Make [5/10/15] cards for {words you forget|useful phrases|tricky verbs}~Small sets get finished
# three things you can {say|understand|read} now but could not before~Progress hides unless you list it
Look for a <s|language> {speaker|class|club|online group} to practice with~Real talk is where it comes alive`,
path: `Introduce yourself in [three/five/seven] sentences without notes~That is a real conversation starter
Tell a short story about yesterday in <s|your new language>~The past is a big door to open
Have a real exchange with someone, even two lines long~This is what all those words were for
<?voice>Read a whole short story or article in <s|your new language>~Finishing one shows you that you can
Explain how to make your favorite dish in <s|your new language>~If you can teach it, you can speak
Give your opinion on something, with two reasons~Now you are more than polite
Spend a whole @ minutes using only <s|your new language>~Your head has to switch over
Tell someone about your plans for next year in <s|your new language>~The future, in your new words`,
last: `<?sign>Record yourself signing a short message about your year~Your hands know so much more now
<?voice>Write a short note in <s|your new language> about your year~In your first week you could not have written it` },
instrument: { it: 'your <s|music> practice',
first: `<?carry>Keep <i|your instrument> out, ready to pick up~If it is out, it gets played
<?fixed>Sit down at <i|your instrument> and play any three notes~That is a beginning
Tune or warm up, then play or sing one sound you like~You have already made music
Choose one song you would love to <w|play> this year~A song you love pulls you through the scales
Find a beginner lesson that suits you and save it~One good teacher beats twenty open tabs`,
doing: `+Practice % &~Small daily practice is how your body learns
<?band>Message the band about {the next practice|one song to try|who brings what}~Bands run on short messages
<?band>Learn your part in one song the band {knows|is trying|wants to play}, @ minutes~Ready parts make practice fun
<?band>Write [3/5/8] {band names|songs to cover|places you could play}~The silly ones are often the best
<?band>Look for {a place to practice|a missing player|a small show to play}~Somebody local has just what you need
<?band>Record a rough idea on your phone and send it to the band~Rough is how songs begin
<v|Play> the hardest {line|bar|change} of your song slowly, [5/8/12] times~Slow and right turns into fast and right
<v|Play> along with {a slow drum beat|a metronome|a recording|a backing track} &~Steady time makes simple music sound good
Work on %, very slowly, &~Your body remembers whatever you repeat, so go gently
+<v|Play> {an old favorite|the first song you learned|whatever you like} &, just for fun~Joy is part of practice
Learn the next [line/two lines/verse] of {your song|a song you love|a holiday song}~Songs are built from little pieces
Give @ minutes to %, with {loose shoulders|a quiet sound|a steady beat}~One thing to focus on is plenty
+Make up your own {tune|rhythm|ending|lullaby} for [3/6/12] minutes~You are allowed to invent
Work out the first notes of {a TV theme|a favorite song|a nursery rhyme|a ringtone} by ear~Your ear gets better every time you guess
Join {the verse and chorus|two hard bars|the start and middle} without stopping, [3/5/10] tries~The gaps between parts are where songs fall apart
<v|Play> your piece once {very quietly|very slowly|with lots of feeling|as if on stage}~It shows you the piece in a new light
Practice % with your eyes closed for [2/4/8] minutes~Your ears take over when your eyes rest`,
also: `Record one minute of {your song|a warm-up|your tune} and save it with the date~You cannot hear yourself improve day by day
Listen closely to a musician you admire and note {the rhythm|the breathing|one nice trick}~You learn to play what you love to hear
Play or sing something for {one person|a pet|a friend on the phone}~Sharing it makes it music
Rest your hands and voice, and listen to {an album|a live show|something new to you}~Rest lets new skills settle
{Clean|Tidy|Add a nice light to} your music space~Cared-for things get used
# the one {spot|change|rhythm} that keeps tripping you up~Naming it turns it into your next practice
Learn what one new music {symbol|word|chord name} means~Every symbol opens up more songs`,
path: `<v|Play> one short song from start to finish, mistakes and all~Finishing is a skill of its own
<v|Play> a whole song along with the recording~Keeping up means you have the time in you
Learn a second song that is a little harder~You are ready for more
<v|Play> two songs in a row without stopping~That is the start of a set
Learn a song in a style you have never tried~New styles teach you new tricks
<v|Play> a song for someone from start to finish~A kind listener changes how you play
Learn a song from memory and put the notes away~Now it is really yours
Record a song you are proud of~Save it where you will find it
Put together a set of three songs~That is a small concert`,
last: `Record your best song and listen to your first recording~That is a whole year you can hear` },
draw: { it: 'your art',
first: `Put a pencil and paper where you usually sit~When they are close, you will use them
Draw a cup in two minutes, and keep it however it looks~You will enjoy finding this one in December
Choose one sketchbook just for this goal~Filling one book is a lovely target
Fill [half a page/a page/two pages] with lines, circles and boxes~Every drawing is made of these`,
doing: `<?share>Look for {a zine|a small gallery|a café wall|an open call|a local art fair} that shows work like yours~Somebody is looking for new work right now
<?share>Choose [3/5/8] pieces that belong together~A small set says more than a big pile
<?share>Take one clear photo of {your best piece|a new piece|an older piece} by a window~You will need good pictures to send
<?share>Write [two/three/five] lines about {you|one piece|why you draw}~Short and true is best
<?share>Send one {message|set of photos|question} to a place that shows art~The worst they can say is not yet
+<v|Draw> % in @ minutes~Ordinary things make the best practice
Make [3/5/10] one-minute sketches of %~Quick sketches teach you what matters
Draw your hand {in a fist|waving|holding something|pointing} &~If you can draw hands, you can draw anything
Shade a {ball|box|cone|cup} with light from {one side|above|behind}, @ minutes~Shadows make flat shapes stand up
Draw % without looking at the paper, then once more looking~It trains your eye to really see
Copy {a corner|a face|a tree|the colors} from a picture you love &~Copying is how artists have always learned
<v|Draw> {a place you remember|a made-up animal|a dream|a house for a mouse}, @ minutes~Imagination needs practice too
Use only {two colors|three shades|one thick line|dots} to <w|draw> %~Limits make you inventive
Draw a {face|figure|pet|building} from a photo &~Look for shapes first and details last
Draw the empty spaces around % for [5/10/15] minutes~This trick fixes proportions like magic
+Add {shadows|a background|color|texture} to an old piece &~Second looks often save a drawing
Draw % from {above|far away|very close up}, @ minutes~A new angle makes it a new subject`,
also: `Watch one short lesson on {perspective|shading|color|faces|hands}~One idea at a time is enough
Flip to {your first pieces|a page from last month|your favorite page} and compare with today's~The pages do not lie
Show a piece to {a friend|someone at home|another artist} and tell them how you made it~People love hearing how
Rest your hand and look for {odd shadows|nice shapes|good colors} today~Artists work with their eyes all day
Put your favorite recent piece {on a wall|on the fridge|in a frame}~You should get to see your own work
Look at one {painting|comic page|poster|book cover} closely for 5 minutes~Looking is half of drawing
List [5/10/15] {things|places|people} you would like to <w|draw>~On blank days the list decides`,
path: `Finish one page you would be happy to show~Finished pages teach more than perfect corners
<v|Draw> yourself in a mirror, kindly~Every artist has one of these
<v|Draw> a whole room, not only one thing in it~You are ready for bigger scenes
Tell a tiny story in [three/four/six] pictures~Pictures can talk to each other
<v|Draw> the same view at two times of day~The light does the teaching
Spend a few days on one bigger piece, starting today~Some ideas need more room
Copy a masterwork in a small size~You will see how it was built
Make a piece as a gift for someone~Art likes to have somewhere to go`,
last: `Redraw the cup from your first week, next to the old one~One year, side by side` },
photo: { it: 'your <s|photography>',
first: `Clean your camera or phone lens~The cheapest upgrade in photography
Take one photo of the light in the room you are in~Photography is mostly noticing light
Make an album called "This year" and add one photo~One place to watch yourself improve
Learn where the focus and brightness controls are~Two controls take you a long way`,
doing: `+Photograph % in [5/10/20] different ways~The best angle is rarely the first
Take [3/5/10] careful shots of %~A theme teaches your eye to hunt
Shoot one {cup|plant|shoe|tool} from {low down|above|very close|far away}, [5/8/15] frames~Moving your feet beats zooming
Take [3/5/10] photos using {only shadows|one color|straight lines|a doorway as a frame}~Limits make you creative
Take a portrait of {a willing friend|yourself|a pet|someone at home} near a window~Window light flatters everyone
Edit one photo: try {brightness|cropping|black and white|color}, and compare~A light touch is usually enough
+Walk & and bring back three frames of {texture|people's hands|signs|the sky}~You will notice your own street again
Tell a tiny story in [3/4/6] pictures about {breakfast|a walk|someone's hands|a journey}~Stories stay longer than single shots
Photograph % where the light is softest~Soft light makes ordinary things lovely
Leave lots of empty {sky|wall|floor|water} around your subject, [3/5/8] shots~Space tells the eye where to rest
Return to a place you shot before and try {another angle|another time|another mood}~Same place, different photo
Film a [10/20/40]-second clip of {water|traffic|hands at work|leaves moving}~Movement teaches timing`,
also: `Choose your [5/10/20] best {photos so far|portraits or faces|quiet photos} for one album~Choosing is a photographer's real job
Study one famous photo and work out where the {light|camera|focus} is~You will start to see it everywhere
Show {a friend|someone at home|a photographer} your best photo and ask what they see~Fresh eyes find the real subject
Plan a photo walk {at sunset|in the rain|in a market|by water}~A plan doubles what you bring home
Learn what {the timer|focus lock|night mode|the grid} does on your camera~One button at a time
{Back up your photos|Sort this month's photos|Name your albums}~Lost photos cannot be retaken
Choose one photo to {print|frame|send as a card}~A print makes it real`,
last: `Choose your best [6/9/12] photos of the year~Now you have a gallery` },
cook: { it: 'your cooking',
first: `Choose [two/three/five] things you would love to cook or bake~Cooking what you crave keeps you cooking
<?savory>Learn to hold a knife and tuck in your fingers~Young cooks should have an adult beside them
<?bake>Check your oven, tins and scale, and clean them~Good tools make steady results
Check which pans and tools you have, and clean them~Three tools can make most dinners
Pick one of those and list what you need for it~Half of cooking is having the things`,
doing: `<?kin>Ask <kin> about one {dish|secret ingredient|kitchen mistake|holiday meal}, and note it down~The stories go with the recipes
<?kin>Write one recipe from <kin> neatly, with {a photo|the story behind it|their exact words}~One day this page will be a treasure
<?kin>Plan the next time you cook with <kin>: {the day|the dish|what to bring}~It is as much about the time together
<?kin>Ask <kin> to show you how {much is a pinch|the dough should feel|they know it is done}~Hands know what recipes leave out
<?m10>Prepare %~Small jobs like this are the heart of cooking
<?bread>Mix or feed {a starter|a small dough|a flatbread dough} for [5/10/15] minutes~Your hands learn what the right feel is
+<?bake>Weigh out the dry ingredients for your next {bake|loaf|batch}~A weighed bake is a calm bake
<?bread><?m10>{Knead|Fold|Stretch} some dough for [4/8/15] minutes~You will feel the dough change
<?savory>Practice chopping {an onion|a carrot|herbs|a pepper}, slow and neat, for [3/5/8] minutes~Slow is safe, and even pieces cook evenly
<?savory>Mix {a dressing|a dip|a spice mix|a marinade} and taste it until you like it~One good sauce lifts ten meals
<?m20>Cook one part of your next meal: {the rice|the vegetables|the sauce|the eggs}~Every real meal teaches something
<?savory>Taste {two spices|three herbs|lemon and salt} on plain rice or bread~Tasting trains the best tool you have
Learn a new way to cook {eggs|rice|vegetables|noodles|potatoes} and note the steps~Basics have endless versions
+{Chop|Measure|Wash|Soak|Thaw} something for tomorrow's meal~Tomorrow's cook will thank you
<?m10>Make a simple <s|new> {snack|side dish|drink}~Short recipes count as cooking
Plan one change to a dish you know: {a new spice|a new vegetable|a crunchy topping}~That is how recipes become yours
Plan how to use up {a tired vegetable|leftovers|an open jar|old bread}~Good cooks waste little
Read a <s|new> recipe {twice|aloud|from a relative} and list what you need~Ready ingredients make cooking calm
<?m10><?savory>Season a {soup|sauce|salad} bit by bit, tasting [3/4/5] times~You learn salt and acid by tasting
Watch how someone {chops fast|folds dough|makes a sauce|plates a dish}~Hands show what recipes leave out
<?bread>Learn what one ingredient does: {yeast|salt|flour|water}~Knowing why lets you fix what goes wrong
<?cake>Learn what one ingredient does: {eggs|butter|baking powder|sugar}~Knowing why lets you fix what goes wrong
<?bread>Practice shaping {a roll|a round loaf|a twist} with a little dough~Neat shapes bake evenly
<?cake>Read why cakes {sink|crack|dry out|stay raw in the middle}~Most trouble has one small cause
<?cake><?m10>Practice {folding in flour|whisking eggs|lining a tin|creaming butter and sugar}~Air is what holds a cake up
<?cake>Check {your oven heat|your tin size|your baking powder} against the recipe~These three are behind most flat cakes
<?bread>Learn to tell when {bread|a roll|a crust} is done~Timing is most of baking
<?cake>Learn to tell when {a cake|a tray of cupcakes|a cookie} is done~Timing is most of baking`,
also: `# what you would {change|keep|add} in the last thing you made~Notes turn a mistake into a recipe
Watch a cook make <food|a dish you love> and note {one trick|the timing|the tools}~One trick is enough for a day
Ask {a relative|a friend|a neighbor} for a recipe they know by heart~The best recipes are never written down
Plan one {dish|breakfast|dessert} for the weekend and list the ingredients~A plan makes the shopping easy
Save your [3/5/8] best {recipes|quick meals|ideas to try} in one place~Your own cookbook starts as a list
Look up what {an unfamiliar spice|a new vegetable|a sauce you have not tried} tastes like~Each new flavor opens up new dishes
{Clear and wipe your cooking space|Sharpen or sort your tools|Tidy one kitchen shelf}~An empty counter invites you to cook`,
path: `<?m10>Cook one whole dish you have never made, on a day with time~A new dish is a small adventure
<?m10>Make a favorite without looking at the recipe~Your hands are starting to know it
<?m10>Cook something for one other person~Food tastes better with company
<?m10>Make a dish you once thought was too hard~It is only a list of small steps
<?m10>Cook a whole meal with two parts ready at the same time~Timing is the last secret of cooking
<?m10>Write one of your own recipes from start to finish~Now somebody else can make it
<?m10>Make a dish from a country you would like to visit~Your kitchen can travel`,
last: `Plan a small meal for people you love~This is what it was all for` },
garden: { it: 'your garden',
first: `Find the spot that gets the most light and watch it today~Light decides almost everything
Choose [one/two/three] easy plant(s) to begin with~Mint, beans and sunflowers forgive beginners
Gather a pot, some soil and something to water with~Three things are enough to start
Plant or pot one thing, however small~You are a gardener from today`,
doing: `+Look closely at <s|your favorite plant> for 5 minutes: {leaves|stems|soil|buds}~Watching is real gardening
+Water {whatever is dry|your thirstiest plant|new plants|the pots} and check the soil with a finger~A finger knows more than a schedule
Sow [one pot/two pots/a tray] of {herbs|salad|flowers|beans}, or plan the next sowing~Something new should always be on the way
Check your plants for {bugs|yellow leaves|new buds|holes or spots}, under the leaves too~Problems caught early stay small
Trim off {dead leaves|faded flowers|leggy stems} for [3/6/12] minutes~Plants put the energy into new growth
Loosen and feed the soil in one {pot|corner|bed|window box} for [5/10/15] minutes~Good soil does the work for you
Tidy one {corner|shelf|bed|path} of your growing space &~A tidy space shows you what needs care
<?any>Take a cutting of {mint|a houseplant|a herb} and stand it in water~A free plant is the best kind
<?sell>Choose the best {few|handful|basket} you would be proud to sell~Good ones sell themselves
<?sell>Ask {a neighbor|a market stall|a café} what they pay, and for how many~A real price makes it a real plan
<?sell>Make a {small label|price list|sign} for your stall or doorstep~It says you take care
Support or tie up one {climbing|leaning|heavy} plant~A little help keeps stems from snapping
Pull weeds & {around your plants|between the cracks|from one pot or bed}~Little and often keeps weeds from winning
Collect {scraps for compost|dry leaves|seeds to save} &~Gardens love to be given things back
Move or turn {the pots on one shelf|a shady plant|a leaning plant} toward better light~Plants lean toward what they need`,
also: `Look up the best {light|watering|soil} for <s|one of your plants>~Two minutes of reading can save a plant
Look up what to {plant|pick|prune} this month where you live~Timing matters as much as care
Ask a gardener near you {what grows well there|how they deal with pests|when they sow}~Neighbors know your soil
Sit with your plants for 5 minutes and {do nothing|listen|have a drink}~You grew this place, so enjoy it
# what is {growing well|struggling|new} this week~Your notes become next year's plan
Give away {a cutting|some seeds|something you grew}~Gardens get better when shared
Clean your {pots|trowel and scissors|watering can}~Clean tools keep plants healthy`,
last: `Save seeds or a cutting from your favorite plant~Next year has already begun` },
craft: { it: 'your <s|craft>',
first: `<?wood>Find your eye protection and learn how each tool is used safely~Good woodworkers keep all ten fingers
Gather your <s|craft> things into one box or bag~Ready to grab means ready to make
Choose one small first project you could finish in a week~Finishing something early builds belief
Make one tiny practice piece, and keep it~It will be fun to compare later
Save one clear beginner guide for <s|your craft>~One good guide is plenty to start with`,
doing: `+Practice % &~Repeating a basic is never wasted
Make a small test piece to try %, @ minutes~Testing first saves the real piece
+Work on your project & {with good light|with music on|in good company}~Little sessions finish big things
Work & and aim for {neat edges|even spacing|a steady rhythm}, not speed~Speed arrives by itself
Work on %, with relaxed hands, &~Tight hands tire quickly
Finish one {edge|small section|row or seam|corner}~One finished bit feels good to look at
Try a {new color|new material|new pattern|new tool} on a scrap &~Scraps are where ideas are safe
Make something small for {a friend|your home|a gift box|a child}, @ minutes~It is easier to finish when it is for someone
Spend @ minutes on the {fiddly|dull|scary} part you have been putting off~It is usually shorter than the dread
Undo and redo one {wobbly|uneven|loose} part~Makers fix things, and it shows
Copy a small detail from {a piece you love|something at home|an old pattern} &~Copying teaches your hands new tricks`,
also: `Sort your {supplies|tools|scraps} and list what is running low~Knowing what you have saves money
Watch someone skilled at <s|your craft> and note {one trick|how they hold things|how they finish}~Hands teach hands
Take a photo of {your project|a detail you like|a mistake you fixed} today~In-between photos are the best ones
{Stretch|Warm|Rest} your hands for [2/3/5] minutes~Your hands are your best tool
Show {a friend|someone at home|another maker} what you are making~Their questions will give you ideas
Look through {patterns|colors|ideas} and save [one/two/three]~There is joy in choosing what is next
Find a {maker group|class|craft fair} near you, or online~Making together is a very old pleasure`,
last: `Finish one piece, sign it and add the date~Finished and signed is a proud feeling` },
code: { it: '<s|your code>',
first: `Choose one free beginner course or guide and open it~One good guide beats twenty open tabs
Make a program say hello with your name~You have written software
# one thing you would love to make~A project you care about teaches fastest
Change one thing in an example and see what happens~Breaking it safely is how you learn`,
doing: `+Work through your course &, typing every {example|line|exercise}~Typing it teaches more than reading it
Write %~Small programs teach big ideas
Write [5/10/20] lines of code without copying, for {a list|a loop|a small tool}~Trying from memory shows what you know
Solve [one tiny/one easy/one medium] puzzle about {words|numbers|lists|dates}~Puzzles stretch a different muscle
Look up one {word|command|error} you keep seeing and try it out~One fewer mystery
Explain [3/6/12] lines of your code aloud {to a friend|to a pet|to yourself}~If you can say it, you understand it
Add one tiny feature to <s|your project>: {a button|a message|a color|a setting}~Small steps keep a project alive
Build one small piece of <s|your project> &: {a screen|a list|a form|a menu}~Apps are made of pieces this size
Work on one {bug|error message|slow spot} for [5/10/20] minutes~Every bug teaches you one thing for good
Rewrite [3/8/15] lines so they are {easier to read|shorter|better named}~Clear code is kind to future you
Change an old program so that it does {one new thing|the opposite|it twice|it backward}~Playing with code makes it yours
+Sketch one {screen|button|idea} for <s|something you would like to build>~A drawing makes the code easier to plan`,
also: `Show {a friend|someone at home|another learner} something you made, even if it is small~A demo is the best reward
Plan your project's next {three steps|screen|week} on paper~Thinking away from the keyboard saves hours
Read [10/20/40] lines of someone else's code and note one {trick|new word|neat idea}~Reading good code is how good habits spread
Take a @-minute walk and think about {a bug|a name|your next feature}~Many bugs are solved away from the screen
# what you learned this week {in three lines|for a beginner|and one open question}~Explaining it makes it stick
{Save a copy of your code somewhere safe|Delete code you no longer use|Name your files clearly}~Backups let you be brave
Find a friendly {forum|club|mentor} for people who code~Everyone who codes got help from someone`,
path: `Finish one tiny program you can use yourself~Useful beats clever
Make something with a screen or page, not only text~Now other people can use it
Build something that remembers what you typed~Saving things is a big step
Ask someone to try what you made, and watch quietly~Watching teaches more than asking
Write a program from a blank file without a guide~You no longer need the training wheels
Put something you made online, or on another computer~It lives outside your desk now
Go back to your first program and improve it~It will look very small
Plan a bigger project in [five/eight/ten] steps~You are ready for something real`,
last: `Finish one small project and give it a name~Finished and small beats huge and half done` },
study: { it: 'your <s|studies>',
first: `# where you are now in <s|school>, and where you want to be~A clear gap is easier to close
Clear one spot for studying and put a pen there~Your brain learns that this is the place
Write every due date you know on one calendar~Nothing can sneak up on you now
List the [two/three/five] topics that feel hardest~Those are where your best points are hiding`,
doing: `Study %, notes closed, for [5/10/20] minutes~Testing yourself beats rereading
Work on your {hardest|longest|next} assignment &~Starting is the hardest part, and you just did
+Answer [2/4/8] practice questions on %~Practice shows you what you really know
+Explain % out loud {as if you were the teacher|to someone at home|in plain words}~If you can teach it, you own it
Begin homework that is due {next|later this week|next week} &~Early starts make calm evenings
Turn % into [4/8/15] {flashcards|quiz questions|little sketches} and test yourself~Small cards fit into small moments
Write everything you remember about %, then check~The gaps show you what to study next
Note what is still unclear about %, [5/10/20] minutes~Finding the fog is the first step out of it
Shrink % to [3/5/8] {key points|lines|words and a drawing} from memory~Short notes are easy to review later
Redo [1/2/4] question(s) you got wrong {last week|a while ago|on your last test}~Old mistakes are the best study guide
Mix [3/6/10] questions from {this month and last|two old chapters|your hardest topics}~Mixing topics makes learning last
Work through one {hard question|past test question|tricky example} on %~One solved well beats ten skimmed`,
also: `Write one question for {your teacher|a classmate|a study group}, then ask it~Teachers like students who ask
Look at {the next two weeks|tomorrow|the next test} and plan the busy parts~A plan now is calm later
Take a real break & {outside|with a friend|with music}, no books~Your brain files things away while you rest
Swap [three/five/eight] quiz questions with {a classmate|a friend|someone at home}~Two heads and fewer yawns
Find one {video|podcast|diagram} that explains a tricky part of <s|class> well~A new voice can make it click
Tidy your {bag|notes|folder} for <s|school>~You cannot study what you cannot find
Check your latest {marks|homework|quiz} and circle one thing to fix~One fix at a time adds up
Put out your {books|clothes|lunch things} for tomorrow, then sleep early~Sleep is when learning settles`,
last: `Compare your latest marks with your first ones~That gap was closed a few minutes at a time` },
exam: { it: 'your <t|exam> preparation',
first: `<?drive>Check the age and permit rules for driving where you live~You want to start the right way
Write the date of <s|your exam> where you will see it~If there is no date yet, write a target
Find out what is on <s|the exam> and how it is scored~Know the game before you practice it
Try [3/5/10] sample questions to see where you stand~A first score is only a starting line
List your [two/three/five] weakest areas~Weak areas are where points come fastest`,
doing: `+Do [3/6/12] practice questions on {your weakest topic|a topic you like|a mix of topics}~Checking the answers is where you learn
Spend @ minutes on your weakest {topic|question type|section}~Ten points often hide in one topic
Answer [3/5/10] questions {against the clock|without notes|in test conditions}~Practice under pressure makes the real one feel normal
Redo [2/4/8] questions you got wrong {last week|last month|on your last practice}~A fixed mistake is a point in the bank
Make [4/8/15] flashcards on {facts you forget|key terms|rules and formulas}~Two minutes with cards fits anywhere
Explain one hard {idea|answer|rule} aloud in your own words~Saying it plainly shows if you have it
+Test yourself on [5/10/20] flashcards {in random order|from last month|while you walk}~Trying to remember is what makes it stick
Write a one-page cheat sheet on a {hard|big|dull} topic from memory~You will not need it once you have made it
Mix @ minutes of questions from {three topics|old and new topics|easy and hard ones}~The real exam will not sort them for you
Study one {example|worked answer|explanation}, then do a similar one~Copy the thinking, not the words
Answer [3/6/10] questions, {reading each twice|underlining key words|checking each one}~Careful reading saves easy points
Learn how to {skip and come back|rule out wrong answers|check your work fast}, and try it~Good habits are worth real points`,
also: `Plan which topics to cover {each day this week|this weekend|before the month ends}~Then you can stop worrying about the rest
List [three/four/six] common {traps|question types|mistakes} in <s|the exam>~Traps only work on people who do not know them
Rest today: @ minutes {outside|with music|with friends} and no notes~A rested brain remembers more
Ask {someone who passed|a teacher|an older student} for their best tip~They were where you are now
Practice {slow breathing|a calm start|sitting still} for [2/3/5] minutes, as on exam day~Calm is a skill you can bring with you
<?drive>Plan your next drive with {an instructor|a licensed adult}~Real roads need someone experienced beside you
Book <s|the exam>, or check the {date|place|rules}~A settled date gives your days a shape
Look at {your practice scores|your last mistakes|your timing} and find the pattern~Ups and downs are normal, and the trend matters`,
path: `Do one full section of a practice test in one sitting~Long sits need training too
Compare your latest practice score with your first~That gap is your work
Teach someone the topic that used to scare you~Teaching finds the last holes
Plan one full practice test on a free morning~A rehearsal takes the fear out of the day
Choose your three best points-per-minute topics~Spend your time where it pays
Redo your very first practice questions~They will feel like old friends
Do a full section with a few minutes to spare~Calm and quick, at the same time`,
last: `Pack or list what you need on exam day~One less thing to think about that morning` },
college: { it: 'your college applications',
first: `Write a list of [3/5/8] colleges you are curious about~Curious is enough for now
Make one folder for everything about applying~Nothing gets lost when it has a home
# what matters to you: size, place, cost, subjects~Your list is better than any ranking
List three adults who know you and your work well~One of them may write for you later`,
doing: `Write [60/120/250] words about {a day that changed you|something you love|a problem you solved|a place you know}~Small stories make the strongest essays
+Read about one college & and note {a class|a club|a tradition} you like~Real reasons make better essays and choices
List [5/8/12] small moments that show {who you are|what you care about|how you help}~One of these could be your essay
Rewrite [one paragraph/two paragraphs/half an essay] to {sound like you talking|add one detail|start sooner}~They want to hear a person
+# [1/2/3] thing(s) you have done, for your {activities list|essay ideas|interview answers}~You will forget the details, so save them now
Look up [1/2/4] {scholarship|grant|fee waiver}(s) that could fit you~Few people look, and that helps you
Do @ minutes of work on the class {that matters most|you find hardest|you like best}~Good grades open the most doors
Write why one college fits you, in [3/5/8] {sentences|honest reasons}~If you cannot, that tells you something too
Draft [one/two/three] answer(s) to {common interview questions|"Why this college"|"Tell me about yourself"}~Saying it once makes it easier to say again
Write [3/5/8] possible first lines for {your essay|a short answer|a scholarship essay}~The fourth or fifth is often the one
Fill in one {page|section} of a form, or gather what it needs~Forms are easy in small bites
Cut [20/40/80] words from a draft: {the slow part|what repeats|what anyone could say}~Shorter says more`,
also: `Ask {a counselor|a teacher|a college student} one question about applying~Helping you is what they are there for
Plan {a visit|an online tour|a talk with a student}~A student will tell you what a website will not
Check {your calendar|your checklist|your inbox} for the next deadline~Two minutes now saves a late night
Read your draft aloud and mark anything {that is not you|too long|you could show, not tell}~Your ear knows your voice
Take the day off from applications and {see a friend|go outside|sleep early}~You are more than an application
Talk with your family about {costs|hopes|how far away is too far}~Early talks are easier talks
Ask {a friend|a teacher|a relative} what they think you are good at~Others see what you take for granted`,
last: `Plan how you will celebrate when everything is sent~Sending it is the win you control` },
job: { it: 'your <s|job search>',
first: `# [3/5/8] things you want in <t|your work>~You can only find it if you can describe it
# [3/5/8] things you have done that you are proud of~This is the raw material for everything else
Open your résumé, or a blank page with your name on it~It is a living document from today
List [3/5/8] people who could give you advice~Most good chances come through people`,
doing: `Improve [1/2/4] {résumé|profile} line(s) with {what you did|what changed|a real number}~Results are what people remember
+Find and save [1/2/4] {opening|project|course}(s) that could suit you~You are learning what is out there
Send a friendly message to {an old coworker|someone in a job you like|a friend of a friend}~Most people like being asked about their work
Spend @ minutes {reading about|practicing|watching someone use} a skill your next role needs~One skill can change which doors open
Practice answering "{Tell me about yourself|What are you good at|Why this role|Tell me about a mistake}"~Said aloud a few times, it sounds like you
+# one story to tell in an interview: {a win|a problem you solved|a time you helped|something you learned}~You will need these later
Research one {company|team|role} & and write down a good question~Good questions come from knowing a little
Write [3/5/8] lines of {a cover letter|a pitch for yourself|a follow-up note}~A rough version is easy to improve
Work on a small sample that shows {your skill|your thinking|your style}, @ minutes~Showing is stronger than telling
Ask one person for feedback on {your work|your résumé|a recent project}~One honest note can save you months
Apply for one job that {fits you well|stretches you a little|a friend pointed out}~You do not have to feel ready
Follow up on one {message|application|conversation}~A kind nudge often gets the answer`,
also: `List {who you contacted|what you applied for|who owes you a reply} and what comes next~A simple list keeps you steady
Thank someone who helped you {with advice|with an introduction|with a kind word}~Thanks builds the best kind of network
# what a great {workday|boss|team|first month} looks like for you~Aim for the day, not only the title
Ask {a friend|a relative|a coworker} how they got the job they have~The real path is rarely the official one
Take a break from it today and {see a friend|go outside|do a hobby}~Rest keeps you sounding like yourself
Read one article about {your field|a company you like|a new skill} and note one idea~It gives you something to talk about
Tidy your {inbox|desk|profile photo and headline} for [5/10/15] minutes~Clear space, clear head`,
path: `Ask someone to read your résumé and tell you what stands out~It should be the thing you want them to see
Have one real conversation with someone in a role you want~Ten minutes of truth beats ten articles
Do a full practice interview with a friend~Better to stumble here than there
# what you would say if they asked about pay~A prepared number is a calm number
Ask someone in your field what they look for when they hire~Now you know what to show them
Update your profile so that it matches the job you want~People believe what they see first
Apply for one thing that feels slightly too big~Somebody gets those jobs`,
last: `Update your résumé with everything from this year~Do it while you remember` },
business: { it: 'your <s|business>',
first: `Write in one sentence who you help and how~If it fits in a sentence, people can repeat it
List [3/5/8] people who might need what you offer~Real names are better than a market
# the smallest version you could sell or show soon~Small and real beats big and someday
Ask one person what bothers them about this problem today~Their words will become your words`,
doing: `+Ask one {customer|friend|stranger who fits} {what they need|what they use now|what would make them switch}~Ten real answers beat a business plan
Look at how a similar business {explains itself|sets its prices|welcomes customers|shows its work}~See what they miss, and do that
+Tell [one person/two people/four people] what you are {making|selling|trying to fix}~Nobody can buy what they have not heard of
Improve your {product|photos|welcome message|packaging|prices page} &~Little fixes are what people feel
Make or test a small {sample|version|page|label} &~Seeing it changes what you think
Write a {post|flyer|message} that says what you do, in plain words~Clear beats clever
Send [1/2/4] friendly {offer|follow-up|hello}(s)~Sales are mostly kind, regular asking
# what one sale {costs you|brings in|leaves over after costs}~Knowing this keeps a business alive
Work on the next thing a customer will {see|read|touch}, @ minutes~It is the part that earns trust
Fix the one thing people {ask about|complain about|get stuck on} most~One fix, many happier people
Ask a happy customer or friend for {one sentence about you|a photo with it|someone else to tell}~Other people's words are the best advert
Try one new way to {find customers|take orders|say thank you|show your work}~Small tests cost little and teach a lot`,
also: `# your numbers for {this week|this month|your best day}: people, sales, money~Three numbers tell most of the story
Learn one rule about {taxes|permits|selling online|keeping records} where you live~A little paperwork now prevents a lot later
Thank {a customer|a helper|a supplier|someone who shared it} by name~People come back to those who notice them
Take a rest day and {go outside|see friends|make something else}~Good ideas arrive when you stop looking
Ask someone who runs a business about their {first year|worst mistake|first customer}~Their mistakes are free lessons
Tidy your {records|receipts|messages} for [5/10/15] minutes~Future you will be very grateful
Choose the one {customer|task|problem} to focus on this week~A short list gets done`,
path: `Show a first version to someone who might really buy it~Their first question is gold
Make your first offer with a real price on it~A price makes it a business
Ask a first buyer why they said yes~Then say that to everyone else
# what you will stop doing~Saying no makes space for what works
Raise, lower or explain one price, on purpose~Prices deserve a decision, not a guess
Ask a past customer to come back~The second sale is easier than the first
Look at your best month and work out what caused it~Then do more of that`,
last: `Add up what you made, sold and learned this year~Count all three, because all three matter` },
audience: { it: 'your <s|channel>',
first: `Write one sentence: who is your <s|channel> for?~When you know who you are talking to, it gets easier
List [5/8/12] ideas you could talk about for an hour~Start with what you never get tired of
Save [3/5/8] creators you admire, and why~Your taste is a map
Choose a pace you could keep on a bad week~Steady beats often`,
doing: `+Write [3/5/10] {titles|opening lines|ideas} and star the best~The opening decides who stays
Outline your next <one|piece>: {a story|a how-to|a list|an opinion}, in [3/5/8] short lines~A little plan makes making quick
Note [2/4/8] questions people ask about your topic {online|in comments|in real life}~Each question is a future piece
Improve the {opening|title|ending|middle} of your next <one|piece>~It is the part people remember
Work on your next <one|piece> &: {the start|the main part|the last touches}~Making is the part you control
Make a rough {opening|section|version} in @ minutes and do not polish it~Rough and real teaches you faster
Practice {your opening|telling a story|writing titles|editing|speaking slowly} &~One craft skill at a time
Share something finished {in one new place|with one person who fits|in a group}~New people need a way to find you
+Reply kindly to [2/4/8] {comments|messages|other creators}~A community is built one reply at a time
Turn {an old idea|a question you got|a mistake you made} into a new <one|piece>, @ minutes~Good ideas deserve a second life
Cut the slowest part from {your opening|the middle|your longest piece}~Nobody misses the slow part`,
also: `Look at your {best|worst|oldest} piece and write one guess why it did that~Look for the reason, not only the number
Ask one person what they would like to {see|hear|learn} next~They will gladly tell you
Check that nothing in {your photos|your page|your last piece} gives away private details~Keep your address and school to yourself
Take a day off from {checking the numbers|posting|reading comments}~Your worth is not a follower count
Plan your next [two/three/five] {pieces|topics|titles} on a calendar~A plan takes the panic out of posting
Study one piece you love and note how it {starts|ends|keeps you watching or reading}~Good openings can be learned
Tidy your {page picture|description|best pieces} for new visitors~New people decide in seconds`,
last: `Choose your [3/5/8] best pieces of the year and share them again~New people have not seen them` },
focus: { it: 'your focus',
first: `# the one thing you most want time for~Time follows what you name
Notice what pulled you away from your work today~You can plan for a distraction you know
Clear everything off your desk except one task~One thing in sight, one thing in mind
Choose the hour when you think best~Give that hour to what matters`,
doing: `+Work on one thing & with your phone {in a drawer|in another room|switched off}~One calm stretch beats a busy hour
+Tackle {a call|a form|an email|a chore} you have been putting off for [2/5/10] minutes~Once it is started it gets smaller
Write tomorrow's top {three tasks|task|two tasks} on paper~You will wake up already knowing
Break {a big task|a scary task|a vague task} into [3/5/8] tiny steps~Tiny steps do not need courage
Finish [one/two/four] {quick job|little chore|loose end}(s)~Small jobs take up more room in your head than in your day
Set a timer & and race it on {a dull job|your to-do list|some paperwork}~A clear end makes starting easy
Block @ minutes tomorrow for {your main task|a job with a deadline|something you care about}~If it has a time, it has a chance
Clear [5/10/20] {emails|messages|files|open tabs}~Less noise, more room to think
Say no to, or postpone, one {errand|meeting|favor|plan} that can wait~Every no protects a yes
Do one {chore|task|errand} from start to finish without switching~Finishing is a skill, and it grows
Lay out what you need for {tomorrow morning|your next big task|your next trip out}~Early is a very calm place
Do the {hardest|dullest|oldest} item on your list for [5/10/20] minutes~The rest of the day feels lighter`,
also: `Look back at your week and circle the {best-used hour|calmest day|biggest time thief}~Make another one like it
Find [one/three/five] thing(s) on your list to {drop|hand to someone|move to next month}~Not everything needs doing
Take a real break: @ minutes {outside|with music|with a stretch} and no screen~Rest is how focus refills
Tidy {your desk|your bag|your computer desktop} for [4/8/10] minutes~A clear space removes one excuse
# {when|where|with whom} you get the least done, and why~Put easy jobs there
Turn off {notifications|badges|sounds} from [2/4/6] apps~Quiet tools make a quiet mind
Ask {a friend|a classmate or coworker} to work quietly alongside you~It is easier to start when someone else has`,
last: `# the three tricks that help you focus~They are your own user manual` },
family: { it: 'family time',
first: `# one thing each person you love enjoys~The best time together starts with their favorite thing
Ask <s|someone in your family> what they would love to do with you~Their answer may be simpler than you think
Choose one meal or evening a week that is for family~A regular time becomes a tradition
Pick a place to leave your phone when you are together~Full attention is the real gift`,
doing: `<?kids>% with <s|your kids>~{Play is where kids open up|They will remember this|Ten silly minutes beat an hour of half attention}
+Ask <s|someone at home> about {the best part of their day|a favorite memory|a dream they had|what made them laugh}~Listening is a way of loving
Show or send <s|a relative> {an old photo|something funny|a kind note|a song you like}~It takes minutes and lasts all day
<?m10>{Cook|Set the table|Wash up|Fold laundry|Water plants} with <s|someone at home> &~Good talks happen over small jobs
Go for a @-minute walk with <s|someone in your family> and {look for birds|swap stories|talk}~Side by side is an easy way to talk
<?kids>% with <s|your kids>, and follow their lead~It shows that their world matters to you
Do one small kindness for <s|someone at home>: {a snack|an errand|a warm drink|a note}~Help says love very clearly
+<?young>{Read|Sing|Draw|Dance|Build something} with <s|someone at home> &~Small rituals are what people remember
+<?grown>Call <s|them> and ask about {their week|an old friend|a family recipe|their plans}~A short call can make a whole day
<?grown>{Play cards|Listen to old songs|Have a warm drink|Look through old things} with <s|them> &~Slow time together is the best kind
<?grown>Ask <s|them> to teach you {a recipe|a song|a skill|a family story}~Being asked is a kind of gift
Give <s|them> @ minutes of full attention, {no phone in sight|just listening|doing what they like}~They notice more than you think
<?kids>% with <s|your kids>, phone in another room~They notice more than you think
Tell <s|someone at home> one thing you {admire|appreciate|love|find funny} about them~People keep those words for years
Look at old {photos|videos|drawings|letters} with <s|your family> for [5/10/15] minutes~Old stories tie people together
Let <s|someone else> choose {the music|the game|the story|the snack}, and join in &~It shows that their world matters to you`,
also: `Plan one {outing|meal|game|lazy morning} together this weekend~Looking forward to it is half the fun
Ask an older relative about {their school days|their first job|how they met someone|a family recipe}~Save the story while you can
Take one {photo|short video|voice recording} of an ordinary moment together~Ordinary is what you will miss one day
Say {sorry|thank you|well done} for one small thing~Small repairs keep families strong
# {a funny|a kind|a clever|an odd} thing someone said this week~These lines turn into family treasures
Put {birthdays|school or work events|a day out} on your calendar~Remembering is a quiet kind of love
Take @ minutes for yourself: {a walk|a book|a nap|music}~You have more to give when you are rested`,
last: `Make a list of your favorite moments together this year~Read it aloud to them` },
parent: { it: 'this with <s|your child>',
first: `# what you would like to be easier, in one sentence~One clear change is enough for now
Notice when it goes well and when it does not, just for today~There is nearly always a pattern
<?older>Choose one small first step that <s|your child> can manage~Easy wins build trust on both sides
<?little><?nofeed>Look up how much sleep is usual at this age~It may be less than you think, and that helps
Agree with the other grown-ups at home on one way to do it~The same answer everywhere makes it simple`,
doing: `<?feed>Offer {a tiny taste|one small try|it once}, and let them say no~No pressure is what works in the long run
<?feed>Try it at {a calm time|a different time of day|a moment when they are a little hungry}~Timing makes a big difference
<?feed>Let them {touch and smell it|watch you have some|hold it themselves} first~New things need to become friends
<?feed>Try it {a little warmer or cooler|in a different cup, bowl or bottle|cut or held another way}~Small changes can change everything
<?feed>Ask {a nurse or doctor|another parent|a health visitor} what they would try next~They have seen this many times
+<?feed>Keep the mood light, and stop {after a few minutes|when they turn away|while it is still friendly}~Tomorrow is another chance
<?feed># what they {tried|liked|turned away from} today~A week of notes shows a pattern
<?feed>Ask {a partner|a relative|a friend} to offer it instead~Sometimes another face helps
+<?feed>Have a cuddle and a rest together &~You are both learning
<?little><?nofeed>Keep the hour before bed {dim|quiet|slow} tonight~Babies read the room before they read the clock
+<?little><?nofeed>Lie down {while they nap|for ten minutes|as soon as you can} today~Your rest is half of this goal
<?little><?nofeed># when they {slept|woke|were fed} today~A week of notes shows you a pattern
<?little><?nofeed>Get the night ready: {nappies and wipes|a dim light|water for you|a clean sheet}~Fewer steps in the dark
<?little><?nofeed>Ask a nurse or doctor about {night feeds|how much sleep is usual|safe sleep}~They hear these questions every day
+<?little><?nofeed>Agree who gets up {first|after midnight|at the weekend} tonight~Shared nights are shorter nights
<?little><?nofeed>Put them down {at the same time|in the same place|sleepy but awake} tonight~The same thing every night is a kind of lullaby
<?little><?nofeed>Ask {a friend|a relative|a neighbor} to hold the baby while you sleep~People love to be asked for this
<?little><?nofeed>Go to bed early tonight, even if {the dishes wait|a message waits|it feels silly}~One extra hour changes a day
<?little><?nofeed>Try one calm sign that it is night: {a song|a soft phrase|a warm wash}~Small signs work slowly and surely
<?little><?nofeed>Check their bed is {clear and flat|the right temperature|dark enough}~Safe and simple helps everyone rest
+<?older>Keep the same {order|time|words} for it {today|tonight|tomorrow}~Children relax when they know what comes next
<?older>Tell <s|your child> what will happen {in short words|with a little story|with a drawing}, before it starts~No surprises means fewer battles
+<?older>Praise one small try, out loud and {right away|in front of someone|with a hug}~What you notice is what grows
<?older>Make it a game: {a song|a race with a timer|a sticker|a silly voice}~Fun gets further than pushing
<?older>Offer two choices, both fine with you: {which first|which one|now or in five minutes|where}~A little say makes a big difference to a small person
<?older>Get one thing ready before it is needed: {clothes|a snack|a quiet corner|a favorite toy}~Calm is mostly preparation
<?older># how it went in one line: {what helped|what came just before|how long it took}~A week of notes shows you the pattern
<?older>Show <s|your child> how {you do it|a toy does it|an older child does it}, slowly~They copy more than they listen
<?older>{Read a picture book|Watch a short cartoon|Make up a story} about it with <s|your child>~Someone in a story has the same problem
<?older>Make the step smaller if it is {a fight|too long|scary}~Going back one step is not losing
+<?older>Take three slow breaths before you answer a {no|wail|slammed door}~Your calm is the one they borrow
Spend [5/10/15] minutes on {play|cuddles|something silly} with no goal at all~A full heart makes hard things easier`,
also: `Ask {a nurse or doctor|a teacher|another parent} what has worked for others~You are far from the first to ask
Rest when you can: {a nap|an early night|ten quiet minutes}~Tired parents need looking after too
Ask {a partner|a relative|a friend} to take one turn~You do not have to do every round
# one thing that is easier than {last month|last week|at the start}~It moves slowly, and then all at once
Let it go for one day, and {enjoy|play with|cuddle} <s|your child>~A day off does no harm`,
last: `# how far you have both come this year~You did this together` },
friends: { it: 'your friendships',
first: `# [two/three/four] people you would like to see more of~Friendship starts with a name
Send one person a hello, with no reason needed~Most people are happy to be thought of
Choose one place where you could meet people who like what you like~Shared interests do half the work
Choose one friend to catch up with this week~One is plenty to begin with`,
doing: `+Message a friend {a question|a good memory|a song they would like|a funny photo}~It takes a minute and keeps the thread
Invite someone to {take a walk|share a snack|study or work together|play a game}~Someone has to go first, and it can be you
Ask someone about {their weekend|a hobby|their family|their music}, then ask one more question~The second question is where friends are made
Reply {warmly|with a question|with a voice message} to someone you left waiting~Late and warm beats never
Say hello to someone you {see often|have not met yet|sit near}~Every friend was a stranger once
<?m10>Call a friend & while you {walk|tidy|cook|stretch}~A voice is warmer than text
+Tell someone one thing you {like|admire|enjoy} about them~Kind words are free and rare
Offer a friend a hand with {homework or work|an errand|a move or repair|a hard day}~Helping brings people closer
Ask how {a friend's big day|an exam or interview|a trip|a family thing} went~Being remembered feels wonderful
Share something a little {honest|silly|personal} with someone you trust~Openness invites openness
Plan {a meal|a film|a walk|a game night} with {one friend|two friends|a small group}~Plans turn "we should" into "we did"`,
also: `Look up one {club|class|event|volunteer day} to try~You will meet people who already share something with you
Thank a friend for {a laugh|being there|good advice}~They may not know it mattered
Plan a regular {walk|call|meal|game} with someone, once or twice a month~Regular friends do not need scheduling
Take a quiet evening for yourself: {a film|a bath|a book|early sleep}~Good company needs rested people
Think of [two/three/four] easy questions for {new people|a party|a new class or job}~Ready questions calm the nerves
Join in with {a plan|a group chat|a club night} someone else is organizing~Showing up is most of it
Suggest a {walk|call|meal} to a friend you have not seen for a while~They may be waiting for someone to ask`,
last: `Write to a friend about your favorite moment this year~It will make their day` },
kind: { it: 'being kind',
first: `# the kindest thing anyone did for you~Now you know how it feels to receive it
Think of one person who could use some kindness today~Kindness works best with a name
Give one honest compliment~It takes seconds and can last years
Do one helpful thing without telling anyone~Quiet kindness is a lovely secret`,
doing: `+Give {a friend|a stranger|someone at home|a coworker or classmate} an honest compliment~Be specific, because that is what they will remember
Send a thank-you message to someone who {helped you once|taught you something|made you laugh}~It may find them on a hard day
Do a small job that is usually {someone else's|left undone|nobody's favorite}~Help without words is a gift
# [3/5/8] good things {people did today|your family did this week|strangers did lately}~Noticing kindness makes you kinder
+Let someone go first, {in line|in traffic|in conversation}~A tiny gift of time
Leave a {kind note|good review|generous comment} for someone's work~Most good work hears nothing back
Listen to {a friend|a relative|someone new} & without giving advice~Often that is all they need
Check in on someone who has been {quiet|busy|having a hard time}~Being remembered helps
Share {a snack|a book|a skill|an umbrella|a seat} with someone~Sharing turns strangers into neighbors
Pick up [5/10/20] pieces of litter {on your street|in a park|near a shop}~A whole place gets a little nicer
Give away {a book|some clothes|a toy|a plant} that someone else would love~Joy for them and space for you
Make {a card|a snack|a playlist|a small drawing} for someone who needs cheering up~It says you thought of them`,
also: `Learn {the name|the birthday|the favorite snack} of someone you see often~Names turn faces into people
Plan one bigger kind thing: {a visit|a surprise|a day of helping}~Some kindness is worth planning
Rest & and be gentle with yourself: {a blanket|music|a warm drink}~Kind people get tired too
# how it felt to {be kind|receive kindness|see kindness} this week~Good feelings are worth remembering
Forgive one small thing {today|from last week|from long ago} and let it go~You will feel lighter first
Ask {a friend|a neighbor|someone at home} what would help them most this week~Then you do not have to guess
Speak to yourself as kindly as to {a friend|a child} {today|after a mistake}~Kindness needs to start at home`,
last: `Thank three people who were kind to you this year~Let them know it mattered` },
faith: { it: 'your spiritual practice',
first: `Choose a quiet place for <s|your practice>~A special place helps your heart arrive
Sit quietly for 2 minutes with your hands open~You have begun
Choose a time of day for <s|your practice>~The same time each day becomes a rhythm
# what you hope will grow in you this year~You can come back to this line`,
doing: `+{Pray|Sit in quiet|Reflect|Give thanks} &~A little quiet changes the rest of the day
Read [5/10/20] lines of <b|a text that guides you> {slowly|aloud|twice}~Slow reading sinks in
# [3/5/8] {things you are thankful for|people you are thankful for|small gifts from this week}~Gratitude is a kind of prayer
+Spend [5/10/15] minutes in silence {by a window|outside|with a candle}, and let thoughts pass~You do not have to do it perfectly
Think of or pray for {someone who is struggling|your family|a stranger|someone difficult}~It widens your heart
Listen to {sacred music|a hymn or chant|peaceful music} &~Music goes where words cannot
Choose a line from <b|a text you love> about {hope|patience|courage|kindness} and carry it today~One line can steady a whole day
Do one quiet kindness for {a neighbor|a stranger|someone at home}~Belief grows when it is lived
Write a short {prayer|question|letter|reflection} for [4/8/15] minutes~Honest words are enough
Walk & and give thanks for {what you see|who you love|what you have}~The world is a good teacher
Learn about one {story|person|tradition|festival} from your faith or path~Old stories still have room for you
Look back over your day and find {one gift|one lesson|one moment of grace}~Looking back helps you see it`,
also: `Talk with someone wise about {a question|a doubt|a hope} you have~You do not have to know everything
Join or plan to join others in {worship|study|reflection|a shared meal}~It is easier to keep going together
Rest today: {no errands|no screens|no hurry} for a few hours~Many traditions make rest holy
Learn one {line|prayer|verse} by heart~It will be there when you need it
{Forgive someone|Ask to be forgiven|Let go of an old hurt}~It is hard, and it sets you free
Plan one act of giving: {money|time|food|a visit}~Giving loosens our grip on things
Tidy your quiet place and add {a candle|a plant|a picture|a cushion}~A cared-for place calls you back`,
last: `Choose the one practice to carry into next year~A small daily light is enough` },
fear: { it: 'this fear',
first: `List what scares you about <s|it>, from least to most~A ladder is easier to climb than a wall
Circle the smallest thing on that list~That is the only step you need for now
Tell someone kind that you are working on this~Fear gets smaller when it is not a secret
Learn one slow breath: in for 4, out for 6, five times~You can take it with you anywhere`,
doing: `+Breathe in for 4 and out for {5|6|7}, for [2/4/8] minutes~It tells your body that you are safe
Take the smallest step on your list, and stay until it feels {a little easier|a bit boring|calmer}~Fear fades when nothing bad happens
Look at {photos|a video|a drawing} of <s|it> for [1/2/3] minute(s), then do something nice~Small looks teach your brain it is all right
Read about {how it works|what keeps people safe|how others got past it} &~Facts are good company
+Picture <s|it> going calmly from start to finish, [2/4/6] minutes~Your mind can practice before you do
# one scary thought, and {a fairer one|what you would tell a friend|what really happened last time}~Thoughts are not always facts
Do one small brave thing that has nothing to do with <s|it>~Bravery grows in every direction
Plan the next step: {who will be with you|when you will do it|how you can leave if you need to}~Knowing the way out makes it easier to go in
Ask someone who {used to be afraid of it|does it often|works with it} how they stay calm~You will not be the first to ask
Repeat a step that has become easy, and notice {your breath|your hands|how long it takes}~Easy is what winning feels like
Practice what you will do if {your heart races|you want to leave|your hands shake}~A plan makes it less scary
Go one small step further than last time, with {someone kind|music|a treat waiting}~One step is always enough`,
also: `If this fear runs your days, talk with {a doctor|a counselor|someone you trust}~There is good help for exactly this
# {the step you are proudest of|what felt easier|what helped} this week~It is easy to forget how far you have come
Take a day off from being brave: {a film|a walk|a friend}~Rest is part of it
Give yourself a small treat for the last step you took~Brains learn from rewards
Move one thing on your list {up|down|off} if it feels different now~The ladder changes as you climb`,
path: `Do the thing that was in the middle of your list~Look how the bottom steps have shrunk
Do a step on your own that you once needed help with~Help is good, and so is this
Plan the top step: the day, the person, the way out~A plan makes it real and safe
Do the top step, or the one just below it~Either one is brave`,
last: `# what you can do now that you could not do in your first week~That list is yours to keep` },
calm: { it: '<s|feeling calmer>',
first: `Sit somewhere comfortable and take five slow breaths~That is a complete practice, and you have started
# three things that usually calm you~You already know more than you think
Choose a quiet spot and a regular time for <p|yourself>~A place to go makes it easier to stop
# one person you can talk to when things feel heavy~It helps to have a name ready`,
doing: `+Breathe in for 4 and out for {5|6|7}, for [2/5/10] minutes~Long breaths out tell your body it is safe
Sit and {follow your breath|listen to the sounds|count breaths to ten|feel your feet on the floor} &~When your mind wanders, just come back
+Take a slow @-minute walk and notice {five sounds|the air on your face|your feet|four colors}~Your senses bring you into today
Write your worries down for [3/6/12] minutes, then {close the page|tear it up|circle one to act on}~On paper they stop going around
Listen to {a guided meditation|a body scan|quiet music|sounds of nature} &~Let a kind voice or sound do the leading
Relax your {whole body, toes to head|face and jaw|shoulders and hands}, [3/6/10] minutes~Muscles can teach the mind to let go
# [3/5/8] {small good things from today|things that went right|people who make life lighter}~Your mind learns to look for them
Do something gentle &: {draw|stretch|water plants|play music|cook}~Calm often comes through the hands
Spend [5/10/15] minutes near {a tree|a window|water|the sky} and do nothing else~Nature asks nothing of you
+Have a {warm drink|slow snack|quiet sit-down} with no phone~One thing at a time is a kind of rest
Message or sit with someone who {makes you feel safe|makes you laugh|listens well}~Calm is easier to catch from others
Name what you feel, {in one word|as a color|as weather}, and let it be there~A named feeling is easier to hold`,
also: `Say no to one {plan|task|message} that is too much right now~A small no can be a big rest
Talk with {a friend|a relative|someone you trust} about how you really are~Feelings get lighter when shared
If most days feel hard, ask {a doctor|a counselor|a helpline} about support~Asking for help is a strong thing to do
# one {worry|fear|bad guess} that never came true~Most of them do not
Keep the next {15|30|60} minutes free of news and social media~Your mind deserves some quiet
Plan one restful {hour|evening|outing} for this week~Rest needs a place on the calendar
Notice one {unkind|hurried|gloomy} thought, and answer it kindly~You would do that for a friend`,
last: `# the three things that calm you best~You can use them for the rest of your life` },
volunteer: { it: 'helping <s|others>',
first: `# why you want to help <s|others>~Caring is the best place to start
Look for [1/2/3] local group(s) helping <s|others>~Good work is already going on near you
Work out how much time you can honestly give~A little you can keep beats a lot you cannot
Send one group a message asking how you can help~They will be glad to hear from you`,
doing: `+Send a kind message to people who help <s|others>: {thanks|a cheer|an offer}~Helpers keep going when someone notices
Sort out {clothes|books|food|toys|blankets} to donate, @ minutes~Someone is hoping for exactly that
+Pick up litter & {on your street|in a park|near water|on your way somewhere}~The place is better because you were there
Write {a kind card|a thank-you note|a cheerful letter} for someone who needs it~A card can change a lonely day
Ask {a neighbor|a local group|a teacher or leader} what would help this week~The best help starts with a question
Tell {a friend|someone at home|a classmate or coworker} why you care about <s|your cause>~One more person knows now
Learn about <s|your cause> &: {the biggest need|what works|who helps|what makes it worse}~Understanding makes help useful
Offer {an hour|a lift|a skill|a listening ear} to someone who could use it~What is easy for you may be hard for others
Make or prepare {a poster|a snack|a care package|a list} that could help, @ minutes~Made with care, it means more
Save {electricity|water|packaging|food} in one new way today~Small habits help the whole planet
Check in on {an older neighbor|someone who lives alone|someone new in town}~Ten minutes can be the best part of their week`,
also: `Invite {a friend|a relative|a coworker or classmate} to help with you~It is more fun, and help doubles
Put your next {hour|morning|event} of helping on the calendar~A date turns good wishes into action
Rest {today|this evening}, so you can keep giving: {a bath|a walk|an early night}~Helpers need looking after too
Ask the people you help what they {really need|enjoy|would change}~Listening first is a form of respect
# a moment when {your help mattered|someone smiled|you learned something}~Remember it on tired days
Thank {another volunteer|an organizer|a donor}~They hear it less than you think
Read a true story about {someone who changed something|a small group that did something big}~They started small too`,
last: `# who and what you helped this year~Each line is a real difference` },
travel: { it: 'your <s|travel> plans',
first: `# why you want to <go|travel>~It will help you choose what to see
List [3/5/8] things you most want to do on your trip~Those are the heart of the trip
Look up the best months to go~Timing changes prices and weather
Start a travel fund with any amount, even one coin~The trip has officially begun`,
doing: `+Read about {food|towns|customs|nature|history|music} in <s|a place you want to see> &~The more you know, the more you will see
Put {a little|the price of a treat|a few coins} into your travel fund~Each coin is a step down the road
Learn to {say hello|order food|ask the way|say thank you|count to ten} in a local language~A few words open doors
Compare prices for {transport|places to stay|passes and tickets|travel insurance} &~Patience often finds a better deal
+Add [1/2/4] {small café|walk|museum|view|market}(s) to your map~Your own map beats any top ten
Plan one {morning|afternoon|evening|rainy day} of the trip, loosely~Leave space for surprises
Watch or read {a film|a story|a cooking video|a travel diary} from <s|another country>~Stories take you there early
Sort out one thing for the trip: {papers|bags|bookings|health advice}~Boring jobs now mean free days later
Skip one small {snack|drink|order} today and give the money to the trip~You will enjoy it more over there
Ask {a friend|a neighbor|a traveler} for one tip about <s|a place they love>~Travelers love to help
Write a {packing list|day plan|budget|must-eat list} for the trip, @ minutes~A plan lets you relax once you are there
Explore {a street|a shop|a park|a café} near home like a visitor~Traveling is a way of looking`,
also: `Add up your travel fund and see if it covers {a ticket|a night|a meal out}~It may already cover the first night
Check {entry rules|health advice|passport dates} for <s|the trip>~Rules change, so look twice
Put a picture of <s|a place you dream of> {on your fridge|on your phone|by your bed}~It keeps the dream close
Plan a small trip for this month: {a town|a museum|a hill|a market}~You do not have to wait all year to explore
Talk over {the route|the budget|the must-dos} with whoever is coming~Shared plans make better trips
# your top three {must-dos|must-eats|must-sees}~What matters may have changed
Look at {photos|street views|a map} of <s|somewhere new> for 5 minutes~Looking forward is part of the joy`,
last: `Choose the next place you are curious about~There is always another road` },
speak: { it: 'your public speaking',
first: `Say your name and one thing you love aloud, standing up~You have given your first tiny talk
Record 30 seconds of yourself talking, and save it~You will want this to compare with later
Choose one safe person to practice with~One kind listener is a fine first audience
Watch [one/two/three] minute(s) of a speaker you like~Notice one thing you could borrow`,
doing: `+Talk for [1/2/3] minute(s) about {your day|a film you love|how to cook something|your street}~No notes, no audience, only practice
Record a [1/2/3]-minute talk about {a hobby|an opinion|a memory|a person you admire}~Listen back once, and find one thing you like
Read a {page|speech|poem|news story} aloud, slowly, with big pauses~Pauses make you sound sure
Practice your {opening line|last line|funniest line} [5/8/12] times~A strong start settles the nerves
Say your main point in {one sentence|ten words|plain words}, then in [20/30/60] seconds~If you can say it short, you know it
Talk for [1/2/4] minute(s) without saying {"um"|"like"|"you know"}, pausing instead~Silence sounds better than you think
Breathe low and slow, then speak for [1/3/5] minute(s) {to a wall|to a mirror|to an empty room}~Calm breath makes a steady voice
Explain {your hobby|a news story|a simple idea|a game} to a beginner, [2/4/6] minutes~Clear is better than clever
+Practice {eye contact|open hands|standing still|a slower pace} while you talk, [2/4/8] minutes~Your body speaks as well
Speak up once in your next {class|meeting|group|chat with friends}~Real rooms are the best teachers
Plan a [one/two/three]-minute talk on something you {care about|know well|find funny}~Caring is what holds a room`,
also: `Watch a good talk and note how it {begins|ends|uses pauses|tells a story}~Most of the craft is in a few places
Find a {speaking club|chance to present|small event} near you~A real date gives practice a purpose
Rest your voice: {warm water|a quiet hour|slow breathing}~Your voice is an instrument
Learn one trick for {shaking hands|a dry mouth|a racing heart|going blank}~Almost every speaker gets nervous
# what {went well|got a smile|felt easy} the last time you spoke~Your brain only remembers the wobbles
List [3/5/8] {stories|mistakes|surprises} from your life you could tell~A good speaker has a pocketful
Ask a listener what they {remember|enjoyed|would cut} from your talk~That is what actually came across`,
path: `Give a one-minute talk to one kind person~An audience of one is an audience
Tell a story at {dinner|lunch|a gathering}~Real listeners, no pressure
Give a talk with only three words as notes~You know more than you think
Ask for a turn to speak in a real group~Saying yes is the brave part
Give a [two/three/five]-minute talk standing up, to someone~You have come a long way from 30 seconds
Listen to your first recording again~You sound different now`,
last: `Give a [1/2/3]-minute talk to someone about your year~You have plenty to say, and now you can say it` },
learn: { it: '<s|your subject>',
first: `# three questions you have about <s|your subject>~Curiosity is the best study plan
Find one beginner-friendly book, course or video on it~One good start is enough
Start a notebook or file just for <s|this subject>~Ideas need somewhere to live
# what you already know about <s|it>~You are not starting from nothing`,
doing: `+Read {an article|a few pages|an interview|a beginner's guide} about <s|your subject> &~A little a day makes you the one who knows
+Watch or listen to {a talk|a podcast|a short film|an expert} about <s|your subject> &~A good teacher makes it stick
Write [3/5/8] things you remember from {last time|last week|last month}, without looking~Remembering is what makes it stay
Explain one {idea|fact|word|example} about <s|it> aloud, in plain words~If it comes out simple, you understand it
Look up one {question|word|name|date} you are curious about~One small mystery solved
Draw a {map|timeline|diagram|mind map} of something you learned, @ minutes~Pictures show how things connect
Go through the next [two/four/eight] pages and note one {surprise|question|key idea}~Steady pages turn into deep knowledge
Sum up what you last learned in {three sentences|one short post|a text to a friend|one drawing}~Your words, not theirs
Find one surprising {fact|example|person|mistake} about <s|your subject>~Surprises are what you will tell others
Test yourself with [3/5/10] {quiz questions|flashcards|true or false lines} you make up~Good questions show what matters
Link what you learned to {your town|your family|the news|something you own}, in a few lines~Ideas stay when they touch something real
Follow one small curiosity about {a place|a person|a word|a picture} in it &~Wandering is allowed`,
also: `Tell {a friend|someone at home|a coworker or classmate} the most interesting thing you learned~Sharing it fixes it in your mind
Find a {museum|talk|club|library shelf} to visit~Learning gets better with people
List what you still find {confusing|hard to remember|hard to believe}~Next week's plan is right there
Take a day off and {let it settle|read for fun|go outside}~Brains sort things while you rest
Sort your notes and circle the {best idea|biggest question|oddest fact}~One good idea a week is a lot
Choose your next {book|course|video|podcast}~Keep something good waiting
Look at where two {experts|books|sources} disagree~That is where it gets interesting`,
path: `Write half a page on what you know now~It is more than you expect
Teach someone one thing about <s|your subject> in two minutes~Questions will show you what to read next
Read or watch something meant for people past the basics~You are past the basics
Visit a place, page or collection to do with <s|your subject>~Seeing it makes it real
Answer one of your first three questions in full~That is what you came for
Ask a better question than you could have asked in week one~Better questions mean you are learning`,
last: `Write a one-page guide to <s|your subject> for a beginner~A year ago, you were that beginner` },
skill: { it: '<s|your practice>',
first: `<?risk>Find a lesson with a qualified teacher before you start~Some skills are best learned with someone beside you
# what being good at <s|this> would look like~A clear picture helps you aim
Find one clear beginner guide or teacher~One good guide is enough
Try it for 3 minutes, and expect to be bad at it~Everyone good was bad first
Film or note your first try~You will enjoy comparing it later`,
doing: `+Practice % &~Little and often is how skills are built
Go through % slowly, [3/5/10] times~Slow and right turns into fast and right
Warm up, then give [3/7/15] minutes to %~Starting easy keeps it enjoyable
<?hands>Aim for [3/5/10] clean tries in a row at {something easy|the first step|what you did last time}~Clean tries teach your hands the right way
<?hands>Copy one {move|step|trick|habit} from someone good~Copying is how most skills begin
<?desk>Use % in one real task, @ minutes~Real work makes it stick
<?desk>Watch a short lesson on % and copy each step~Following along teaches your hands as well
<?desk>Learn one {shortcut|setting|trick} and use it [3/5/8] times~Small shortcuts save hours
<?desk>Teach someone one thing about %~Teaching shows you what you know
<?desk>Redo something you made before, {faster|neater|without notes}~You will see how far you have come
Practice % with {one detail in mind|no rush at all|calm breathing}, @ minutes~One focus is plenty
+Try it in a new {place|order|way} &~Changing it a little makes the skill stronger
Play around & with {no aim|the easy parts|a silly version}~Play is where new ideas come from
Break {one tricky part|the slowest part|the part that fails} into [2/3/4] smaller parts~Small parts are easy to fix
<?hands>Film one try at %, and watch it once~You will spot what to change
<?heart>Say % aloud while you {walk|wash up|get dressed|wait for something}~Moving helps words settle
<?heart>Write out % without looking, then check~What you miss is what to learn next
<?heart>Say % to {a friend|a mirror|a pet}, with no peeking~A listener makes it stick
<?heart>Learn the next [two/four/six] lines, and join them to the ones before~Short pieces, strong joins
<?heart>Record yourself and listen back while you {rest|walk|cook}~Your own voice is a good teacher
<?chess>Solve [3/5/10] chess puzzles about {forks|pins|checkmates in two|endings}~Puzzles teach your eyes the patterns
<?chess>Play one {slow|friendly|quick} game, or part of one, @ minutes~Every game has one lesson in it
<?chess>Go over a lost game and find {one turning point|one better move|the first slip}~Lost games are the best teachers
<?chess>Play through a {famous|short|beautiful} game &~You get to borrow a master's ideas
Repeat {your best part|the basics|something you once found hard}, and do it well, @ minutes~Basics are never finished`,
also: `Watch someone very good for 5 minutes and note one {habit|trick|detail}~Your eyes learn first
Write one line on {what got better|what is next|what surprised you}~A line a week becomes a story
Ask {someone better than you|a teacher|another learner} for one tip~One tip can save weeks
Rest today and {picture yourself doing it well|watch someone else do it|stretch}~Skills settle while you rest
Show {a friend|someone at home} what you can do so far~An audience of one is enough
{Check|Tidy|Improve} your {equipment|space|notes} in one small way~Small fixes make practice smoother
Find {a club|a forum|a video channel} for people who enjoy <s|the same thing>~It is easier to keep going together`,
path: `Do it once from start to finish, slowly~Whole and wobbly beats perfect and half
Show it to someone without warning them first~It makes your heart beat, and you learn fast
Try a version that is one step harder~You are ready for more
Do it well three times in a row~That is when it starts to be yours
Learn one part that used to look impossible~Look how the line has moved
Do it in front of two people or more~Nerves are part of the skill`,
last: `Film your best try and watch it next to your first~There is your whole year` },
trait: { it: 'becoming <s|who you want to be>',
first: `# what being <s|this way> looks like on a normal day~Now you know what to practice
Think of someone you admire for this, and one thing they do~You can borrow it
Write about a time when you were <a|already like this>~It is in you, and it can grow
Put one reminder word where you will see it~A word can turn up at just the right time`,
doing: `+Do one small thing that a <c|better> version of you would do {at home|with a friend|alone}~You become it by doing it
<?d>%~{Small moments are where this grows|You become it by doing it|It will feel more natural each time}
Before your next {conversation|task|message|meal}, pause and choose how you want to be~The pause is where you get to choose
# one moment you were <a|proud of yourself> {lately|this week|as a child}~What you notice grows
Do one thing that feels slightly {uncomfortable|brave|new|silly}~Growing often feels a little awkward
<?d>%~{Small moments are where this grows|You become it by doing it|It will feel more natural each time}
+Spend @ minutes on something that makes you feel {strong|calm|capable|like yourself}~Good feelings are good soil
Answer one unkind thought as you would answer {a friend|a child|someone you love}~You believe what you repeat
Practice with someone easy first: {family|a friend|a shop assistant|a pet}~Safe practice makes the harder ones possible
# what you would do differently in one moment from {today|this week|last month}~No blame, just a better plan
<?d>%~{Small moments are where this grows|You become it by doing it|It will feel more natural each time}
Keep one small promise to yourself: {a walk|a call|a tidy desk|an early night}~Kept promises build trust in yourself
Ask yourself what matters most in the next {hour|day|talk}, and do that~Your values are a good map
Breathe slowly for [1/2/3] minute(s) before {a hard talk|something new|your next task}~A calm body makes good choices easier
Say one honest thing {kindly|calmly|clearly}~Being real is always good practice`,
also: `Ask someone you trust {how they see you|what you do well|when you seem happiest}~It is often kinder than you expect
Plan for one {moment|person|place} this week that will test you~Ready is easier than perfect
Talk with someone you trust about {how this is going|what is hard|what helps}~Nobody has to grow alone
Rest & {outside|with music|with a drink} without trying to improve anything~You are already enough to start with
Read or listen to someone {wise|funny|brave} for @ minutes~Good company includes books
# two small ways you have changed {at home|with friends|at work or school}~Inner change is easy to miss
{Thank|Call|Plan time with} someone who brings out your best~Spend more time near them`,
last: `# three moments this year you were proud of~Those were you` },
tech: { it: 'learning <s|your device>',
first: `<?call>Find the app for your video calls, and only look at it~Knowing where it is comes first
<?device># three things you would like to do with <s|it>~Then you only learn what you will use
# who can help you when you get stuck, and their number~Everyone asks for help with this
Put your glasses, charger and a notebook in one place~A calm start makes it easier
Turn up the sound and make the text bigger in the settings~Comfortable eyes and ears learn faster`,
doing: `+<?call>Open <app|the app> and find the button that {starts a video call|ends a call|turns on the camera}~You do not have to press it yet
+<?call>Call someone in {the same room|the next room|the garden or hall}, just to practice~Mistakes do not matter when you can laugh about them
<?call>Practice turning {the sound|the camera|the speaker} off and on again~Now you know how to fix the most common surprise
<?call>Turn the camera around and {show a plant|show the view|show your lunch}~It is the best trick for sharing your world
<?call>Practice holding the phone {at eye level|against a cup|at arm's length} for 2 minutes~They want to see your face, not the ceiling
<?call>Make a short call to {a friend|a relative|a neighbor} and say hello~Short calls are the best practice
<?call>Write a list of [3/4/5] things to {show|ask|tell} on your next call~Good calls have a little plan
<?call>Practice {answering|ending|returning} a call, with someone nearby to help~Answering is easier once you have done it twice
<?call>Send a message to agree on a {day|time} for your next call~A fixed time is something to look forward to
<?call>Try a game for your next call: {guess the sound|show and tell|a story, one line each}~Children love a job to do on a call
<?call>{End a practice call|Close the app|Turn off the sound} on purpose, then get it back~Then nothing can surprise you
+<?device>Open {one app|the camera|the settings} and look around for 5 minutes~Looking around cannot break anything
<?device>Send {a message|a photo|an email} to someone who will be happy to get it~Real messages are the best practice
<?device>Practice {typing a short note|finding a photo|making the text bigger|turning the sound up} [2/3/5] times~Repeating it makes it stay
<?device>Look up {the weather|a recipe|a place you know|an old song}~Useful things are easiest to remember
<?device># the steps for {one thing you keep forgetting|finding a photo|sending a message}~Your own notes beat any manual
<?device>Ask someone to show you {one shortcut|one setting|one helpful app}, then do it yourself~Your own fingers need to learn it
<?device>Put {a favorite photo|a big clock|an app you use} where you can find it quickly~Make it work the way you like
<?device>Practice {opening and closing an app|going back|searching|connecting to Wi-Fi} [2/3/5] times~These are the moves you will use most
<?device>Try talking to your device: ask it {the time|the weather|to call someone}~Sometimes a voice is easier than buttons
<?device>Find the {help page|class|library session} that suits you~There are kind teachers for exactly this`,
also: `Learn one safety rule: {never share codes|hang up if rushed|never pay by gift card}~When in doubt, stop and ask someone you trust
Learn what a fake {message|link|caller} can look like~If it rushes you, it is probably a trick
# one thing you can {do|find|fix} now that you could not before~That list will keep growing
Ask {someone younger|someone at the library|a neighbor} about one thing that still puzzles you~Most people enjoy showing what they know
Check that your device is {charged|up to date|connected to Wi-Fi}~Half of all problems end here
Take a break from it today: {tea|a walk|a chat in person}~Tired eyes do not learn`,
path: `<?call>Make a call on your own, from start to finish~You did it without help
<?call>Call someone you have not seen for a long time~This is what it is for
<?call>Add a second person to a call, with help if you need it~Now it is a party
Show somebody else how to do one thing~The learner has become the teacher
Learn one new thing beyond the basics~You are ready for it`,
last: `Call or message the person who helped you most, and say thank you~They will be very proud` },
love: { it: '<s|your relationship>',
first: `# [3/5/8] things you love about your partner~It is easy to forget to say them
Ask your partner what makes them feel most loved~The answer may surprise you
Choose one evening a week with phones away~Attention is the best gift you have
# one thing you would like the two of you to do more~A shared wish is a good place to start`,
doing: `Tell your partner one thing you {appreciate|admire|enjoy} about them~People glow when they feel seen
Ask your partner about {their day|a dream|a favorite memory of you two}, and listen~Being listened to feels like being loved
+Do one small, thoughtful thing for your partner: {a drink|a note|a chore|a hug}~Little things are the big things
Plan a simple date: {a walk|coffee|a museum|cooking together}~Simple plans leave room to talk
+Put your phone away and {talk|cook|walk|sit} together &~Attention is rare, so it stands out
Write your partner a {short note|sweet message|list of good memories}~Words on paper get kept
Say what you {need|miss|hope for} in one calm, kind sentence~Clear and kind go well together
Do something fun together &: {a game|music|a dance in the kitchen}~Laughing together brings you closer
Take over one small job your partner usually does: {dishes|laundry|errands|cooking}~Help says love very clearly
Say {sorry|thank you|well done} for something small~Small repairs keep love strong
Share {a worry|a hope|a funny moment} from your week you have not told anyone~Letting each other in keeps you close`,
also: `# what made you {smile|proud|laugh} about your partner this week~Noticing good things grows more of them
Spend @ minutes on something that is only yours: {a hobby|a walk|a book}~Two whole people make a good pair
Notice whether you both feel {safe|respected|heard} lately~Good love always includes both
Plan {a day out|a small trip|a special meal|a lazy day} together for next month~Shared plans feel like hope`,
last: `# the best moments the two of you had this year~Read it to them if you like` },
date: { it: 'meeting someone',
first: `# what you enjoy and what makes you laugh~The right person will want to know
# [3/4/5] things that matter to you in a person~Knowing this helps you choose well
Think of [two/three/four] places where people like what you like~Shared interests make talking easy
Say a friendly hello to one person today, with nothing to gain~Easy hellos take the pressure off`,
doing: `+Say hello to someone you {do not usually talk to|see often|sit near}~Every friendship and romance starts with a hello
Ask someone about {their music|their weekend|a hobby|a film they love}, and really listen~Curious people are lovely to be around
+Spend @ minutes on {a hobby|a skill|music or books} you could share one day~Happy, busy people are easy to like
Invite {a friend|a few people|someone you know a little} to do something simple~New people often come through friends
Give one honest compliment about someone's {humor|ideas|kindness|effort}~It is the kind people remember
Tell someone one short {story|surprise|funny moment} from your day~Sharing a little lets people get to know you
Join in with one {club|class|event|game} where you might meet people~Meeting is easier with something to do
+Do one thing that helps you feel good: {move|make something|wear a favorite|tidy up}~You are worth knowing just as you are
Ask {a friend|a relative} who knows you well what people like about you~Friends see what you take for granted
Share {a song|an opinion|a worry|a dream} you care about with someone you trust~Being real is more attractive than being perfect
If you like someone, suggest {a walk|a coffee|a game}, and be fine with a no~A kind no does not make you less`,
also: `# what {respect|trust|kindness} looks like to you, both ways~It is the one thing never to trade away
Take a break from looking: {a film|a good meal|a day out} just for you~There is no deadline for this
Talk with a friend you trust about {how it feels|what you hope for|what is fun}~It gets lighter when shared
Plan to meet new people in {a café|a group|a busy place}, and tell a friend~Safe is always the right choice`,
last: `# what you have learned about yourself this year~That is worth a lot, whoever you meet` },
baby: { it: 'this hope', gentle: 1,
first: `# what you hope for, in your own words~These words can be only for you
Choose one person you can talk to about this~Hopes and worries are lighter when shared
Take a slow 5-minute walk and let your shoulders drop~Small calm moments count
# one question for a doctor or adviser~Having it on paper lets your mind rest`,
doing: `+Rest for up to @ minutes {with a blanket|with quiet music|with your eyes closed}, with nothing to fix~Rest is a good use of today
+Take a gentle walk & {somewhere green|with someone you love|with no aim at all}~Fresh air helps on any kind of day
Enjoy something nice &: {a warm bath|music|a good book|a favorite show}~You deserve care too
Have a drink with {your partner|a friend|someone you love}, and talk about anything~Life is bigger than one hope
Breathe slowly for [2/5/8] minutes, {with a hand on your heart|by a window|lying down}~It is a small way to be kind to yourself
Make or eat something you enjoy: {fruit|soup|warm bread|a favorite meal}~Good food is a simple comfort
Stretch gently for [5/8/12] minutes to {music you like|the sound of rain|nothing at all}~Your body carries your feelings too
Tell {your partner|a friend|a relative} how you feel today, good or bad~You do not have to be brave all the time
Spend @ minutes on {a hobby|a book|a craft|a game} you have always loved~You are still all of yourself
Write a few lines about {today|what you hope|what is hard}, then close the notebook~Some thoughts can wait on paper
Step outside and look at the {sky|trees|street} for [2/5/10] minutes~A wide view can make room inside`,
also: `# a question for your {doctor|nurse|adviser|partner}~No question is too small
Skip one {event|talk|task} that feels too hard right now~You are allowed to protect your heart
{Spend time with|Call|Write to} someone who makes you laugh~Joy is allowed in the waiting
Plan one lovely thing just for you: {a day out|a class|a lazy morning}~It is good to have something sure to enjoy`,
last: `Do one kind thing for yourself, because this year asked a lot~You have been brave in quiet ways` },
comfort: { it: 'this time', gentle: 1,
first: `Tell one person that things are hard right now~You do not have to carry it alone
# what would make this week a little softer~Small comforts are a real plan
List [two/three/four] people or places that feel safe~You can go there when it gets heavy
Choose one small daily comfort that is only for you~Something to count on, every day`,
doing: `+Take a slow walk & {with no aim at all|with someone kind|somewhere green}~Moving a little can loosen a hard day
<?forgive># what hurt, for your eyes only~Naming it loosens its grip
+Do one ordinary thing: {make your bed|open a window|wash up|water a plant}~Ordinary things are steady ground
<?forgive>Write a letter to {them|yourself|your younger self} you never have to send, @ minutes~You can say all of it there
Eat something {warm|simple|you love} and drink some water~Looking after your body helps a heavy heart
Message {a friend|a relative|a neighbor} just to say hello~You do not need news to get in touch
<?forgive># one thing you {wish they knew|wish had been different|are ready to put down}~Forgiving can be slow, and it never means it was all right
Listen to music that {fits how you feel|reminds you of good days|is quiet and slow} &~Songs can say it for you
# {how today felt|one thing that was all right|what you need most} in one line~One honest line is enough
+Breathe in gently and out slowly for [2/5/8] minutes, {sitting|lying down|outside}~One breath at a time is enough
<?forgive>Think of one good moment you shared, if it feels all right today~Both things can be true
Sit {by a window|in a park|near water|somewhere quiet} &, and let that be enough~Quiet can be good company
Spend @ minutes on {a puzzle|a film|something with your hands} that asks nothing of you~A break is allowed
Do one small thing to make tomorrow lighter: {clothes|lunch|a short list}~Tomorrow will thank you
Let one thing wait today: {a chore|an errand|a message}~You are allowed to put things down`,
also: `Talk with {a counselor|a support group|someone you trust} about how it has been~Asking for support is a strong thing to do
Plan something small to look forward to: {a visit|a film|a meal}~A little light ahead helps
Look up {a support group|a helpline|a kind book}, for whenever you want it~You never have to use it, but it is there
# one hard day you got through, and what helped~You have done this before
Ask someone for one small bit of help: {a meal|a lift|some company}~People often wait to be asked`,
last: `# what has helped you through this~It may help you, or someone else, again` },
nourish: { it: 'eating well again', gentle: 1,
first: `Eat one small thing you like today~Small counts, and it is enough for now
List [three/five/seven] easy foods that still sound good~On hard days the list can decide
Put one easy snack where you will see it~It is easier when it is right there
Ask someone to share a meal with you this week~Food goes down easier in company`,
doing: `+Have something small and warm: {soup|toast|rice|porridge}~Warm food is a kind of comfort
Plan when you will eat tomorrow: {breakfast|lunch|an afternoon snack}~A set time helps when hunger is quiet
+Eat {by a window|with music on|with someone|with a show you like} next time~A nicer place makes it easier
Add something you enjoy to your next meal: {butter|fruit|cheese|herbs}~Pleasure brings the appetite back
Put {bread|soup|fruit|yogurt} on your shopping list~Easy food at home means fewer decisions
+Have a drink that feels good: {tea|hot chocolate|juice|milk}~Small sips count too
Ask {a friend|a relative|a neighbor} to {bring a meal|cook with you|eat with you}~People love to be asked for this
Choose a dish {you loved as a child|someone used to make for you|that takes five minutes}~Some food holds good memories
Put one portion aside for a day when cooking is too much~A kindness to yourself, in advance
# the time of day when you feel most like eating~Start with the easiest meal
Make the easiest meal you know, or half of it~Simple is exactly right
Set a gentle reminder to eat {in the morning|at midday|in the evening} tomorrow~You do not have to remember everything`,
also: `If eating stays hard, talk with {a doctor|a nurse|someone you trust}~They will understand, and they can help
Eat something just because you love it~There are no wrong foods right now
# one meal this week that felt all right~It is coming back, a little at a time
Plan an easy meal with someone for {this weekend|next week}~A reason to set the table
Thank yourself for one meal you managed~It was not a small thing`,
last: `# the meals that helped you most this year~They will be there when you need them` },
keepsake: { it: 'sorting their things', gentle: 1,
first: `Put one thing you love aside, just for you~That one is already decided
Ask someone you trust to be with you, if you would like that~It is lighter with company
Set out three boxes: keep, give, and not yet~Not yet is a good answer
Start with something easy, like one drawer of odds and ends~The hard things can wait`,
doing: `+Sort one {drawer|shelf|box|bag} for up to @ minutes, then stop~There is no deadline for this
Choose one thing to keep close, and say why~You are keeping the story, not only the thing
+Put anything you are not ready for in the not yet box~You can open it another year
Take a photo of {a jacket|a tool|a shelf|a favorite cup} before you let it go~The memory stays with you
# the story behind one {photo|tool|coat|book}~Somebody will be glad you wrote it down
Ask {a relative|an old friend|a neighbor} if they would love to have something~It is good to see things loved again
Find a good home for some {clothes|tools|books|music}~A place they cared about would be a lovely one
+Take a break with {tea|fresh air|music}, and leave the rest for another day~Stopping is allowed at any point
Tell someone a memory that one of the things brought back~Talking about them keeps them near
Make a small place for the things that matter most~A shelf can say a lot
Look through {letters|photos|old papers} for [5/10/15] minutes, and keep what you like~You can laugh and cry at the same drawer`,
also: `Put {important papers|keys and cards|old photos} somewhere safe~They are easy to lose in a busy room
Ask someone to take one box away for you~You do not have to do the last part
Do something kind for yourself after sorting: {a walk|a meal|a film}~This is heavy work, even when boxes are light
Talk with {a friend|a relative|a counselor} about how it has been~It helps to say it aloud
Skip this for today, and do something you enjoy~It will keep`,
last: `# what these things reminded you of this year~That part is yours to keep` },
grief: { it: 'this time', gentle: 1,
first: `Tell one person what you are going through~You do not have to carry it alone
Drink some water and eat something simple~Looking after your body helps a heavy heart
List [two/three/four] people or places that feel safe~You can go there when it gets heavy
# what you miss or wish for, for as long as you like~There is no wrong way to feel this`,
doing: `+Take a slow walk & {with no aim at all|with someone kind|somewhere quiet}~Moving a little can loosen a hard day
Let yourself {cry|rest|laugh|remember} today without judging it~Every feeling is allowed
Write {a letter|a list of memories|a thank-you note} you never have to send, @ minutes~Some words only need to be written
Message {a friend|a relative|a neighbor} and say you would like some company~People often wait to be asked
+Do one ordinary thing: {wash up|make your bed|water a plant|cook}~Ordinary things are steady ground
Listen to music that {fits how you feel|reminds you of good days|is quiet and slow} &~Songs can say it for you
Look at a good {photo|memory|letter}, or save it for another day~You choose when you are ready
Breathe in gently and out slowly for [2/5/8] minutes, {sitting|lying down|outside}~One breath at a time is enough
Sit {by a window|in a park|near water|somewhere quiet} &~Quiet can be good company
Spend @ minutes on {a puzzle|a film|a chore|a book} that has nothing to do with it~A break is not forgetting
# how today felt, {in one line|in one word|as weather}~One line is enough to be honest`,
also: `Talk with {a counselor|a support group|someone you trust}~Asking for support is a strong thing to do
<?legal># one question for a lawyer about {papers|money|timing|the next step}~On paper, it stops going around your head
Plan something small to look forward to: {a visit|a film|a meal}~A little light ahead helps
Eat {a proper meal|something warm|something fresh} today, and accept help with it~Being looked after is allowed
Look up {a support group|a helpline|a kind book}, for whenever you want it~You never have to go, but it is there`,
last: `# what has helped you carry this~It may help you, or someone else, again` },
carer: { it: 'caring for <s|them>', gentle: 1,
first: `List what needs doing for <s|them> this week~On paper it takes up less of your head
# who else could help, and with what~People say yes to clear requests
Put medicines, visits and phone numbers on one page~In a hurry, one page is a gift
Choose one small break each day that is only yours~You need looking after as well`,
doing: `+Sit with <s|them> & and {just keep company|listen to music|look at photos}~Being there is the biggest part
Ask <s|them> what would make {today|the evening|this week} a little nicer~Small wishes are easy to grant
Do one small job for tomorrow: {medicines|meals|clothes|papers}~Tomorrow will thank you
+Take a @-minute break that is only yours: {a walk|a nap|music|a book}~You cannot pour from an empty cup
Ask someone for one clear bit of help: {a meal|a lift|an hour|a phone call}~Most people want to help and do not know how
Share an old {photo|song|story} with <s|them>~Old memories are good company
# one question for the doctor about {medicine|sleep|food|what comes next}~You will not have to remember it later
{Eat something good|Drink some water|Sit down for a meal} yourself~Your body matters here too
+Message a friend about {a film|a memory|their news|something silly}, not caring~You are still a friend as well
Step outside for up to @ minutes and {look at the sky|walk|do nothing}~Fresh air helps more than it should
Do something you both enjoy &: {music|cards|a show|a snack}~It is good to be more than patient and helper`,
also: `Look up one {service|group|phone line} that supports people who care~Others know exactly how this feels
Tell {a friend|a relative|someone you trust} how you really are~You are allowed to find this hard
Check that {papers|medicines|phone numbers} are up to date~It saves worry on a busy day
Plan one {evening|morning|day} off, and ask someone to step in~Rest helps you keep going`,
last: `# the good moments you shared this year~They were worth it` },
open: { it: 'being yourself', gentle: 1,
first: `# how you feel, in words only you will see~You do not need to have it all worked out
Think of one person who feels safe, with no need to tell them yet~You decide who knows, and when
Look up a kind support group or youth line near you~It is good to know where support is
Choose what you want to keep private for now~Your pace is the right pace`,
doing: `+Spend @ minutes feeling like yourself: {music|clothes|drawing|a game}~You deserve places where you can relax
{Read|Watch|Listen to} a story by someone who has been there &~It helps to know you are not the only one
Write what you might like to say one day to {a friend|family|yourself}, @ minutes~Words come easier once they have been on paper
+Spend time with someone who {is easy to be around|makes you laugh|listens well}~Easy company is good for the heart
Notice how {a friend|a relative|a teacher} speaks about people like you~It can show you who is safe
Change something small so it feels more like you: {clothes|hair|your room|a playlist}~Small things can feel very big
{Say|Write|Whisper} one true sentence when you are alone and ready~It is yours to practice, for as long as you like
Breathe slowly for [2/5/8] minutes {and let your shoulders drop|with a song|outside}~Your body can rest even when your mind is busy
# one thing you like about {who you are|how you treat people|how far you have come}~There is more than one
Talk with someone you trust about {music|plans|school or work|anything at all}~Trust grows through ordinary talks
Find one {song|film|book|artist} that makes you feel less alone~Good company can come from anywhere`,
also: `Think about {who|where|when} would feel safe for telling someone~Waiting is also a good choice
If this feels heavy, talk with {a counselor|a helpline|someone you trust}~They have heard it before, and they listen
Plan {a film|a walk|a game|a meal} with people who get you~You are more than this one thing`,
last: `# what being yourself means to you now~You get to keep writing this` },
papers: { it: 'your paperwork',
first: `List every paper you have and every paper you need~One list makes it feel smaller
Put your papers and copies together in one safe place~You will always know where to look
Find a trusted or official adviser near you, free if possible~Good advice early saves trouble later
# every date and deadline you know~Dates are less scary on a calendar`,
doing: `+Gather or copy one document from your list: {ID|photos|letters|proof of address}~One paper a day gets it done
Check one {requirement|fee|date|form number} on the official website~Official pages are the ones to trust
{Fill in|Read through|Check} one part of a form, @ minutes~Small parts keep you from making mistakes
# [1/2/3] question(s) for your {adviser|lawyer or helper|next appointment}~A written question gets a better answer
Check the {names|dates|spelling|signatures} on one paper~Small errors cause long delays
Save a copy of [one/two/three] paper(s) {in a second folder|as photos|with someone you trust}~Copies let you sleep better
Read one official page & and note {what it asks for|the dates|the fees}~You do not have to understand it all at once
# {who you spoke to|what you sent|what they said}, and the date~Good notes protect you
{Call|Email|Book a time with} someone who can answer one question~One clear answer moves everything forward
+Update your checklist and circle {the next step|what is missing|what is done}~You only ever need the next step
Practice answering one question about {your plans|your work|your family|your papers}~Saying it once makes you calmer`,
also: `Talk with {a friend|a neighbor|someone in a support group} who has been through it~They know where the slow parts are
Rest & {outside|with music|with a friend}, no forms in sight~Waiting is tiring, so rest counts
Check your next {deadline|appointment|expiry date} and set a reminder~Early is a calm place to be
Ask someone you trust to read over one {form|letter|answer}~Fresh eyes catch small mistakes`,
last: `Put everything in order, with the next date on top~You have kept this moving all year` },
place: { it: 'finding a home',
first: `# what you need most in a home, and what would be nice~It is easier to say yes when you know
Work out what you can pay each month, and write it down~A clear number saves you wasted visits
List the areas that would work for you~A shorter search is a faster one
Look up a housing adviser or free service near you~You do not have to work this out alone`,
doing: `<?leaving>Learn one thing you will do yourself: {wash clothes|cook a cheap dinner|pay a bill|fix a small thing}~You will be glad on the first evening
<?leaving># what you will need in {the kitchen|the bedroom|the bathroom}, and mark what you have~Second-hand is fine for a first home
<?leaving>Add up {the deposit|the first month|moving day}, and how much you still need~A clear number makes it real
<?leaving>Talk with your family about {the date|what you can take|how they feel}~It is a big change for everyone
+Look through listings {online|in a local group|on a notice board} & and save a few~Good places go to people who look often
Send [one/two/four] message(s) about a {place|room|viewing} that could suit you~Friendly and quick gets replies
Get one paper ready: {ID|proof of income|a reference|bank details}~Ready papers put you ahead
Ask {a friend|a neighbor|a coworker} to tell you if they hear of a place~Many homes are found by word of mouth
# [3/5/7] questions to ask about {the building|the bills|the contract}~It is hard to think of them on the spot
Read about {deposits|contracts|repairs|notice periods} where you live &~Knowing the rules protects you
Compare two places by {full cost|travel time|size|what is included}~The rent is not the whole story
+Explore one area on foot or on a map &: {shops|transport|parks|noise}~You are choosing a street as well as a home
Improve your introduction to owners: {who you are|your work|why you would be a good fit}~Owners like to know who is asking
Check one listing for warning signs: {no viewing|odd price|money first}~Never send money for a place nobody has seen
Follow up on one {message|viewing|application}~A polite nudge often works`,
also: `Talk with {a friend|a coworker|a neighbor} who found a place lately~They know what works right now
{Sort|Copy|Update} your papers in one folder~Then you can say yes the same day
Take a break from searching: {a walk|a film|a good meal}~Looking is tiring, and you need your energy
Go over your {must-haves|areas|budget} and change one thing~Every one you drop opens more doors`,
last: `# what you have learned about what home means to you~You will know it when you find it` },
swim: { it: 'your swimming',
first: `Look up swimming lessons near you, with a parent or friend if you like~A teacher is the safest way to start
# where you can swim with a lifeguard watching~Safe water is the only place to learn
Ask someone who swims well to come with you~Nobody should swim alone, not even good swimmers
Learn what the signs and flags at a pool or beach mean~Knowing the rules keeps you safe`,
doing: `+Practice % at home for [5/8/10] minutes~Your body can learn a lot before it gets wet
Do {squats and heel raises|a plank and bridges|arm circles and lunges} for [3/6/10] minutes~Strong legs and a steady middle help you float
Practice % slowly {in front of a mirror|with your eyes closed|to music}, [5/10/20] times~You can see what a teacher would see
Stretch your {ankles|shoulders|back and sides} gently &~Loose ankles and shoulders move easily in water
+Breathe in through your mouth and {hum|blow|sigh} out slowly, [5/10/15] times~Calm breathing is the heart of swimming
Watch one short lesson on {floating|kicking|breathing|front crawl}~Seeing it first makes it less strange
Go through % [5/10/20] times, {as relaxed as you can|counting aloud|very slowly}~Relaxed swimmers float better
Take a brisk @-minute walk {up a hill|with good music|with someone} to build stamina~More breath on land means more breath in water
Picture {a calm float|a smooth length|an easy breath} for [2/4/6] minutes~Feeling calm in water starts in your head
Pack your swim bag: {towel and goggles|swimsuit and cap|water and a snack}~A ready bag gets you to the pool
Practice %, then rest, for [3/6/10] minutes~A little often builds the movement in`,
also: `Plan your next {swim|lesson|pool visit}, with a teacher or a lifeguard there~Company makes water safe and more fun
{Book|Confirm|Write down the time of} your next lesson~A date on the calendar gets you into the water
# what felt {easier|scary|fun} in the water last time~Small comforts are real progress
Ask {a teacher|a strong swimmer} for one thing to work on next~One clear tip beats ten guesses`,
last: `Plan a fun swim somewhere with a lifeguard, and bring someone~This is what all that practice was for` },
heal: { it: 'feeling better', gentle: 1,
first: `<?meds>Ask for a talk with the doctor who prescribed it, and change nothing until then~Stopping on your own can make you feel much worse
<?meds># how you have felt on it, good and bad, to show your doctor~They can plan this with you, step by step
# what you look forward to doing when you feel better~Something good to walk toward helps
List the questions you have for your doctor or care team~They want to hear them, even the small ones
Put your appointments and medicines on one calendar~Less to remember means more rest
Tell one person how they can help you this week~People are glad to know what to do`,
doing: `<?meds>Take your medicine just as your doctor has told you, and {tick it off|note the time|note how you feel}~Any change should be one you plan together
<?meds># one question for your doctor about {how slowly to change|what to watch for|who to call if you feel worse}~There are no silly questions here
Do up to @ minutes of the {care|exercises|rest} your doctor advised~Slow and steady is how bodies heal
+Rest & {with no guilt at all|with quiet music|with something warm}~Resting is part of the work right now
# how you feel from 1 to 10, and one thing that {helped|hurt|felt good}~Your notes will help your doctor too
+Breathe slowly for [2/5/8] minutes {with a hand on your belly|by a window|lying down}~A calm body has an easier time healing
Enjoy {music|a puzzle|a funny show|a good story} &~Joy is good for you too
Ask someone for one small bit of help: {a lift|a meal|a phone call|company}~Accepting help saves strength for healing
+Sit {outside|by a window|in the sun or shade} for up to @ minutes~Light and fresh air lift the day
Set out {a drink and a snack|your medicines|something to read} for later~Small comforts add up
Message someone who {makes you laugh|has been through it|always listens}~You do not have to go through this alone
# one thing that is easier than {last week|last month|at the start}~Healing is easier to see on paper
Make your resting place nicer with {a soft blanket|fresh air|something pretty}~A good spot makes rest easier`,
also: `# any {pain|worry|change} to tell your doctor about~Saying it early keeps you safe
Do one thing only because you enjoy it: {a film|a call|a treat}~You are more than your recovery
Say no to one {visit|chore|errand} that would tire you out~Saving energy is a wise choice
{Write|Record|Ask a friend for} a few kind words for a slow day~Slow days belong to healing too`,
last: `# how far you have come since the day you began~You did this one gentle day at a time` },
compete: { it: '<s|the event>',
first: `# the date, the rules and how <s|the event> is scored~Knowing the rules is half an advantage
List [3/5/8] things the best entries all have~You can aim at what you can see
# who is on your side: teammates, a teacher, a coach~Nobody does this alone
Choose a weekly time to prepare, with your team if you have one~A fixed time survives busy weeks`,
doing: `+Look up a past {winner|entry|team} and note one thing that worked~Winners leave good clues
Practice your {shakiest part|opening|ending|hardest question} &~The weak part is where the points are
{Build|Test|Polish|Simplify} one piece of it &~Small fixes add up by the big day
Ask {a teacher or coach|a teammate|a friend} to test you on one part~It is better to find the gaps now
Explain your {idea|plan|best part} aloud in [one/two/three] minute(s)~If you can say it simply, others will get it
Do a timed run of {one part|your opening|the hardest part}, then note one fix~The clock feels friendlier once you know it
Answer [2/3/5] hard questions {a judge|a rival|a beginner} might ask you~Hard questions are easy the second time
Fix one thing that {went wrong last time|slows you down|others point out}~Each mistake only needs fixing once
Check one {rule|size or time limit|date|form} you are unsure about~Small rules sink good entries
+Add to your checklist for the day: {things to bring|people to call|jobs to share}~A calm day is made in advance
Go over your best part & {until it feels easy|for an audience|from memory}~You want to start from something solid`,
also: `Count the weeks left and choose {what comes first|what to drop|a practice day}~The order matters more than the speed
Rest this evening with {a film|a friend|an early night}, no practice~Rested people think faster
Thank {a teammate|a helper|a teacher or coach} for one clear thing~Good teams notice each other
{Watch|Read about|Ask someone about} an earlier year of the event~It feels less big once you have seen it`,
last: `# what you would do the same way, and what you would change~That is how people win the next one` },
thesis: { it: '<s|your thesis>',
first: `Write one sentence that says what <s|your thesis> argues~Everything else hangs on that line
List the chapters or sections, with one line for each~Now the big thing is a list of small things
<?nodue>Choose a date to hand it in, and two dates on the way~Dates turn a long job into short ones
Put every file, note and source in one folder, and back it up~You will never lose a day of work`,
doing: `+Write [80/150/300] plain words on {your next point|your method|what you found|why it matters}~Plain first, polished later
Outline {the next section|one chapter|your argument} in [3/5/8] short lines~A map makes the writing quicker
Read one source & and write {its main point|one line you could quote|how it fits yours}~Notes in your own words are half a paragraph
Improve one {figure|table|caption|example}~Readers look at these first
Fix [3/5/10] references: {names and dates|page numbers|the format}~Little and often beats a weekend of it
Rewrite one {paragraph|topic sentence|transition} so the point comes first~Your reader will thank you
+# [two/three/five] questions for your supervisor~Good questions make short, useful meetings
Write the {opening|closing} [3/5/8] lines of one section~Edges are where readers get lost
Cut [30/60/120] words from {your longest section|a heavy paragraph|the introduction}~Shorter is clearer
Explain {one finding|your main idea|your method} aloud in [one/two/three] minute(s)~If you can say it, you can write it
Check one formatting rule: {margins|headings|page limits|the title page}~Small rules cause big last-minute panic
Turn your notes on one source into {a paragraph|a comparison|a question}~Notes only count once they are in the text
+Fill one gap you marked {with a note to yourself|in the last chapter|in the introduction}~Gaps close faster than they open`,
also: `Send your supervisor {a short update|one section|two clear questions}~They can only help with what they see
Save a dated copy of everything in a second place~Five dull minutes protect a whole year
Take @ minutes off {outside|with music|with a friend}, and do not think about it~Ideas settle while you rest
Ask {a friend|a classmate|someone in your field} to read one page~Fresh eyes find what yours skip
Mark which sections are {done|next|stuck} on your list~It is further along than it feels
Write in {a library|a café|a quiet corner} for one session~A new seat can wake up a tired chapter`,
path: `Finish a rough draft of one whole chapter~Rough and whole beats perfect and half
Put all the chapters in one document, gaps and all~Now you can see its real shape
Read the whole draft without changing a word~First, meet it like a reader
Write the abstract in [five/seven/nine] sentences~It tells you what the thesis is really about
Ask someone to read a full chapter~Better questions now than at the end`,
last: `Check every {name, number and heading|reference|page} once more~Calm checking is the last kind of work` },
ontime: { it: 'being on time',
first: `# the last three times you were late, and why~The reason is usually the same one
Time how long you really take to get ready~Most of us guess too low
Choose a place by the door for keys, bag and shoes~No more last-minute hunting
Set an alarm for when to leave, not when to arrive~Leaving is the part that slips`,
doing: `+Put {your keys and bag|your shoes and coat|what you need tomorrow} by the door tonight~Mornings run on what you did the night before
Work out when to leave for your next {plan|class or shift|appointment}, minus ten minutes~Ten spare minutes feel like a gift
Set a {"leave now"|"start getting ready"|"ten minutes to go"} alarm for tomorrow~The clock can do the remembering
+Choose {clothes|breakfast|lunch} for tomorrow before bed~One less thing to decide in a hurry
Look up the travel time for your next {appointment|meet-up|trip}, and add ten minutes~Traffic never checks your calendar
Aim to be {five|ten} minutes early for {one thing this week|your next plan|work or class}~Early is a very calm place
Time {a shower|the walk to the bus|your morning routine|the drive} and write it down~Real numbers beat hopeful ones
Stop ten minutes before you need to go, {whatever you are doing|screens first|even mid-chore}~One more thing is what makes us late
Write tomorrow's {leaving time|first two leaving times|wake-up time} on a note by the door~You will see it at the right moment
Plan something nice for arriving early: {a podcast|a few pages|a coffee}~Then early is not wasted time
Practice getting out of the door in {ten|eight|five} minutes~It gets quicker each time
Say a later time when you {make your next plan|promise to call back|agree to help}~An honest time is easier to keep
Check {the clocks at home|your calendar for tomorrow|the bus or train times}~Small surprises cause big delays`,
also: `Count how many times you were on time {this week|for work or class|in the last ten days}~Each one is a small promise kept
# what made you {late|nearly late|early} last time, and one fix~Fix the cause once and it is gone
Move one thing out of your busiest {morning|evening|hour}~Fewer things, fewer delays
Ask {a friend|someone at home} to tell you an earlier time for your next plan~It works, even when you know
{Charge your phone|Pack your bag|Fill the tank} tonight for {tomorrow|your next trip}~Last-minute jobs make people late`,
last: `# the two habits that made you someone who is on time~Keep those two and you are done` },
climb: { it: 'your climbing',
first: `Look up a beginner session at a climbing gym near you~The safest start is with someone who teaches it
Choose your two climbing days this week and write them down~A day with a name is harder to skip
Learn how to fall: bend your knees, roll back, arms in~It is the first thing every climber learns
Pack your climbing bag: shoes, water, a snack and a layer~A packed bag gets you to the wall`,
doing: `+Plan your next session: {which day|who with|how to get there|what to try}~Getting to the wall is most of the secret
Climb [two/three/four] easy routes next session, {as quietly as you can|with straight arms|using your legs}~Easy climbs teach the best habits
Practice {a safe fall|a figure-eight knot|the partner check} on the ground, [3/5/8] times~Safety should feel boring and automatic
Do {step-ups and squats|a plank and bridges|heel raises and lunges} for [4/8/12] minutes~Legs do most of the work on a wall
+Stretch your {hips and legs|shoulders and back|wrists and fingers} gently for [5/8/10] minutes~Loose hips bring you closer to the wall
Watch a short video about {footwork|straight arms|reading a route|resting on the wall}~One idea to try next time is enough
Hang from a bar for {5|10|15} seconds, [2/3/5] times, feet down if needed~Grip grows slowly, so be gentle with it
Stand on one leg for {20|30|40} seconds a side, [2/3/5] times~Balance is quieter than strength, and just as useful
Look at a photo of a route and plan your {first three moves|hands|feet|rests}~Climbers solve with their eyes first
Plan to try one {overhang|slab|new color or grade|wall} you usually skip~New walls teach new moves
+Rest your hands and arms today, with {a walk|an easy stretch|an early night}~Fingers need more rest than muscles do`,
also: `# {the routes you climbed|a route that got away|your favorite move} from last session~You will enjoy going back for it
Ask a {climber|staff member|partner} at the gym how they would do one route~Climbers love to talk about routes
Check your {shoes|harness|chalk bag|hands for sore skin} before your next session~Looked-after gear and skin climb longer
Invite {a friend|someone from the gym} to your next session~A partner makes it safer, and more fun
Look up the rules for {belaying|outdoor climbing|the auto belay}, or ask for a check~Good climbers check every time`,
path: `Climb a route you failed on before~That is the best feeling in climbing
Take a belay lesson or refresh what you know~A safe partner is always welcome
Climb one grade harder, once, with good rests~It only has to go once to be yours
Spend a session only on footwork~Quiet feet make everything lighter
Visit a different gym, or an easy outdoor spot with a guide~New walls, new ideas`,
last: `Climb your favorite route of the year once more~It will feel like an old friend` },
career: { it: 'your career',
first: `# what a good year at work would look like~Now you know what to aim at
Ask your manager what matters most to them right now~It saves you a lot of guessing
# [3/5/8] things you have done at work that you are proud of~You will need this list later
Choose one skill your next step needs~One skill at a time is how careers grow`,
doing: `+# one {win|problem you solved|kind word you got|thing you made easier} at work~Nobody will remember these for you
Spend @ minutes {reading about|practicing|watching someone good at} the skill you chose~A little each day adds up by review time
Finish one {small job|reply|loose end} someone is waiting for~Being reliable is noticed more than being brilliant
Ask for feedback on {a piece of work|how you ran a meeting|one thing to do better}~One honest note can save you months
Prepare for your next meeting: {one question|one idea|one number that matters}~Prepared people get listened to
Offer to {help with|take over|lead} one thing that stretches you~You do not have to feel ready
Work on your most important task for [5/10/20] minutes before {messages|email|meetings}~Important work needs your best minutes
Thank {a coworker|another team|your manager} for one clear thing~Good work is easier among friends
Learn how {another team works|a decision gets made|your company earns money}, for @ minutes~It makes your own work smarter
Explain one {project|result|idea} of yours in three sentences~You will get to use them sooner than you think
Make one {template|checklist|short guide} that saves time next time~People love whoever makes work easier
Talk for a few minutes with someone {in another team|a step ahead of you|new at work}~Careers grow through people`,
also: `Add your latest wins to one list~It becomes your case for more pay or a new role
Look at your calendar and move one thing that wastes your {morning|best hour|Friday}~Space is where good work happens
Finish work {on time|without checking messages|with a walk} today or tomorrow~Rested people do better work
# one thing you would like to {do more of|do less of|learn} at work~Good to know before someone asks
Update one part of your {résumé|profile|portfolio} while it is fresh~A living document beats a panic
Ask {a mentor|a friend in your field|someone you admire} how they got past a hard moment~The real path is rarely a straight one`,
path: `Ask your manager what would get you to the next step~A clear answer beats a year of hoping
Lead something small from start to finish~It shows more than it tells
Write half a page on what you have achieved so far~This is your case, in your own words
Look up what your role pays elsewhere~Numbers make a calm conversation
Ask for the raise, role or project you want~The worst answer still teaches you something
Help someone newer than you with one thing~That is what leading looks like`,
last: `Update your résumé with everything from this year~Do it while you remember` },
newfriends: { it: 'making friends',
first: `# three things you like doing that other people do too~Friendship starts beside something shared
Look up [two/three/four] groups, classes or clubs <near|near you>~People go there hoping to meet someone too
Choose one place to go to every week~Seeing the same faces is how friends happen
Say hello to one person today: a neighbor, a classmate, a cashier~Small hellos are the warm-up`,
doing: `+Say hello to {someone who lives near you|someone in line|someone you have seen before}~Familiar faces turn into friends
Go to, or sign up for, one {class|club|meet-up|sports session|volunteer shift}~You only have to walk in the door
Ask someone {how they know the place|what they are reading or playing|where they like to eat}~A question is an easy way in
+Learn and use the name of {a neighbor|a regular|someone in your group}~People remember those who remember them
Invite someone to something small: {a coffee|a walk|lunch|a film}~Somebody has to go first, and it can be you
Go back to a place where you {were last week|felt welcome|saw a familiar face}~The second visit is when it starts to work
Look for {an event this week|a free class|a local group chat|a game night} <near|near you>~There is more going on than it seems
Message someone you met: {a thank-you|a photo|a link you talked about}~This is how once becomes twice
Think of [two/three/four] easy questions for {a party|a new class|a chat at work}~Ready questions calm the nerves
Stay ten minutes longer at {your next class|the next event|work or school} and chat~The good talks are often at the end
Offer a small hand to {a neighbor|a coworker or classmate|someone in your group}~Helping is a quick way to get to know people
Tell someone you are looking for people to {walk|play|study|cook|explore} with~Others are often looking too
Spend @ minutes doing something you like {in a café|in a park|in a library}~You cannot meet people through a wall`,
also: `Suggest the same {day|place|class} next week to someone you got on with~A habit is easier than a plan
Call or message someone who {already knows you well|makes you laugh}~Old friends keep you warm while you make new ones
# one chat that went well, even a {short|funny|clumsy} one~They count, and they add up
Take a quiet evening: {a film|a bath|a good meal}~Meeting people is tiring, so rest counts
Say yes to one {invitation|group plan|event} you would usually skip~You can always leave after an hour
Make your home ready for one guest: {two cups|a clear sofa|a snack}~Then you can say come over`,
path: `Ask someone to meet up outside the place where you met~That is when it becomes a friendship
Bring two people you have met together~You are now the one who knows people
Plan something small for three people~It can be soup or a board game
Meet the same person three times this month~That is how trust grows
Share something real with someone new~Friendship grows when one person goes first`,
last: `Write to someone you met this year and say you are glad you did~They will be too` },
pet: { it: '<s|your animal>',
first: `<?get>Ask everyone at home if they are ready for <a|an animal>~It works best when everybody wants it
<?get><?swim>List what <a|an animal> will cost each month: food, vet and a home~No surprises makes for a happy start
<?get><?fishy>Choose a spot for the tank: steady, out of the sun, near a socket~Water is heavy, so check the stand too
<?get><?fishy>List what the tank needs: filter, heater, light and a cover~Set it up first, and add the fish later
<?get><?swim>Look for a shelter, breeder or club you can trust near you~Good people will ask you questions too
<?have>Put the vet, the food and the emergency number on one page~On a worried day, one page is a gift
<?have>Watch <s|your animal> for five minutes and write down what you see~They tell you a lot without words
<?have>Choose one moment each day that is just for <s|your animal>~Animals love a routine
Find one good guide to looking after <p|animals>~One good guide beats twenty opinions`,
doing: `+<?have>%~{A little every day is how it grows|Time well spent|Good care is made of small things}
<?get><?furry>Read about {living with|training|feeding|playing with} <p|animals> &~A little every day is how it grows ^ %~A little every day is how it grows
<?get><?swim>Spend time with {a friend's|a neighbor's|someone's} <k|animal>, or ask if you can~Meeting one teaches more than reading
Read about {what <p|animals> eat|signs that <p|animals> are unwell|what <p|animals> enjoy} &~Knowing them is half of caring for them
<?have>%~{Small steps are easiest for everyone|Calm beats quick|It all gets easier with time}
<?get><?swim>Talk with an owner about {the mornings|the costs|holidays|the hardest part}~It is good to hear the honest version ^ %~It is good to hear the honest version
<?get><?swim>Look up the price of {a bed or home|a month of food|a carrier|a first vet visit}~Ready early means calm on the big day
<?have>%~{One more thing you know now|Write down how it went|Keep it short and friendly}
<?get><?furry>Picture a normal day with <a|an animal>: {who gets up first|where they sleep|rainy days}~Small details make a good home ^ %~Small details make a good home
<?have>Clean or check one thing: {where they sleep|where they eat|their space|their gear}~Clean and comfortable keeps them healthy
Ask {a vet|an owner|a club or shelter} one question about <p|animals>~People who know them love to talk about them
<?have>%~{This is the good part|They are worth it|Patience pays here}
<?get><?calmpet>%~{Small steps are easiest for everyone|One more thing you know now|Patience pays here}
<?get>Learn what <p|animals> need in their first {day|week|month} at home~The first days set the tone ^ %~The first days set the tone
<?get>Work out who will {feed|look after|clean up after} the <k|animal> on busy days~A shared job stays a happy job
<?have>Take a {photo|short video|funny photo|close-up} of <s|your animal> and {note the date|send it to someone|look for changes}~It is fun, and it helps you notice things`,
also: `# one question to ask {the vet|an experienced owner|a club}~Small questions are welcome there
Check {the rules where you live|the cost of a vet visit|who could help when you are away}~Better to know before you need it
Look for {a local group|an online group|a class or meet-up} for people with <p|animals>~Someone there has had your exact problem
# what you have learned about <p|animals> {this week|this month|by watching}~It is more than it feels
Put the next {check-up|big clean|food order} on your calendar~Then nobody has to remember it`,
last: `# what <p|animals> taught you this year~They are good at it` },
bees: { it: 'your beekeeping',
first: `Find your local beekeepers' group and the date of their next meeting~Every good beekeeper learned from another one
Ask everyone at home, and the neighbors, how they feel about bees~Happy neighbors make happy hives
Check the rules about hives where you live~Better to know before you build anything
Ask a doctor about stings if you are not sure how you react~Safe first, then the fun part`,
doing: `+Read about {the beekeeping year|swarming|winter care|hive types|honey and how it is made} &~The bees will follow their own calendar, so learn it early
Ask a beekeeper about {their first year|the best month to start|stings|their worst mistake}~Ten minutes with one is worth a whole book
Learn to tell {workers, drones and the queen|eggs, larvae and pollen|honey and brood} apart in photos~You will know what you are looking at
Watch a {hive inspection|honey harvest|new colony being moved in} from start to finish~It is calmer than people expect
Price {a hive|a suit and gloves|a first colony|a smoker and hive tool}, new or second-hand~A clear budget comes before the bees
Choose or check a spot with {morning sun|shelter from wind|water nearby|a clear flight path}~A good spot does half the work
+Plant or plan one {spring|summer|autumn} flower that bees love~They will thank you in honey
Practice {lighting a smoker|moving slowly around a hive|putting on your suit} with someone who knows how~Calm hands make calm bees
Look up the signs of {a healthy hive|mites|a hungry colony|a colony about to swarm}~You will spot trouble while it is small
# {what the bees were doing|the weather and the flowers|one thing to check next time} in a hive diary~Beekeepers learn from their own notes
Sit near {a hive|some flowers} & and watch where the bees go~The entrance tells you most of the story
Clean, fix or paint one {hive part|tool|frame|feeder}~Ready gear makes short, gentle visits
Learn {when honey is ready|how much to leave them|how to take honey gently}~The first jar tastes best when the bees are fine`,
also: `Taste two local honeys and note the difference~Each one is a map of the flowers nearby
Put the next {meeting|inspection|order date} on your calendar~Bees do not wait for a free weekend
Ask if you can visit {a hive in the neighborhood|a teaching apiary|a bee farm}~Seeing one open changes everything
Share one bee fact with {a friend|a child|a neighbor}~You will find more bee lovers than you expect
Check how {another beginner|your group|a good book} handles the same month~There is always more than one right way`,
path: `Take part in opening a hive, next to someone experienced~Now it is real
Write your own plan for the year, month by month~The bees will change it, and that is fine
Decide where your first colony will come from, and when~Good bees are often promised early
Go through a whole hive check, and write down what you saw~You are a beekeeper now
Get jars, labels and a strainer ready~Just in case they have some to spare`,
last: `Taste the year: a spoon of honey, and a note on how it came to be~That jar holds a whole summer` },
restore: { it: '<s|the repair>',
first: `Take photos of <s|it> from every side before you touch anything~You will be glad when it is time to put it back
# what works, what does not, and what is missing~Now you know the real job
Find the manual, or an owners' group for <s|it>~Somebody has done this before you
Set up a clear space with boxes and labels for the parts~Half of fixing is finding the right screw`,
doing: `+Clean one {part|corner|panel|joint} and look closely at it~Cleaning shows you what is really wrong
Take one small part off: {photograph it first|label it|bag its screws}~One part at a time keeps it fixable
Look up how to {remove|clean|fix|refit} the next part, step by step~Ten minutes of reading saves an afternoon
<?motor>Check one thing, engine off and cold: {the spark plug|the tires|the cables|the fuel line}~One check at a time finds the fault
<?wood>Test {a cleaner|a stain|the sandpaper|the glue} on a hidden spot~A hidden test saves the front
Test what {works|moves|makes a noise} and write down what you notice~Good notes find the fault for you
Draw how {the parts|the wires or cables|the pieces} fit together~Your future self will need this page
Ask {an owners' group|a repair shop|someone handy} one question, with a photo~A photo gets you a real answer
Price or order one {new|second-hand|hard to find} part~Parts take longer to arrive than you think
Put one {cleaned|repaired|new} part back where it belongs~The best sound is something fitting
<?wood>Sand, glue or oil one small {edge|leg|drawer|panel}~Small and smooth, one piece at a time
<?motor>Free or oil one {stuck bolt|cable|hinge|chain link}, gently~Patience saves more bolts than force
Sort and label {screws and bolts|old parts|tools} for [5/10/15] minutes~Next time starts at once
+Write the next [two/three/four] jobs {in order|with the tools they need|with what they cost}~One clear next job gets you out there
Get ready for the next job: {gloves and glasses|fresh air for fumes|a steady stand|the right tools}~Careful hands finish the job`,
also: `Take a photo of <s|it> today and compare it with the first one~It has come further than it feels
Show {a friend|a relative|an owners' group} how far you have come~They will want to hear the story
Find out something about its history: {the year|who made it|who owned it}~You are keeping a story going
Leave it alone today and let things {dry|settle|arrive}~Waiting is part of restoring
Ask for help with one {heavy|risky|electrical} job~Some jobs need a second pair of hands
# what you have {spent so far|learned the hard way|left to buy}~No surprises at the end`,
path: `Finish one whole section before you start another~One finished section keeps you going
Get the hardest part looked at by someone who knows~One expert hour can save ten of yours
Put together everything you have cleaned so far~Now it starts to look like itself
<?motor>Plan a careful first test with someone who knows engines~Two people and no hurry
<?wood>Put on a first thin coat of finish~It changes everything
List the last jobs and order anything missing~The end is made of small things`,
last: `Take a proud photo of <s|it>, and tell its story to someone~You gave it another life` },
hobby: { it: '<s|your hobby>',
first: `<?seek># ten things you have been curious about, big or silly~Your hobby is probably on that list
<?seek>Ask three people what they do just for fun~People light up, and it is catching
<?seek>Choose one thing from your list to try this week~It only has to be fun, not forever
<?set># what draws you to <s|this hobby>~That is the part to keep at the center
<?set>Find one good beginner guide to <s|it>~One good guide is enough to start
Gather what you already have for it in one place~You may need less than you think
<?set>Look up a club, shop or group for <s|people who do this>~They were all beginners once`,
doing: `<?seek>Spend @ minutes on something you have never done: {clay or dough|a puzzle|a dance video|drawing a face|a card trick}~You find it by trying
<?seek>Go back to something you loved {as a child|at school|on holiday}, @ minutes~Old joys are often still there
<?seek>Look up a free {class|club evening|library workshop|open day} near you~One evening is enough to know
<?seek># what you tried last and give it stars out of {five|ten}~You are getting to know your own taste
+Spend @ minutes on <s|your hobby>, {just for fun|with nobody watching|as slowly as you like}~Fun is the whole point of a hobby
<?known>%~{This is what people love about it|Small bits like this add up|You will want to do another}
<?collect>Look closely at one piece and write down {where it came from|what it is made of|why you like it}~A collection is a box of stories
<?outside>Go out &, and note {what you saw|what the weather was|where you would go next}~The good days are made of many ordinary ones
Watch or read something by someone who loves <s|it> &~Their joy is catching
<?known>%~{It is better than scrolling|Nobody else has to see it|This is the good part}
Look up {a place|an event|a local group} for <s|people like you>~It gives you something to look forward to
+Look after your {things|notes|favorite piece of kit} for [5/10/15] minutes~Cared-for things are nicer to use
Try something new in it: {a kind you have not tried|something harder|something tiny}~New corners keep a hobby young
<?known>%~{One more thing you know now|You will be glad you did|That is an evening well spent}
<?collect>Sort or label [3/5/10] {pieces|finds|old ones}~Order makes the good ones shine
<?outside>Get one thing ready for your next trip out: {clothes|a bag|a map|a flask}~Ready bags go out more often
Ask an old hand about {how they began|their best day|one mistake to avoid|their favorite place}~People love to be asked about this
Write [two/three/five] lines about your {best moment|favorite part|last try}~Your notes will be fun to read later
Learn one new {fact|word|trick} that only people with this hobby know~You are on the inside now`,
also: `Show {a friend|someone at home|a child} your favorite part of <s|it>~Your face will do half the explaining
Plan a longer {morning|afternoon|evening} for <s|it> this month~Some days deserve more time
# what you would like to {see|find|make|try} next~A wish list makes a good map
{Swap|Lend|Give away} one thing, or offer to~That is how people with hobbies become friends
Set a small budget for <s|it>, or find {one thing second-hand|one free thing}~Hobbies last longer when they fit the wallet`,
path: `Go to one meeting, fair or event~You will come home with ideas
Teach someone the very first step~Explaining it shows how much you know
Finish or complete one small set~Finished things feel very good
Share something you {found|made|learned} with a group~Somebody will be delighted
Try the thing that once looked too hard~Look how the line has moved`,
last: `Put your favorite {pieces|photos|moments} of the year together~That is a year of joy on one page` },
event: { it: '<s|your event>',
first: `# who <s|it> is for, and how you want them to feel~Everything else follows from that
<?nodue>Choose two possible dates, and ask the people who matter most~A date makes it real
Write a rough budget in three lines: food, place, everything else~Then every choice is easier
Start a guest list, with a must and a maybe column~The number of people decides almost everything`,
doing: `+Message {a guest|a helper|the place|a supplier} about one open question~People plan better when they know
Look at [two/three/four] {places|food ideas|prices|music ideas} and pick a favorite~Two good choices beat twenty open tabs
Write the {invitation|shopping list|plan for the day|thank-you list}, or the next part of it~A rough one is easy to fix
+Cross one decision off: {colors|the menu|start time|who sits where}~Done is a lovely feeling
Ask {a friend|a relative|a neighbor} to take one job: {drinks|music|photos|setting up}~People like to have a part in it
Look up how others did {the food for a crowd|simple decorations|games or music|a plan for rain} &~Borrow the good ideas
Check one practical thing: {chairs and plates|parking|power and lights|allergies}~Small things make guests comfortable
Price one thing you need, and {book it|borrow it|make it yourself}~It adds up, so watch it early
Plan one small moment: {a toast|a song|a photo|a game|a thank-you}~This is what people will talk about
Update the guest list: {who has answered|who needs a lift|who cannot come}~Knowing the numbers keeps you calm
Make or test one small thing: {a dish|a playlist|a decoration|a sign}~A test now saves a worry later`,
also: `Go over the {budget|list|dates} and change one thing~A changed plan is still a plan
Take a day off from planning and {see a friend|go outside|sleep early}~It should be fun for you too
# the three things that matter most {on the day|to you|to your guests}~Let the rest be good enough
Ask someone who has hosted one what they would {skip|do again|do sooner}~They will save you a headache`,
path: `Book or agree on the biggest thing~The rest fits around it
Send the invitations, or choose the day they go out~Now it is really happening
Agree who does what on the day~Shared jobs make a happy host
Walk through the whole day in your head, hour by hour~You will spot the gaps while there is time
Pack one box with everything you need on the day~Future you will be very calm`,
last: `Send a thank-you to the people who helped~They made it with you` },
watch: { it: 'your watch list',
first: `Write a list of everything you want to see, and star your top five~Half the fun is the list
Choose one evening a week for it~A regular evening gets through a long list
Find out where you can watch the first few~Ready to press play
Make a page for notes: title, date, and stars out of five~It will be fun to read in December`,
doing: `+Write [two/three/five] lines about {what you saw last|the best scene so far|a character you liked}~You remember more when you write a little
Choose the next one, and {find where to watch it|ask someone to join you|pick the day}~Choosing early saves an hour of scrolling
Watch {the next one|half of the next one|a trailer or two} on your next free evening~One at a time gets through any list
Look up {who made it|where it was filmed|what people said when it came out} &~The story behind it is often as good
Ask {a friend|a relative|someone older} for one they never forget~The best ones come from people
+Give the last one stars out of five, and say why in one line~Your taste is worth knowing
Watch one scene again and notice {the light|the music|the faces|how it begins}~You will see how it is made
Add one from {another country|before you were born|a kind you never watch}~New corners keep the list fresh
Cross off what you have seen and count what is left~It is always more than you think
Plan a small viewing night: {snacks|one friend|lights down low}~It feels special with very little
Listen to {the music|an interview|a podcast} about one you liked &~A good one stays with you longer`,
also: `Tell {a friend|someone at home} which one they would love~Passing it on is half the pleasure
Drop one from the list that you no longer want to see~It is your list, not homework
# your top {three|five} so far~It changes all year, and that is the fun
Take a night off and read about one instead~Eyes need a rest too`,
path: `Reach a quarter of your list~Look how wide it already is
Watch one with someone who has never seen it~You get to see it new again
Write your own short review of a favorite~You know how to look now
Watch the one you have been saving~Today is special enough`,
last: `Choose your top ten of the year and send it to a friend~That is a lovely gift` },
sell: { it: 'selling your things',
first: `Choose [three/five/eight] things you are ready to let go~Start with the easy ones
Look up what one of them sells for~Real prices save you from guessing
Clean one thing and take three clear photos by a window~Good photos sell more than good words
Write one short, honest description~Say what is good, and what is not`,
doing: `+Take photos of one {shirt or jacket|gadget|book or game|piece of furniture} in good light~Clear and bright is all it needs
Write a listing in [three/four/six] lines: what it is, its size, its state, its price~Honest listings get fewer questions
Post one thing {today|this evening|in a second place}~It cannot sell from a cupboard
Check what three similar things sold for, and set your price~Sold prices tell the truth
+Answer one {message|offer|question} kindly~Quick and friendly wins the sale
Lower, raise or bundle one {price|old listing|set of small things}~A small change wakes up a tired listing
Find [2/3/5] more things in {a wardrobe|a drawer|the garage|a box under the bed}~There is always another pile
Get packing things ready: {a box|tape|an old envelope|a label}~Ready parcels leave the house sooner
Improve one old listing: {a new first photo|a clearer title|the size}~The first photo does most of the work
Decide what to do with something that will not sell: {give it away|bundle it|recycle it}~Space is worth something too
Add up {what you have sold|what is still listed|what you will do with the money}~Small sums add up fast`,
also: `Keep yourself safe: {meet in a public place|never share bank codes|keep the receipt}~If a buyer rushes you, walk away
Put the money from one sale {in savings|toward something you need|in a jar}~Then it does not disappear
Ask {a friend|someone at home} what they would like to clear out~Two can fill one parcel run
Take a break and enjoy the empty shelf~That was the point as well`,
last: `Add up what you sold this year, in money and in space~Both count` },
support: { it: 'helping <s|them>',
first: `Ask <s|them> what kind of help would feel good~The best help is the kind they choose
Listen for a whole conversation before you suggest anything~Being heard is often most of the help
# what you can offer, and what you cannot~Honest limits keep you kind
Choose one regular time each week that is just for this~Steady beats heroic`,
doing: `<?sad>Sit with <s|them> & and {say very little|share a warm drink|let them talk or not}~You do not have to find the right words
<?sad>Send a message that needs no answer: {I am thinking of you|a photo|a heart}~It tells them they are not alone
<?sad>Do one thing without being asked: {a meal|an errand|the dishes|a lift}~It is hard to ask when life is heavy
<?sad>Remember with them: {a story|a photo|a name said out loud}, if they would like that~Most people fear it will be forgotten
<?sad>Put a hard date in your calendar, and plan to {call|visit|send a note}~Others forget, and you will not
+Ask <s|them> how it is going, and {just listen|ask one more question|thank them for telling you}~You do not need an answer ready
<?junior>Do a little <topic|of it> together & and {stop while it is fun|let them lead|make it a game}~Side by side is the easiest way to learn
<?nosad><?peer>Do a little <topic|of it> together &~It is lighter with two
+<?nosad>Notice one thing they did well, and {tell them|write it on a note|tell them why it mattered}~People grow toward what is noticed
Look up {how others help with this|a good free guide|a local group or class} &~You do not have to work it out alone
+Send or say one {kind word|funny thing|good memory} that has nothing to do with it~They are more than this goal
Offer two ways you could help, and let them {choose|say no|pick another day}~Having a say makes help easier to take
Make one thing easier for them: {a lift|a meal|a form|a quiet hour}~Small practical help goes a long way
<?nosad>Share a time when you {found something hard|needed help|got it wrong first}~It takes away the shame
<?nosad>Break the next step into [two/three/four] tiny ones, together~Tiny steps feel possible
Go with them to {something new|an appointment|a first try}, if they would like that~The first time is easier with company
<?real>Find <topic> in something real: {cooking|shopping|a game|a sign or a label}~It makes sense once it is useful
<?junior>Let them {teach you|show you|explain it to a toy or pet}~Teaching it makes it theirs
+Do something {outdoors|silly|new to you both} with <s|them> &~Good days give people strength`,
also: `Let {today|this evening|the next day} go without mentioning it~A rest from the subject is a kindness too
Ask {a teacher|a doctor or nurse|someone who has helped with this} for one tip~You will not be the first to ask
Do something for yourself: {a walk|a call with a friend|an early night}~Helpers need looking after too
# one small change you have noticed in {them|yourself|how you talk together}~It moves slowly, so write it down
<?nosad>Celebrate one small win together: {a treat|a photo|a favorite song}~Wins count more when someone sees them`,
last: `Tell <s|them> what you have admired this year~They will keep those words` },
train: { it: 'becoming <s|what you want to be>',
first: `# why you want this work, and what draws you most~It will carry you through the long parts
Look up what you need to become <s|one>: courses, exams, costs~Now it is a path and not only a wish
Find one person who does this job, and write them a short message~Most people like to help someone starting out
List what you already have that fits: skills, subjects, experience~You are not starting from zero`,
doing: `+Read or watch something on {a normal day|the hardest part|the first year|the best bits} at work &~You will know the road ahead
Compare [two/two/three] {courses|schools|ways in} by {cost|length|start date}~The right one fits your life as well
+Practice one skill the job needs: {staying calm|explaining clearly|working in a team|being exact}, @ minutes~You can start learning before the course does
+Study one {word|rule|tool|idea} that people in this job use every day &~You are learning the language of it
+Ask someone in this work about {how they got in|what surprised them|what they would do first}~One chat can save you a year
Look for a way to try it: {a day of shadowing|volunteer work|an open day|a short course}~Seeing it up close answers a lot
Write [3/5/8] lines for your application about {why you|a time you helped someone|something hard you learned}~You will be glad these are ready
Get one paper ready: {your grades|a reference|your ID|proof of experience}~Ready papers open doors faster
+Go over what you learned last time and say it aloud~If you can say it, you know it
Look up {grants or scholarships|part-time options|help with costs}~There is often more help than people think
Ask one {course|school|workplace} a question by email or phone~You will sound keen, because you are
Plan how study would fit in {a normal week|a busy week|with your family or job}~A plan makes it kinder on everyone`,
also: `Put the next {deadline|open day|exam date} on your calendar~Dates have a way of slipping past
Tell {a friend|your family|someone at work or school} about your plan~Support starts with people knowing
# {what worries you about it, and who could answer|what you have done so far|your next three steps}~It looks clearer on paper
Take a day off and do {nothing useful|something fun|something outdoors}~A long road needs rest stops`,
path: `Send one application, or sign up for one first step~Now it has truly begun
Spend a few hours where this work is done~Notice how it feels to be there
Finish one short course or chapter that counts toward it~One real piece is in place
Ask someone to practice interview questions with you~It is much easier the second time`,
last: `# a letter to yourself on your first day in this job~You are closer to needing it` },
moving: { it: 'your move',
first: `# why you want to move, and what you hope daily life will be like~It helps with every choice after this
List the big pieces: papers, work, a home, money, people~Five small piles are better than one mountain
<?s>Look up who can live and work in <s>, and what you would need~Start with the official page
Work out a rough cost for the move and the first three months~A number is kinder than a worry`,
doing: `+Read about {rents|getting around|doctors|schools and work|the weather all year} <in|there> &~You are getting to know your new home ^ Look up {where to buy food|how to get a phone number|how to register|a good first walk} for your first week &~Small answers make a soft landing
+Look at homes {in two areas|in your price range|near work or school} & and note the rents~You will learn what is normal
+Choose [5/10/15] things to {take with you|sell|give away|store}~Every thing you let go is one less to carry
Get one paper ready: {passport or ID|a certificate|medical records|a reference}~Papers take longest, so start early
Look for {work|a school or course|a local group|a club you would join} there &~A place becomes home through people
Ask someone who {lives there|has made a move like this|moved and came back} one honest question~They know what the guides leave out
Price one part of the move: {a van or shipping|tickets|a deposit|insurance}~No surprises later
+Put a little into your moving fund, and {write the total|skip one treat|sell one thing}~It gets real one coin at a time
Learn how to say or do one everyday thing there: {greet a neighbor|pay a bill|order food|ask for help}~You will feel less like a visitor
+Look at a map of one area and find {a park|a food shop|a bus or train stop|a place for coffee}~You can almost walk there`,
also: `Spend time with someone you will miss: {a meal|a walk|a long call}~They are coming with you in a way
# {what you will miss, and how to take a bit of it with you|what you are most looking forward to|what would make you wait}~Mixed feelings are normal
Put one date on your calendar: {a visit|giving notice|booking transport}~Dates turn a dream into a plan
Update your {list of costs|to-do list|list of places}, and change one thing~A changed plan is still a plan`,
path: `Visit, or spend an evening talking with someone who lives there~Photos never tell you everything
Choose the area and the month~Now everything else can line up
Tell the people who need to know~Saying it makes it real
Book the first thing you cannot easily undo, if it still feels right~Look how ready you are`,
last: `# what home means to you now~You will carry that anywhere` },
direction: { it: 'working out what you want',
first: `# ten things you liked doing at any age, big or silly~Your clues are already in there
List what you would not want in your life, even for good money~Knowing your no makes the yes clearer
Ask someone who knows you well when you seem most alive~Others often see it first
# three lives you would be curious to try for a week~Nobody is asking you to choose yet`,
doing: `+Write & about {a day you would happily repeat|what you envy in others|what you would do if nobody asked why|what you want less of}~Write without tidying, because the truth is often in the mess
Try one tiny test this week: {a free class|a day helping somewhere|one evening on an idea}~Trying tells you more than thinking
Ask someone with an interesting life {how they chose|what they would do again|what they gave up}~Nearly everyone found it in steps
+# what gave you energy {today|this week|last month}, and what took it~A few weeks of this draws a map
Look into one {job|course|place|way of living} that makes you curious &~Curiosity is a good compass
Compare two choices by {how a normal Tuesday would feel|what you would learn|who you would be with}~Normal days are what a life is made of
+Take a walk without your phone and {let your mind wander|think about one question|notice what comes back}~Quiet makes room for answers
Cross one thing off your list that is {someone else's wish|no longer you|only about looking good}~It gets easier to see what is yours
# a letter from yourself in {one year|five years|ten years}, [5/10/15] lines~You may surprise yourself
+Go back to something you loved {at ten years old|before you got busy|and dropped}, @ minutes~It may have been waiting for you
Tell {a friend|a relative|a teacher or coach} one idea out loud and notice how it feels~Your voice knows before you do`,
also: `Leave the question alone today and enjoy something~Answers like to arrive when nobody is pushing
# the {three things that matter most to you|idea that keeps coming back|smallest next test}~It is fine if it changes
Talk with {a career adviser|someone you trust|someone older} about where you are~You do not have to solve this alone
Thank yourself for not rushing this~Taking care with a choice is not being slow`,
path: `Choose one idea to take seriously for a month~You can always choose again
# what your small tests have taught you so far~You know more than you did
Spend a whole day close to the life you are curious about~See how you feel on the way home
Decide the next real step, and give it a date~It does not have to be forever`,
last: `# what you know about yourself now that you did not in the first week~That is the map you made` },
looks: { it: '<s|this>',
first: `Take a photo today, just for you, so you can see the change later~Slow changes hide from a mirror
# what you do now, step by step~Then you change one thing at a time
Look up one simple routine from a source you trust~Simple is easier to keep than perfect
Check what you already own before you buy anything~You may not need more`,
doing: `+Do your simple routine today, {slowly|with music|before you get busy}~Regular and gentle does most of the work
Read about {what helps|what makes it worse|a common mistake} &~Good facts save you money and trouble
Try one small change for two weeks: {the order|the time of day|one product less}~One change at a time shows what works
Practice the fiddly part once more, [5/10/15] minutes~Hands learn by doing
+Clean your {tools|brushes or combs|pillowcase|case or drawer}~Clean things are kinder to you
+Look after the basics today: {water|sleep|a proper meal|gentle washing}~Your body does the quiet work
Ask {a friend|someone whose style you like|a hairdresser or barber} for one tip~People enjoy sharing this
Save [2/3/5] ideas you like, and note what they have in common~That is your own taste showing
+Wear or try one thing that feels {like you|a little bold|comfortable and nice}~It is meant to be fun
Be gentle today: {no picking|no rushing|no harsh products}~Gentle wins in the long run
# what {worked|did not suit you|you want to try next}~Your notes know you better than any advert`,
also: `Say one kind thing to the person in the mirror~They are doing their best
If it hurts or will not settle, ask {a pharmacist|a doctor or nurse|someone you trust}~There is no need to put up with it
Leave it alone today~Rest is part of most good routines
Compare today with an old photo, kindly~Small changes add up
Clear out one {old product|thing you never use|thing that does not suit you}~Less to choose from is a gift`,
last: `Take a photo and put it next to your first one~You looked after yourself this year` },
errand: { it: 'getting this done',
first: `# exactly what you want done, in two sentences~It is easier to ask for when it is clear
<?ink>Save three pictures close to what you want~A picture explains it faster than words
<?mend>Take a photo or note the details: size, make, age, what is wrong~They will ask you this first
Find three people or places that do this near you~Three is enough to compare
Decide what you can spend on it~Then you can say yes quickly`,
doing: `+Call or message one place and ask about {the price|how long it takes|what they need from you}~The hardest part is the first hello
+Read a few reviews of {one place|two places|the one you like best}~Look for people with the same job
Compare two offers by {price|time|how clearly they answered}~Clear answers are a good sign
Get one thing ready: {the papers|what to bring|the money|a free morning}~Then nothing holds it up
Put a date on your calendar to {book it|go there|follow up}~It stays undone until it has a day
Ask {a neighbor|a friend|a relative} who they used and if they would again~Good people get passed along
Look up what {a fair price|a good job|a guarantee} looks like &~You will feel surer when you call
+Set aside a little money for it, and {write the total|put it in an envelope|skip one treat}~Bit by bit it is paid for
+Follow up on one {message|quote|booking}~A friendly nudge moves you up the list
# questions to ask before you say yes: {the cost|the time|what happens if it goes wrong}~Asking first saves trouble later`,
also: `Check if part of it can be done {cheaper|sooner|by you}~Sometimes it is smaller than it looks
Keep every {receipt|message|photo} about it in one place~You will want them if anything goes wrong
Leave it for today, and do something you like~It will still be there tomorrow
# what has held this up, and one way around it~Often it is one small thing`,
last: `Enjoy it being done, and thank the person who helped~One thing less on your mind` },
balance: { it: 'your time off',
first: `# when your working day starts and ends, honestly~You cannot protect time you have not seen
Choose one evening this week when work stops on time~One is enough to begin
List what you would do with two more free hours a week~That is what you are making room for
Turn off work messages on your phone after a set time~Most things can wait until morning`,
doing: `+Stop on time today, and {leave your desk tidy|write tomorrow's first job|close every work tab}~A clear end lets your mind leave too
Say no, or not now, to one {extra task|meeting|favor}~A kind no protects a better yes
Plan one thing to look forward to after work: {a walk|a film|a friend|an early dinner}~It is easier to leave when something is waiting
+Take a real break &, {away from your desk|outside|with no phone}~Rest in the middle makes the end easier
Choose the one thing that must get done tomorrow, and {do it first|drop one other}~Not everything is urgent
+Keep your {lunch|evening|first hour of the day} free of work today~It belongs to you
Book one {day off|free morning|long weekend}, or ask about one~Time off rarely books itself
+Do something that is {only for fun|for your body|with people you love}, @ minutes~This is the other half of the balance
Ask {a coworker|a friend|someone at home} how they switch off~Borrow what works
Set up one small end-of-day habit: {change clothes|a short walk|one song}~It tells your mind that work is over
Share or hand over one job that {someone else could do|eats your evenings|you do out of habit}~You do not have to hold everything`,
also: `# how rested you feel today, from 1 to 10~A quick number shows what is working
Talk with {your manager|someone you trust|someone at home} about what is too much~It is hard to fix alone
# what you did with your free time {this week|last weekend} that felt good~Do more of that
Do nothing useful &~You are allowed`,
last: `# the rules about work you want to keep next year~You have tested them, and they are yours` },
driving: { it: 'your driving',
first: `# which part of driving worries you most~Now you know where to begin
Ask an instructor about one lesson on just this~One calm hour with them is worth ten alone
Check your lights, tires and wipers, or ask someone to show you~A ready car is a calmer car
Choose one experienced driver to sit beside you when you practice~You should not do the first tries alone`,
doing: `+Read about {stopping distances|driving in bad weather|night driving|busy junctions|merging} & while parked or at home~Knowing what to do keeps your head clear
Plan one short, easy drive with {an instructor|an experienced driver|someone calm} on a quiet day~Small steps build real confidence
Watch a driving lesson on {smooth braking|parking|roundabouts|keeping your distance|what to do if a car slides} &~You can learn a lot from a sofa
+Go over a route on a map before you drive it: {junctions|lanes|where to park}~Fewer surprises on the road
Check one thing on the car: {tires|lights|wipers and washer|fuel|mirrors and seat}~Two minutes that matter
Practice {slow parking|gentle stops|smooth starts} in an empty, open place, with someone experienced~Slow is how safe habits are made
# one thing that {went well|felt hard|you want to ask} on your last drive~It helps your next lesson
Ask an instructor or good driver about {the mistake they see most|how they stay calm|when they choose not to drive}~They will gladly tell you
+Put one thing in the car for safety: {a warm blanket|a torch|a first aid kit|a phone charger|water}~You will feel readier with it there
Sit in the parked car and find {the fog lights|the heating for the windows|the hazard lights} without looking~Then your eyes can stay on the road`,
also: `Decide which days you will not drive: {bad weather|when you are tired|when you are upset}~Staying home is good driving too
Take a day off from practice and {walk|take the bus|get a lift}~Rest keeps you sharp
Tell {your instructor|a friend|someone at home} how it is going~They will have a story of their own
Make a small kit list for {winter|a long drive|a breakdown}~Ready beats worried`,
last: `# what feels easy now that did not in your first week~You earned that calmly` },
project: { it: '<s|your project>',
first: `# what finished looks like for <s|this goal>~You need to know what you are aiming at
List every step for <s|it>, big and small~The long list is where the plan begins
<?nodue>Choose a date for <s|it>, and write it where you will see it~A date changes how you work
Gather what you need for <s|it> in one place~Ready materials make starting easy`,
doing: `+Do the {smallest|quickest|easiest} step left for <s|it>~Small steps keep it warm
Work on %, @ minutes~Steady minutes finish big things
Give @ minutes to the {hardest|next|most exciting} part of <s|it>~Every part needs its turn
<?show>Make a rough {version|draft} of %~Rough versions answer questions fast
Finish one {small|half-done|nearly done} thing and cross it off~Nearly done things weigh the most
Break % into [3/5/8] smaller steps~Small steps are easy to say yes to
Improve one {detail|weak spot|messy part} of <s|it>~Care shows in the details
+Look at what you did last, then give % @ minutes~You do not need the mood, only the next step
Decide {what comes first|what to do yourself|what to leave for later}~A decision gets everything moving
Get hold of one {tool|material|piece of advice} you need next~Having it ready removes an excuse
Ask {a friend|someone who has done it|an expert} one question about %~One answer can save a week
Check the {cost|time|order} of the next step before you start it~Surprises are cheaper on paper`,
also: `<?show>Show <s|it> to someone and ask {what they notice|what is missing|what they like}~Fresh eyes see what you stopped seeing
Cross off finished steps and choose the next [two/three/five]~A fresh list is good energy
Ask for help with one {dull|hard|big} part~Good projects have more than one pair of hands
Take a day away from it and {rest|see a friend|go outside}~Distance shows you what matters
<?solid>Take a {photo|short video} of how <s|it> looks today~In a month you will be glad you did
Look up how someone else {started|finished|saved time on} something like this~You can borrow a path that worked
Check your {dates|costs|list of helpers}, and change one thing if you need to~A changed plan is still a plan`,
path: `<?show>Finish a first rough version of the whole thing~Now there is something to improve
<?thing>Ask the person whose opinion you trust most what they think~Better now than at the end
Choose one thing to leave out~A smaller project gets finished
<?thing>Go over everything once, and fix the three easiest things~Easy fixes make a big difference
<?show>Share <s|it> with someone new~It was made to be seen`,
last: `Take a proud photo of <s|what you made>~You will want to remember this` },
general: { it: '<q|your goal>',
first: `<?risky>Look for a trained teacher or club, and do not try this alone~Some things are only safe with someone who knows how
Write <q|your goal> on a card by your bed~What you see every day stays alive
# the next three steps, smallest first~You have just made your own plan
List everyone you know who could help, even a little~Most good things have a few people behind them
# what you would like to be true by the end of the year~It is easier to walk toward something you can see`,
doing: `<?risky>Read about how trained people stay safe doing this &~Knowing the limits is part of the skill
<?risky>Ask a trained teacher about {the risks|what beginners get wrong|when to stop}~Good teachers love careful students
<?risky>Check {who will be with you|the rules where you live|the price of a class}~Ready and safe comes before brave
+<?safe>Spend @ minutes on <q|your goal>~{Start with the easiest bit|A little time today beats a lot of time someday|Put your phone away and see how far you get|The mood usually turns up after you begin}
+<?safe>Do the first step on your list, {even badly|even halfway|start to finish}~Once it is moving, it is easier to steer
# the next {three steps, smallest first|step, and when you will do it|two steps, with a day beside each}~You only ever need the next one
Ask {someone who has done it|an older relative|a friend who knows you} how they would begin~One good answer can save a month
Read or watch something by someone who did this &~They had a first day too
List what you still need for <q|your goal>, and {cross off what you have|price one thing|borrow one thing}~Most lists are shorter than we fear
Put one step on your calendar for {tomorrow|this weekend|next week}~If it has a time, it has a chance
Turn one worry about it into a question, and {look it up|ask someone|write three answers}~A question is easier to hold than a worry
# what you would tell a friend who wanted {to do this|to begin|to give up}~You often know more than you think
Tell {a friend|someone at home|someone who will ask later} your next step~Said out loud, it becomes real
Learn one new {word|rule|trick|name} that has to do with it~A little knowledge makes the next step easier
Find {a class|a group|a video|a book} for people who want the same thing~You do not have to work it all out alone
Make a small space for it: {a shelf|a folder|a box|a corner of the table}~A ready place makes starting easy
+Get one {call|email|errand|form} for it out of the way~The dread is usually longer than the job
Collect [2/3/5] {pictures|notes|links} for <q|it> in one place~It is nice to see it take shape
Finish something small for it before {bed|lunch tomorrow|the weekend}~Small and finished beats big and planned`,
also: `Cross off what is done, and {write the next step under it|circle what comes next|say well done}~It is further along than it feels
# why you want this, {and read it aloud|for someone you love|in ten words}~Your reason will carry you on slow days
Take a day off and {do something you love|see a friend|go outside}~Goals need rested people
Look at your list and {drop one step|make one step smaller|swap two steps}~A lighter list moves faster
# one thing {that went better than you expected|you know now and did not before|that surprised you} about it~Those are easy to miss`,
last: `List everything you did for <q|your goal> this year~Read it slowly, because it is a lot` },
};

// A few steps that suit any goal. Each comes up at most once a year, and they are marked
// as generic (g: true) so that the page can ask for something else.
const SHARED = `Pick one small target for the next two weeks~Close targets are easier to walk toward
<?act>Look up one new idea for <it> and save it to try~One fresh idea keeps things interesting
# what got in the way lately, and one way around it~An obstacle gets smaller once it has a name
# three small wins from the last few weeks~Small wins are easy to miss unless you look
<?act>Choose the best time of day for <it> in the month ahead~A set time saves you from deciding every day
Clear one small thing out of the way, so tomorrow is easier~A little less friction goes a long way
Look back at last month's actions and pick your favorite~What you enjoy is what you will keep doing
# two lines on what has changed since you planted this goal~Progress hides until you write it down
Give yourself one small, real treat for getting this far~You are allowed to enjoy the middle too
<?act>Tell someone how you are doing with <it>~Saying it out loud makes it easier to keep going
Do your favorite action from this year once more~Favorites are worth repeating`;
// For goals that come with a heavy heart or a long wait
const GENTLE = `# one thing that helped lately, however small~It is good to know what helps
Do one thing more slowly than usual today~Slow is allowed
Ask someone to keep you company for a little while~Company makes long days shorter
Say no to one thing that is too much right now~You are allowed to save your strength
Put on music, clothes or a blanket that feels good~Comfort is not a small thing
# one thing you are looking forward to, big or small~A little light ahead helps
Thank someone who has been kind to you lately~It will warm you both
Plan a quiet evening with nothing you have to do~Rest needs a place in the week`;
// The last two weeks: [days left, line]
const ENDING = [[13, `Look back over this year's actions and mark your favorite three~You did a lot more than it felt like`],
  [7, `# five lines to the you who planted this goal~They would be glad to hear from you`],
  [3, `Choose one small part of this goal to carry into next year~Keep the piece that costs least and gives most`],
  [0, `Celebrate today, and tell someone what you grew this year~You planted something small and kept coming back`]];
const GENTLE_END = [[0, `Look back kindly at this year, and rest~You carried a lot, and you kept going`]];
// Goals with a date: [days left, line], the day after it, and the weeks that follow
const COUNTDOWN = [[56, `Eight weeks until <date>: choose what has to be done first~There is time, if the big things go first`],
  [28, `Four weeks until <date>: finish the biggest thing still open~After this one, the rest will feel small`],
  [14, `Two weeks until <date>: list what is missing, and get one of them~A short list is good news`],
  [7, `One week until <date>: do less, and only what matters~You are closer than it feels`],
  [3, `Nearly <date>: get everything ready, then rest~A calm head is worth more than one more hour`],
  [0, `This is the day you were working toward: one breath, then begin~You have prepared for this`]];
const ARRIVED = `Did you make it by <date>? Write down how it went, either way~Getting here took a lot of small days`;
const AFTER = `Rest & {with no plans at all|outside|with something good to watch}~You have carried this for a long time
Thank {someone who helped you|someone who waited for you|someone who believed in you}~They will remember that you did
Celebrate in a small way: {a good meal|a day out|a call with a friend}~Finishing deserves a moment
# what you would {do the same way again|do differently|tell someone starting now}~It is worth more while it is fresh
If something is still open, write {the next step|a new date|who could help}~A late finish is still a finish
Put your {notes|tools|papers} away, or pass them on~A clear table makes room for the next thing
Do something you {put off for this|missed doing|love}, for @ minutes~You have some time back
Tell {a friend|a relative|someone younger} the story of how it went~It is a better story than you think
<?keepsake>Look at <s|what you did> again, just to enjoy it: {with a warm drink|with someone|slowly}~You were too close to see it before
<?keepsake>Save a {photo|copy|souvenir} of it where you will find it again~One day you will be glad
Use the time you got back: {a walk|a book|a long call|a nap}~Nothing has to come next
Help someone who is {just starting|stuck|nervous} with something like it~You know the way now
# one thing you {learned|are proud of|would happily do again}~Small truths are easy to lose
Be curious about something small and new: {a recipe|a place|a game|a song}~The next thing can be light`;
// Longer sessions, once a week, after the first two months: minutes to build up to
const LONG = { run: { '5K': 35, '10K': 70, 'half marathon': 120, marathon: 180, ultramarathon: 180, triathlon: 90, _: 40 }, walk: { _: 60 } };
const LONGER = { run: `Longer run this week: ? minutes easy, {on the day that suits you|on your freest day|when you have time}~{Slow and steady, with walk breaks, then an easy day after|Long, easy runs are what carry you to the finish|Go slowly enough to talk, and rest well after|A little further than before is far enough}`,
  walk: `Longer walk this week: ? minutes, {on the day that suits you|on your freest day|when you have time}~{Bring water, and someone to talk to|One longer walk makes the daily ones feel short|Go somewhere with a view if you can|Rest your feet well after}` };

// What % stands for: small, real parts of each skill. Every list ends up in lines such as
// "Practice ... for 10 minutes", so each entry is a thing, not a command.
const list = s => s.split('|');
const DETAILS = {
swim: { _: 'kicks lying on your bed|front crawl arms|a long, straight glide shape|turning your head to breathe|backstroke arms|frog kicks sitting on a chair' },
strength: { _: 'squats|wall push-ups|glute bridges|lunges|heel raises|chair dips',
  'push-ups': 'wall push-ups|knee push-ups|slow push-ups|raised push-ups|half push-ups',
  'pull-ups': 'rows with a heavy bag|slow bicep curls|shoulder blade squeezes|towel rows|knee push-ups',
  squats: 'chair squats|slow squats|split squats|heel raises|lunges' },
sport: { _: 'the basics|footwork|balance|your weaker side|your favorite move|your timing|your stance',
  'horse riding': 'sitting tall and relaxed|soft, steady hands|heels down, on a step|getting on and off safely|steering with your legs|breathing with the horse|balance on one leg',
  soccer: 'passing against a wall|dribbling around cones|first touches|quick turns|juggling the ball|low shots|weak-foot passes',
  basketball: 'ball handling|free throws|layups|pivots|weak-hand dribbling|passing off a wall|defensive slides',
  tennis: 'serve tosses|forehand swings|backhand swings|split steps|volleys off a wall|quick side steps',
  golf: 'putting|your grip and stance|slow half swings|short chips|your follow-through',
  cycling: 'smooth pedaling|gentle hills|gear changes|safe looks behind you|slow, steady turns|smooth braking',
  dancing: 'your basic step|a short combination|turns|arm movements|staying on the beat|your favorite moves',
  volleyball: 'passing off a wall|setting above your head|serve tosses|approach steps|your ready position',
  baseball: 'throwing accuracy|slow practice swings|fielding stance|catching ground balls|quick first steps',
  skateboarding: 'pushing smoothly|balance on the board|tic-tacs|gentle turns|safe falling|the ollie motion',
  climbing: 'grip strength|quiet feet|balance on one leg|slow pulling moves|hip stretches|planning a route',
  'martial arts': 'your stance|basic kicks|basic punches|footwork|balance|a form from memory|blocks',
  gymnastics: 'wall handstand holds|bridges|cartwheel steps|splits stretches|balance|hollow holds' },
family: { _: "Play hide and seek|Build a blanket fort|Have a dance party|Tell a story by taking turns|Draw silly portraits|Play catch|Race paper planes|Look for shapes in the clouds|Play I spy|Build a tower of anything|Make shadow puppets|Have a silly walk contest|Read a picture book|Sing in funny voices|Play twenty questions|Hunt for something blue|Learn a magic trick|Make a card for someone",
  story: "Read a few pages aloud|Do a different voice for each character|Take turns reading a page|Guess what happens next|Draw a scene from the book|Act out one scene|Read by lamplight|Read somewhere new|Make a map of the story|Talk about the bravest character|Read the best page again|Look up one strange word|Make up a new ending|Listen to a chapter",
  reading: "Read a picture book|Spot letters on signs|Play a rhyming game|Sound out three words|Take turns reading a page|Hunt for one letter at home|Read a favorite book again|Make up a silly sentence|Act out a story|Write a tiny shopping list|Read a comic|Make words from paper letters|Find a new book at the library|Point to each word in a story" },
project: { _: 'the next piece|the first part|the trickiest part|the finishing touches|a part you left open|the part you like best|the part you keep avoiding',
  portfolio: 'your about page|your best three pieces|the story behind one piece|the order of your work|your contact page|the first thing people see|one case study|the words under each piece|a cleaner layout|one new piece to add',
  film: 'the story outline|the shot list|the locations|the casting|the sound and music|the next scene|the edit|the props and costumes|the opening|the dialogue',
  election: 'your three promises|a short speech|a poster|a slogan|hard questions|your reasons|your helpers|what people want|your opening line',
  campaign: 'the petition|a short letter to the council|the list of people who agree|the costs|a poster|a local news story|your two-minute speech|a map or drawing of the idea|your next phone call' },
language: { work: 'your job and what you do|answering the phone|polite emails|meetings|asking for help|explaining a problem|times and deadlines|giving instructions|small talk with coworkers|customers and service|safety and tools|numbers and orders|saying no politely|describing your experience',
  _: 'food and drink|family|the weather|feelings|numbers and prices|clothes|finding your way around town|days and times|feeling ill and getting help|animals|travel|school and work|hobbies|things at home|colors and shapes' },
instrument: { _: 'a simple scale|steady rhythm|clean, even notes|the tricky part of your song|reading a few bars|soft and loud|a warm-up',
  guitar: 'chord changes|strumming patterns|finger picking|a simple scale|clean fretting|switching from G to C|the intro of your song',
  piano: 'a scale with each hand|hands together|chord shapes|reading both lines|an even left hand|the hardest bar of your piece',
  violin: 'long, even bows|a slow scale|clean string changes|tuning each note by ear|left-hand finger drops|a relaxed bow hold',
  drums: 'single strokes|double strokes|a basic rock beat|simple fills|quiet, even taps|keeping time with a click',
  singing: 'gentle lip trills|slow breathing and humming|long, steady notes|matching a note|clear vowels|the chorus of your song',
  wind: 'long, steady notes|breathing low and slow|a simple scale|clean note starts|soft playing|the tricky bar of your piece',
  'reading music': 'naming notes on the staff|clapping rhythms|reading one line of music|key signatures|counting rests' },
draw: { _: 'a shoe|a plant|a chair|a spoon|your other hand|an egg|a crumpled paper bag|a bike|a bird|a face you know|a set of keys|a tree|a cup of tea|your favorite thing' },
photo: { _: 'a window|hands at work|shadows|reflections|something red|a doorway|a tree|your breakfast|textures up close|a familiar street|rain or sunshine|something old' },
cook: { _: 'a salad with a homemade dressing|garlic and onions for a dish|a simple omelet|roasted vegetables|a pot of rice|a quick soup|a dip with beans|a fruit dessert',
  bake: 'a small batch of dough|the ingredients for your next bake|a simple biscuit or cookie|a baking tin and the oven|a topping or glaze|an easy flatbread|a simple filling',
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
study: { _: 'your last lesson|a topic from last month|the topic you find hardest|the chapter you are on|what you learned last week|a question type you get wrong|a topic that will be on the next test',
  math: 'your last lesson|fractions and percentages|word problems|the topic you find hardest|a method from last month|the kind of problem you get wrong|the chapter you are on',
  science: 'your last lesson|this month\'s key terms|the topic you find hardest|a formula or process|a topic from last month',
  english: 'the text you are reading|new vocabulary|a grammar rule|how to structure an essay|a quote and what it shows|your last lesson',
  history: 'key dates|causes and effects|one important person|your last lesson|a source or map|a topic from last month' },
write: { _: 'an ordinary object with a secret|a place you know by heart|a person you cannot forget|something you lost|the smell of a kitchen|a small lie|a door that will not open|the best day of summer',
  fiction: 'what your main character wants|a secret someone is hiding|the worst thing that could happen|a place in your story|an argument between two people|a memory your character avoids|the moment everything changes|a quiet scene before trouble',
  life: 'a kitchen you remember|someone who changed you|a choice you made|your first home|a day that went wrong|something you were proud of|a smell from childhood|advice you were given',
  poems: 'one color|a small sound|your hands|the weather today|something you miss|a street at night|an ordinary object|a door',
  songs: 'one image that stays with you|a line you wish you had said|a place at night|someone leaving|a small happy thing|the title of your chorus',
  posts: 'a mistake you learned from|a question people ask you|one useful tip|something you changed your mind about|a small story with a point|how you got started' },
hobby: {
  birdwatching: 'Sit still outside or by a window and count the birds you see|Learn the call of one common bird|Learn to tell two look-alike birds apart|Put out water or seed and see who comes|Write down one bird: size, color, beak and what it was doing|Look up which birds are passing through this month|Sketch one bird from a photo|Try watching at sunrise or just before sunset|Adjust your binoculars to your own eyes|Look for one bird you have never seen near home',
  'family history': 'Write down everything you know about one grandparent|Ask an older relative for three names and dates|Label five old photos on the back|Look up one person in a free online record|Add one person to the tree, with where you found them|Write down one family story as you heard it|Look at a map of the place one branch came from|Check one date that does not add up|Take photos of old letters or papers|Ask a cousin what they have in a drawer',
  'Dungeons and Dragons': 'Write one character with a secret and a fear|Draw a small map with one strange place on it|Plan one problem with three ways out|Learn one rule you always look up|Make up a shopkeeper the players will remember|Write the opening lines of the next session|Write three rumors heard in a tavern|Give one old villain a good reason|Message the group to fix the next date|Describe one room by its smell and sounds',
  'model building': 'Trim and clean a few parts|Dry-fit two pieces before any glue|Test a paint color on spare plastic|Paint one small detail|Sand one seam smooth|Lay out the next step of the instructions|Look at photos of the real thing|Clean your brushes and blades|Add a little wear to one part|Plan where it will stand',
  'miniature painting': 'Paint the base coat on one piece|Practice thin coats on a spare figure|Paint one face or shield|Try a simple wash for the shadows|Highlight the edges of one piece|Clean and prime one figure|Finish one base|Mix a color you like and note how|Look closely at a piece by someone better|Sort your paints and throw out the dry ones',
  puzzles: 'Do a small one with no hints|Sort the edges or the easy parts first|Try a kind you have never done|Time yourself on an easy one|Go back to one that beat you|Learn one solving trick|Do one with someone else|Set one up where people will pass by|Make a tiny one for a friend|Finish one you left half done',
  fishing: 'Practice one knot until it holds|Check the local rules and seasons|Tidy your tackle box|Look up which fish are biting this month|Practice casting at a target on the grass|Clean and check your line|Learn how to handle and release a fish gently|Look at a map for a quiet spot|Ask at a tackle shop what works nearby|Write down the weather, place and bait from your last trip',
  'coffee making': 'Change one thing: grind, water or time|Taste two cups side by side|Write down a recipe that worked|Clean your grinder or machine|Learn what one word on the bag means|Practice pouring slowly and evenly|Try the same beans two ways|Make one for someone and ask what they taste|Look up a small roaster near you|Time one cup from start to finish' },
pet: { _: 'Offer something safe to chew or explore|Weigh or measure them, and note it down|Move one thing in their space and see what they do|Talk to them softly while you do something else|Sit near them quietly and watch what they do|Learn what one sound or movement of theirs means|Check their water and fill it fresh|Try one new game or treat they might like|Write down what they ate and how they seemed|Make their space a little more interesting|Look up what keeps them calm|Learn how to handle them gently',
  dog: 'Practice sit and stay, with treats, for a few minutes|Practice coming when called, in a quiet place|Practice walking on a loose leash|Practice waiting calmly at the door|Practice dropping a toy for a treat|Play a sniffing game with hidden treats|Practice settling on a mat|Brush them, and check paws and ears|Learn what a tail, ears and eyes can tell you|Take a new route and let them sniff|Practice being alone for a few calm minutes|Look up a friendly training class near you',
  cat: 'Play with a string or feather toy until they rest|Learn what slow blinks and tail positions mean|Brush them gently, and stop when they have had enough|Put a box or a high perch in a sunny place|Clean the litter box and check that it is easy to reach|Practice using the carrier, with a treat inside|Hide a few treats for them to hunt|Check their water, and try it away from the food|Sit on the floor and let them come to you|Look up plants that are unsafe for cats',
  chickens: 'Check the rules about keeping chickens where you live|Measure a spot for a coop and a safe run|Learn how to keep a coop safe from foxes at night|Compare two calm, friendly breeds|List the daily jobs: food, water, eggs and doors|Visit someone who keeps chickens|Learn what a healthy chicken looks like|Fill the feeder and check for drafts|Give them something to scratch at: leaves or greens|Collect the eggs and write down how many|Learn what to do when a hen seems unwell|Clean one part of the coop',
  horse: 'Groom for a few minutes, and check legs and hooves|Learn to read a horse by its ears|Practice leading, stopping and standing still|Practice tying a safe quick-release knot|Clean one piece of tack|Learn what horses eat through the year|Ask at a stable how you could help out|Learn the signs of colic|Watch a lesson and note how the rider sits|Work out the yearly cost of a horse, line by line|Spend quiet time nearby without asking for anything',
  fish: 'Test the water and write down the numbers|Change part of the water, slowly|Watch every fish for a minute and note anything odd|Learn which fish live well together|Learn how to start a new tank safely|Clean the glass or the filter, one at a time|Add or trim a plant|Check the temperature at two times of day|Feed a little less than you think, and watch|Plan the next change to the tank on paper' },
trait: { _: '',
  confident: 'Stand tall and say one opinion out loud today|Ask a question in front of other people|# three things you do well|Say thank you to a compliment, and nothing else|Do one thing today before you feel ready|Look someone in the eye when you say hello|Wear something that makes you feel like yourself|Say no to one thing without explaining why',
  patient: 'Let someone finish before you answer|Choose the longer line and breathe slowly|Take three breaths before you react to something|Do one slow task with your full attention|Wait ten minutes before replying to something annoying|Explain something twice without sighing|Walk to the next place more slowly than usual|# what makes you hurry',
  brave: 'Say hello to someone new|Try something you might be bad at|Ask for something you want|Speak first in a group once today|Tell someone what you really think, kindly|Do one small thing you have been avoiding|# one fear, and the smallest step toward it|Raise your hand or your voice once today',
  sorry: 'Say sorry for one small thing today, with no "but"|Practice one sentence: "I was wrong about that"|# one sorry you still owe, and what you would say|Ask "How did that feel for you?" and only listen|Say what you will do differently next time|Notice the moment you start to defend yourself|Put one small thing right that you got wrong|Write a short note to someone you let down|Say sorry to yourself for one unfair thought|Thank someone who told you the truth',
  no: 'Say no to one small thing, kindly and without a long reason|Practice one sentence: "I cannot this week"|Say "Let me check and get back to you" once today|# one thing you said yes to and did not want|Offer a smaller yes: a shorter time or another day|Leave one message unanswered until you have thought about it|Notice how you feel in the minute after you say no|Tell someone kind that you are practicing this|Choose one evening this week that is not up for discussion|Say no to something that does not matter, just for practice',
  listener: 'Let someone finish a whole story before you speak|Ask one more question before giving your opinion|Put your phone away when someone talks to you|Repeat back what you heard in your own words|Ask how someone is, and wait for the real answer|Notice when you plan your reply, and go back to listening|Remember one thing someone tells you, and ask about it later',
  creative: '# ten wild ideas in a row|Combine two things that do not belong together|Make something with only what is on the table|Go a different way and notice five new things|Change one rule of a game you know|Draw, write or hum something with no plan|Ask "what if" about something ordinary|Turn a mistake into part of something new',
  positive: '# three good things from today|Say one kind thing out loud|Find one good side of something annoying|Share good news with someone|Start your next talk with something that went well|Thank someone for a small thing|Answer one gloomy thought with a fair one|# one thing you are looking forward to',
  funny: 'Watch a comedian and note how one joke works|Tell someone one funny story from your day|# three silly endings to an ordinary sentence|Notice something odd today and share it|Retell an embarrassing moment as a joke|Learn one good joke by heart and tell it|Ask someone what always makes them laugh|Exaggerate one small thing when you tell a story' },
skill: { acting: 'saying your lines without the script|speaking to the back of the room|standing and walking as your character|a short speech you like|showing one feeling without words|slow, clear words|a scene with a friend|a cold read of something new',
  'board games': 'your opening moves|counting what has been played|guessing what the other player holds|when to play safe|the rules people forget|a quick game against yourself|how you lost last time',
  videos: 'the first three seconds|a clear idea in one sentence|good light by a window|clean sound|a quick edit|a caption|talking to the camera like a friend',
  'Morse code': 'your own name|SOS and other short words|five letters you do not know yet|listening to slow code|tapping with even timing|the numbers|a short message to a friend|the letters you mix up', memorize: 'a new short section|the lines you keep missing|the first part|what you learned yesterday|the hardest join|everything so far|the last part|a part from last month',
  game: 'the level you are stuck on|one hard part|your timing|a new tactic|an easier level|the part where you usually lose|a short run with no mistakes',
  _: 'the basics|the part you find hardest|the very first step|the part you enjoy most|a slow version|what you did last time|the finishing touches',
  Excel: 'formulas|sorting and filtering|keyboard shortcuts|a simple chart|a clean table layout|a formula you always look up|tidying messy data|a pivot table|conditional colors|lookups',
  Photoshop: 'layers|masks|selecting a shape|color and light|text on a picture|cropping|brushes|cutting out a background',
  chess: 'simple checkmates|forks and pins|king and pawn endings|your favorite opening|spotting threats|planning three moves ahead',
  juggling: 'even, high throws|two balls in one hand|three throws, then a stop|soft catches|throwing from your weaker hand',
  typing: 'the home row|keys you often miss|typing without looking|short words in a row|numbers and symbols',
  handwriting: 'even letter heights|joining letters smoothly|spacing between words|your signature|slow capital letters',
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
const USES = /<(\??)(\w+)(\||>)/g;
// Goals that are not an activity, where "the best time of day for" would sound odd
const STATES = /^(?:trait|calm|daily|save|debt|less|quit|habit|screen|love|date|friends|kind|weight|eat|water|sleep|family|general|job|college|tidy|tech|papers|place|ontime|newfriends|pet|career|restore|thesis|project|compete|event|watch|sell|fear|support|train|moving|direction|looks|errand|balance|driving)$/;
const DESK = /excel|photoshop|powerpoint|spreadsheet|memory|software|vocabulary|investing|data/i;
const DANGER = /climb|skat|ski|surf|snowb|gymnast|box|karate|judo|taekw|jitsu|martial|riding|cycling|sword|fencing|scuba|diving|parkour|motor|flying|archery|shooting/;

// What lines can use about a goal, in words that fit a sentence
function facts(g, span, m) {
  const n = g.number, k = g.kind, s = g.s || '', weeks = Math.max(1, span / 7), verse = { poems: 'poem', songs: 'song' }[s];
  const f = { ...g, dt: g.do && g.do[0].toLowerCase() + g.do.slice(1), hands: k === 'skill' ? /whistl|juggl|typing|handwrit|calligr|cut|tie|tying|fold|braid|iron|weld|shav|magic|rubik|knife|knot|sign|carv|massag|wrap|throw|catch|spin|flip|balanc|lock|pour|paint|dj|sail|row|pole|hoop|yo-?yo|card|driv|park|acting|sew|solder|chang/i.test(s) && s !== 'chess' && !DESK.test(s) && !/memorize|board games/.test(g.d) : g.hands, desk: DESK.test(s), shelf: !/takeout|fast food/.test(s), order: /takeout|fast food/.test(s), ride: s === 'cycling', field: s !== 'cycling', young: g.kids || !s, grown: !!s && !g.kids, chess: s === 'chess', wood: s === 'woodworking', drive: g.t === 'driving test',
    flex: !/vitamin|bed$/.test(s), along: !/bed$/.test(s), bed: k === 'daily' && /bed$/.test(s), bake: g.d === 'bake', savory: g.d !== 'bake', verse, prose: !verse, made: g.d === 'fiction', life: g.d === 'life', go: k === 'travel' && s ? 'go to ' + s : '',
    risk: DANGER.test(s), any: k === 'garden' && (!s || /houseplant|herb/.test(s)), furry: /dog|cat|rabbit|hamster|guinea|ferret|horse|bird/.test(g.k) || !g.k, calmpet: !!g.k && !/dog|cat|rabbit|hamster|guinea|ferret|horse|bird/.test(g.k), little: /baby|newborn|twins/.test(s), older: !/baby|newborn|twins/.test(s), bread: g.d === 'bake' && !g.cake, cake: g.d === 'bake' && g.cake, solid: !/film|campaign/.test(g.d) && !/book|novel|album/.test(s), known: k === 'hobby' && !!DETAILS.hobby[s], pull: s === 'pull-ups', push: s === 'push-ups', bank: !g.person, keepsake: /thesis|project|home|restore|write/.test(k), heart: g.d === 'memorize', show: /^(?:portfolio|film)$/.test(g.d) || (k === 'project' && !g.d && /app|site|album|book|comic|game|show|play|exhibit/.test(s)), act: !STATES.test(k), many: !g.single, work: g.d === 'work', casual: g.d !== 'work', thing: true, m10: m >= 10, m20: m >= 20 };
  const T = g.text.toLowerCase(), has = (kind, re) => k === kind && re.test(T);
  f.pub = has('write', /publish|agent/); f.post = s === 'letters'; f.vows = s === 'vows'; f.eul = s === 'eulogy'; f.nopost = !f.post && !f.vows && !f.eul; f.seek = k === 'hobby' && !s; f.set = !f.seek; f.share = has('draw', /gallery|zine|exhibit|sell|publish|show my/); f.fixed = k === 'instrument' && /piano|drum|organ|keyboard|harp/.test(s); f.carry = f.hands && !f.fixed; f.feed = k === 'parent' && /bottle|eat|green|drink|food|wean|vegetable/.test(T); f.nofeed = !f.feed; f.risky = !!g.risky; f.safe = !f.risky; f.sad = k === 'support' && /died|death|dying|lost|loss|divorce|grief|break ?up|miscarriage|funeral|diagnos|depress|hard time/.test(T); f.nosad = !f.sad; f.band = has('instrument', /\bband\b/); f.kin = k === 'cook' && (/\b(?:grand?m\w*|nana?|nonna|abuela|gran|mum|mom|mother|dad|grandpa|granddad|auntie?)(?='?s?\b)/.exec(T) || [])[0];
  if (f.kin) f.kin = 'your ' + f.kin.replace(/s$/, '');
  f.in = k === 'moving' && s && 'in ' + s; f.peer = !g.junior; f.ink = has('errand', /tattoo|pierc/); f.mend = !f.ink; f.topic = k === 'support' && (w => ({ maths: 'math', phone: 'phone practice', text: 'texting', computer: 'computer practice', money: 'money practice', swim: 'swimming', cook: 'cooking', read: 'reading', spell: 'spelling' })[w] || w)((/\b(maths?|reading|read|spell(?:ing)?|homework|science|english|phone|computer|text|money|swim|cook(?:ing)?|piano|chess|driving|spanish|french)\b/.exec(T) || [])[1]); if (f.topic) f.topic = f.topic.replace(/^(?:english|spanish|french)$/, cap); f.real = /math|reading|spelling|money|English/.test(f.topic) && g.junior;
  f.streak = has('language', /streak|duolingo/); f.nostreak = !f.streak; f.own = has('sleep', /own (?:bed|room)/); f.adult = !f.own; f.leaving = has('place', /move out/); f.swim = !f.calmpet || !/fish/.test(g.k); f.fishy = /fish/.test(g.k || '');
  if (/save|debt/.test(k) && n >= 10 && n <= 1e7 && (g.cur || n >= 50)) {
    const show = x => (g.cur || '$') + x.toLocaleString('en-US'), each = n / weeks;
    f.n = show(n);
    if (each >= 1 && each <= 400) { f.wk = show(each > 20 ? Math.ceil(each / 5) * 5 : Math.ceil(each)); f.per = 'Kept up every week, that reaches ' + f.n + ' in time'; }
  }
  if (k === 'read' && n > 1 && n <= 150 && /book|novel/.test(g.text.toLowerCase())) {
    const d = span / n; f.n = n + ' books';
    f.pace = d > 35 ? '' : d >= 25 ? 'one book a month' : d >= 18 ? 'a book every 3 weeks' : d >= 11 ? 'a book every 2 weeks' : d >= 6 ? 'a book a week' : '';
    if (!f.pace) delete f.n;
  }
  if (k === 'general' && g.text.length > 3 && g.text.length < 46 && !/["“”]/.test(g.text)) f.q = '"' + cap(g.text) + '"';
  return f;
}

const curl = s => s.replace(/(^|[\s(~])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(~“])'/g, '$1‘').replace(/'/g, '’');

// Turns one line of a plan into words. `turn` is how many times it has come around.
function write(line, f, { size, level, turn, pick, minutes, bare }) {
  const stages = line.split(' ^ '), part = stages[Math.min(stages.length - 1, Math.floor(level * stages.length * 0.999))];
  // The goal's own words go in last, so that nothing in them is read as markup
  const kept = [], keep = (m, key, other) => `\u0001${kept.push(bare && key === 'it' ? 'this goal' : (!bare || other === undefined) && f[key] || other || '') - 1}\u0001`;
  let slot = 0;
  let s = part.replace(/^\+/, '').replace(/<\?\w+>/g, '').replace(/%/g, pick).replace(/<(\w+)(?:\|([^<>]*))?>/g, keep).replace(/#/g, 'Write down').replace(/&/g, 'for @ minutes')
    .replace(/\[([^\]]+)\]/g, (m, x) => { const o = x.split('/'); return o[Math.min(size, o.length - 1)]; })
    .replace(/\{([^}]+)\}/g, (m, x) => { const o = x.split('|'); return o[(turn * (slot++ ? 1 + slot : 1)) % o.length]; })
    .replace(/@/g, minutes);
  for (let i = 0; i < 2; i++) s = s.replace(/\u0001(\d+)\u0001/g, (m, n) => kept[n].replace(/<(\w+)(?:\|([^<>]*))?>/g, (m, key, other) => f[key] || other || ''));
  s = s.replace(/\(s\)/g, (m, i) => /^(?:1|one)$/i.test((s.slice(0, i).match(/\b(?:\d+|one|two|three|four|five|six|eight|ten)\b/gi) || ['']).pop()) ? '' : 's');
  s = s.replace(/\b([Aa]) (?=[aeio]|u(?!ni|se|k))(?!one|eu)/gi, '$1n ');
  const [t, why] = curl(s).split('~');
  return { t: cap(t), why: cap(why || '') };
}

// The order lines come around in, over three rounds: lines with changing details come back in
// each round, and lines that always read the same only in the first, so nothing wears out.
function rounds(lines, least) {
  const many = l => /%/.test(l) ? 9 : Math.max(1, ...[...l.split('~')[0].matchAll(/\{([^}]+)\}/g)].map(m => m[1].split('|').length)), seen = new Map(), out = []; let spare = 0;
  for (let r = 0; r < 3; r++) {
    let now = lines.filter(l => many(l) > r); const rest = lines.filter(l => many(l) <= r), want = Math.min(least, lines.length) - now.length;
    if (want > 0) { const extra = Array.from({ length: want }, () => rest[spare++ % rest.length]); now = lines.filter(l => now.includes(l) || extra.includes(l)); }
    for (const line of now) { const k = seen.get(line) || 0; seen.set(line, k + 1); out.push({ line, k, i: lines.indexOf(line) }); }
  }
  for (const x of out) x.all = seen.get(x.line);
  return out;
}

const built = new Map();
// Everything about a goal that stays the same all year: its usable lines, in order
function build(goal, span, m, from, half) {
  const key = [goal, span, m, half, understand(goal).due ? from : ''].join('\n'); if (built.has(key)) return built.get(key);
  const g = understand(goal), P = PLANS[g.kind] || PLANS.general, f = facts(g, span, m), h = hash(g.text.toLowerCase());
  f.date = !half && g.due && dateName(g, from); f.hasdue = !!f.date; f.nodue = !f.date;
  const usable = s => (s || '').split('\n').filter(l => { if (!l) return false; for (const [, q, k, end] of l.matchAll(USES)) if (k !== 'it' && (q || end === '>') && !f[k]) return false; return true; });
  f.it = P.it.replace(/<(\w+)\|([^>]*)>/g, (m, k, other) => f[k] || other);
  let doing = usable(P.doing);
  if (P.mix) { const ls = P.mix.map(k => usable(PLANS[k].doing)); doing = [...doing, ...ls[0].flatMap((l, i) => ls.map(x => x[i]).filter(Boolean))]; }
  const D = DETAILS[g.kind] || {}, name = g.d || g.s, bits = list(D[name] || D[SAME[name]] || D._ || 'the basics');
  let step = 2; while (gcd(step, bits.length) > 1) step++; // so that lines next to each other get different details
  const also = usable(P.also), turn = h % also.length, easy = doing.filter(l => l[0] === '+');
  for (const l of doing) if (easy.length < 4 && !easy.includes(l) && !/last|wrong|old|again|finish|rewrite|cut|next step|scar/i.test(l.split('~')[0])) easy.push(l);
  const r = { g, f, h, span, quick: P.quick || 1, due: f.date && DATED.test(g.kind), over: f.date && FINISHED.test(g.kind) && rounds(usable(AFTER), 11), first: usable(P.first), doing: rounds(doing, 11), also: rounds([...also.slice(turn), ...also.slice(0, turn)], 5), easy, many: also.length > 4, path: usable(P.path), last: usable(P.last),
    shared: usable(P.gentle ? GENTLE : SHARED), gentle: P.gentle, ends: P.gentle ? GENTLE_END : ENDING, long: longer(g, span, m), bits, step, days: [] };
  if (built.size > 60) built.clear();
  built.set(key, r); return r;
}

// Minutes for the weekly longer run or walk, week by week: gentle steps, an easier week
// every fourth, and a rest before the end
function longer(g, span, m) {
  const table = LONG[g.kind]; if (!table || span < 90) return null;
  const top = table[g.race] || table._, from = Math.max(20, Math.min(m + 10, top)), weeks = Math.floor((span - 49) / 7), out = []; let best = from;
  for (let w = 0; w < weeks; w++) {
    const wish = from + (top - from) * Math.min(1, w / Math.max(1, weeks - 3)), left = weeks - w;
    if (w) best = Math.min(wish, best + Math.max(3, best * 0.1));
    out.push(Math.round((left <= 2 ? 0 : left === 3 ? best * 0.6 : w % 4 === 3 ? best * 0.75 : best) / 5) * 5);
  }
  return out;
}

// Which goals work toward their date, and which are over once it has passed
const DATED = /^(?:thesis|exam|project|event|sell|train|moving|errand|general|compete|college|job|career|run|write|code|speak|craft|home|restore|save|debt|audience|business|papers|place|travel|instrument|draw)$/;
const FINISHED = /^(?:thesis|exam|project|event|general|errand|compete|college|speak|home|restore|papers|write)$/;
// "June 30", "the end of June", "summer", or the day that "in 12 weeks" comes to
function dateName(g, from) {
  if (g.when) return g.when;
  const e = new Date((from + length(g, from) - 1) * 864e5);
  return cap(MONTHS[e.getUTCMonth()]) + ' ' + e.getUTCDate();
}

// How many days this goal has: to its own deadline, or to the end of the year
function length(g, start) {
  const s = new Date(start * 864e5), y = s.getUTCFullYear();
  if (typeof g.due === 'number' && g.due >= 7) return Math.min(g.due, 730);
  if (Array.isArray(g.due)) { let e = Date.UTC(g.due[2] || y, g.due[0] - 1, g.due[1]) / 864e5; if (e - start < 7) e = Date.UTC(y + 1, g.due[0] - 1, g.due[1]) / 864e5; return Math.min(e - start + 1, 1100); }
  const left = Date.UTC(y, 11, 31) / 864e5 - start + 1;
  return left >= 120 ? left : 365;
}

// What kind of day it is, and how many practice and side days came before it
const FIRST = [0, 1, 2, 4];
function agenda(p, d) {
  const { span, h } = p;
  for (let i = p.days.length; i <= d; i++) {
    const before = p.days[i - 1] || { doing: 0, also: 0 }, at = FIRST.indexOf(i), w = (i + h) % 7, left = span - 1 - i, y = i % 365;
    const day = { doing: before.doing + (before.kind === 'doing'), also: before.also + (before.kind === 'also') };
    const end = p.due ? i > 7 && COUNTDOWN.find(e => e[0] === left) : span >= 60 && p.ends.find(e => e[0] === left), general = (y - 45 - h % 7) / 27;
    const mile = span >= 60 ? p.path.findIndex((l, k) => Math.round((k + 1) * (span - 20) / (p.path.length + 1)) + 7 === i) : -1;
    if (at >= 0 && at < p.first.length) Object.assign(day, { kind: 'first', line: p.first[at] });
    else if (end) Object.assign(day, { kind: 'end', line: end[1], g: !p.gentle && !p.due });
    else if (p.due && i === 3 && span > 30) Object.assign(day, { kind: 'end', line: `Count back from <date> and write down three dates on the way~Small dates make a big one friendly` });
    else if (p.due && left === -1) Object.assign(day, { kind: 'end', line: ARRIVED });
    else if (p.over && left < 0) Object.assign(day, { kind: 'over', over: (before.over ?? -1) + 1 }, { line: p.over[((before.over ?? -1) + 1) % p.over.length].line });
    else if (span >= 60 && left === 10) Object.assign(day, { kind: 'end', line: p.last[0] });
    else if (p.long && i >= 49 && w === 6 && p.long[(i - 49) / 7 | 0] !== 0) Object.assign(day, { kind: 'long', line: LONGER[p.g.kind], week: (i - 49) / 7 | 0 });
    else if (mile >= 0) Object.assign(day, { kind: 'path', line: p.path[mile] });
    else if (i < span && Number.isInteger(general) && general >= 0 && general < p.shared.length) Object.assign(day, { kind: 'shared', line: p.shared[general], g: !p.gentle });
    else if (i > 6 && (w === 2 || (w === 5 && p.many))) Object.assign(day, { kind: 'also', line: p.also[day.also % p.also.length].line });
    else Object.assign(day, { kind: 'doing', line: p.doing[day.doing % p.doing.length].line });
    p.days.push(day);
  }
  return p.days[d];
}

const words = t => new Set(t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(w => w.length > 2));
function alike(a, b, but = '') { const x = words(a), y = words(b); for (const w of words(but)) { x.delete(w); y.delete(w); } let n = 0; for (const w of x) if (y.has(w)) n++; return n / (x.size + y.size - n || 1); }

/**
 * Today's small action: { t, m, why }, with g: true when it would suit any goal.
 * recent: their last actions, oldest first, without today's. skip: how many other ideas they
 * have asked for today. plain: true never gives a generic one. gap: days since the last
 * finished action; from 3 on, the action is an easy way back in.
 */
export function suggest({ goal, date, start, minutes = 10, count, recent = [], skip = 0, gap = 0, own = [], plain: specific = false, turn } = {}) {
  const asked = [5, 10, 20].includes(+minutes) ? +minutes : +minutes < 8 ? 5 : +minutes < 15 || !(+minutes) ? 10 : 20, back = gap >= 3, m = back ? 5 : asked, size = { 5: 0, 10: 1, 20: 2 }[m];
  const g = understand(goal);
  if (g.kind === 'care') return { t: 'Talk with someone you trust about how you are doing', m, why: 'You deserve support, and you do not have to do this alone' };
  // Two goals in one sentence take turns, and another idea is one for the other half
  if (g.parts && !turn) {
    const n = g.parts.length, d = Math.max(0, dayNumber(date) - dayNumber(Number.isNaN(dayNumber(start)) ? date : start)) || 0, s = Math.abs(Math.trunc(skip)) || 0;
    return suggest({ goal: g.parts[(d + s) % n], date, start, minutes, count: Number.isFinite(count) ? Math.ceil(count / n) : undefined, recent, skip: Math.floor(s / n), gap, plain: specific, turn: { n, d: Math.floor(d / n) } });
  }
  const from = Number.isNaN(dayNumber(start)) ? dayNumber(date) : dayNumber(start), d0 = Math.max(0, dayNumber(date) - from) || 0;
  const span = Math.ceil(length(g, from || 0) / (turn ? turn.n : 1)), d1 = turn ? turn.d : d0, d = d1 < 1460 ? d1 : 1460 + d1 % 364, p = build(plain(goal), span, m, from || 0, !!turn), a = agenda(p, d);
  // Level climbs from 0 to 1 over the year, but never runs far ahead of what they have really done
  const done = Number.isFinite(count) ? Math.min(d, count * 1.5 + 5) : d, level = d < 7 ? 0 : Math.min(1, done / (span * 0.85) * p.quick);
  const say = (line, n, turn) => {
    const o = { size, level, turn, minutes: m }; let r;
    for (let k = 0; k < p.bits.length; k++) { // a shorter detail when the first makes the line too long
      r = write(line, p.f, { ...o, pick: p.bits[(n * p.step + turn + p.h + k) % p.bits.length] });
      if (r.t.length <= 70) return r;
      if (!line.includes('%')) break;
    }
    return write(line, p.f, { ...o, bare: true, pick: p.bits[n % p.bits.length] });
  };
  const past = (recent || []).filter(x => typeof x === 'string').slice(-60), used = past.map(x => curl(x.trim()).toLowerCase());
  const theirs = [p.f.g, p.f.s, p.f.i].filter(Boolean).join(' '), nd = (a.kind === 'over' ? p.over : p.doing).length, na = p.also.length, options = [];
  skip = Math.abs(Math.trunc(skip)) || 0;
  // `near` is how like a recent action it may be, `lately` how many recent actions count
  const add = (r, near, lately) => {
    if (used.slice(-lately).includes(r.t.toLowerCase()) || options.some(o => alike(o.t, r.t, theirs) > 0.45) || (near < 1 && past.slice(-lately).some(x => alike(x, r.t, theirs) > near))) return false;
    return options.push(r);
  };
  const nth = (list, n, more = 0) => { const x = list[n % list.length]; return say(x.line, x.i, Math.floor(n / list.length) * x.all + x.k + more); };
  // Steps they wrote themselves come back now and then when the goal has no plan of its own
  const theirs2 = g.kind === 'general' && !back && /doing|also|shared/.test(a.kind) && (d + p.h) % 3 === 0 && Array.isArray(own) ? own.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()) : [];
  const mine = theirs2.filter((x, i) => theirs2.indexOf(x) === i && !used.slice(-12).includes(curl(x).toLowerCase()));
  if (mine.length) {
    const last = x => used.lastIndexOf(curl(x).toLowerCase()); mine.sort((x, y) => last(x) - last(y));
    options.push({ t: mine[0], why: curl(['You wrote this one yourself', 'One of your own steps, back for another round', 'This came from you, and it still fits'][(d + p.h) % 9 / 3 | 0]) });
  } else if (back) {
    for (let i = 0; i < p.easy.length * 3; i++) {
      const j = (i + d) % p.easy.length, r = say(p.easy[j], j, d + (i / p.easy.length | 0));
      if (add(r, 1, 4) && options.length > skip) return pickOne(options[skip], m);
    }
  } else if (a.kind === 'long') {
    const eager = Number.isFinite(count) ? Math.min(1, count * 1.5 / d) : 1, now = p.long[a.week] ?? p.long[0], minutes = Math.round((p.long[0] + (now - p.long[0]) * eager) / 5) * 5;
    options.push({ ...say(a.line.replace('?', minutes), a.week, a.week), m: minutes });
  } else if (!(specific && a.g)) {
    const r = a.kind === 'doing' ? nth(p.doing, a.doing) : a.kind === 'also' ? nth(p.also, a.also) : a.kind === 'over' ? nth(p.over, a.over) : say(a.line, d, 0);
    add(a.g ? { ...r, g: true } : r, a.kind === 'doing' ? 1 : 0.8, a.kind === 'doing' ? 13 : 20); // real practice may come back after two weeks
  }
  if (options.length > skip) return pickOne(options[skip], m);
  // Other ideas: the practice lines furthest from their turn first, with a side step after every two
  const side = j => { for (let i = 0; i < na; i++) { const q = a.also + (na >> 1) + j + i; if (p.also[q % na].line !== a.line && add(nth(p.also, q, 1), 0.6, 20)) return; } };
  if (!options.length && a.kind === 'also') side(0);
  let practice = 0;
  for (const near of [0.6, 1]) for (let i = 0; i < nd; i++) {
    if (options.length > skip) return pickOne(options[skip], m);
    const from = a.kind === 'over' ? p.over : p.doing, n = (a.kind === 'over' ? a.over : a.doing) + (i + 6) % nd + (/doing|over/.test(a.kind) ? 1 : 0);
    if (from[n % nd].line === a.line) continue;
    for (let t = 0; t < 4; t++) if (add(nth(from, n, 1 + t), near, 10)) { if (++practice % 3 === 2 && a.kind !== 'over') side(i); break; }
  }
  if (!options.length) options.push(nth(p.doing, a.doing));
  return pickOne(options[skip % options.length], m);
}
const pickOne = (r, m) => ({ t: r.t, m: r.m || m, why: r.why, ...(r.g && { g: true }) });

/** The next few days, as [{ date, t, m, why }] */
export function preview(o = {}, days = 7) {
  const out = [], recent = [...(o.recent || [])], from = dayNumber(o.date || o.start);
  if (Number.isNaN(from) || understand(o.goal).kind === 'care') return out;
  for (let i = 0; i < days; i++) {
    const date = new Date((from + i) * 864e5).toISOString().slice(0, 10);
    const r = suggest({ ...o, start: o.start || o.date, date, recent: recent.slice(-30), count: Number.isFinite(o.count) ? o.count + i : undefined, skip: i ? 0 : o.skip, gap: i ? 0 : o.gap });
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
export const check = text => { const hint = review(text); return hint && curl(hint); };
function review(text) {
  const g = understand(text), t = g.text.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, '').trim();
  if (g.kind === 'care') return g.reason === 'safe' ? 'You deserve to be safe. Please talk with someone you trust or a local helpline, and call emergency services if you are in danger now. What you type here is saved on this device, so think about who else uses it.'
    : g.reason === 'law' ? 'This is not something we can help with. If something hard is behind it, please talk with someone you trust.'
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
  if (/\b2[.)] \w/.test(text) || /^[\w' ]{2,24}, [\w' ]{2,24},? and [\w' ]+$/.test(g.text)) return 'That looks like more than one goal. Plant one here, and give each of the others its own seed.';
  if (g.text.length > 120) return 'That is a lot for one seed. Try writing the most important part in a few words.';
  return null;
}
