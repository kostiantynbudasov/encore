import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import UiTextField from './UiTextField.vue';

const meta = {
  title: 'Base/UiTextField',
  component: UiTextField,
  args: {
    label: 'Nickname',
    modelValue: '',
    hint: '3–20 characters: latin letters, digits or underscore.',
  },
  render: (args) => ({
    components: { UiTextField },
    setup: () => ({ args, value: ref(args.modelValue) }),
    template: '<UiTextField v-bind="args" v-model="value" />',
  }),
} satisfies Meta<typeof UiTextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithHint: Story = {};
export const Invalid: Story = {
  args: { modelValue: 'a b', error: '3–20 characters: latin letters, digits or underscore.' },
};
export const Password: Story = {
  args: { label: 'Access code', type: 'password', hint: undefined, modelValue: 'secret' },
};
