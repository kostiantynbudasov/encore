import type { Meta, StoryObj } from '@storybook/vue3-vite';
import StreamList from './StreamList.vue';

const meta = {
  title: 'Streams/StreamList',
  component: StreamList,
  args: {
    status: 'ready',
    streams: [
      { id: 's1', title: 'Late-night synthwave session', streamerName: 'nova_beats', isLive: true },
      { id: 's2', title: 'Cooking ramen from scratch', streamerName: 'chef_mika', isLive: false },
    ],
  },
} satisfies Meta<typeof StreamList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {};
export const Loading: Story = { args: { status: 'loading', streams: [] } };
export const Empty: Story = { args: { streams: [] } };
export const Failed: Story = {
  args: { status: 'error', streams: [], error: 'Something went wrong. Please try again.' },
};
