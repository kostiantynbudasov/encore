import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import GiftPanel from './GiftPanel.vue';

describe('GiftPanel', () => {
  it('[FR-GIFT-01] shows all six gifts with prices and disables the ones I cannot afford', () => {
    const wrapper = mount(GiftPanel, { props: { balance: 60, blockedReason: null } });
    const buttons = wrapper.findAll('button');
    expect(buttons).toHaveLength(6);
    const state = Object.fromEntries(
      buttons.map((b) => [b.attributes('data-gift'), b.attributes('disabled') === undefined]),
    );
    expect(state).toEqual({
      rose: true,
      clap: true,
      star: true,
      cake: false,
      rocket: false,
      crown: false,
    });
    expect(wrapper.text()).toContain('60 coins');
  });

  it('[FR-MOD-03] disables every gift and explains why when blocked', () => {
    const wrapper = mount(GiftPanel, {
      props: { balance: 1000, blockedReason: 'You are banned from chat until 12:30.' },
    });
    expect(wrapper.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(
      true,
    );
    expect(wrapper.text()).toContain('You are banned');
  });
});
