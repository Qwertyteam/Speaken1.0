// Sample vocabulary for the Vocabulary section.
// Levels (CEFR) -> topics -> words.
// Words, definitions and examples are written for SpeaKen (not copied from other sites).
// To add words: append to a topic's `words`. Every word needs a unique `id`.

export const SPEECH_LANG = "en-US"; // voice used by the "Listen" button

export const LEVEL_INFO = {
  A1: { name: "Beginner", canDo: "Introduce yourself and talk about everyday things." },
  A2: { name: "Elementary", canDo: "Describe your routine, family and simple plans." },
  B1: { name: "Intermediate", canDo: "Talk about travel, work and your opinions." },
  B2: { name: "Upper-intermediate", canDo: "Discuss news and argue a point clearly." },
  C1: { name: "Advanced", canDo: "Speak fluently about complex and abstract topics." },
  C2: { name: "Proficient", canDo: "Express fine shades of meaning with ease." },
};

export const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];

const w = (id, word, pos, meaning, example) => ({ id, word, pos, meaning, example });

export const VOCABULARY = {
  A1: [
    {
      id: "people", title: "People & Family", icon: "Users",
      words: [
        w("en-a1-1", "brother", "noun", "a boy or man who has the same parents as you", "My brother is two years older than me."),
        w("en-a1-2", "friend", "noun", "a person you know well and like", "I meet my friend after class."),
        w("en-a1-3", "young", "adjective", "not old; in the early part of life", "My sister is very young."),
        w("en-a1-4", "live", "verb", "to have your home in a place", "We live in Almaty."),
        w("en-a1-5", "name", "noun", "the word people use to call you", "What is your name?"),
        w("en-a1-6", "parents", "noun", "your mother and father", "My parents work in a hospital."),
      ],
    },
    {
      id: "daily", title: "Daily Life", icon: "Sun",
      words: [
        w("en-a1-7", "breakfast", "noun", "the first meal of the day", "I have tea and bread for breakfast."),
        w("en-a1-8", "wake up", "phrasal verb", "to stop sleeping", "I wake up at seven o'clock."),
        w("en-a1-9", "bus", "noun", "a large vehicle that carries many people", "I go to university by bus."),
        w("en-a1-10", "busy", "adjective", "having a lot to do", "I am busy on Mondays."),
        w("en-a1-11", "weekend", "noun", "Saturday and Sunday", "I visit my grandmother at the weekend."),
        w("en-a1-12", "evening", "noun", "the time between afternoon and night", "We watch films in the evening."),
      ],
    },
  ],
  A2: [
    {
      id: "food", title: "Food & Cooking", icon: "UtensilsCrossed",
      words: [
        w("en-a2-1", "recipe", "noun", "instructions for cooking a dish", "This recipe needs three eggs."),
        w("en-a2-2", "spicy", "adjective", "with a strong, hot taste", "I don't like spicy food."),
        w("en-a2-3", "boil", "verb", "to heat water until it bubbles", "Boil the pasta for ten minutes."),
        w("en-a2-4", "menu", "noun", "a list of food in a restaurant", "Can I see the menu, please?"),
        w("en-a2-5", "delicious", "adjective", "tasting very good", "Your soup is delicious!"),
        w("en-a2-6", "order", "verb", "to ask for food in a restaurant or café", "I'd like to order a coffee."),
      ],
    },
    {
      id: "shopping", title: "Shopping", icon: "ShoppingBag",
      words: [
        w("en-a2-7", "price", "noun", "how much money something costs", "The price of this jacket is too high."),
        w("en-a2-8", "cheap", "adjective", "not costing much money", "These shoes were really cheap."),
        w("en-a2-9", "try on", "phrasal verb", "to put on clothes to see if they fit", "Can I try on this dress?"),
        w("en-a2-10", "receipt", "noun", "a paper that shows what you paid", "Keep the receipt in case you return it."),
        w("en-a2-11", "size", "noun", "how big clothes or shoes are", "Do you have this in a smaller size?"),
        w("en-a2-12", "sale", "noun", "a time when shops sell things cheaper", "I bought it in the winter sale."),
      ],
    },
  ],
  B1: [
    {
      id: "travel", title: "Travel", icon: "Plane",
      words: [
        w("en-b1-1", "destination", "noun", "the place you are travelling to", "Istanbul is a popular destination for students."),
        w("en-b1-2", "itinerary", "noun", "a detailed plan of a journey", "Our itinerary includes three cities in five days."),
        w("en-b1-3", "delay", "noun", "a situation when something happens later than planned", "There was a two-hour delay at the airport."),
        w("en-b1-4", "sightseeing", "noun", "visiting famous places as a tourist", "We spent the morning sightseeing in the old town."),
        w("en-b1-5", "accommodation", "noun", "a place to stay, such as a hotel", "Accommodation in the city centre is expensive."),
        w("en-b1-6", "souvenir", "noun", "something you buy to remember a place", "I brought back a small souvenir for my mum."),
      ],
    },
    {
      id: "work", title: "Work & Careers", icon: "Briefcase",
      words: [
        w("en-b1-7", "colleague", "noun", "a person you work with", "My colleagues helped me on my first day."),
        w("en-b1-8", "deadline", "noun", "the time by which work must be finished", "The deadline for the report is Friday."),
        w("en-b1-9", "apply for", "phrasal verb", "to formally ask for a job or place", "She applied for an internship at a bank."),
        w("en-b1-10", "experience", "noun", "knowledge you get from doing something", "Do you have any experience in sales?"),
        w("en-b1-11", "salary", "noun", "money you get every month for your job", "The salary is good, but the hours are long."),
        w("en-b1-12", "responsible", "adjective", "having the duty to take care of something", "I was responsible for the team's social media."),
      ],
    },
  ],
  B2: [
    {
      id: "environment", title: "Environment", icon: "Leaf",
      words: [
        w("en-b2-1", "sustainable", "adjective", "able to continue without harming the environment", "Cycling is a sustainable way to travel."),
        w("en-b2-2", "emissions", "noun", "gases sent into the air, especially by cars and factories", "The city wants to cut emissions by half."),
        w("en-b2-3", "renewable", "adjective", "(of energy) coming from sources that do not run out", "Kazakhstan is investing in renewable energy."),
        w("en-b2-4", "consequence", "noun", "a result of an action, often a bad one", "Air pollution has serious consequences for health."),
        w("en-b2-5", "tackle", "verb", "to try to deal with a difficult problem", "Governments must tackle climate change together."),
        w("en-b2-6", "awareness", "noun", "knowing that a problem exists", "The campaign raised awareness about recycling."),
      ],
    },
    {
      id: "technology", title: "Technology", icon: "Cpu",
      words: [
        w("en-b2-7", "device", "noun", "a machine or tool made for a purpose", "Most students study on more than one device."),
        w("en-b2-8", "rely on", "phrasal verb", "to need something in order to work or succeed", "We rely on the internet for almost everything."),
        w("en-b2-9", "breakthrough", "noun", "an important new discovery", "The vaccine was a major medical breakthrough."),
        w("en-b2-10", "privacy", "noun", "the right to keep your personal life secret", "Social media apps raise concerns about privacy."),
        w("en-b2-11", "outdated", "adjective", "no longer modern or useful", "The school's computers are completely outdated."),
        w("en-b2-12", "drawback", "noun", "a disadvantage or problem", "The main drawback of online classes is isolation."),
      ],
    },
  ],
  C1: [
    {
      id: "society", title: "Society & Opinions", icon: "Landmark",
      words: [
        w("en-c1-1", "controversial", "adjective", "causing a lot of public disagreement", "Raising the retirement age is a controversial idea."),
        w("en-c1-2", "inequality", "noun", "an unfair situation where some people have more than others", "Income inequality has grown in many countries."),
        w("en-c1-3", "advocate", "verb", "to publicly support an idea or policy", "Many experts advocate free university education."),
        w("en-c1-4", "undermine", "verb", "to make something gradually weaker", "Fake news can undermine trust in the media."),
        w("en-c1-5", "inevitably", "adverb", "in a way that cannot be avoided", "Rapid growth inevitably brings new problems."),
        w("en-c1-6", "nuance", "noun", "a very small difference in meaning or feeling", "A good debater understands the nuances of an issue."),
      ],
    },
    {
      id: "academic", title: "Academic Speaking", icon: "GraduationCap",
      words: [
        w("en-c1-7", "furthermore", "adverb", "in addition; used to add another point", "Furthermore, the data shows a clear trend."),
        w("en-c1-8", "hypothesis", "noun", "an idea that is tested to see if it is true", "Our hypothesis was that sleep improves memory."),
        w("en-c1-9", "significant", "adjective", "large or important enough to notice", "There was a significant rise in prices."),
        w("en-c1-10", "elaborate", "verb", "to explain something in more detail", "Could you elaborate on your second point?"),
        w("en-c1-11", "whereas", "conjunction", "used to compare two different facts", "Some prefer cities, whereas others prefer villages."),
        w("en-c1-12", "implication", "noun", "a possible effect or result", "What are the implications of this decision?"),
      ],
    },
  ],
  C2: [
    {
      id: "ideas", title: "Abstract Ideas", icon: "Sparkles",
      words: [
        w("en-c2-1", "paradox", "noun", "a situation that seems impossible because it has two opposite features", "It's a paradox that we feel lonely in a connected world."),
        w("en-c2-2", "ubiquitous", "adjective", "seeming to be everywhere", "Smartphones have become ubiquitous."),
        w("en-c2-3", "intrinsic", "adjective", "being a basic, natural part of something", "Curiosity is intrinsic to learning."),
        w("en-c2-4", "ambivalent", "adjective", "having mixed feelings about something", "I'm ambivalent about moving abroad."),
        w("en-c2-5", "epitomise", "verb", "to be a perfect example of something", "This building epitomises modern design."),
        w("en-c2-6", "tenuous", "adjective", "very weak or slight", "The link between the two events is tenuous."),
      ],
    },
    {
      id: "idioms", title: "Idioms & Expressions", icon: "MessageSquareQuote",
      words: [
        w("en-c2-7", "a double-edged sword", "idiom", "something that has both good and bad effects", "Fame can be a double-edged sword."),
        w("en-c2-8", "beat around the bush", "idiom", "to avoid saying something directly", "Stop beating around the bush and tell me."),
        w("en-c2-9", "the tip of the iceberg", "idiom", "a small sign of a much bigger problem", "These complaints are just the tip of the iceberg."),
        w("en-c2-10", "food for thought", "idiom", "something worth thinking about carefully", "Your presentation gave us food for thought."),
        w("en-c2-11", "by and large", "phrase", "generally; on the whole", "By and large, the project was a success."),
        w("en-c2-12", "come to terms with", "phrase", "to slowly accept something difficult", "He's still coming to terms with the result."),
      ],
    },
  ],
};

export function getTopics(level) {
  return VOCABULARY[level] || [];
}

export function getTopic(level, topicId) {
  return getTopics(level).find((t) => t.id === topicId) || null;
}

export function getLevelWords(level) {
  return getTopics(level).flatMap((t) => t.words);
}
