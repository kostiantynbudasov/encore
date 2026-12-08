import type { Meta, StoryObj } from '@storybook/vue3-vite';
import GiftCard from './GiftCard.vue';

const meta = {
  title: 'Gifts/GiftCard',
  component: GiftCard,
  args: { giftId: 'rocket', price: 250, disabled: false },
  decorators: [() => ({ template: '<div style="width: 96px"><story /></div>' })],
} satisfies Meta<typeof GiftCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Affordable: Story = {};
export const TooExpensive: Story = {
  args: { giftId: 'crown', price: 500, disabled: true },
};
