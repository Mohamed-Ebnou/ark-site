// Things the owner fills in. Empty contact fields hide their buttons.
export const contact = {
  email: 'hafid753@gmail.com',
  whatsapp: '+222 41 85 26 92', // shown as written here, starting with the country code
};

// Where each website and app can be found. The names on the left are the ids in src/i18n.ts (work.items). A game
// without an address here says "Coming soon". An app shows its link in the App Store, or nothing.
export const links: Record<string, string> = {
  'k-world': 'https://k-world.beauty/',
  sqs: 'https://sqs.best/',
  'clean-team': 'https://clean-team.mohamedebnou.workers.dev/',
  diwan: 'https://apps.apple.com/us/app/diwan-%D8%AF%D9%8A%D9%88%D8%A7%D9%86/id6714480469',
  warsh: 'https://apps.apple.com/us/app/warsh-quran-%D9%85%D8%B5%D8%AD%D9%81-%D9%88%D8%B1%D8%B4/id6839816866',
  bmrim: 'https://apps.apple.com/us/app/b-m-rim/id6443996270',
  moushriv: 'https://apps.apple.com/us/app/moushriv/id6751597985',
  jaavar: 'https://apps.apple.com/us/app/jaavar-jak/id6736572350',
};
// A game without a label: its name already says that it isn't finished.
export const quiet = ['untitled'];

// The footer's quiet easter egg: the centre of the Richat rings, Adrar.
export const coordinates = '21.12° N · 11.40° W';
