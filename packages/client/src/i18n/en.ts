import type { ErrorCode, ValidationRule } from '@encore/domain';

/** Strings shared by Web and Admin (ADR-005). English is the source. */
export const en = {
  common: {
    /** FR-ERR-02: one text per error code; codes never reach the UI. */
    errors: {
      VALIDATION_ERROR: 'Please check what you entered.',
      UNAUTHORIZED: 'Please sign in again.',
      FORBIDDEN: 'You do not have access to this.',
      NOT_FOUND: 'We could not find that.',
      STREAM_OFFLINE: 'This stream is offline.',
      INSUFFICIENT_FUNDS: 'Not enough coins for this gift.',
      RATE_LIMITED: 'Slow down: you are sending too fast.',
      BANNED: 'You are banned from chat for now.',
      INTERNAL: 'Something went wrong. Please try again.',
    } satisfies Record<ErrorCode, string>,
    /** By `details.rule` of a VALIDATION_ERROR, with the rule's limits as parameters. */
    validation: {
      NICKNAME: '3–20 characters: latin letters, digits or underscore.',
      MESSAGE_EMPTY: 'Message cannot be empty.',
      MESSAGE_TOO_LONG: 'Message is longer than {max} characters.',
      BAN_MINUTES: 'Ban must be a whole number of minutes from {min} to {max}.',
    } satisfies Record<ValidationRule, string>,
    chat: {
      loading: 'Loading chat…',
      loadError: 'Could not load the chat.',
      empty: 'No messages yet.',
      signIn: 'Sign in to chat.',
    },
    viewers: '{count} watching',
    reconnecting: 'Reconnecting…',
    loading: 'Loading…',
    nickname: 'Nickname',
    streams: 'Streams',
    backToStreams: 'Back to streams',
    signIn: 'Sign in',
    signingIn: 'Signing in…',
    signOut: 'Sign out',
    tryAgain: 'Try again',
    cancel: 'Cancel',
  },
};
