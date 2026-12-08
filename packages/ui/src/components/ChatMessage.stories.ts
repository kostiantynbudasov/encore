import type { Meta, StoryObj } from '@storybook/vue3-vite';
import UiButton from './UiButton.vue';
import ChatMessage from './ChatMessage.vue';

const base = {
  id: 'm1',
  streamId: 's1',
  userId: 'u1',
  nickname: 'alice',
  createdAt: '2026-12-01T18:30:00Z',
};

const meta = {
  title: 'Chat/ChatMessage',
  component: ChatMessage,
  args: { item: { ...base, kind: 'message', text: 'This set is amazing!' } },
} satisfies Meta<typeof ChatMessage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Message: Story = {};

export const Pending: Story = {
  args: { item: { ...base, kind: 'message', text: 'Sending…', pending: true } },
};

export const Gift: Story = {
  args: {
    item: { ...base, kind: 'gift', fromUserId: 'u1', giftId: 'rocket', amount: 250 },
  },
};

/** ADR-005: switch the toolbar to العربية to see the whole kit right-to-left. */
export const Arabic: Story = {
  globals: { locale: 'ar' },
  args: {
    item: { ...base, kind: 'gift', fromUserId: 'u1', giftId: 'crown', amount: 500 },
  },
};

/** A Latin nickname with an Arabic message: each keeps its own direction. */
export const MixedDirection: Story = {
  globals: { locale: 'ar' },
  args: { item: { ...base, kind: 'message', text: 'البث رائع جدًا!' } },
};

/** How Admin shows moderation actions next to a message. */
export const WithModeratorActions: Story = {
  render: (args) => ({
    components: { ChatMessage, UiButton },
    setup: () => ({ args }),
    template: `
      <ChatMessage v-bind="args">
        <template #actions>
          <UiButton size="sm" variant="danger" aria-label="Delete message from alice">Delete</UiButton>
          <UiButton size="sm" aria-label="Ban alice for 15 minutes">Ban 15m</UiButton>
        </template>
      </ChatMessage>`,
  }),
};
