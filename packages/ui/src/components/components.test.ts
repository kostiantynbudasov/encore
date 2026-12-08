import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ChatMessage from './ChatMessage.vue';
import GiftCard from './GiftCard.vue';
import StreamList from './StreamList.vue';
import ToastStack from './ToastStack.vue';
import UiTextField from './UiTextField.vue';

/** Behaviour of the kit components. Rendering of every story is covered by a11y.test.ts. */

describe('GiftCard', () => {
  it('[FR-GIFT-01][NFR-A11Y-01] is a labelled button that emits its gift id', async () => {
    const wrapper = mount(GiftCard, { props: { giftId: 'rose', price: 10 } });
    expect(wrapper.element.tagName).toBe('BUTTON');
    expect(wrapper.attributes('aria-label')).toBe('Send Rose for 10 coins');
    await wrapper.trigger('click');
    expect(wrapper.emitted('select')).toEqual([['rose']]);
  });
});

describe('ChatMessage', () => {
  it('[FR-GIFT-02] renders a gift line', () => {
    const wrapper = mount(ChatMessage, {
      props: {
        item: {
          kind: 'gift',
          id: 't1',
          streamId: 's',
          fromUserId: 'u',
          nickname: 'bob',
          giftId: 'cake',
          amount: 100,
          createdAt: '2026-12-01T10:00:00Z',
        },
      },
    });
    expect(wrapper.text()).toContain('sent Cake · 100 coins');
  });
});

describe('StreamList', () => {
  const stream = { id: 's1', title: 'Synthwave', streamerName: 'nova', isLive: true };

  it('[FR-STREAM-01] lists streams with a live badge, offline ones marked', () => {
    const wrapper = mount(StreamList, {
      props: { status: 'ready', streams: [stream, { ...stream, id: 's2', isLive: false }] },
    });
    expect(wrapper.findAll('li').map((li) => li.find('.badge').text())).toEqual([
      'LIVE',
      'Offline',
    ]);
  });

  it('[FR-ERR-03] shows loading, empty and error states, with a retry', async () => {
    const wrapper = mount(StreamList, { props: { status: 'loading', streams: [] } });
    expect(wrapper.get('[role="status"]').text()).toBe('Loading streams…');
    await wrapper.setProps({ status: 'ready' });
    expect(wrapper.text()).toBe('No streams yet.');
    await wrapper.setProps({ status: 'error', error: 'Something went wrong.' });
    expect(wrapper.get('[role="alert"]').text()).toContain('Something went wrong.');
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('retry')).toHaveLength(1);
  });
});

describe('UiTextField', () => {
  it('[NFR-A11Y-01] links the label and the note, and marks an error as invalid', async () => {
    const wrapper = mount(UiTextField, {
      props: { label: 'Nickname', modelValue: '', hint: 'Pick one.' },
    });
    const input = wrapper.get('input');
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
    expect(input.attributes('aria-invalid')).toBeUndefined();
    await wrapper.setProps({ error: 'Too short.' });
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(wrapper.get(`#${input.attributes('aria-describedby')}`).text()).toBe('Too short.');
  });
});

describe('ToastStack', () => {
  it('[FR-ERR-02] announces toasts politely and can dismiss them', async () => {
    const wrapper = mount(ToastStack, {
      props: { toasts: [{ id: 7, text: 'Oops', kind: 'error' }] },
    });
    expect(wrapper.attributes('aria-live')).toBe('polite');
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('dismiss')).toEqual([[7]]);
  });
});
