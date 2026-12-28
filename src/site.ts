// Things the owner fills in. Empty contact fields hide their buttons.
export const contact = {
  email: 'hafid753@gmail.com',
  whatsapp: '+222 41 85 26 92', // shown as written here, starting with the country code
};

// Where each piece in Our work and on the projects page can be found. Without an address here it says "Coming soon": add the store link when
// a game or an app is out. The names on the left are the ids in src/i18n.ts (work.items).
export const links: Record<string, string> = {
  'k-world': 'https://k-world.beauty/',
  sqs: 'https://sqs.best/',
  'clean-team': 'https://clean-team.mohamedebnou.workers.dev/',
};

// The footer's quiet easter egg: the centre of the Richat rings, Adrar.
export const coordinates = '21.12° N · 11.40° W';
