// Things the owner fills in. Empty contact fields hide their buttons.
export const contact = {
  email: 'hafid753@gmail.com',
  whatsapp: '+222 41 85 26 92', // shown as written here, starting with the country code
};

// Where each website and app can be found. The names on the left are the ids in src/i18n.ts (work.items). An app or a
// game without an address here says "Coming soon": add its store link once it is out.
export const links: Record<string, string> = {
  'k-world': 'https://k-world.beauty/',
  sqs: 'https://sqs.best/',
  'clean-team': 'https://clean-team.mohamedebnou.workers.dev/',
  diwan: 'https://apps.apple.com/us/app/diwan-%D8%AF%D9%8A%D9%88%D8%A7%D9%86/id6714480469',
};
// Shown without a label and without a link: Ark installs the first one itself, and the name of the second already says
// that it isn't finished.
export const quiet = ['ark-home', 'untitled'];

// The footer's quiet easter egg: the centre of the Richat rings, Adrar.
export const coordinates = '21.12° N · 11.40° W';
