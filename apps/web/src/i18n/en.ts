/** Web app strings (ADR-005). Shared ones live in @encore/client, kit ones in @encore/ui. */
export const en = {
  web: {
    login: {
      title: 'Sign in',
      intro: 'Pick a nickname. New nicknames start with {coins}.',
    },
    stream: {
      live: 'LIVE',
      offline: 'Offline',
      blocked: {
        offline: 'This stream is offline.',
        banned: 'You are banned from chat until {time}.',
        reconnecting: 'Reconnecting… sending is paused.',
      },
    },
    chat: {
      region: 'Chat',
      label: 'Message',
      placeholder: 'Send a message',
      send: 'Send',
      unread: '{count} new message ↓ | {count} new messages ↓',
      /** The button's accessible name: stable, so a focused button is not re-read per line. */
      unreadLabel: 'New messages',
      unreadAnnouncement: '{count} new message | {count} new messages',
      empty: 'No messages yet. Say hi!',
    },
    gifts: {
      title: 'Send a gift',
      notEnough: 'Not enough coins for {gift}.',
      signIn: 'Sign in to send gifts.',
    },
    leaderboard: {
      title: 'Top supporters',
      empty: 'No gifts yet. Be the first!',
    },
  },
};
