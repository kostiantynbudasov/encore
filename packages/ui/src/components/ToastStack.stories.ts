import type { Meta, StoryObj } from '@storybook/vue3-vite';
import ToastStack from './ToastStack.vue';

const meta = {
  title: 'Feedback/ToastStack',
  component: ToastStack,
  args: {
    toasts: [
      { id: 1, text: 'Gift sent!', kind: 'info' },
      { id: 2, text: 'Not enough coins for this gift.', kind: 'error' },
    ],
  },
} satisfies Meta<typeof ToastStack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InfoAndError: Story = {};
export const Empty: Story = { args: { toasts: [] } };
