/** Admin app strings (ADR-005). Shared ones live in @encore/client, kit ones in @encore/ui. */
export const en = {
  admin: {
    brand: 'Encore · Admin',
    nav: { label: 'Main', transactions: 'Transactions' },
    login: {
      title: 'Moderator sign-in',
      accessCode: 'Access code',
      missing: 'Enter your moderator nickname and the access code.',
      wrong: 'Wrong moderator nickname or access code.',
    },
    moderate: {
      feed: 'Chat messages',
      delete: 'Delete',
      deleteLabel: 'Delete message from {name}',
      ban: 'Ban',
      banLabel: 'Ban {name}',
      banFor: 'Ban {name} for',
      duration: 'Ban duration',
      minutes: '{count} minute | {count} minutes',
      hours: '{count} hour | {count} hours',
      banned: '{name} is banned until {time}.',
      someone: 'The user',
    },
    transactions: {
      title: 'Gift transactions',
      table: 'Gift transactions, newest first',
      stream: 'Stream',
      allStreams: 'All streams',
      sender: 'Sender',
      senderPlaceholder: 'Nickname starts with…',
      count: '{count} transaction | {count} transactions',
      empty: 'No transactions match these filters.',
      columns: { time: 'Time', stream: 'Stream', sender: 'Sender', gift: 'Gift', coins: 'Coins' },
    },
  },
};
